# Google and Lovable sign-in on Vercel

## Confirmed deployment blockers

The app uses `@lovable.dev/cloud-auth-js` through the generated
`src/integrations/lovable/index.ts`. Its default OAuth entry point is
`/~oauth/initiate`. Lovable handles that path at its hosting proxy; it is not a
TanStack page or a backend API provided by this repository. Vercel currently
passes the request to the app, which returns its 404 page.

The Vercel origin is also absent from Lovable Cloud's allowed return URLs. A
request through the published Lovable entry point currently reaches the broker
but returns `redirect_uri is not allowed` for the Vercel `/auth` address.

## Repository fix

`vercel.json` adds one temporary redirect, before application routing:

```text
Vercel /~oauth/initiate?provider=google&redirect_uri=...&state=...
  -> published Lovable /~oauth/initiate (same query parameters)
  -> oauth.lovable.app/initiate (Lovable adds the project's broker identity)
  -> Google
  -> https://sentimentanalyze-e1bo.vercel.app/auth
```

Use a redirect rather than a rewrite to HTML or an application-level token
proxy. The browser starts managed sign-in from the Lovable-served endpoint.
The destination is fixed, so an incoming query cannot choose another broker
host. This applies to both existing Google and Lovable buttons.

Do not hard-code a `project_id` or guess an `environment` parameter. A live
request confirmed that the published Lovable proxy adds the correct broker
`project_id`. No additional Vercel OAuth environment variables are required for
this redirect. The generated SDK integration and its origin/state checks stay
unchanged.

## Required settings and deployment

1. In Lovable, open **More → Users → Settings → Advanced → Redirect URLs**.
   Add `https://sentimentanalyze-e1bo.vercel.app/**`, keeping the existing URLs.
   This also allows existing email confirmation and password-reset links to
   return to Vercel. Keep the current Site URL unless you intentionally want to
   change the default destination for emails that do not specify a return URL.
2. Redeploy the repository on Vercel so the root `vercel.json` is used. Keep
   existing build settings, backend environment variables, Google credentials,
   and email authentication settings. No Google client-secret replacement or
   OAuth-server/MCP configuration is needed.
3. Keep `https://sentimentanalyze.lovable.app` published and available: the
   redirect relies on its hosting proxy. If that address changes, update the
   fixed destination in `vercel.json`.
4. After deployment, click **Continue with Google** on Vercel. In the browser's
   network panel, verify the Vercel entry point returns 307, the Lovable entry
   point returns 302 to the broker, and `provider`, `redirect_uri`, and `state`
   survive both redirects. Complete Google sign-in and confirm the browser
   returns to Vercel `/auth` and then the dashboard or saved destination.
5. Confirm email signup still requires email verification, password-reset links
   return to `/reset-password`, and saved history remains attached to the same
   account.

## Callback verification and limitations

The rule is: both social sign-in buttons must reach the managed broker from
Vercel and return to a public page on the same site before accessing account
data. The related entry points were audited:

| Place | Code review and verification |
| --- | --- |
| `/auth` and `/signup` | Both render `AuthForm` and the same `SocialButtons`; browser checks exercised both Google buttons with the proposed Vercel redirect emulated. |
| Google and Lovable buttons | Both use the generated helper and same-origin `/auth`; browser checks reached the real broker with state and project identity retained. |
| `/auth` callback | Public route, HTTP 200 on live Vercel, waits for session before navigation; full authenticated return not exercised. |
| Email signup and confirmation resend | `AuthForm` and account-page resend use current-origin `/auth`; no code changes needed, but the Vercel return-URL setting is also required for these links. |
| Forgot password and `/reset-password` | Current-origin recovery URL and recovery-only form; browser check still refused a plain visit without a link. |
| Protected dashboard, history, analytics and account pages | Share `_authenticated/route.tsx`, which checks the user and redirects to `/auth` with the intended destination; code reviewed, no changes needed. |
| Background jobs and database functions | Repository search found no separate Google OAuth initiation path under `supabase`; no database or background-job changes made. |

`src/routes/auth.tsx` is a public route and currently returns HTTP 200 on
Vercel. It renders `AuthForm`, which waits for an authenticated session before
navigating to the dashboard or a sanitized same-origin return path. The backend
client handles returned auth tokens; no replacement callback or credentials
were introduced.

The repository tests cover the narrow redirect configuration and `/auth` route.
A browser check can emulate the new Vercel redirect and inspect the real
published Lovable redirect without completing Google consent. It cannot prove
the new rule is deployed on Vercel. Full Google login remains unverified until
the return URL is allowed, Vercel is redeployed, and a user completes sign-in.