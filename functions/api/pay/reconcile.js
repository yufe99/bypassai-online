import { waffoReconcile } from "../../_lib/pay.js";
export const onRequestPost = ({ request, env }) => waffoReconcile(request, env);
export const onRequestGet = ({ request, env }) => waffoReconcile(request, env);
