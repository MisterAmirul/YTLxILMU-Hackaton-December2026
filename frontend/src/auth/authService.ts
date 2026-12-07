import { UserManager, type UserManagerSettings } from "oidc-client-ts";

const cognitoAuthConfig: UserManagerSettings = {
  authority: "https://cognito-idp.us-east-2.amazonaws.com/us-east-2_5RC7Fmxvw",
  client_id: "6uglhlag7hsj32lgepfuso6tvd",
  redirect_uri: `${window.location.origin}/auth/callback`,
  response_type: "code",
  scope: "phone openid email",
};

export const userManager = new UserManager(cognitoAuthConfig);

// 0. Client-side JWT expiry & session helpers
export function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp !== "number") return false;
    return Date.now() < payload.exp * 1000;
  } catch {
    return false;
  }
}

export function hasValidSession(): boolean {
  if (localStorage.getItem("isAuthenticated") !== "true") return false;
  const token = localStorage.getItem("idToken") || localStorage.getItem("accessToken");
  return isTokenValid(token);
}

export function clearLocalSession(): void {
  localStorage.removeItem("isAuthenticated");
  localStorage.removeItem("userEmail");
  localStorage.removeItem("idToken");
  localStorage.removeItem("accessToken");
  void userManager.removeUser();
  window.dispatchEvent(new Event("authChange"));
}

// 1. Redirect to Cognito Hosted Login
export async function signInWithCognito() {
  await userManager.signinRedirect();
}

// 2. Handle callback when Cognito returns with code
export async function handleCognitoCallback() {
  const user = await userManager.signinCallback();
  if (user) {
    localStorage.setItem("isAuthenticated", "true");
    localStorage.setItem("userEmail", user.profile?.email || "");
    localStorage.setItem("idToken", user.id_token || "");
    localStorage.setItem("accessToken", user.access_token);
    window.dispatchEvent(new Event("authChange"));
  }
  return user;
}

// 3. Logout from Cognito
export async function signOutCognito() {
  const clientId = "6uglhlag7hsj32lgepfuso6tvd";
  const logoutUri = window.location.origin;

  // Replace with your Cognito domain if configured
  const cognitoDomain = "https://us-east-25rc7fmxvw.auth.us-east-2.amazoncognito.com";

  localStorage.removeItem("isAuthenticated");
  localStorage.removeItem("userEmail");
  localStorage.removeItem("idToken");
  localStorage.removeItem("accessToken");
  await userManager.removeUser();
  window.dispatchEvent(new Event("authChange"));

  window.location.href = `${cognitoDomain}/logout?client_id=${clientId}&logout_uri=${encodeURIComponent(logoutUri)}`;
}