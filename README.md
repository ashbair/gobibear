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
