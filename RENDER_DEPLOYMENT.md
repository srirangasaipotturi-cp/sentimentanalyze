# Independent Render deployment

Production uses direct OpenAI, not the Lovable AI Gateway. No LOVABLE_API_KEY is required for sentiment analysis. The existing Lovable preview configuration remains separate; `bun run build` uses the standalone Node configuration.

## Render web service

- Runtime: Node.js 22 or later.
- Build command: `bun install --frozen-lockfile && bun run build` (Bun must be installed in the build environment).
- Start command: `node .output/server/index.mjs` (also available as `bun run start`).
- Set `HOST=0.0.0.0`. The Node server reads Render's `PORT` automatically.
- Do not use `build:dev`, `vite preview`, or a Cloudflare deployment command for this service.

## Environment variables

Set `OPENAI_API_KEY` as a private Render environment variable. Never prefix it with `VITE_`, put it in a repository file, or send it in chat. No secure-key/provider selection form is needed for this change.

Text and facial analysis use `gpt-4o-mini`. Transcription uses `gpt-4o-mini-transcribe`, since the text/vision model cannot accept a transcription file. Confirm your OpenAI account has access to both models; model retirement or access errors are reported rather than silently switching providers.

Keep the existing authentication code and supply your own Supabase project's configuration:

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: public values needed during the build.
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`: matching runtime values.
- `SUPABASE_SERVICE_ROLE_KEY`: private runtime key for the existing history-claim operation, only if your independently managed project supplies it. Never use a `VITE_` prefix. Lovable Cloud does not provide this key for export.

Render environment values must override the existing local .env public defaults. Rebuild when changing VITE_ values. Your independent database must already have the application's tables, owner policies, profile trigger, and private avatars bucket; this change does not migrate or alter any database.

## Authentication limitations preserved, not replaced

Add your actual Render origin and `/auth` and `/reset-password` return paths to your authentication project's allowed return URLs. Keep email confirmation required.

The existing social buttons still use the managed OAuth broker. Vercel's `vercel.json` forwarding does not apply on Render; independent Render Google/Microsoft/Lovable initiation needs a separate broker forwarding/allowlist setup or a separately approved switch to your own project's social OAuth. This change intentionally does neither and does not claim independent social login is verified.

## Verification

Run `bun run test -- --maxWorkers=2`, `bun run build`, then start the generated server with Node. Live OpenAI analysis requires your key on Render; local mocked tests do not send user media or spend provider credit. Deploying Render and changing authentication settings remain manual actions.