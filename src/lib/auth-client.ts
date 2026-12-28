// Auth client placeholder.
//
// The production client will be Better Auth (BETTER_AUTH_URL / BETTER_AUTH_SECRET
// in .env.example). Until that package is installed and configured, this module
// provides the token-storage interface the rest of the app (src/lib/api.ts) expects:
// `getToken()` returns the JWT sent as `Authorization: Bearer <token>` to Express.

const TOKEN_KEY = "smart-waste-token";

export interface SessionUser {
  id: string;
  name?: string;
  email?: string;
  role?: "customer" | "operator" | "admin";
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage unavailable (private mode) — ignore for scaffold
  }
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

/** Placeholder session check: returns null until Better Auth / JWT login is implemented. */
export function getSession(): { user: SessionUser } | null {
  const token = getToken();
  if (!token) return null;
  // TODO: verify/decode the token or call Better Auth `getSession()` here.
  return { user: { id: "unknown" } };
}

export async function signIn(): Promise<never> {
  throw new Error("signIn is not implemented yet — wire up Better Auth here");
}

export async function signUp(): Promise<never> {
  throw new Error("signUp is not implemented yet — wire up Better Auth here");
}

export async function signOut(): Promise<void> {
  clearToken();
}
