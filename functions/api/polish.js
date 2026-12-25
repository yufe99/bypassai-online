// DraftLens polish API — SenseNova (日日新), OpenAI-compatible.
// Secret: SENSENOVA_API_KEY (Cloudflare Pages secret, set per-variable only).
// Free limit aligned with pricing page: 5 polishes / month, up to 300 words.
// Pro (token in body/Authorization, entitlement in _lib/pay.js):
// up to 2,000 words per polish, counted against the 30k/60k monthly
// word allowance. Quota is counted only after a successful polish;
// failures never deduct.
import { identity, entitlement, consumeWords, PLANS } from "../_lib/pay.js";
const FREE_LIMIT = 5;
const MAX_WORDS = 300;
const TONES = {
  standard: "Natural: plain, clear, conversational academic English. Keep the author's voice.",
  natural: "Natural: plain, clear, conversational academic English. Keep the author's voice.",
  academic: "Formal: precise, measured, formal academic register. No contractions.",
  formal: "Formal: precise, measured, formal academic register. No contractions.",
  creative: "Expressive: vivid and varied sentence rhythm, concrete verbs, still clear and honest.",
  expressive: "Expressive: vivid and varied sentence rhythm, concrete verbs, still clear and honest.",
};

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders },
  });
}
function monthKey() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function cookieCount(request) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp(`dl_polish_${monthKey().replace("-", "")}=(\\d+)`));
  return m ? parseInt(m[1], 10) : 0;
}
async function readCount(env, request, kvKey) {
  if (env.SUBSCRIPTIONS) {
    const v = await env.SUBSCRIPTIONS.get(kvKey);
    return v ? parseInt(v, 10) || 0 : 0;
  }
  return cookieCount(request);
}
async function writeCount(env, kvKey, count) {
  const headers = {};
  if (env.SUBSCRIPTIONS) {
    await env.SUBSCRIPTIONS.put(kvKey, String(count), { expirationTtl: 60 * 60 * 24 * 40 });
  } else {
    headers["Set-Cookie"] =
      `dl_polish_${monthKey().replace("-", "")}=${count}; Path=/; Max-Age=${60 * 60 * 24 * 40}; SameSite=Lax; Secure`;
  }
  return headers;
}
// Citations / numbers that must survive revision verbatim.
function protectedTokens(text) {
  const toks = new Set();
  for (const m of text.matchAll(/\[[^\]]{1,80}\]|\([^)]*\d{4}[^)]*\)/g)) toks.add(m[0]);
  for (const m of text.matchAll(/\b\d+(?:[.,]\d+)?%?\b/g)) toks.add(m[0]);
  return [...toks];
}

