<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## SentimentAI architecture
- Vercel forwards only `/~oauth/initiate` to the published Lovable hosting proxy via a temporary redirect; the proxy supplies broker identity, so generated auth modules and provider credentials remain unchanged.
- AI calls live in src/lib/sentiment.server.ts behind sentiment.functions.ts and use direct OpenAI with server-only OPENAI_API_KEY; never revert to the Gateway because independent deployment is required.
- Production uses vite.render.config.ts with Nitro's node-server preset and starts .output/server/index.mjs with Node; vite.config.ts is only the existing Lovable preview/development configuration.
- Fusion rule and metrics are pure functions in src/lib/sentiment.ts with tests in src/test/sentiment.test.ts; change them there only.
- Video frames are sampled in the browser (src/lib/frames.ts). The browser also extracts the audio track as a small 16 kHz mono WAV (src/lib/audio.ts, max 10 minutes) and that is what the server transcribes; the raw file is only sent when it is under the speech service's 25 MB cap. Uploads are capped at 500 MB in src/routes/video.tsx.
- Upload validation lives in src/lib/media-upload.ts; MP3 uploads skip frame sampling and use the existing WAV speech pipeline so audio-only recordings never enter video decoding.
- Analyses belong to the signed-in user (user_id, owner-only RLS); History and Analytics live under _authenticated. Pre-sign-in rows made in a browser are claimed once via claimBrowserHistory (by client_id).
- Chart colors use theme tokens via src/lib/palette.ts, never hex literals.
- Profiles (display name, avatar) are created by a signup trigger; avatars live in the private `avatars` bucket under `<user_id>/` and are shown via signed URLs (public buckets are blocked). avatar_url stores `storage:<path>` for uploads or an https URL from the sign-in provider.
- Emailed-link handling (reset/confirmation link state, confirmed check) lives in src/lib/auth-links.ts with tests in src/test/auth-links.test.ts; /reset-password opens its form only for a recovery link so a plain visit can never change a password.
- Dashboard totals and shares are computed by summarize() in src/lib/dashboard.ts (tests in src/test/dashboard.test.ts); the dashboard is the signed-in landing page at /_authenticated/dashboard and shares the ["analyses"] query with Analytics and History.
