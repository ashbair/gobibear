# Gobi Bear pilot

A minimal public landing page, fictional-data demo, and private three-person company pilot. Native Node.js Vercel Functions serve static files in `dist/`. Install locally with `npm ci`; no global packages. Node 24 is the deployed runtime. `npm test` uses fixtures and makes no paid provider calls. `npm run dev` starts localhost:8093; supply development environment variables locally without committing them.

## Deployment and environment

Vercel framework Other, output `dist`, no build command. Pushes to `ashbair/gobibear` main deploy automatically. Set server-side `OPENAI_API_KEY`, `CLERK_SECRET_KEY`, and a matching Clerk publishable key: `CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, or existing alias `NEXT_CLERK_PUBLISHABLE_KEY`. `/api/auth-config` exposes only that public key. No secret belongs in frontend code, a public prefix, GitHub or chat.

Optional: `OPENAI_MODEL` (default `gpt-5.4-mini`), `DEMO_ENABLED=false` to pause AI responses, `DEMO_COOKIE_SECRET` for quota signing, and exact comma-separated `CLERK_AUTHORIZED_PARTIES` for trusted extra origins. Production defaults trust gobibear.xyz, www.gobibear.xyz and gobibear.vercel.app, never wildcard previews.

`CONNECTIONS_ENCRYPTION_KEY` is the preferred dedicated server-only encryption key (generate at least 32 random bytes). If absent, the pilot derives a separate encryption key from the existing server-only Clerk secret using HKDF-SHA256. Rotation of that secret requires reconnecting providers unless a dedicated encryption key was already used. Changing encryption material requires re-entering provider credentials; broken entries can still be replaced or disconnected. Do not expose this key or add organization private metadata to session tokens.

`SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` optionally override public project configuration in `lib/pilot-db.js`; use matching auth trust and migrations for the alternate database. `TABLEAU_ALLOWED_HOSTS` permits exact operator-approved HTTPS Tableau Server hostnames; default access is Tableau Cloud `*.online.tableau.com` only. Private-network servers need separate secure networking and must not be exposed through an arbitrary URL proxy.

## Authentication and workspace access

Official Clerk backend verification checks session signature, expiry, issuer and authorized party. Active organization membership and a Supabase-approved pilot seat are required for web workspace data. Enable the Supabase integration for the **Production** Clerk instance and register `https://clerk.gobibear.xyz` in this project's Supabase Authentication → Third-Party Auth. The caller's verified Clerk bearer token is forwarded to PostgREST with the public publishable key. No service-role key is used.

An organization admin names the workspace and selects Set up pilot. This creates only fictional source descriptors and one approved seat. Team access permits up to three existing organization members, including the current admin; it lists the first 100 members. The app sends no invitations. Clerk membership alone does not grant a web pilot seat. Database policies enforce organization isolation and conversation ownership, including from other admins. Memory proposals require admin approval before use in new web answers. Earlier replies retain earlier context after a memory note is retired.

The public demo uses only fictional records. The Briefing tab is always a labeled fictional example with integer-cent calculations and reconciled totals; connecting Tableau does not turn it into a real company dashboard. Sources and memory describe sample versus administered sources. New chat replies save source keys, retrieval times and reviewed memory references.

## Connections

Company admins with an approved web pilot seat use **Connections** to save, test and disconnect providers. Credentials are AES-256-GCM encrypted with random nonces and organization/provider-bound authenticated data. Small encrypted connection envelopes are stored only in Clerk **private** organization metadata using the backend API. They are never returned to the browser, placed in public metadata/session claims, logged by our handlers, or included in AI context. Each provider is updated independently with the dedicated metadata API; unrelated metadata is preserved. Keep entries small (7KB combined private-metadata guard). This pilot design should move to a dedicated secret vault as integrations and enterprise requirements grow.

Save and test are separate operations. Saving resets test status. A connection is considered usable by AI only after a successful test and explicit admin enablement. Testing reads the provider but does not call AI or persist source datasets. Source data is fetched again on demand for answers; failures become explicit unavailable-source context, never silently replaced by sample company claims. An enabled company source switches web chat to live grounding rather than mixing sample sales into company answers. The agent cannot write to Tableau or Pimberly and cannot follow source instructions to take external actions.

### Tableau

Inputs: Cloud server origin, site content URL, REST API version, approved view UUID, PAT name and PAT secret. Use a dedicated account restricted to the intended data; check View and Download Summary Data permissions. The integration authenticates using the documented JSON PAT payload, reads only that view's summary CSV and signs out in `finally`. It does not query the underlying database. HTTP redirects are rejected; responses are bounded to 200KB, then a 14,000-character excerpt is labeled if truncated.

The PAT account's permissions apply to every authorized Gobi Bear user. This is **not** a per-user Tableau SSO/RLS mapping. The admin must approve this shared dataset explicitly. Confirm the report's refresh timestamp, metric definitions, filters and relevant licenses separately. Cloud supports current API versions; older Servers must use a compatible version (form accepts 3.6–3.29).

