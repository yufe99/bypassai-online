// POST /api/_site/events — the measurement kit's single beacon route.
//
// The kit posts {name, path, props, sid} (sendBeacon or keepalive fetch) to
// the site's own origin on preview and production. This Pages Function keeps
// the route thin: all validation, id generation and the single INSERT into
// shipsite_events live in functions/_lib/site-events.js.
//
// Any other method answers 405 (never 404), so a probe of the route always
// tells whether it exists.
import { handleSiteEvents, methodNotAllowed } from "../../_lib/site-events.js";

export function onRequestPost(context) {
  return handleSiteEvents(context.request, context.env);
}

export function onRequest(context) {
  if (context && context.request && context.request.method === "POST") {
    return handleSiteEvents(context.request, context.env);
  }
  return methodNotAllowed();
}
