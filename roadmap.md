# Current tasks

- [ ] Replace sentiment Gateway calls with direct OpenAI and verify mocked contract tests.
- [ ] Build and start the independent Node production server for Render.
- [ ] Live OpenAI and Render deployment verification awaits the user's Render environment settings and deployment.

- [x] Diagnose the Vercel OAuth 404 and inspect the existing SDK and public callback.
- [x] Add the narrow Vercel redirect without changing authentication or accounts.
- [x] Verify redirect configuration, public callback, and browser initiation flow (Vercel rule emulated; real Lovable handoff checked).
- [ ] Vercel deployment verification awaits redeployment and completing Google sign-in; the return URL is confirmed allowed.
- [x] Inspect confirmation settings and preserve required email verification while allowing requested public registration.
- [x] Add a fresh-link request screen and handle callback errors without a second token exchange.
- [ ] Verify a real signup email and successful confirmation; awaits an approved test inbox and the user's email-link action.