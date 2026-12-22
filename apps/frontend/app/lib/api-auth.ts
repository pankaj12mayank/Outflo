/** Token selection for axios — keeps system-owner session isolated from org CRM JWT. */

const SO_API_PREFIXES = [
  "/system-owner-auth",
  "/system-owner/",
  "/system-owner-dashboard",
  "/system-owner/platform",
  "/organizations",
  "/plans",
  "/smtp/",
  "/cms/",
  "/email-engine",
  "/notifications",
  "/email-templates",
  "/polls/",
  "/payment-gateways",
  "/billing-owner",
];

const PUBLIC_API_PATHS = [
  "/cms/landing/content",
  "/cms/landing/pages/slug/",
  "/cms/pricing",
  "/cms/faqs",
  "/plans/landing",
  "/health",
];

export function isPublicApiRequest(requestUrl: string): boolean {
  const url = requestUrl || "";
  return PUBLIC_API_PATHS.some((p) => url.includes(p));
}

export function isSystemOwnerApiRequest(requestUrl: string): boolean {
  const url = requestUrl || "";
  if (isPublicApiRequest(url)) {
    return false;
  }
  if (SO_API_PREFIXES.some((p) => url.includes(p))) {
    return true;
  }
  if (typeof window !== "undefined") {
    const path = window.location.pathname || "";
    if (path.startsWith("/system-owner")) {
      return true;
    }
  }
  return false;
}

export function pickAuthToken(requestUrl: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const accessToken = localStorage.getItem("access_token");
  const systemOwnerToken = localStorage.getItem("system_owner_token");
  if (isSystemOwnerApiRequest(requestUrl)) {
    return systemOwnerToken || accessToken;
  }
  return accessToken || systemOwnerToken;
}

/** Access tokens live 30 minutes; the cookie must never outlive the token. */
const ACCESS_TOKEN_COOKIE_MAX_AGE_SECONDS = 30 * 60;

/**
 * Mirrors the access token into a cookie (used by Next middleware for /app
 * route gating). SameSite=Lax always; Secure only when served over HTTPS.
 */
export function syncAccessTokenCookie(accessToken: string | null): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  if (accessToken) {
    document.cookie = `access_token=${encodeURIComponent(accessToken)}; path=/; max-age=${ACCESS_TOKEN_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  } else {
    document.cookie = `access_token=; path=/; max-age=0; SameSite=Lax${secure}`;
  }
}

export function clearOrgAuthTokens(): void {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  syncAccessTokenCookie(null);
}

export function clearSystemOwnerAuthTokens(): void {
  localStorage.removeItem("system_owner_token");
  localStorage.removeItem("system_owner_refresh_token");
}
