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
- AI calls (text classification, frame expressions, transcription) live in src/lib/sentiment.server.ts behind server functions in sentiment.functions.ts; the Python/scikit-learn stack from the spec is replaced by the AI Gateway because the app runs on Workers.
- Fusion rule and metrics are pure functions in src/lib/sentiment.ts with tests in src/test/sentiment.test.ts; change them there only.
- Video frames are sampled in the browser (src/lib/frames.ts); the server receives frames plus the video file (≤25 MB) for transcription.
- History is scoped by an anonymous per-browser client_id (no accounts yet); reads and deletes go through server functions in src/lib/history.functions.ts because the table allows only inserts from browsers.
- Chart colors use theme tokens via src/lib/palette.ts, never hex literals.
