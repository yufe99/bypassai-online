# DraftLens — Google login + Waffo payments

Login: legacy worker bypass-ai-api (Google OAuth, JWT in localStorage
`dl_session`); Pages verifies identity via that worker's
`/auth/me?token=`. Entitlement in KV `SUBSCRIPTIONS`
(`user:<email>`, `words:<email>:YYYY-MM`, `waffo:*`).
Code: `functions/_lib/pay.js`; endpoints `/api/pay/status|account|reconcile`,
`/api/waffo/checkout|webhook|admin-setup`, `/api/words/consume`.
Polish (`functions/api/polish.js`) enforces Pro limits server-side.

Offer (home/pricing/terms/privacy/refund aligned): Free 5 checks
(<=500w) + 5 polishes (<=300w)/month, all tones. Pro Monthly
$12.99/mo = 30,000 words/month check+polish, check <=5,000w,
polish <=2,000w/doc. Pro Yearly $99/yr best value = 60,000
words/month. Planned features marked Planned, not in paid service.
Auto-renew; cancel hello@bypassai.online subject "Cancel Pro" >=24h
before renewal; 14-day refund unused. Reviewer waffotester@gmail.com
auto Pro Yearly.

State 2026-12-21: code deployed (Pages bypass-ai 3fb9f6e9),
/api/pay/status environment=test, ready=false, keysBound=false.
Pricing buttons are checkout buttons (mailto removed); until setup
completes they show "Paid checkout is being finalised".

Remaining (browser, secrets page-to-page paste only):
1. pancake.waffo.ai create store DraftLens (personal/individual,
   domain bypassai.online, contact hello@bypassai.online). Note
   STO_ id; delist any forced placeholder product.
2. Copy test private key -> paste into Cloudflare Pages bypass-ai
   secret WAFFO_TEST_PRIVATE_KEY (Alexander Ctrl+V only), redeploy.
3. Signed in as yufe99@gmail.com open
   https://bypassai.online/pricing/?admin_setup=1&storeId=STO_xxx
   (creates monthly $12.99 / yearly $99 test products + webhook
   https://bypassai.online/api/waffo/webhook, 10 events).
   Verify /api/pay/status ready=true, test_mode=true.
4. Owner test checkout monthly (test card), return shows Pro active;
   avatar panel Plan: Pro Monthly + words x/30,000; polish >300w and
   check >500w work and count words. Fallback /api/pay/reconcile.
5. Audit submission only after Alexander confirms precheck checklist.
   After approval: WAFFO_PRIVATE_KEY (prod) + WAFFO_STORE_ID,
   WAFFO_ENVIRONMENT="prod" in wrangler.toml, redeploy, admin-setup
   again, remove "being finalised" copy, verify ready mode=live.
   Test-granted Pro does not carry into prod.
