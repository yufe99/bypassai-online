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

State 2026-12-23: PRODUCTION LIVE. Waffo audit approved 2026-12-23
01:45; WAFFO_PRIVATE_KEY pasted by Alexander; wrangler.toml
WAFFO_ENVIRONMENT=prod, WAFFO_STORE_ID=STO_1Ixn6RbE1JXUxu6jczDF15
(test store id var kept for rollback); deployed ecee20a4.bypass-ai.
admin-setup (x-admin-token, ADMIN_SETUP_TOKEN secret rotated
2026-12-23, value not recorded) created prod products monthly
PROD_40YTNcggQbsqXS5uR0dHrC $12.99, yearly
PROD_0iEsdii3fhHHDuldAmJ8gv $99 (publish 400 = created published);
webhook https://bypassai.online/api/waffo/webhook registered,
10 events, testMode=false. /api/pay/status ready=true,
environment=prod, mode=live, keysBound=true. Stale "being
finalised" checkout copy removed; live pages swept clean.
No real payment made; production checkout session not created
(checkout requires signed-in owner identity).
Test checkout 2026-12-22 (sandbox monthly, Pro to 2027-01-22)
does not carry into prod; do not resubmit.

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
