/** What an emailed sign-in link brought back in the page address. */
export type AuthLinkState = "recovery" | "error" | "none";

export function readAuthLink(hash: string): AuthLinkState {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (p.get("error") || p.get("error_code")) return "error";
  return p.get("type") === "recovery" ? "recovery" : "none";
}

export function isEmailConfirmed(user: { email_confirmed_at?: string | undefined } | null | undefined): boolean {
  return Boolean(user?.email_confirmed_at);
}
