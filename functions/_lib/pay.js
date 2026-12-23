// DraftLens (bypassai.online) payments + entitlement — Pages Functions.
// Identity lives in the legacy auth worker (bypass-ai-api): the browser
// holds its JWT (dl_session) and we verify it by calling that worker's
// /auth/me?token= — no shared secret needed on Pages.
// Entitlement + word usage live in the SUBSCRIPTIONS KV:
//   user:<email>          plan/pro_until/waffo_plan/pro_source/...
//   words:<email>:YYYY-MM words used this month (check + polish)
//   waffo:setup-test|setup-live, waffo:order:<id>, waffo:dedup:<...>
// Plans: Free 5 checks (<=500w) + 5 polishes (<=300w)/month;
// Pro Monthly $12.99 = 30,000 words/month; Pro Yearly $99 (best value)
// = 60,000 words/month. Longer documents on Pro (check <=5,000w,
// polish <=2,000w per document). Auto-renew, cancel by email
// hello@bypassai.online subject "Cancel Pro" >=24h before renewal,
// 14-day refund on unused plans. Reviewer waffotester@gmail.com
// auto-gets Pro Yearly for store review.
// Waffo dual mode via WAFFO_ENVIRONMENT=test|prod (default test):
// test checkout/webhook credit ONLY the owner, source=test, and a
// test-granted Pro reads as Free once WAFFO_ENVIRONMENT=prod.

export const SITE_ORIGIN = "https://bypassai.online";
export const AUTH_API = "https://bypass-ai-api.yufe99.workers.dev";
const WAFFO_SUCCESS_URL = `${SITE_ORIGIN}/pricing/?waffo_success=1`;
const WAFFO_WEBHOOK_URL = `${SITE_ORIGIN}/api/waffo/webhook`;
const WAFFO_OWNER = "yufe99@gmail.com";
const REVIEWER = "waffotester@gmail.com";

export const PLANS = {
  free:    { wordsPerMonth: null,  maxCheckWords: 500,  maxPolishWords: 300 },
  monthly: { wordsPerMonth: 30000, maxCheckWords: 5000, maxPolishWords: 2000 },
  yearly:  { wordsPerMonth: 60000, maxCheckWords: 5000, maxPolishWords: 2000 },
};
const WAFFO_PRODUCTS = {
  monthly: { name: "DraftLens Pro — monthly", amount: "12.99", billingPeriod: "monthly", days: 31 },
  yearly:  { name: "DraftLens Pro — yearly",  amount: "99.00", billingPeriod: "yearly",  days: 366 },
};

export function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders },
  });
}
const kvBound = (env) => Boolean(env.SUBSCRIPTIONS);
const userKey = (email) => `user:${email.toLowerCase()}`;
export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);
const wordsKey = (email) => `words:${email.toLowerCase()}:${monthKey()}`;

