# Gobi Bear demo

Minimal coming-soon page and AI chat. Static frontend in dist, server-only Vercel Function in api/chat.js. No installation dependencies.

Vercel: framework Other, Node 24, output directory dist, no build command. Configure OPENAI_API_KEY for Production and Preview as needed; redeploy after changes. Never use a public prefix or commit a key. OPENAI_MODEL optionally overrides gpt-5.4-mini. DEMO_ENABLED=false pauses the demo after redeployment. Optional DEMO_COOKIE_SECRET signs quota cookies independently of the key.

Uses OpenAI Responses API with store:false, 900 output tokens, 45-second timeout and no retries. Fictional product/sales records only. No live company connections or permanent memory. Conversation remains in page memory until refresh/reset. AI grounding instructions do not guarantee factual accuracy. No message content or credentials logged. Messages are sent to OpenAI; store:false does not eliminate provider abuse-monitoring retention.

Limits: eight questions/conversation, 2,000 characters/question, bounded history, signed HttpOnly daily quota cookie (12 requests), best-effort per-instance throttling (6/minute/IP). Anonymous limits can be bypassed by clearing cookies and are not a global spending cap across serverless instances. Set provider budget controls and add durable rate limiting or authentication before a broad public launch. No confidential information in this demo.

npm test runs mocked provider/validation/security checks. npm run dev starts http://127.0.0.1:8093. Without a local key it shows a configuration message. No keys are pulled from Vercel.
