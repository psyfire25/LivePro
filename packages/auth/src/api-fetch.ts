/**
 * Browser-side fetch for the LivePro API that attaches the user's Clerk
 * session token. The API rejects requests without it.
 */
type ClerkLike = {
  loaded?: boolean;
  session?: { getToken: () => Promise<string | null> } | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

async function waitForClerk(timeoutMs = 5000): Promise<ClerkLike | undefined> {
  if (typeof window === "undefined") return undefined;
  const start = Date.now();
  for (;;) {
    const clerk = (window as unknown as { Clerk?: ClerkLike }).Clerk;
    if (clerk?.loaded) return clerk;
    if (Date.now() - start > timeoutMs) return clerk;
    await new Promise((r) => setTimeout(r, 50));
  }
}

export async function getApiToken(): Promise<string | null> {
  const clerk = await waitForClerk();
  return (await clerk?.session?.getToken()) ?? null;
}

export function apiUrl(path: string): string {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getApiToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(apiUrl(path), { cache: "no-store", ...init, headers });
}
