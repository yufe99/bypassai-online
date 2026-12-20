# DraftLens (bypassai.online)

Draft pre-check + clarity polish. Static site built by build.py into site/, deployed to Cloudflare Pages project bypass-ai.
Live: https://bypassai.online

## Polish API (SenseNova / 日日新)

- Endpoint: `POST /api/polish` (Pages Function, `functions/api/polish.js`); legacy alias `POST /api/humanize`.
- Upstream: OpenAI-compatible `https://token.sensenova.cn/v1`, model `sensenova-6.8-flash-lite`
  (override with `SENSENOVA_BASE_URL` / `SENSENOVA_MODEL` plain vars if needed).
- Secret: `SENSENOVA_API_KEY` — set as a single Pages secret
  (`wrangler pages secret put SENSENOVA_API_KEY --project-name bypass-ai`),
  never via whole-config PATCH, never in code/chat/repo.
- Free limit aligned with pricing: 5 polishes/month, ≤300 words, counted in KV
  (`SUBSCRIPTIONS`, keys `polish:YYYY-MM:<ip-hash>`) only after success; failures don't deduct.
- Health check: `GET /api/polish` returns `{configured, model, freeLimitPerMonth, maxWords}`.
- Deploy from repo root so `functions/` and `wrangler.toml` are picked up:
  `cf_deploy_one.py bypass-ai site`
