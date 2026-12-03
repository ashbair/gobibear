# Gobi Bear demo

Minimal coming-soon page and AI chat. Static frontend in dist, server-only Vercel Function in api/chat.js. No installation dependencies.

Vercel: framework Other, Node 24, output directory dist, no build command. Configure OPENAI_API_KEY for Production and Preview as needed; redeploy after changes. Never use a public prefix or commit a key. OPENAI_MODEL optionally overrides gpt-5.4-mini. DEMO_ENABLED=false pauses the demo after redeployment. Optional DEMO_COOKIE_SECRET signs quota cookies independently of the key.

Uses OpenAI Responses API with store:false, 900 output tokens, 45-second timeout and no retries. Fictional product/sales records only. No live company connections or permanent memory. Conversation remains in page memory until refresh/reset. AI grounding instructions do not guarantee factual accuracy. No message content or credentials logged. Messages are sent to OpenAI; store:false does not eliminate provider abuse-monitoring retention.

Limits: eight questions/conversation, 2,000 characters/question, bounded history, signed HttpOnly daily quota cookie (12 requests), best-effort per-instance throttling (6/minute/IP). Anonymous limits can be bypassed by clearing cookies and are not a global spending cap across serverless instances. Set provider budget controls and add durable rate limiting or authentication before a broad public launch. No confidential information in this demo.

npm test runs mocked provider/validation/security checks. npm run dev starts http://127.0.0.1:8093. Without a local key it shows a configuration message. No keys are pulled from Vercel.

## Clerk sign-in

The demo now requires a verified Clerk session before AI calls. The marketing page stays public. Clerk's prebuilt sign-in/sign-up and account controls handle credentials; the app never handles passwords. Public frontend files contain no secrets. `/api/auth-config` returns only the publishable key, from `CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, or the existing `NEXT_CLERK_PUBLISHABLE_KEY` alias. `CLERK_SECRET_KEY` is required server-side. Both keys must belong to the same Clerk instance.

The browser gets a short-lived session token through Clerk; the server validates signature, expiration, instance and authorized party with the official backend SDK. Anonymous/invalid sessions return 401 before the provider is called; missing configuration fails closed. Allowed production origins are gobibear.xyz, www.gobibear.xyz and gobibear.vercel.app. Add exact additional origins with comma-separated `CLERK_AUTHORIZED_PARTIES` for explicit previews. No wildcard preview trust. Sign-out/session switches clear the in-page conversation and abort the in-flight request.

This establishes authentication for fictional demo data. It does not establish approved employee access, company isolation, paid entitlements or Gobi Bear/Sun Bear permissions. Those need server-side authorization and tenant-scoped database policies before company data is connected. Sign-up availability and social providers follow the Clerk dashboard configuration. No organization creation or company invitations are performed by this integration.

The 15 tests include SDK verification using locally signed test JWTs: accepted valid token and rejected expired, tampered and wrong-origin tokens. Tests never use real Clerk or OpenAI credentials.

## Private three-person pilot

`/pilot.html` adds a separate company workspace without changing the public sample demo. Existing Clerk Organization membership and a database-approved seat are both required. Each workspace has at most three approved user IDs. An active, approved organization admin can activate existing organization members from Team access. The app sends no invitations automatically. Organization creation/membership follows the Clerk dashboard settings. Do not invite company employees until their participation is approved.

Activate Clerk's Supabase integration and add the Clerk issuer domain in Supabase Third-Party Auth. The app forwards the caller's verified Clerk session token to PostgREST. No service-role key is used. Public project URL/publishable key are public configuration in lib/pilot-db.js; optional SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY override these for another environment. Both overrides and auth trust must target the matching database and Clerk instance.

The first approved organization admin selects/creates an organization in the company menu, opens the pilot, names the workspace, and selects Set up pilot. That creates only fictional source descriptors and one approved seat. Other organization members need an approved pilot seat before seeing data. Team access lists up to the first 100 existing organization members; larger organizations need pagination before use. Database policies accept Clerk v2 o.id/o.rol and legacy org_id/org_role claims; they never trust user_metadata or client-supplied organization IDs. Clerk tokens are short-lived; direct Data API authorization reflects signed claims until token expiry, while seat revocation is checked in the database immediately.

Tables: pilot_workspaces, pilot_sources, pilot_conversations, pilot_memory, pilot_briefings. Row-level policies enforce company isolation; conversations are private to their author, including from other organization admins. Source definitions and briefings are shared with approved seats. Memory is proposed by a member and approved/retired by an admin; only approved notes are included in future AI prompts. Existing saved replies are not retroactively rewritten. Memory is bounded reference context, not a factual-accuracy guarantee or a permission source.

Sample briefings are computed in integer cents and reconciled against fictional totals. The Tableau/Pimberly read-only adapters fail explicitly until implemented with approved access. No real dataset upload, live integrations, billing or forecast service is implemented. The app is still an early fictional-data pilot, not a cleared confidential-data production deployment.

Saved conversations use authoritative server-loaded history and revision-conditional updates. Concurrent replies report a conflict rather than overwriting a saved conversation; a provider request may still have been billed before the conflict. Provider failures can leave an empty conversation for retry. Request body/history limits and demo quotas apply; existing anonymous cookie throttles are best effort and not a hard spend cap. Source and memory references used are saved on new assistant messages. Prior AI text is conversation context, not a trusted business fact.

Database SQL is versioned in database/. Remote migrations were applied through Supabase MCP. pilot-rls-check.sql runs rollback-only fixtures for two organizations, seat limits, private chats, member review restrictions and anonymous denial. No synthetic users or company facts are retained by those checks. 27 Node tests cover auth, API scopes, calculations, offline providers, concurrency and public-key token forwarding.
