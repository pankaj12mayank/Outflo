"""Initialize AI providers from environment (OpenAI / Anthropic / custom)."""

from typing import Optional

from app.core.config import settings
from app.services.ai.providers import (
    configure_providers,
    get_provider_manager,
    AIRequest,
    OpenAIProvider,
    AnthropicProvider,
    FreeBuiltInProvider,
    FREE_BUILTIN_MODELS,
)

_configured = False
FREE_DEFAULT_MODEL = "outflo-free-v1"
_HEALTH_CACHE: dict[str, tuple[float, bool]] = {}
_HEALTH_CACHE_TTL_SECONDS = 60.0


async def _cached_health(key: str, check):
    """Avoid a network probe on every /ai/status request (5s stall when offline)."""
    import time

    cached = _HEALTH_CACHE.get(key)
    if cached and (time.monotonic() - cached[0]) < _HEALTH_CACHE_TTL_SECONDS:
        return cached[1]
    healthy = await check()
    _HEALTH_CACHE[key] = (time.monotonic(), healthy)
    return healthy


def _provider_from_doc(doc: dict):
    provider_type = (doc.get("provider_type") or "openai").lower()
    base_url = doc.get("base_url")
    api_key = doc.get("api_key") or ""
    if provider_type == "free":
        return FreeBuiltInProvider(base_url=base_url)
    if provider_type == "anthropic":
        return AnthropicProvider(api_key=api_key, base_url=base_url or "https://api.anthropic.com/v1")
    # OpenAI and OpenAI-compatible "custom" providers share the same protocol.
    return OpenAIProvider(api_key=api_key, base_url=base_url or "https://api.openai.com/v1")


def _extract_doc_models(doc: dict) -> list[str]:
    names: list[str] = []
    for item in doc.get("models") or []:
        name = item.get("name") if isinstance(item, dict) else item
        if name:
            names.append(str(name))
    selected = doc.get("selected_model") or doc.get("model")
    if selected and str(selected) not in names:
        names.insert(0, str(selected))
    if not names and (doc.get("provider_type") or "").lower() == "free":
        return [m["name"] for m in FREE_BUILTIN_MODELS]
    return names


def apply_org_provider(doc: dict) -> Optional[str]:
    """Register an org-level AI provider (Mongo ai_providers doc) into the runtime manager."""
    manager = get_provider_manager()
    key = str(doc.get("_id") or doc.get("name") or "org-ai-provider")
    manager.register(key, _provider_from_doc(doc))
    manager.set_active(key)

    model_names = _extract_doc_models(doc)
    if not model_names:
        model_names = [FREE_DEFAULT_MODEL if (doc.get("provider_type") or "").lower() == "free" else settings.ai_default_model]

    manager.configure_models({
        name: {
            "provider": key,
            "temperature": 0.7,
            "max_tokens": 500,
            "enabled": True,
            "cost_per_1k": 0.0 if (doc.get("provider_type") or "").lower() == "free" else 0.002,
        }
        for name in dict.fromkeys(model_names)
    })
    return key


async def get_active_org_provider(org_id: Optional[str]) -> Optional[dict]:
    """Return the active AI provider for an org, falling back to a platform-wide provider.

    Organization-specific providers always win over global (organization_id=None)
    providers. Within a scope the ``is_default`` provider wins, otherwise the most
    recently created active provider is used.
    """
    from app.db.mongodb import MongoDB

    coll = MongoDB.get_collection("ai_providers")

    async def _active_for(query: dict) -> Optional[dict]:
        cursor = coll.find({**query, "is_active": True}).sort("created_at", -1)
        docs = [d async for d in cursor]
        if not docs:
            return None
        return next((d for d in docs if d.get("is_default")), None) or docs[0]

    if org_id:
        org_provider = await _active_for({"organization_id": org_id})
        if org_provider:
            return org_provider
    return await _active_for({"organization_id": None})


def bootstrap_ai_providers() -> str:
    global _configured
    if _configured:
        return get_provider_manager()._active_provider or "free"

    manager = get_provider_manager()
    free_provider = FreeBuiltInProvider()
    manager.register("free", free_provider)
    for m in FREE_BUILTIN_MODELS:
        manager._models[m["name"]] = {
            "provider": "free",
            "temperature": 0.7,
            "max_tokens": 800,
            "cost_per_1k": 0.0,
            "enabled": True,
        }

    provider = (settings.ai_provider or "free").strip().lower()
    default_model = settings.ai_default_model
    config: dict = {}

    if settings.openai_api_key:
        config["openai"] = {
            "api_key": settings.openai_api_key,
            "base_url": settings.openai_base_url or "https://api.openai.com/v1",
            "default": provider == "openai",
            "models": {default_model: {"enabled": True}},
        }

    if settings.anthropic_api_key:
        config["anthropic"] = {
            "api_key": settings.anthropic_api_key,
            "base_url": settings.anthropic_base_url,
            "default": provider == "anthropic",
            "models": {default_model: {"enabled": True}},
        }

    configure_providers(config)
    if not manager.get_active() or provider == "free":
        manager.set_active("free")

    _configured = True
    return manager._active_provider or "free"


