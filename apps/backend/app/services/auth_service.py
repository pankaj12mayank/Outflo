"""
Outflo - Authentication & Authorization System (MongoDB)
"""

from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
import secrets
import hashlib
import re
from bson import ObjectId
from pydantic import EmailStr

from app.core.security import (
    get_password_hash, verify_password,
    create_access_token, create_refresh_token, verify_token
)
from app.db.mongodb import MongoDB, serialize_doc
from app.core.role_permissions import ROLE_PERMISSIONS_BY_NAME


AUTH_CONFIG = {
    "ACCESS_TOKEN_EXPIRE_MINUTES": 30,
    "REFRESH_TOKEN_EXPIRE_DAYS": 7,
    "MAGIC_LINK_EXPIRE_MINUTES": 15,
    "PASSWORD_RESET_EXPIRE_MINUTES": 60,
    "EMAIL_VERIFY_EXPIRE_HOURS": 24,
    "MAX_LOGIN_ATTEMPTS": 5,
    "LOCKOUT_DURATION_MINUTES": 30,
    "SESSION_EXPIRE_DAYS": 30,
    "RATE_LIMIT_WINDOW_SECONDS": 60,
    "RATE_LIMIT_MAX_REQUESTS": 100,
}

CANONICAL_ROLES = ("system_owner", "organization_admin", "team_member")

ROLE_ALIASES = {
    "admin": "organization_admin",
    "org_admin": "organization_admin",
    "super_admin": "system_owner",
    "member": "team_member",
}

PERMISSIONS = ROLE_PERMISSIONS_BY_NAME


def normalize_role(role: Optional[str]) -> str:
    """Map legacy role strings to canonical roles."""
    if not role:
        return "team_member"
    return ROLE_ALIASES.get(role, role if role in CANONICAL_ROLES else "team_member")


def generate_token(length: int = 32) -> str:
    return secrets.token_urlsafe(length)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def validate_password_strength(password: str) -> tuple[bool, str]:
    if len(password) < 8:
        return False, "Password must be at least 8 characters"
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter"
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter"
    if not re.search(r"\d", password):
        return False, "Password must contain at least one number"
    return True, ""


def get_client_info(request) -> dict:
    client_host = "127.0.0.1"
    user_agent = "unknown"
    
    if request is not None:
        try:
            if hasattr(request, 'client') and request.client:
                client_host = getattr(request.client, 'host', '127.0.0.1') or '127.0.0.1'
        except:
            client_host = "127.0.0.1"
        
        try:
            if hasattr(request, 'headers'):
                user_agent = request.headers.get("user-agent", "unknown") or "unknown"
        except:
            user_agent = "unknown"
    
    return {
        "ip_address": client_host,
        "user_agent": user_agent,
    }


def get_device_type(user_agent: str) -> str:
    if not user_agent:
        return "unknown"
    ua_lower = user_agent.lower()
    if "mobile" in ua_lower or "android" in ua_lower or "iphone" in ua_lower:
        return "mobile"
    if "tablet" in ua_lower or "ipad" in ua_lower:
        return "tablet"
    return "desktop"


def extract_browser_os(user_agent: str) -> tuple[str, str]:
    browser, os = "unknown", "unknown"
    if not user_agent:
        return browser, os
    ua_lower = user_agent.lower()
    if "chrome" in ua_lower and "edge" not in ua_lower:
        browser = "Chrome"
    elif "firefox" in ua_lower:
        browser = "Firefox"
    elif "safari" in ua_lower and "chrome" not in ua_lower:
        browser = "Safari"
    elif "edge" in ua_lower:
        browser = "Edge"
    if "windows" in ua_lower:
        os = "Windows"
    elif "mac os" in ua_lower or "macos" in ua_lower:
        os = "macOS"
    elif "linux" in ua_lower:
        os = "Linux"
    elif "android" in ua_lower:
        os = "Android"
    elif "iphone" in ua_lower or "ipad" in ua_lower:
        os = "iOS"
    return browser, os


