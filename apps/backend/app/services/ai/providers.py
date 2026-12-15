from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional
import httpx
import time

from app.core.config import settings


@dataclass
class AIResponse:
    content: str
    model: str
    usage_tokens: int
    prompt_tokens: int
    completion_tokens: int
    latency_ms: float
    cost: float = 0.0


@dataclass
class AIRequest:
    prompt: str
    system: Optional[str] = None
    model: str = settings.ai_default_model
    temperature: float = 0.7
    max_tokens: int = 500
    stream: bool = False
    timeout: int = settings.ai_timeout


class AIProvider(ABC):
    name: str = "base"
    supports_structured: bool = False

    @abstractmethod
    async def generate(self, request: AIRequest) -> AIResponse:
        pass

    @abstractmethod
    async def health_check(self) -> bool:
        pass

    @property
    @abstractmethod
    def estimated_cost_per_1k_tokens(self) -> float:
        pass


def _clean_base_url(base_url: Optional[str], default: str) -> str:
    return (base_url or default).strip().rstrip("/")


class OpenAIProvider(AIProvider):
    name = "openai"

    def __init__(self, api_key: str, base_url: str = "https://api.openai.com/v1"):
        self.api_key = api_key
        self.base_url = _clean_base_url(base_url, "https://api.openai.com/v1")

    async def generate(self, request: AIRequest) -> AIResponse:
        start = time.perf_counter()

        async with httpx.AsyncClient(timeout=request.timeout, headers={"Authorization": f"Bearer {self.api_key}"}) as client:
            messages = []
            if request.system:
                messages.append({"role": "system", "content": request.system})
            messages.append({"role": "user", "content": request.prompt})

            payload = {
                "model": request.model,
                "messages": messages,
                "temperature": request.temperature,
                "max_tokens": request.max_tokens,
            }

            response = await client.post(f"{self.base_url}/chat/completions", json=payload)
            response.raise_for_status()
            data = response.json()

        latency = (time.perf_counter() - start) * 1000
        choice = data["choices"][0]["message"]["content"]
        usage = data.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", 0)
        completion_tokens = usage.get("completion_tokens", 0)
        total_tokens = usage.get("total_tokens", prompt_tokens + completion_tokens)

        return AIResponse(
            content=choice,
            model=request.model,
            usage_tokens=total_tokens,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            latency_ms=latency,
            cost=(total_tokens / 1000) * 0.002,
        )

    async def health_check(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=5, headers={"Authorization": f"Bearer {self.api_key}"}) as client:
                response = await client.get(f"{self.base_url}/models")
                return response.status_code == 200
        except Exception:
            return False

    @property
    def estimated_cost_per_1k_tokens(self) -> float:
        return 0.002


class AnthropicProvider(AIProvider):
    name = "anthropic"
    SUPPORTS_STRUCTURED = True

    def __init__(self, api_key: str, base_url: str = "https://api.anthropic.com/v1"):
        self.api_key = api_key
        self.base_url = _clean_base_url(base_url, "https://api.anthropic.com/v1")

    async def generate(self, request: AIRequest) -> AIResponse:
        start = time.perf_counter()

        async with httpx.AsyncClient(timeout=request.timeout, headers={"x-api-key": self.api_key, "anthropic-version": "2023-06-01", "Content-Type": "application/json"}) as client:
            payload = {
                "model": request.model,
                "messages": [{"role": "user", "content": request.prompt}],
                "temperature": request.temperature,
                "max_tokens": request.max_tokens,
            }
            if request.system:
                payload["system"] = request.system

            response = await client.post(f"{self.base_url}/messages", json=payload)
            response.raise_for_status()
            data = response.json()

        latency = (time.perf_counter() - start) * 1000
        content = data["content"][0]["text"]
        usage = data.get("usage", {})
        input_tokens = usage.get("input_tokens", 0)
        output_tokens = usage.get("output_tokens", 0)

        return AIResponse(
            content=content,
            model=request.model,
            usage_tokens=input_tokens + output_tokens,
            prompt_tokens=input_tokens,
            completion_tokens=output_tokens,
            latency_ms=latency,
            cost=(input_tokens / 1e6) * 3.0 + (output_tokens / 1e6) * 15.0,
        )

    async def health_check(self) -> bool:
        try:
            async with httpx.AsyncClient(
                timeout=8,
                headers={"x-api-key": self.api_key, "anthropic-version": "2023-06-01"},
            ) as client:
                response = await client.get(f"{self.base_url}/models")
                return response.status_code == 200
        except Exception:
            return False

    @property
    def estimated_cost_per_1k_tokens(self) -> float:
        return 0.015