async def bootstrap_ai_providers_for_org(org_id: Optional[str]) -> str:
    """Bootstrap env-based providers, then layer in the org's active AI provider if set."""
    active = bootstrap_ai_providers()
    org_provider = await get_active_org_provider(org_id)
    if org_provider:
        apply_org_provider(org_provider)
        return str(org_provider.get("_id") or org_provider.get("name") or "org-ai-provider")
    return active or "free"


async def ai_runtime_status(organization_id: Optional[str] = None) -> dict:
    bootstrap_ai_providers()
    manager = get_provider_manager()
    provider = manager.get_active()
    active_key = manager._active_provider or "free"
    provider_name = "Outflo Free AI (Keyless)" if active_key == "free" else active_key
    provider_type = "free" if active_key == "free" else active_key
    model = FREE_DEFAULT_MODEL if active_key == "free" else (settings.ai_default_model or FREE_DEFAULT_MODEL)
    org_provider = None

    try:
        org_provider = await get_active_org_provider(organization_id)
    except Exception:
        org_provider = None

    if org_provider:
        applied_key = apply_org_provider(org_provider)
        provider = manager.get_provider(applied_key) if applied_key else provider
        provider_type = (org_provider.get("provider_type") or "custom").lower()
        provider_name = org_provider.get("name") or provider_type
        doc_models = _extract_doc_models(org_provider)
        model = (
            org_provider.get("selected_model")
            or org_provider.get("model")
            or (doc_models[0] if doc_models else (FREE_DEFAULT_MODEL if provider_type == "free" else model))
        )

    healthy = False
    if provider:
        health_key = str(org_provider.get("_id")) if org_provider else active_key
        try:
            healthy = await _cached_health(health_key, provider.health_check)
        except Exception:
            healthy = False

    return {
        "provider": provider_name,
        "provider_type": provider_type,
        "model": model,
        "is_free": provider_type == "free",
        "status": "available" if healthy else "offline",
        "healthy": healthy,
        "providers": manager.list_providers(),
        "openai_configured": bool(settings.openai_api_key),
        "anthropic_configured": bool(settings.anthropic_api_key),
    }


async def _record_ai_usage(
    organization_id: Optional[str],
    feature: str,
    model: str,
    response=None,
    error: Optional[str] = None,
) -> None:
    """Persist AI usage so the AI Studio usage tab and analytics stay live.

    Best-effort: usage logging must never break a generation request.
    """
    try:
        from datetime import datetime
        from app.db.mongodb import MongoDB

        prompt_tokens = int(getattr(response, "prompt_tokens", 0) or 0) if response else 0
        completion_tokens = int(getattr(response, "completion_tokens", 0) or 0) if response else 0
        total_tokens = int(getattr(response, "usage_tokens", 0) or 0) if response else 0
        await MongoDB.get_collection("ai_usage").insert_one({
            "organization_id": organization_id,
            "feature": feature or "text_generation",
            "model": model or "unknown",
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": total_tokens or (prompt_tokens + completion_tokens),
            "latency_ms": float(getattr(response, "latency_ms", 0) or 0) if response else 0.0,
            "success": error is None,
            "error": error,
            "created_at": datetime.utcnow(),
        })
    except Exception:
        pass


async def generate_text(
    prompt: str,
    *,
    system: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.7,
    max_tokens: int = 800,
    organization_id: Optional[str] = None,
    feature: str = "text_generation",
) -> tuple[Optional[str], Optional[str]]:
    bootstrap_ai_providers()
    manager = get_provider_manager()
    provider = manager.get_active()
    active_key = manager._active_provider or "free"
    use_model = model or (FREE_DEFAULT_MODEL if active_key == "free" else settings.ai_default_model)

    org_provider = None
    try:
        org_provider = await get_active_org_provider(organization_id)
    except Exception:
        org_provider = None

    if org_provider:
        applied_key = apply_org_provider(org_provider)
        provider = manager.get_provider(applied_key) if applied_key else provider
        ptype = (org_provider.get("provider_type") or "").lower()
        doc_models = _extract_doc_models(org_provider)
        use_model = (
            model
            or org_provider.get("selected_model")
            or org_provider.get("model")
            or (doc_models[0] if doc_models else (FREE_DEFAULT_MODEL if ptype == "free" else use_model))
        )
    elif not model:
        # Respect workspace ai_settings model if no explicit override was passed
        try:
            from app.db.mongodb import MongoDB
            s_doc = await MongoDB.get_collection("ai_settings").find_one({"organization_id": organization_id})
            if s_doc and s_doc.get("model"):
                use_model = s_doc["model"]
        except Exception:
            pass

    if not provider:
        provider = manager.get_provider("free") or FreeBuiltInProvider()
        use_model = model or FREE_DEFAULT_MODEL

    try:
        response = await provider.generate(
            AIRequest(
                prompt=prompt,
                system=system,
                model=use_model,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=settings.ai_timeout,
            )
        )
        await _record_ai_usage(organization_id, feature, use_model, response=response)
        return response.content, None
    except Exception as e:
        await _record_ai_usage(organization_id, feature, use_model, error=str(e))
        return None, str(e)