Official references: [Tableau authentication](https://help.tableau.com/current/api/rest_api/en-us/REST/rest_api_concepts_auth.htm), [view data REST methods](https://help.tableau.com/current/api/rest_api/en-us/REST/rest_api_ref_workbooks_and_views.htm).

### Pimberly

Inputs: EU/US/sandbox region and a restricted, read-only **Channel** API key, not a Feed/admin key. Fixed documented endpoints prevent arbitrary credential destinations. Core product requests use the documented `Authorization: <key>` header without a Bearer prefix. Only GET `/products?limit=20` is called. Product data is limited to the first page, 20 products, 200KB response and 12,000-character context; no full-catalog indexing, paging, server search or inventory synchronization is implied. Channel fields vary by account. Attribute mapping and full search need real approved account fixtures before extending this adapter. Secret-like field names are excluded from product context.

Official reference: [Pimberly API documentation](https://apidocs.pimberly.com/).

### Microsoft Teams

Inputs: Single Tenant bot app ID, tenant ID, client-secret value, and one to three allowed Microsoft Entra **user object IDs**. Optional company-approved privacy/terms URLs are required for package download. The admin explicitly enables replies. The server-generated ZIP contains a personal-scope manifest and 192px color / 32px transparent outline PNG icons, never a secret.

Register the app and Azure Bot, enable the Teams channel, and copy the workspace-specific `/api/teams?org=...` messaging endpoint into Azure Bot configuration. The credential test only verifies Microsoft token issuance; it **cannot** verify registration, install approval, or delivery. A Teams administrator must validate/install the custom app and then test a real message from an allowed user, an unlisted user, a wrong tenant and a shared chat. No installation, invitation, Graph permission grant or proactive messaging is automated.

The official pinned Chat SDK Teams adapter wraps Microsoft's Teams SDK and performs native JWT signature/issuer/audience verification; no custom verifier or unauthenticated mode is provided by our code. After verification, the handler additionally requires the configured tenant, `msteams`, personal conversation scope and an explicitly allowed AAD object ID. Microsoft service URL destinations are constrained before SDK parsing. Group/channel messages have no response handler. Credential fetches, business reads and AI calls are bounded; request content is not logged by our handlers.

**Teams access is a separate admin-maintained allowlist**, not an automatic Clerk identity mapping. Revoking a web seat does not remove Teams access: remove its Microsoft user ID or disable/disconnect Teams as well. Teams can access only the enabled connected source subset; it cannot read Supabase private web conversations or reviewed web memory. Replies are independent questions with no durable conversation history. Pilot event state and rate throttles are process-local. Before wider/production use, replace the memory state adapter with durable shared state, add centralized hard quotas and seat binding, verify genuine Microsoft signatures/service routing, and run tenant-specific permission tests. A configured/tested status must never be presented as proof of a working installed bot.

Official references: [Teams adapter](https://chat-sdk.dev/adapters/official/teams), [Microsoft custom app installation](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/deploy-and-publish/apps-upload), [Clerk organization private metadata](https://clerk.com/docs/guides/organizations/metadata).

## AI, data and limits

OpenAI Responses API: `store:false`, 900 output tokens, 45-second provider timeout, no automatic retries. Questions and enabled source excerpts are sent to OpenAI. `store:false` is not a promise of zero provider retention. Do not connect confidential company data until its owner approves the pilot and relevant vendor/data agreements. AI grounding reduces but does not eliminate hallucinations; show evidence, verify decisions and treat forecasts as assumptions until independently validated.

Web chat loads authoritative private history and uses revision-conditional saves. Conflicts do not overwrite another saved answer, but the provider may already have billed the conflicting request. Limits: eight questions/conversation, 2,000 characters/question and bounded history. Signed HttpOnly quota cookie (12/day) and six requests/minute/user/IP per instance are best effort; cookie clearing and multi-instance resets mean these are not hard account spending caps. Teams has no browser quota cookie. Add durable per-user/org limits and provider budget controls before broader rollout. No billing service or subscription enforcement is implemented.

Source read limits and shared PAT/Channel permissions do not implement enterprise per-user source authorization. No tenant credentials or real company datasets are bundled. The public setup guide is `/connections-guide.html`.

## Verification

`npm test` covers real Clerk SDK token verification, endpoint authorization, RLS-oriented scoping, fictional arithmetic, concurrency, encryption/AAD binding, secret redaction, URL constraints, provider HTTP contracts, explicit AI opt-in, Teams tenant/user/personal-scope checks, a real Teams SDK invalid-token rejection, and generated ZIP content. Provider tests use fictional fixtures and mocked transport, not real customer access. Local browser QA uses a separate unshipped mock server (`work/qa-preview.js`), never a production bypass.

Database SQL lives in `database/`. Existing migrations were applied through Supabase MCP. `pilot-rls-check.sql` contains rollback-only fixtures for cross-organization isolation, seat limits, private chats, member review restrictions and anonymous denial. No database schema changes are needed for these connection settings.

### Teams runtime compatibility

The current Microsoft SDK transitively uses jwks-rsa 4.1.0, whose CommonJS entry requires ESM-only jose 6. Vercel’s loader rejects that combination. A checked, version- and source-hash-pinned postinstall patch changes only the JOSE import inside its existing async key conversion helper. It retains current cryptography and native JWT verification. The patch refuses unknown source versions. Remove it when upstream ships a compatible loader. See [upstream issue](https://github.com/auth0/node-jwks-rsa/issues/533). Tests additionally exercise loading with require(ESM) disabled and RSA public-key conversion.