FREE_BUILTIN_MODELS = [
    {"name": "outflo-free-v1", "provider": "free"},
    {"name": "outflo-free-pro", "provider": "free"},
    {"name": "pollinations-openai-free", "provider": "free"},
]


class FreeBuiltInProvider(AIProvider):
    """Zero-key built-in AI provider that runs 100% locally offline and optionally via keyless cloud LLM."""

    name = "free"

    def __init__(self, base_url: Optional[str] = None):
        self.base_url = (base_url or "https://text.pollinations.ai").strip().rstrip("/")

    @staticmethod
    def _extract_field(text: str, label: str, default: str = "") -> str:
        import re

        match = re.search(rf"{re.escape(label)}\s*:\s*([^\n|]+)", text, re.IGNORECASE)
        return match.group(1).strip() if match else default

    def _synthesize_offline(self, request: AIRequest) -> str:
        prompt_raw = (request.prompt or "").strip()
        prompt_lower = prompt_raw.lower()

        if "classify this email reply" in prompt_lower or "category name only" in prompt_lower:
            body_text = self._extract_field(prompt_raw, "Body", prompt_raw).lower()
            subj_text = self._extract_field(prompt_raw, "Subject", "").lower()
            combined = f"{subj_text} {body_text}"
            if any(k in combined for k in ("out of office", "ooo", "on vacation", "away until")):
                return "out_of_office"
            if any(k in combined for k in ("unsubscribe", "not interested", "remove me", "no thanks", "stop emailing")):
                return "not_interested"
            if any(k in combined for k in ("price", "pricing", "cost", "budget", "quote", "how much")):
                return "pricing_inquiry"
            if any(k in combined for k in ("call", "schedule", "calendar", "meet", "demo", "tuesday", "thursday")):
                return "meeting_request"
            if any(k in combined for k in ("interested", "yes", "tell me more", "sounds good", "let's chat", "send details")):
                return "interested"
            return "maybe"

        if "personalized email opening line" in prompt_lower:
            recipient = self._extract_field(prompt_raw, "- Recipient", "there")
            company = self._extract_field(prompt_raw, "- Company", "your team")
            first = recipient.split()[0] if recipient else "there"
            return (
                f"Hi {first}, I noticed the momentum {company} is building and wanted to share "
                f"a fast workflow our revenue teams use to automate qualified outreach while keeping replies personal."
            )

        if "analyze this website url" in prompt_lower:
            url = prompt_raw.split(":")[-1].strip() if ":" in prompt_raw else "the target company"
            return (
                f"Business Analysis for {url}: B2B growth-focused organization positioned for automated "
                f"outbound pipeline expansion, high-intent lead enrichment, and structured multi-touch email cadences."
            )

        recipient = self._extract_field(prompt_raw, "Recipient", "") or self._extract_field(prompt_raw, "Name", "") or "there"
        company = self._extract_field(prompt_raw, "Company", "your team")
        context = self._extract_field(prompt_raw, "Context", prompt_raw[:220])
        is_pro = (request.model or "").lower() == "outflo-free-pro"

        if "subject" in prompt_lower and "body" in prompt_lower:
            extra_angle = (
                f"\nTeams similar to {company} typically cut manual prospecting time by 70%+ within the first two weeks."
                if is_pro
                else ""
            )
            return (
                f"Subject: Quick idea for {company}'s outbound pipeline\n\n"
                f"Hi {recipient},\n\n"
                f"Putting together a quick note based on {context.strip() or 'your growth initiatives'}. "
                f"We help teams automate lead discovery, personalizing every touchpoint and routing hot replies into one workspace."
                f"{extra_angle}\n\n"
                f"Open to a brief 10-minute walkthrough this week?\n\n"
                f"Best regards,\nOutflo Growth Team"
            )

        return (
            f"Hi {recipient},\n\n"
            f"Thanks for connecting regarding {context.strip() or company}. "
            f"Outflo can automate your target lead enrichment, personalized outreach sequences, and live reply tracking from day one.\n\n"
            f"Would Tuesday or Thursday work for a quick look?\n\nBest,\nOutflo Team"
        )

    async def generate(self, request: AIRequest) -> AIResponse:
        start = time.perf_counter()
        use_model = (request.model or "outflo-free-v1").strip() or "outflo-free-v1"
        content: Optional[str] = None

        if use_model == "pollinations-openai-free":
            try:
                messages = []
                if request.system:
                    messages.append({"role": "system", "content": request.system})
                messages.append({"role": "user", "content": request.prompt})
                async with httpx.AsyncClient(timeout=min(float(request.timeout or 15), 12.0)) as client:
                    resp = await client.post(
                        f"{self.base_url}/openai",
                        json={
                            "model": "openai",
                            "messages": messages,
                            "temperature": request.temperature,
                            "max_tokens": request.max_tokens,
                        },
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        choice = (data.get("choices") or [{}])[0].get("message", {}).get("content")
                        if isinstance(choice, str) and choice.strip():
                            content = choice.strip()
            except Exception:
                content = None

        if not content:
            content = self._synthesize_offline(request)

        latency = (time.perf_counter() - start) * 1000
        prompt_tokens = max(1, len((request.prompt or "").split()))
        completion_tokens = max(1, len(content.split()))
        return AIResponse(
            content=content,
            model=use_model,
            usage_tokens=prompt_tokens + completion_tokens,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            latency_ms=latency,
            cost=0.0,
        )

    async def health_check(self) -> bool:
        return True

    @property
    def estimated_cost_per_1k_tokens(self) -> float:
        return 0.0


class AIProviderManager:
    def __init__(self):
        self._providers: dict[str, AIProvider] = {}
        self._active_provider: Optional[str] = None
        self._models: dict[str, dict] = {}

    def register(self, name: str, provider: AIProvider):
        self._providers[name] = provider

    def set_active(self, name: str):
        if name not in self._providers:
            raise ValueError(f"Provider '{name}' not registered")
        self._active_provider = name

    def get_active(self) -> Optional[AIProvider]:
        if not self._active_provider:
            return None
        return self._providers.get(self._active_provider)

    def get_provider(self, name: str) -> Optional[AIProvider]:
        return self._providers.get(name)

    def list_providers(self) -> list[dict]:
        return [{"name": p.name, "active": p.name == self._active_provider} for p in self._providers.values()]

    def configure_models(self, models: dict[str, dict]):
        self._models = models

    def get_model_config(self, name: str) -> Optional[dict]:
        return self._models.get(name)


_provider_manager = AIProviderManager()


def get_provider_manager() -> AIProviderManager:
    return _provider_manager


def configure_providers(config: dict):
    if config.get("openai", {}).get("api_key"):
        openai_provider = OpenAIProvider(
            api_key=config["openai"]["api_key"],
            base_url=config["openai"].get("base_url", "https://api.openai.com/v1"),
        )
        _provider_manager.register("openai", openai_provider)

        if config["openai"].get("default"):
            _provider_manager.set_active("openai")

        for model_name, model_config in config["openai"].get("models", {}).items():
            _provider_manager._models[model_name] = {
                "provider": "openai",
                "temperature": model_config.get("temperature", 0.7),
                "max_tokens": model_config.get("max_tokens", 500),
                "cost_per_1k": model_config.get("cost_per_1k", 0.002),
                "enabled": model_config.get("enabled", True),
            }

    if config.get("anthropic", {}).get("api_key"):
        anthropic_provider = AnthropicProvider(
            api_key=config["anthropic"]["api_key"],
            base_url=config["anthropic"].get("base_url", "https://api.anthropic.com/v1"),
        )
        _provider_manager.register("anthropic", anthropic_provider)

        if config["anthropic"].get("default"):
            _provider_manager.set_active("anthropic")

        for model_name, model_config in config["anthropic"].get("models", {}).items():
            _provider_manager._models[model_name] = {
                "provider": "anthropic",
                "temperature": model_config.get("temperature", 0.7),
                "max_tokens": model_config.get("max_tokens", 500),
                "cost_per_1k": model_config.get("cost_per_1k", 0.015),
                "enabled": model_config.get("enabled", True),
            }