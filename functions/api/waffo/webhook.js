import { waffoWebhook } from "../../_lib/pay.js";
export const onRequestPost = ({ request, env }) => waffoWebhook(request, env);