async function kvJson(env, key) {
  if (!kvBound(env)) return null;
  const raw = await env.SUBSCRIPTIONS.get(key);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
async function kvPut(env, key, value, opts) {
  await env.SUBSCRIPTIONS.put(key, JSON.stringify(value), opts);
}

// --- Identity (legacy auth worker) -------------------------------------------
export function tokenFrom(request, body) {
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7);
  if (body && typeof body.token === "string" && body.token) return body.token;
  return new URL(request.url).searchParams.get("token") || null;
}
export async function identity(request, body) {
  const token = tokenFrom(request, body);
  if (!token) return null;
  try {
    const r = await fetch(`${AUTH_API}/auth/me?token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(10000) });
    const d = await r.json().catch(() => null);
    if (!d?.authenticated || !d.user?.email) return null;
    return { email: String(d.user.email).toLowerCase(), name: d.user.name || null, picture: d.user.picture || null };
  } catch { return null; }
}

// --- Entitlement --------------------------------------------------------------
function planOf(user, env) {
  if (user?.plan !== "pro") return "free";
  const testGranted = user.pro_source === "test" || user.pro_environment === "test";
  if (testGranted && String(env.WAFFO_ENVIRONMENT || "test").trim().toLowerCase() === "prod") return "free";
  if (!user.pro_until || user.pro_until > Date.now()) return "pro";
  return "free";
}
function tierOf(user, env) {
  if (planOf(user, env) !== "pro") return "free";
  return (user.waffo_plan === "yearly" || user.billing_period === "yearly") ? "yearly" : "monthly";
}
async function loadUser(env, email) {
  return (await kvJson(env, userKey(email))) ?? { email: email.toLowerCase(), plan: "free" };
}
export async function entitlement(env, email) {
  let user = await loadUser(env, email);
  if (email === REVIEWER && planOf(user, env) !== "pro" && kvBound(env)) {
    user = { ...user, plan: "pro", pro_until: Date.now() + 366 * 24 * 3600 * 1000,
      waffo_plan: "yearly", billing_period: "yearly", pro_source: "reviewer", pro_environment: "prod",
      created_at: user.created_at || new Date().toISOString(), updated_at: new Date().toISOString() };
    await kvPut(env, userKey(email), user);
  }
  const plan = planOf(user, env), tier = tierOf(user, env);
  const wordsUsed = kvBound(env) ? Number(await env.SUBSCRIPTIONS.get(wordsKey(email))) || 0 : 0;
  return { user, plan, tier, wordsUsed,
    wordsAllowance: PLANS[tier].wordsPerMonth,
    maxCheckWords: PLANS[tier].maxCheckWords,
    maxPolishWords: PLANS[tier].maxPolishWords,
    proUntil: plan === "pro" ? (user.pro_until ?? null) : null };
}
// Count words against the monthly allowance (Pro only). Returns
// {ok} or {ok:false, ...} when the allowance would be exceeded.
export async function consumeWords(env, email, words) {
  const ent = await entitlement(env, email);
  if (ent.plan !== "pro") return { ok: false, error: "pro_required", ...ent };
  if (ent.wordsUsed + words > ent.wordsAllowance) {
    return { ok: false, error: "word_allowance_reached", ...ent };
  }
  const next = ent.wordsUsed + words;
  await env.SUBSCRIPTIONS.put(wordsKey(email), String(next), { expirationTtl: 60 * 60 * 24 * 40 });
  return { ok: true, ...ent, wordsUsed: next };
}

export async function accountView(request, env) {
  const id = await identity(request);
  if (!id) return json({ signedIn: false, error: "no_session" }, 401);
  const ent = await entitlement(env, id.email);
  return json({
    signedIn: true, email: id.email, name: id.name,
    plan: ent.plan, tier: ent.tier,
    plan_name: ent.plan === "pro" ? (ent.tier === "yearly" ? "Pro Yearly" : "Pro Monthly") : "Free",
    pro_until: ent.proUntil,
    pro_until_iso: ent.proUntil ? new Date(ent.proUntil).toISOString() : null,
    words_used: ent.wordsUsed, words_allowance: ent.wordsAllowance,
    max_check_words: ent.maxCheckWords, max_polish_words: ent.maxPolishWords,
    environment: waffoMode(env).environment,
  });
}

// Pre-check word consumption (check runs client-side; Pro usage is
// still counted server-side before the client renders).
export async function wordsConsume(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body = {}; try { body = await request.json(); } catch { /* validated */ }
  const id = await identity(request, body);
  if (!id) return json({ error: "auth_required" }, 401);
  const words = Math.floor(Number(body.words));
  if (!Number.isFinite(words) || words < 1 || words > PLANS.yearly.maxCheckWords) return json({ error: "bad_words" }, 400);
  const ent = await entitlement(env, id.email);
  if (words > ent.maxCheckWords) {
    return json({ error: "document_too_long", plan: ent.plan, tier: ent.tier, max_check_words: ent.maxCheckWords,
      hint: `Checks cover up to ${ent.maxCheckWords} words on your plan.` }, 413);
  }
  if (ent.plan !== "pro") return json({ ok: true, plan: "free", tier: "free", counted: false });
  const r = await consumeWords(env, id.email, words);
  if (!r.ok) return json({ error: r.error, plan: r.plan, tier: r.tier,
    words_used: r.wordsUsed, words_allowance: r.wordsAllowance,
    hint: "Monthly word allowance reached. It resets next month; Pro Yearly doubles it." }, 402);
  return json({ ok: true, plan: r.plan, tier: r.tier, counted: true,
    words_used: r.wordsUsed, words_allowance: r.wordsAllowance });
}

// --- Waffo --------------------------------------------------------------------
function waffoMode(env) {
  const test = String(env.WAFFO_ENVIRONMENT || "test").trim().toLowerCase() !== "prod";
  return {
    test, environment: test ? "test" : "prod",
    privateKey: test ? env.WAFFO_TEST_PRIVATE_KEY : env.WAFFO_PRIVATE_KEY,
    privateKeyName: test ? "WAFFO_TEST_PRIVATE_KEY" : "WAFFO_PRIVATE_KEY",
    storeId: test ? env.WAFFO_TEST_STORE_ID : env.WAFFO_STORE_ID,
    storeIdName: test ? "WAFFO_TEST_STORE_ID" : "WAFFO_STORE_ID",
    setupKey: test ? "waffo:setup-test" : "waffo:setup-live",
  };
}
const WAFFO_WEBHOOK_EVENTS = ["order.completed", "subscription.activated", "subscription.payment_succeeded", "subscription.renewed", "subscription.recovered", "subscription.plan_changed", "subscription.canceling", "subscription.canceled", "subscription.past_due", "refund.succeeded"];
const waffoConfigured = (env) => Boolean(env.WAFFO_MERCHANT_ID && String(waffoMode(env).privateKey || "").trim());
async function readWaffoSetup(env) { try { return await kvJson(env, waffoMode(env).setupKey); } catch { return null; } }
async function waffoReady(env) {
  if (!waffoConfigured(env) || !kvBound(env)) return null;
  const setup = await readWaffoSetup(env);
  return setup?.ready && setup.products?.monthly && setup.products?.yearly ? setup : null;
}
// Waffo's currentPeriodEnd is not trustworthy as an expiry (monthly
// TEST reported +13 months, 2026-12-13): cap monthly +31d, yearly +366d.
function cappedProUntil(planKey, periodEnd, user, creditEnv, extend) {
  const now = Date.now();
  const testGranted = user?.pro_source === "test" || user?.pro_environment === "test";
  const existing = testGranted && creditEnv === "prod" ? 0 : (user?.pro_until || 0);
  const base = extend ? Math.max(now, existing) : now;
  const cap = base + WAFFO_PRODUCTS[planKey].days * 24 * 3600 * 1000;
  const candidate = Number.isFinite(periodEnd) && periodEnd > now ? periodEnd : cap;
  return Math.min(Math.max(candidate, Math.min(existing, cap)), cap);
}
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function waffoKeyBytes(raw) {
  const s = String(raw || "").replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(s); return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
async function waffoPost(env, path, bodyObj) {
  const bodyStr = JSON.stringify(bodyObj);
  const ts = Math.floor(Date.now() / 1000).toString();
  const hash = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bodyStr))).replace(/-/g, "+").replace(/_/g, "/");
  const hashB64 = hash + "=".repeat((4 - (hash.length % 4)) % 4);
  const key = await crypto.subtle.importKey("pkcs8", waffoKeyBytes(waffoMode(env).privateKey), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`POST\n${path}\n${ts}\n${hashB64}`));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
  const res = await fetch(`https://api.waffo.ai${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Merchant-Id": env.WAFFO_MERCHANT_ID, "X-Timestamp": ts, "X-Signature": sigB64 },
    body: bodyStr, signal: AbortSignal.timeout(20000),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const unwrap = (e) => (e && typeof e === "object" ? (e.data && typeof e.data === "object" ? e.data : e) : null);

export async function waffoAdminSetup(request, env) {
  // Auth: signed-in owner OR x-admin-token=ADMIN_SETUP_TOKEN secret.
  const adminToken = request.headers.get("x-admin-token") || "";
  if (!(env.ADMIN_SETUP_TOKEN && adminToken && adminToken === env.ADMIN_SETUP_TOKEN)) {
    const id = await identity(request);
    if (!id) return json({ error: "not_signed_in" }, 401);
    if (id.email !== WAFFO_OWNER) return json({ error: "forbidden" }, 403);
  }
  if (!kvBound(env)) return json({ error: "kv_not_bound" }, 503);
  const mode = waffoMode(env);
  if (!waffoConfigured(env)) return json({ ok: false, error: "waffo_not_configured", environment: mode.environment, hint: `Set ${mode.privateKeyName} secret (${mode.environment} key) on the Pages project bypass-ai first.` }, 503);
  const url = new URL(request.url);
  const existing = (await readWaffoSetup(env)) || {};
  const storeId = url.searchParams.get("storeId") || mode.storeId || existing.store_id || null;
  if (!storeId) return json({ ok: false, error: "store_id_required", environment: mode.environment, hint: `Set ${mode.storeIdName} var, or open /pricing/?admin_setup=1&storeId=STO_xxx signed in as owner.` }, 503);
  const products = { ...(existing.products || {}) };
  const createdNow = [];
  for (const [planKey, plan] of Object.entries(WAFFO_PRODUCTS)) {
    if (products[planKey]) continue;
    const created = await waffoPost(env, "/v1/actions/subscription-product/create-product", {
      storeId, name: mode.test ? `${plan.name} (test)` : plan.name, billingPeriod: plan.billingPeriod,
      prices: { USD: { amount: plan.amount, taxCategory: "saas" } },
      successUrl: WAFFO_SUCCESS_URL,
    });
    const d = unwrap(created.data); const product = (d && (d.product || d)) || {};
    if (created.status >= 300 || !product.id) return json({ ok: false, step: `create_${planKey}`, http_status: created.status, response: created.data }, 502);
    const pub = await waffoPost(env, "/v1/actions/subscription-product/publish-product", { id: product.id });
    if (pub.status >= 300) products[planKey + "_publish_warning"] = pub.status;
    products[planKey] = product.id; createdNow.push(planKey);
  }
  let webhookRegistered = Boolean(existing.webhook_registered && existing.store_id === storeId && existing.webhook_events_v === 2);
  if (!webhookRegistered) {
    const hook = await waffoPost(env, "/v1/actions/store/add-webhook", {
      storeId, channel: "http", url: WAFFO_WEBHOOK_URL,
      events: WAFFO_WEBHOOK_EVENTS, testMode: mode.test,
    });
    if (hook.status >= 300) return json({ ok: false, step: "add_webhook", http_status: hook.status, response: hook.data }, 502);
    webhookRegistered = true;
  }
  const setup = {
    store_id: storeId, products, ready: Boolean(products.monthly && products.yearly),
    webhook_url: WAFFO_WEBHOOK_URL, webhook_registered: webhookRegistered, webhook_events_v: 2, webhook_events: WAFFO_WEBHOOK_EVENTS,
    environment: mode.environment, test_mode: mode.test, at: new Date().toISOString(),
  };
  await kvPut(env, mode.setupKey, setup);
  return json({ ok: true, environment: mode.environment, test_mode: mode.test, created_now: createdNow, setup });
}

export async function waffoCheckout(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body = {}; try { body = await request.json(); } catch { /* default */ }
  const id = await identity(request, body);
  if (!id) return json({ error: "auth_required", sign_in: `${AUTH_API}/auth/google/login` }, 401);
  const alias = { pro: "monthly", "pro-annual": "yearly", annual: "yearly" };
  const planKey = alias[body.plan] || body.plan || "monthly";
  if (!WAFFO_PRODUCTS[planKey]) return json({ error: "unknown_plan" }, 400);
  const mode = waffoMode(env);
  if (mode.test && id.email !== WAFFO_OWNER) return json({ error: "test_mode_owner_only", environment: "test" }, 403);
  const setup = await waffoReady(env);
  if (!setup) return json({ error: "store_not_ready", environment: mode.environment }, 503);
  const orderId = `ord_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
  const order = {
    id: orderId, email: id.email, plan: planKey,
    amount: WAFFO_PRODUCTS[planKey].amount, status: "pending", created_at: new Date().toISOString(),
    environment: mode.environment, test_mode: mode.test, source: mode.test ? "test" : "waffo",
  };
  await kvPut(env, `waffo:order:${orderId}`, order);
  const sess = await waffoPost(env, "/v1/actions/checkout/create-session", {
    productId: setup.products[planKey], currency: "USD", buyerEmail: order.email,
    orderMerchantExternalId: orderId, metadata: { plan: planKey, email: order.email, environment: mode.environment },
  });
  const d = unwrap(sess.data);
  const checkoutUrl = d && (d.checkoutUrl || (d.session && d.session.checkoutUrl));
  if (sess.status >= 300 || !checkoutUrl) return json({ error: "checkout_failed", http_status: sess.status, response: sess.data }, 502);
  order.waffo_session_id = d.sessionId || null;
  await kvPut(env, `waffo:order:${orderId}`, order);
  return json({ checkout_url: checkoutUrl, order_id: orderId, plan: planKey, environment: mode.environment, test_mode: mode.test });
}

// Waffo platform public keys (from official SDK; test then production).
const WAFFO_WEBHOOK_KEYS = [
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxnmRY6yMMA3lVqmAU6ZGb1sjL/+r/z6E+ZjkXaDAKiqOhk9rpazni0bNsGXwmftTPk9jy2wn+j6JHODD/WH/SCnSfvKkLIjy4Hk7BuCgB174C0ydan7J+KgXLkOwgCAxxB68t2tezldwo74ZpXgnF49opzMvQ9prEwIAWOE+kV9iK6gx/AckSMtHIHpUesoPDkldpmFHlB2qpf1vsFTZ5kD6DmGl+2GIVK01aChy2lk8pLv0yUMu18v44sLkO5M44TkGPJD9qG09wrvVG2wpOTVCn1n5pP8P+HRLcgzbUB3OlZVfdFurn6EZwtyL4ZD9kdkQ4EZE/9inKcp3c1h4xwIDAQAB",
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAz+xApdTIb4ua+DgZKQ54iBsD82ybyhGCLRETONW4Jgbb3A8DUM1LqBk6r/CmTOCHqLalTQHNigvP3R5zkDNXiRJz6gA4MJ/+8K0+mnEE2RISQzN+Qu65TNd6svb+INm/kMaftY4uIXr6y6kchtTJdwnQhcKdAL2v7h7IFnkVelQsKxDdb2PqX8xX/qwd01iXvMcpCCaXovUwZsxH2QN5ZKBTseJivbhUeyJCco4fdUyxOMHe2ybCVhyvim2uxAl1nkvL5L8RCWMCAV55LLo09OhmLahz/DYNu13YLVP6dvIT09ZFBYU6Owj1NxdinTynlJCFS9VYwBgmftosSE1UdwIDAQAB",
];
async function verifyWaffoWebhook(raw, header) {
  if (!header) return null;
  let t = "", v1 = "";
  for (const pair of header.split(",")) {
    const i = pair.indexOf("="); if (i < 0) continue;
    const k = pair.slice(0, i).trim(), v = pair.slice(i + 1).trim();
    if (k === "t") t = v; else if (k === "v1") v1 = v;
  }
  if (!t || !v1) return null;
  const ts = Number(t);
  if (!Number.isNaN(ts) && Math.abs(Date.now() - ts) > 5 * 60 * 1000) return null;
  let sig; try { sig = waffoKeyBytes(v1); } catch { return null; }
  for (let i = 0; i < WAFFO_WEBHOOK_KEYS.length; i++) {
    try {
      const key = await crypto.subtle.importKey("spki", waffoKeyBytes(WAFFO_WEBHOOK_KEYS[i]), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, new TextEncoder().encode(`${t}.${raw}`))) return i === 0 ? "test" : "prod";
    } catch { /* next key */ }
  }
  return null;
}

export async function waffoWebhook(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const raw = await request.text();
  const hookEnv = await verifyWaffoWebhook(raw, request.headers.get("X-Waffo-Signature"));
  if (!hookEnv) return new Response("invalid signature", { status: 401 });
  if (!kvBound(env)) return json({ error: "kv_not_bound" }, 503);
  let evt; try { evt = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const type = evt.eventType || request.headers.get("X-Waffo-Event") || evt.type || "";
  const done = (result, extra = {}) => json({ received: true, result, ...extra });
  if (!["order.completed", "subscription.activated", "subscription.payment_succeeded", "subscription.renewed", "subscription.recovered", "subscription.plan_changed", "refund.succeeded"].includes(type)) return done("ignored_type", { ignored: type });
  const d = (evt.data && typeof evt.data === "object") ? evt.data : {};
  const externalId = d.orderMerchantExternalId || d.merchantExternalId || (d.order && d.order.merchantExternalId) || evt.orderMerchantExternalId || null;
  const eventId = evt.id || d.orderId || externalId;
  if (eventId) {
    const dedupKey = `waffo:dedup:${hookEnv}-${eventId}`;
    if (await kvJson(env, dedupKey).catch(() => null)) return done("duplicate");
    await kvPut(env, dedupKey, { at: new Date().toISOString(), type });
  }
  let order = externalId ? await kvJson(env, `waffo:order:${externalId}`).catch(() => null) : null;
  if (order?.status === "credited" && !["subscription.renewed", "subscription.recovered"].includes(type)) return done("already_credited");
  const meta = d.orderMetadata || d.metadata || {};
  const email = (order?.email || d.buyerEmail || meta.email || "").toLowerCase();
  const planKey = order?.plan || meta.plan || (String(d.amount || d.chargedAmount || "").startsWith("99") ? "yearly" : "monthly");
  if (!email || !WAFFO_PRODUCTS[planKey]) return done("no_buyer_or_plan", { warning: "no_buyer_or_plan" });
  if (hookEnv === "test" && email !== WAFFO_OWNER) return done("ignored_test_non_owner", { environment: "test" });
  const user = await loadUser(env, email);
  if (!user.created_at) user.created_at = new Date().toISOString();
  if (hookEnv === "test" && user.pro_environment === "prod" && user.plan === "pro") return done("ignored_test_over_prod", { environment: "test" });
  if (type === "refund.succeeded") {
    if (planOf(user, env) === "pro") { user.plan = "free"; user.pro_until = Date.now(); }
    user.updated_at = new Date().toISOString();
    await kvPut(env, userKey(email), user);
    if (order) { order.status = "refunded"; order.refunded_at = new Date().toISOString(); await kvPut(env, `waffo:order:${order.id}`, order); }
    return done("refunded", { plan: planKey, environment: hookEnv });
  }
  const periodEnd = Date.parse(d.currentPeriodEnd || d.current_period_end || (d.subscription && d.subscription.currentPeriodEnd) || "");
  user.plan = "pro";
  user.pro_until = cappedProUntil(planKey, periodEnd, user, hookEnv, ["subscription.renewed", "subscription.recovered"].includes(type));
  user.waffo_plan = planKey;
  user.billing_period = planKey;
  user.pro_source = hookEnv === "test" ? "test" : "waffo";
  user.pro_environment = hookEnv;
  user.updated_at = new Date().toISOString();
  await kvPut(env, userKey(email), user);
  if (order) {
    order.status = "credited"; order.credited_at = new Date().toISOString();
    await kvPut(env, `waffo:order:${order.id}`, order);
  }
  return done("credited", { plan: planKey, pro_until: user.pro_until, environment: hookEnv, source: user.pro_source });
}

export async function waffoReconcile(request, env) {
  let body = {}; try { body = await request.json(); } catch { /* GET ok */ }
  const id = await identity(request, body);
  if (!id) return json({ error: "auth_required" }, 401);
  const mode = waffoMode(env);
  if (mode.test && id.email !== WAFFO_OWNER) return json({ error: "test_mode_owner_only" }, 403);
  const setup = await waffoReady(env);
  if (!setup) return json({ ok: false, error: "store_not_ready", environment: mode.environment }, 503);
  const query = `query ($storeId: String!) { subscriptionOrders(storeId: $storeId) { id buyerEmail status billingPeriod currentPeriodStart currentPeriodEnd testMode createdAt subscriptionProduct { id name } } }`;
  const res = await waffoPost(env, "/v1/graphql", { query, variables: { storeId: setup.store_id } });
  const orders = res.data?.data?.subscriptionOrders || res.data?.subscriptionOrders || [];
  if (res.status >= 300 || !Array.isArray(orders)) return json({ ok: false, error: "waffo_query_failed", http_status: res.status, response: res.data }, 502);
  const productIds = new Set([setup.products.monthly, setup.products.yearly]);
  const mine = orders.filter((o) => String(o.buyerEmail || "").toLowerCase() === id.email && productIds.has(o.subscriptionProduct?.id) && Boolean(o.testMode) === mode.test);
  const paid = mine.filter((o) => !["canceled", "cancelled", "pending", "incomplete", "failed", "expired"].includes(String(o.status || "").toLowerCase()));
  if (!paid.length) return json({ ok: true, upgraded: false, found: mine.length, environment: mode.environment });
  paid.sort((a, b) => Date.parse(b.currentPeriodEnd || b.createdAt || 0) - Date.parse(a.currentPeriodEnd || a.createdAt || 0));
  const best = paid[0];
  const planKey = best.subscriptionProduct?.id === setup.products.yearly || String(best.billingPeriod).toLowerCase().includes("year") ? "yearly" : "monthly";
  const user = await loadUser(env, id.email);
  if (!user.created_at) user.created_at = new Date().toISOString();
  if (mode.test && user.pro_environment === "prod" && user.plan === "pro") return json({ ok: true, upgraded: false, reason: "prod_record_kept", environment: mode.environment });
  const periodEnd = Date.parse(best.currentPeriodEnd || "");
  user.plan = "pro";
  user.pro_until = cappedProUntil(planKey, periodEnd, user, mode.environment, false);
  user.waffo_plan = planKey; user.billing_period = planKey; user.waffo_subscription_id = best.id;
  user.pro_source = mode.test ? "test" : "waffo"; user.pro_environment = mode.environment;
  user.updated_at = new Date().toISOString();
  await kvPut(env, userKey(id.email), user);
  return json({ ok: true, upgraded: true, plan: "pro", waffo_plan: planKey, pro_until: user.pro_until, environment: mode.environment, status: best.status });
}

export async function payStatus(env) {
  const mode = waffoMode(env);
  const setup = await waffoReady(env);
  return json({
    keysBound: waffoConfigured(env),
    ready: Boolean(setup),
    environment: mode.environment,
    test_mode: mode.test,
    mode: setup ? (mode.test ? "test" : "live") : "setup",
    provider: "waffo",
    products: setup
      ? Object.entries(WAFFO_PRODUCTS).map(([plan, p]) => ({ plan, name: p.name, amount: p.amount, currency: "USD", billingPeriod: p.billingPeriod, words_per_month: PLANS[plan].wordsPerMonth }))
      : [],
    plans: { free: PLANS.free, monthly: PLANS.monthly, yearly: PLANS.yearly },
  });
}
