/** What an emailed sign-in link brought back in the page address. */
export type AuthLinkState = "recovery" | "error" | "none";

export function readAuthLink(hash: string, search = ""): AuthLinkState {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const query = new URLSearchParams(search.replace(/^\?/, ""));
  if ([p, query].some((params) => params.get("error") || params.get("error_code") || params.get("error_description"))) return "error";
  return p.get("type") === "recovery" ? "recovery" : "none";
}

export function isEmailConfirmed(user: { email_confirmed_at?: string | undefined } | null | undefined): boolean {
  return Boolean(user?.email_confirmed_at);
}
