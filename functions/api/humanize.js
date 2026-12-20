// Legacy alias: /api/humanize -> same handler as /api/polish.
// Kept so any old client keeps working; new code calls /api/polish.
export { onRequestGet, onRequestPost } from "./polish.js";
