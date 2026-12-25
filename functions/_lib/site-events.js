// First-party event sink for POST /api/_site/events.
//
// The measurement kit (components/SiteEvents.tsx) posts the single
// {name, path, props, sid} shape here on preview and production, and this
// helper is the only code that turns it into a row: one INSERT into
// shipsite_events in the site's own D1 (the Worker's DB binding).
//
// Boundaries kept on purpose:
// - add-only: no DELETE, no UPDATE, no 90-day cleanup (cleanup needs
//   explicit owner authorization and is never a side effect of an insert);
// - the site's own database only: never BILLING_DB, a preview database or
//   another site's database;
// - no site_settings reads, so the route keeps answering when settings,
//   API or database-adjacent config is unavailable;
// - no payload in logs, no payload echoed back.

// name: ^[a-z][a-z0-9_]{1,39}$ (the kit's names: page_view, task_start,
// task_complete, task_error, export, cta_click, tool_job, ...).
export const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;

// Only the Worker's own code writes these, straight into shipsite_events
// with an "evs_" id. A browser can send anything, and a payment the page
// reported is no payment, so the route refuses them and stores nothing.
export const SERVER_ONLY_EVENTS = new Set([
  "purchase",
  "refund",
  "paid_task",
  "checkout_started",
  "checkout_completed",
  "checkout_expired",
  "payment_failed",
]);

// The visit id the kit sends in session mode after consent: 16 lowercase hex.
const SID_RE = /^[0-9a-f]{16}$/;

// Binding names this Worker may use for its own events database. The
// repository binds "DB"; the others are accepted only if the Worker itself
// binds them. Nothing here reaches outside the site's env.
const D1_CANDIDATES = ["DB", "SITE_DB", "EVENTS_DB", "SHIPSITE_DB", "SITE_EVENTS", "EVENTS", "D1"];

const MAX_PATH = 512;
const MAX_PROPS = 2048;

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

export function methodNotAllowed() {
  return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
}

// The Worker's own D1 binding, whatever it is called in this repo.
export function siteDatabase(env) {
  if (!env) return null;
  for (const name of D1_CANDIDATES) {
    const db = env[name];
    if (db && typeof db.prepare === "function") return db;
  }
  return null;
}

// "evt_" + 16 lowercase hex characters.
export function newEventId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `evt_${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

// A site path only: no query string, no fragment, no full address.
export function normalizePath(raw) {
  if (typeof raw !== "string") return null;
  let p = raw.trim();
  if (!p.startsWith("/")) return null;
  const cut = p.search(/[?#]/);
  if (cut >= 0) p = p.slice(0, cut);
  if (!p) p = "/";
  return p.slice(0, MAX_PATH);
}

// Props are a small JSON object of short values. Anything else stores "{}".
export function serializeProps(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "{}";
  let out;
  try {
    out = JSON.stringify(raw);
  } catch {
    return "{}";
  }
  if (typeof out !== "string" || out.length > MAX_PROPS) return "{}";
  return out;
}

export function normalizeSid(raw) {
  return typeof raw === "string" && SID_RE.test(raw) ? raw : "";
}

// POST /api/_site/events -> 204 on a stored row, 400 on a body we refuse,
// 5xx (JSON) when the events database is not there or the insert fails.
export async function handleSiteEvents(request, env) {
  if (!request || request.method !== "POST") return methodNotAllowed();

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_body" }, 400);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!EVENT_NAME_RE.test(name)) return json({ error: "invalid_name" }, 400);
  if (SERVER_ONLY_EVENTS.has(name)) return json({ error: "server_only_event" }, 400);

  const path = normalizePath(body.path);
  if (!path) return json({ error: "invalid_path" }, 400);

  let props = {};
  if (body.props && typeof body.props === "object" && !Array.isArray(body.props)) {
    props = { ...body.props };
  }

  // The kit marks its own probe/QA traffic with a header too; keep that flag
  // in props so Shipsite never counts a check as a visitor.
  const headers = request.headers;
  const probed = Boolean(
    headers && (headers.get("x-shipsite-probe") || headers.get("x-shipsite-qa-visit")),
  );
  if (probed && props.probe === undefined) props.probe = 1;

  const db = siteDatabase(env);
  if (!db) return json({ error: "events_unavailable" }, 503);

  const id = newEventId();
  const occurredAt = new Date().toISOString();
  const propsJson = serializeProps(props);
  const sid = normalizeSid(body.sid);

  try {
    await db
      .prepare(
        "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(id, name, path, propsJson, occurredAt, sid)
      .run();
  } catch {
    return json({ error: "event_not_stored" }, 500);
  }

  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