class RateLimiter:
    _requests: Dict[str, List[datetime]] = {}
    _lockout: Dict[str, datetime] = {}
    _lock = __import__('threading').Lock()
    _last_cleanup = datetime.utcnow()

    @classmethod
    def _cleanup_if_needed(cls):
        now = datetime.utcnow()
        if (now - cls._last_cleanup).total_seconds() > 300:
            cls._last_cleanup = now
            cutoff = now - timedelta(seconds=3600)
            cls._requests = {k: [ts for ts in v if ts > cutoff] for k, v in cls._requests.items() if v}
            cls._lockout = {k: v for k, v in cls._lockout.items() if v > now}

    @classmethod
    def check_rate_limit(cls, identifier: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
        with cls._lock:
            cls._cleanup_if_needed()
            now = datetime.utcnow()
            window_start = now - timedelta(seconds=window_seconds)
            if identifier in cls._lockout:
                lockout_until = cls._lockout[identifier]
                if now < lockout_until:
                    remaining = int((lockout_until - now).total_seconds())
                    return False, remaining
                else:
                    del cls._lockout[identifier]
            if identifier not in cls._requests:
                cls._requests[identifier] = []
            cls._requests[identifier] = [ts for ts in cls._requests[identifier] if ts > window_start]
            if len(cls._requests[identifier]) >= max_requests:
                cls._lockout[identifier] = now + timedelta(seconds=window_seconds)
                return False, window_seconds
            cls._requests[identifier].append(now)
            return True, max_requests - len(cls._requests[identifier])

    @classmethod
    def record_failed_attempt(cls, identifier: str, max_attempts: int, lockout_minutes: int):
        with cls._lock:
            key = f"failed:{identifier}"
            if key not in cls._requests:
                cls._requests[key] = []
            cls._requests[key].append(datetime.utcnow())
            if len(cls._requests[key]) >= max_attempts:
                cls._lockout[f"lockout:{identifier}"] = datetime.utcnow() + timedelta(minutes=lockout_minutes)

    @classmethod
    def clear_failed_attempts(cls, identifier: str):
        with cls._lock:
            key = f"failed:{identifier}"
            if key in cls._requests:
                del cls._requests[key]

    @classmethod
    def is_locked_out(cls, identifier: str) -> tuple[bool, int]:
        with cls._lock:
            key = f"lockout:{identifier}"
            if key in cls._lockout:
                lockout_until = cls._lockout[key]
                if datetime.utcnow() < lockout_until:
                    remaining = int((lockout_until - datetime.utcnow()).total_seconds())
                    return True, remaining
                else:
                    del cls._lockout[key]
            return False, 0


class EmailService:
    """Transactional auth email delivery: SMTP when configured, console fallback otherwise."""

    @staticmethod
    def _app_url() -> str:
        from app.core.config import settings
        return (getattr(settings, "app_url", None) or "http://localhost:3000").rstrip("/")

    @staticmethod
    def _html(title: str, link: str, cta: str) -> str:
        return (
            f"<div style='font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px'>"
            f"<h2 style='color:#0f172a'>{title}</h2>"
            f"<p style='color:#475569'>Click the button below to continue. If you did not request this, you can ignore this email.</p>"
            f"<p><a href='{link}' style='display:inline-block;background:#2563eb;color:#fff;padding:12px 20px;"
            f"border-radius:10px;text-decoration:none;font-weight:600'>{cta}</a></p>"
            f"<p style='color:#94a3b8;font-size:12px;word-break:break-all'>{link}</p></div>"
        )

    @staticmethod
    async def _deliver(to_email: str, subject: str, html: str, text: str) -> bool:
        reason = "smtp not configured"
        try:
            from app.email_engine.services.email_delivery import EmailDeliveryService

            result = await EmailDeliveryService.send_email(
                to_email=to_email,
                subject=subject,
                html_content=html,
                text_content=text,
            )
            if result.get("success"):
                return True
            reason = str(result.get("error") or reason)
        except Exception as exc:
            reason = str(exc)
        # Keep the link recoverable locally, but never leak live auth tokens into
        # production logs when SMTP is misconfigured.
        from app.core.config import settings

        if settings.debug or settings.app_env != "production":
            print(f"[Outflo email fallback] {subject} -> {to_email} ({reason}): {text}")
        else:
            print(f"[Outflo email fallback] {subject} -> {to_email}: delivery failed ({reason}); link not logged in production")
        return False

    @staticmethod
    async def send_verification_email(email: str, token: str) -> bool:
        link = f"{EmailService._app_url()}/verify-email?token={token}"
        return await EmailService._deliver(
            email, "Verify your Outflo email",
            EmailService._html("Verify your email", link, "Verify email"),
            f"Verify your Outflo email: {link}",
        )

    @staticmethod
    async def send_magic_link(email: str, token: str) -> bool:
        link = f"{EmailService._app_url()}/login/magic-link?token={token}"
        return await EmailService._deliver(
            email, "Your Outflo magic link",
            EmailService._html("Sign in to Outflo", link, "Sign in"),
            f"Sign in to Outflo: {link}",
        )

    @staticmethod
    async def send_password_reset(email: str, reset_url: str) -> bool:
        return await EmailService._deliver(
            email, "Reset your Outflo password",
            EmailService._html("Reset your password", reset_url, "Reset password"),
            f"Reset your Outflo password: {reset_url}",
        )

    @staticmethod
    async def send_welcome_email(email: str, name: str) -> bool:
        link = f"{EmailService._app_url()}/login"
        return await EmailService._deliver(
            email, "Welcome to Outflo",
            EmailService._html(f"Welcome, {name or 'there'}!", link, "Open Outflo"),
            f"Welcome to Outflo, {name or 'there'}! Sign in: {link}",
        )


class AuthService:
    def __init__(self, organization_id: str = None):
        self.organization_id = organization_id

    async def _get_user_by_email_any_org(self, email: str) -> Optional[Dict]:
        coll = MongoDB.get_collection("users")
        doc = await coll.find_one({"email": email, "deleted_at": None})
        return serialize_doc(doc) if doc else None

    async def _get_user_by_id(self, user_id: str) -> Optional[Dict]:
        coll = MongoDB.get_collection("users")
        try:
            doc_id = ObjectId(user_id)
        except:
            return None
        doc = await coll.find_one({"_id": doc_id})
        return serialize_doc(doc) if doc else None

    async def _get_org(self, org_id: str) -> Optional[Dict]:
        coll = MongoDB.get_collection("organizations")
        try:
            doc_id = ObjectId(org_id)
        except:
            return None
        doc = await coll.find_one({"_id": doc_id})
        return serialize_doc(doc) if doc else None

    async def _get_org_by_slug(self, slug: str) -> Optional[Dict]:
        coll = MongoDB.get_collection("organizations")
        doc = await coll.find_one({"slug": slug})
        return serialize_doc(doc) if doc else None

    def _generate_slug(self, name: str) -> str:
        slug = name.lower().replace(" ", "-").replace("_", "-")
        slug = re.sub(r"[^a-z0-9-]", "", slug)
        slug = re.sub(r"-+", "-", slug)
        return slug.strip("-")

    async def register(self, data: dict, request=None) -> Dict:
        client_info = get_client_info(request)
        browser, os = extract_browser_os(client_info.get("user_agent", ""))

        is_valid, error = validate_password_strength(data["password"])
        if not is_valid:
            raise ValueError(error)

        email_normalized = data["email"].lower().strip()
        org_slug = self._generate_slug(data["organization_name"])
        existing_org = await self._get_org_by_slug(org_slug)
        if existing_org:
            org_slug = f"{org_slug}-{secrets.token_hex(4)}"

        password_hash = await get_password_hash(data["password"])
        now = datetime.utcnow()

        organization = {
            "name": data["organization_name"],
            "slug": org_slug,
            "is_active": True,
            "plan": "free",
            "source": "app_register",
            "created_at": now,
            "updated_at": now,
        }

        user = {
            "email": email_normalized,
            "password_hash": password_hash,
            "full_name": data["full_name"],
            "role": "organization_admin",
            "is_active": True,
            "is_email_verified": False,
            "created_at": now,
            "updated_at": now,
        }

        membership = {
            "role": "organization_admin",
            "status": "active",
            "accepted_at": now,
            "created_at": now,
        }

        try:
            async with await MongoDB.get_client().start_session() as session:
                async with session.start_transaction():
                    await self._register_with_session(
                        organization, user, membership, browser, os, client_info, session
                    )
        except ValueError:
            raise
        except Exception as e:
            err = str(e).lower()
            if "replica set" in err or "illegaloperation" in err or "transaction numbers" in err:
                try:
                    await self._register_without_transaction(
                        organization, user, membership, browser, os, client_info
                    )
                except ValueError:
                    raise
                except Exception as fallback_err:
                    print(f"Registration fallback failed: {fallback_err}")
                    raise ValueError("Registration failed. Please try again.")
            else:
                print(f"Registration transaction failed: {e}")
                raise ValueError("Registration failed. Please try again.")

        await self._log_login(user["id"], organization["id"], "success", client_info)
        try:
            from app.services.billing_lifecycle_service import BillingLifecycleService
            await BillingLifecycleService.seed_billing_templates()
            await BillingLifecycleService.emit_event(
                "onboarding",
                organization["id"],
                user_email=data["email"],
                user_name=data["full_name"],
                org_name=data["organization_name"],
                plan_name="Free",
                status="succeeded",
            )
        except Exception:
            await EmailService.send_welcome_email(data["email"], data["full_name"])

        try:
            await self._issue_email_verification(user["id"], email_normalized)
        except Exception as e:
            print(f"Email verification dispatch skipped: {e}")

        tokens = self._create_tokens(user, organization["id"])
        return {
            "user": self._user_to_dict(user, organization),
            "tokens": tokens
        }

    async def _register_with_session(
        self,
        organization: dict,
        user: dict,
        membership: dict,
        browser: str,
        os: str,
        client_info: dict,
        session,
    ) -> None:
        org_coll = MongoDB.get_collection("organizations")
        org_result = await org_coll.insert_one(organization, session=session)
        organization["id"] = str(org_result.inserted_id)

        user["organization_id"] = organization["id"]
        user_coll = MongoDB.get_collection("users")
        try:
            user_result = await user_coll.insert_one(user, session=session)
        except Exception as e:
            if "duplicate key" in str(e).lower() or "E11000" in str(e):
                raise ValueError("Email already registered")
            raise
        user["id"] = str(user_result.inserted_id)

        membership["user_id"] = user["id"]
        membership["organization_id"] = organization["id"]
        mem_coll = MongoDB.get_collection("memberships")
        await mem_coll.insert_one(membership, session=session)

        await self._create_session_txn(user, organization["id"], browser, os, client_info, session)

    async def _register_without_transaction(
        self,
        organization: dict,
        user: dict,
        membership: dict,
        browser: str,
        os: str,
        client_info: dict,
    ) -> None:
        """Standalone MongoDB (no replica set) cannot use multi-doc transactions."""
        org_coll = MongoDB.get_collection("organizations")
        org_result = await org_coll.insert_one(organization)
        organization["id"] = str(org_result.inserted_id)

        user["organization_id"] = organization["id"]
        user_coll = MongoDB.get_collection("users")
        try:
            user_result = await user_coll.insert_one(user)
        except Exception as e:
            await org_coll.delete_one({"_id": org_result.inserted_id})
            if "duplicate key" in str(e).lower() or "E11000" in str(e):
                raise ValueError("Email already registered")
            raise
        user["id"] = str(user_result.inserted_id)

        membership["user_id"] = user["id"]
        membership["organization_id"] = organization["id"]
        mem_coll = MongoDB.get_collection("memberships")
        try:
            await mem_coll.insert_one(membership)
        except Exception:
            await user_coll.delete_one({"_id": user_result.inserted_id})
            await org_coll.delete_one({"_id": org_result.inserted_id})
            raise

        await self._create_session(user, organization["id"], browser, os, client_info)

    async def _create_session_txn(self, user: Dict, organization_id: str, browser: str, os: str, client_info: dict, session) -> str:
        access_token = generate_token()
        session_coll = MongoDB.get_collection("sessions")
        session_doc = {
            "user_id": user["id"],
            "organization_id": organization_id,
            "access_token": access_token,
            "refresh_token": generate_token(),
            "token_hash": hash_token(access_token),
            "ip_address": client_info.get("ip_address"),
            "user_agent": client_info.get("user_agent"),
            "device_type": get_device_type(client_info.get("user_agent", "")),
            "browser": browser,
            "os": os,
            "expires_at": (datetime.utcnow() + timedelta(days=AUTH_CONFIG["SESSION_EXPIRE_DAYS"])).isoformat(),
            "is_active": True,
            "created_at": datetime.utcnow(),
        }
        await session_coll.insert_one(session_doc, session=session)
        return access_token

    async def login(self, data: dict, request=None) -> Dict:
        client_info = get_client_info(request)
        email_normalized = data["email"].lower().strip()
        identifier = f"login:{email_normalized}"
        browser, os = extract_browser_os(client_info.get("user_agent", ""))

        is_allowed, remaining = RateLimiter.check_rate_limit(identifier, AUTH_CONFIG["RATE_LIMIT_MAX_REQUESTS"], AUTH_CONFIG["RATE_LIMIT_WINDOW_SECONDS"])
        if not is_allowed:
            raise ValueError(f"Rate limit exceeded. Try again in {remaining} seconds.")

        is_locked, lockout_remaining = RateLimiter.is_locked_out(email_normalized)
        if is_locked:
            raise ValueError(f"Account locked. Try again in {lockout_remaining} seconds.")

        user = await self._get_user_by_email_any_org(email_normalized)

        if not user:
            await self._log_login(None, None, "failed", client_info, "user_not_found")
            raise ValueError("Invalid email or password")

        if not user.get("is_active"):
            raise ValueError("Account is inactive")

        stored_hash = user.get("password_hash") or user.get("hashed_password") or ""
        if not stored_hash or not await verify_password(data["password"], stored_hash):
            RateLimiter.record_failed_attempt(email_normalized, AUTH_CONFIG["MAX_LOGIN_ATTEMPTS"], AUTH_CONFIG["LOCKOUT_DURATION_MINUTES"])
            await self._log_login(user["id"], user.get("organization_id"), "failed", client_info, "invalid_password")
            raise ValueError("Invalid email or password")

        if user.get("locked_until") and datetime.fromisoformat(user["locked_until"]) > datetime.utcnow():
            raise ValueError("Account is locked")

        user_coll = MongoDB.get_collection("users")
        await user_coll.update_one(
            {"_id": ObjectId(user["id"])},
            {"$set": {"failed_login_attempts": 0, "last_login_at": datetime.utcnow().isoformat(), "last_login_ip": client_info.get("ip_address"), "updated_at": datetime.utcnow().isoformat()}}
        )

        organization = await self._get_org(user["organization_id"])
        if not organization or not organization.get("is_active"):
            raise ValueError("Organization is inactive")

        RateLimiter.clear_failed_attempts(data["email"])
        await self._create_session(user, organization["id"], browser, os, client_info)
        await self._log_login(user["id"], organization["id"], "success", client_info)
        try:
            await MongoDB.get_collection("team_invitations").update_many(
                {"email": email_normalized, "status": "pending"},
                {"$set": {"status": "accepted", "accepted_at": datetime.utcnow()}},
            )
        except Exception:
            pass

        tokens = self._create_tokens(user, organization["id"])
        return {
            "user": self._user_to_dict(user, organization),
            "tokens": tokens
        }

    async def logout(self, user_id: str, token: str, request=None) -> bool:
        token_hash = hash_token(token)
        sess_coll = MongoDB.get_collection("sessions")
        await sess_coll.update_many(
            {"token_hash": token_hash, "is_active": True},
            {"$set": {"is_active": False, "revoked_at": datetime.utcnow().isoformat()}}
        )
        user = await self._get_user_by_id(user_id)
        if user:
            await self._create_audit_log(user_id, user.get("organization_id"), "logout", {}, {})
        return True

    async def refresh_tokens(self, refresh_token: str) -> Dict:
        payload = verify_token(refresh_token)
        if not payload or payload.get("type") != "refresh":
            raise ValueError("Invalid refresh token")

        user_id = payload.get("sub")
        user = await self._get_user_by_id(user_id)
        if not user or not user.get("is_active"):
            raise ValueError("User not found or inactive")

        organization = await self._get_org(user.get("organization_id"))
        if not organization or not organization.get("is_active"):
            raise ValueError("Organization inactive")

        return self._create_tokens(user, organization["id"])

    async def get_current_user(self, token: str) -> Dict:
        payload = verify_token(token)
        if not payload or payload.get("type") != "access":
            raise ValueError("Invalid token")

        user_id = payload.get("sub")
        user = await self._get_user_by_id(user_id)
        if not user or not user.get("is_active"):
            raise ValueError("User not found")

        organization = await self._get_org(user.get("organization_id"))
        return self._user_to_dict(user, organization)

    def _create_tokens(self, user: Dict, organization_id: str) -> Dict:
        token_data = {
            "sub": user.get("id"),
            "email": user.get("email"),
            "role": normalize_role(user.get("role")),
            "organization_id": organization_id,
        }
        access_token = create_access_token(token_data)
        refresh_token = create_refresh_token(token_data)
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": AUTH_CONFIG["ACCESS_TOKEN_EXPIRE_MINUTES"] * 60
        }

    async def _create_session(self, user: Dict, organization_id: str, browser: str, os: str, client_info: dict):
        access_token = generate_token()
        session_coll = MongoDB.get_collection("sessions")
        session = {
            "user_id": user["id"],
            "organization_id": organization_id,
            "access_token": access_token,
            "refresh_token": generate_token(),
            "token_hash": hash_token(access_token),
            "ip_address": client_info.get("ip_address"),
            "user_agent": client_info.get("user_agent"),
            "device_type": get_device_type(client_info.get("user_agent", "")),
            "browser": browser,
            "os": os,
            "expires_at": (datetime.utcnow() + timedelta(days=AUTH_CONFIG["SESSION_EXPIRE_DAYS"])).isoformat(),
            "is_active": True,
            "created_at": datetime.utcnow(),
        }
        await session_coll.insert_one(session)

    async def request_password_reset(self, email: str) -> Dict:
        user = await self._get_user_by_email_any_org(email)
        if not user:
            return {"message": "If email exists, reset link has been sent"}

        reset_token = generate_token(48)
        token_hash = hash_token(reset_token)

        reset_coll = MongoDB.get_collection("password_resets")
        await reset_coll.delete_many({"email": email})

        reset_doc = {
            "email": email,
            "token_hash": token_hash,
            "user_id": user["id"],
            "expires_at": datetime.utcnow() + timedelta(minutes=AUTH_CONFIG["PASSWORD_RESET_EXPIRE_MINUTES"]),
            "created_at": datetime.utcnow(),
            "used": False,
        }
        await reset_coll.insert_one(reset_doc)

        from app.core.config import settings
        app_url = getattr(settings, "app_url", None) or "http://localhost:3000"
        reset_url = f"{app_url.rstrip('/')}/reset-password?token={reset_token}"

        try:
            await EmailService.send_password_reset(email, reset_url)
        except Exception as e:
            print(f"Failed to send reset email: {e}")

        return {
            "message": "If the account exists, a password reset link has been sent",
            "reset_url": reset_url,
        }

    async def reset_password(self, token: str, new_password: str) -> Dict:
        token_hash = hash_token(token)

        reset_coll = MongoDB.get_collection("password_resets")
        reset_doc = await reset_coll.find_one({
            "token_hash": token_hash,
            "used": False,
        })

        if not reset_doc:
            raise ValueError("Invalid or expired reset token")

        if reset_doc.get("expires_at") < datetime.utcnow():
            raise ValueError("Reset token has expired")

        is_valid, error = validate_password_strength(new_password)
        if not is_valid:
            raise ValueError(error)

        user_id = reset_doc.get("user_id")
        password_hash = await get_password_hash(new_password)

        user_coll = MongoDB.get_collection("users")
        await user_coll.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"password_hash": password_hash, "updated_at": datetime.utcnow().isoformat()}}
        )

        await reset_coll.update_one(
            {"_id": reset_doc["_id"]},
            {"$set": {"used": True, "used_at": datetime.utcnow()}}
        )

        return {"message": "Password reset successfully"}

    async def change_password(self, user_id: str, current_password: str, new_password: str) -> Dict:
        user = await self._get_user_by_id(user_id)
        if not user:
            raise ValueError("User not found")

        stored_hash = user.get("password_hash") or user.get("hashed_password") or ""
        if not stored_hash or not await verify_password(current_password, stored_hash):
            raise ValueError("Current password is incorrect")

        is_valid, error = validate_password_strength(new_password)
        if not is_valid:
            raise ValueError(error)

        await MongoDB.get_collection("users").update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"password_hash": await get_password_hash(new_password), "updated_at": datetime.utcnow().isoformat()}},
        )
        return {"message": "Password changed successfully"}

    async def _issue_email_verification(self, user_id: str, email: str) -> None:
        token = generate_token(48)
        coll = MongoDB.get_collection("email_verifications")
        await coll.delete_many({"user_id": user_id, "used": False})
        await coll.insert_one({
            "user_id": user_id,
            "email": email,
            "token_hash": hash_token(token),
            "expires_at": datetime.utcnow() + timedelta(hours=AUTH_CONFIG["EMAIL_VERIFY_EXPIRE_HOURS"]),
            "created_at": datetime.utcnow(),
            "used": False,
        })
        await EmailService.send_verification_email(email, token)

    async def verify_email(self, user_id: Optional[str], token: str) -> Dict:
        token_hash = hash_token(token)
        coll = MongoDB.get_collection("email_verifications")
        query: Dict = {"token_hash": token_hash, "used": False}
        if user_id:
            query["user_id"] = user_id
        doc = await coll.find_one(query)
        if not doc:
            raise ValueError("Invalid or expired verification token")
        if doc.get("expires_at") < datetime.utcnow():
            raise ValueError("Verification token has expired")

        await MongoDB.get_collection("users").update_one(
            {"_id": ObjectId(doc["user_id"])},
            {"$set": {"is_email_verified": True, "email_verified_at": datetime.utcnow(), "updated_at": datetime.utcnow().isoformat()}},
        )
        await coll.update_one({"_id": doc["_id"]}, {"$set": {"used": True, "used_at": datetime.utcnow()}})
        return {"message": "Email verified successfully"}

    async def request_magic_link(self, email: str) -> Dict:
        email_normalized = (email or "").lower().strip()
        user = await self._get_user_by_email_any_org(email_normalized)
        if user and user.get("is_active"):
            token = generate_token(48)
            coll = MongoDB.get_collection("magic_links")
            await coll.delete_many({"user_id": user["id"], "used": False})
            await coll.insert_one({
                "user_id": user["id"],
                "email": email_normalized,
                "token_hash": hash_token(token),
                "expires_at": datetime.utcnow() + timedelta(minutes=AUTH_CONFIG["MAGIC_LINK_EXPIRE_MINUTES"]),
                "created_at": datetime.utcnow(),
                "used": False,
            })
            await EmailService.send_magic_link(email_normalized, token)
        return {"message": "If the account exists, a magic link has been sent"}

    async def verify_magic_link(self, token: str, request=None) -> Dict:
        coll = MongoDB.get_collection("magic_links")
        doc = await coll.find_one({"token_hash": hash_token(token), "used": False})
        if not doc:
            raise ValueError("Invalid or expired magic link")
        if doc.get("expires_at") < datetime.utcnow():
            raise ValueError("Magic link has expired")

        user = await self._get_user_by_id(doc["user_id"])
        if not user or not user.get("is_active"):
            raise ValueError("User not found or inactive")
        organization = await self._get_org(user.get("organization_id"))
        if not organization or not organization.get("is_active"):
            raise ValueError("Organization is inactive")

        await coll.update_one({"_id": doc["_id"]}, {"$set": {"used": True, "used_at": datetime.utcnow()}})
        return {
            "user": self._user_to_dict(user, organization),
            "tokens": self._create_tokens(user, organization["id"]),
        }

    async def get_user_sessions(self, user_id: str) -> List[Dict]:
        session_coll = MongoDB.get_collection("sessions")
        sessions = await session_coll.find({
            "user_id": user_id,
            "is_active": True,
            "expires_at": {"$gt": datetime.utcnow().isoformat()}
        }).sort("created_at", -1).to_list(length=50)

        return [{
            "id": str(s.get("_id")),
            "device_type": s.get("device_type"),
            "browser": s.get("browser"),
            "os": s.get("os"),
            "ip_address": s.get("ip_address"),
            "created_at": s.get("created_at"),
            "expires_at": s.get("expires_at"),
        } for s in sessions]

    async def revoke_session(self, user_id: str, session_id: str) -> bool:
        session_coll = MongoDB.get_collection("sessions")
        result = await session_coll.update_one(
            {"_id": ObjectId(session_id), "user_id": user_id},
            {"$set": {"is_active": False, "revoked_at": datetime.utcnow().isoformat()}}
        )
        return result.modified_count > 0

    async def _log_login(self, user_id: Optional[str], organization_id: Optional[str], status: str, client_info: dict, failure_reason: Optional[str] = None):
        log_coll = MongoDB.get_collection("login_logs")
        log = {
            "user_id": user_id,
            "organization_id": organization_id,
            "ip_address": client_info.get("ip_address"),
            "user_agent": client_info.get("user_agent"),
            "status": status,
            "failure_reason": failure_reason,
            "device_type": get_device_type(client_info.get("user_agent", "")),
            "created_at": datetime.utcnow(),
        }
        await log_coll.insert_one(log)

    async def _create_audit_log(self, user_id: str, organization_id: str, action: str, changes: dict, client_info: dict):
        log_coll = MongoDB.get_collection("audit_logs")
        log = {
            "user_id": user_id,
            "organization_id": organization_id,
            "action": action,
            "details": changes,
            "ip_address": client_info.get("ip_address"),
            "user_agent": client_info.get("user_agent"),
            "created_at": datetime.utcnow(),
        }
        await log_coll.insert_one(log)

    def _user_to_dict(self, user: Dict, org: Dict) -> dict:
        from datetime import datetime
        created = user.get("created_at")
        if isinstance(created, datetime):
            created = created.isoformat()
        role = normalize_role(user.get("role", "team_member"))
        org_id = org.get("id") if org else user.get("organization_id")
        return {
            "id": user.get("id"),
            "email": user.get("email"),
            "full_name": user.get("full_name"),
            "role": role,
            "organization_id": str(org_id) if org_id else None,
            "is_email_verified": user.get("is_email_verified", False),
            "is_super_admin": role == "system_owner",
            "permissions": PermissionChecker.get_user_permissions(role),
            "organization": {
                "id": org.get("id") if org else None,
                "name": org.get("name") if org else None,
                "slug": org.get("slug") if org else None,
            } if org else None,
            "created_at": created,
        }


class PermissionChecker:
    @staticmethod
    def has_permission(user_role: str, resource: str, action: str) -> bool:
        permissions = PERMISSIONS.get(normalize_role(user_role), [])
        if "*" in permissions:
            return True
        specific = f"{resource}:{action}"
        wildcard = f"{resource}:*"
        return specific in permissions or wildcard in permissions

    @staticmethod
    def get_user_permissions(user_role: str) -> List[str]:
        return PERMISSIONS.get(normalize_role(user_role), [])