export async function onRequestGet({ env }) {
  return json({
    service: "draftlens-polish",
    configured: Boolean(env.SENSENOVA_API_KEY),
    model: env.SENSENOVA_MODEL || "sensenova-6.8-flash-lite",
    freeLimitPerMonth: FREE_LIMIT,
    maxWords: MAX_WORDS,
    proMaxWords: PLANS.monthly.maxPolishWords,
    proWordsPerMonth: { monthly: PLANS.monthly.wordsPerMonth, yearly: PLANS.yearly.wordsPerMonth },
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.SENSENOVA_API_KEY) {
    return json({ error: "Polish service is being finalised. Please try again shortly.", code: "not_configured" }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const text = String(body.text || "").trim();
  const mode = String(body.mode || "standard").toLowerCase();
  const tone = TONES[mode] || TONES.standard;
  const words = text ? text.split(/\s+/).length : 0;
  if (words < 10) return json({ error: "Paste a paragraph to polish." }, 400);

  // Pro entitlement (signed-in token) raises per-document limit and
  // counts words against the monthly allowance instead of the free cap.
  const id = await identity(request, body);
  const ent = id ? await entitlement(env, id.email) : null;
  const isPro = ent?.plan === "pro";
  const maxWords = isPro ? PLANS[ent.tier].maxPolishWords : MAX_WORDS;
  if (words > maxWords) {
    return json({ error: isPro
      ? `Polish covers up to ${maxWords} words per document on your plan. Split longer drafts.`
      : `Free polish covers up to ${MAX_WORDS} words. Pro raises the limit.`, code: "too_long" }, 413);
  }
  if (isPro && ent.wordsUsed + words > ent.wordsAllowance) {
    return json({ error: "Monthly word allowance reached. It resets next month; Pro Yearly doubles it.",
      code: "word_allowance_reached", words_used: ent.wordsUsed, words_allowance: ent.wordsAllowance }, 402);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const kvKey = `polish:${monthKey()}:${await sha256Hex(ip)}`;
  const used = isPro ? 0 : await readCount(env, request, kvKey);
  if (!isPro && used >= FREE_LIMIT) {
    return json({ error: "Free monthly polishes used up. See Pro for a larger allowance.", code: "limit", remaining: 0 }, 429);
  }

  const base = (env.SENSENOVA_BASE_URL || "https://token.sensenova.cn/v1").replace(/\/$/, "");
  const model = env.SENSENOVA_MODEL || "sensenova-6.8-flash-lite";
  const protect = protectedTokens(text);
  const system =
    "You are a careful writing editor. Revise the user's draft for clarity and voice only. " +
    "Preserve the meaning, every citation, number, date, proper name, and technical term exactly as written. " +
    "Do not add new claims, examples, or sources. Do not remove citations. " +
    `Tone — ${tone} ` +
    "Return only the revised text, with the same paragraph breaks. No preamble, no explanation, no quotation marks around the result.";
  const user = protect.length
    ? `Keep these exactly as written: ${protect.join(" | ")}\n\nDraft:\n${text}`
    : `Draft:\n${text}`;

  // One automatic retry for transient upstream failures (network error,
  // 429/5xx, empty result) and for a revision that dropped a protected
  // citation/number. Quota is still counted only after a final success.
  let data = null, result = null, attempts = 0, protectionFailed = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    attempts++;
    protectionFailed = false;
    try {
      const upstream = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.SENSENOVA_API_KEY}` },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          temperature: 0.6,
          max_tokens: Math.min(4000, Math.max(1200, words * 2)),
        }),
      });
      data = await upstream.json().catch(() => null);
      result = data?.choices?.[0]?.message?.content?.trim() || null;
      if (upstream.ok && result) {
        // Citation/number protection: never hand back a corrupted revision.
        const missing = protect.filter((t) => !result.includes(t));
        if (!missing.length) break;
        protectionFailed = true;
        result = null;
      } else if (!upstream.ok && upstream.status !== 429 && upstream.status < 500) {
        break; // non-transient upstream error: retrying will not help
      }
    } catch {
      result = null; // network error: retry once
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 700));
  }
  if (!result) {
    return protectionFailed
      ? json({ error: "The revision dropped a citation or number, so we discarded it. Please try again.", code: "protection", attempts }, 502)
      : json({ error: "Polish service unavailable. Please try again shortly.", code: "upstream", attempts }, 502);
  }

  let headers = {}, proUsage = null;
  if (isPro) {
    const r = await consumeWords(env, id.email, words);
    proUsage = { words_used: r.wordsUsed, words_allowance: r.wordsAllowance };
  } else {
    headers = await writeCount(env, kvKey, used + 1);
  }
  const u = data.usage || {};
  return json({
    result,
    tone: mode,
    model,
    attempts,
    plan: isPro ? "pro" : "free",
    ...(proUsage || {}),
    usage: {
      prompt_tokens: u.prompt_tokens ?? null,
      completion_tokens: u.completion_tokens ?? null,
      total_tokens: u.total_tokens ?? null,
    },
    remaining: isPro ? null : Math.max(0, FREE_LIMIT - used - 1),
  }, 200, headers);
}
