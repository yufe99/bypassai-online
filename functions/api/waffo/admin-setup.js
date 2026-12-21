import { waffoAdminSetup } from "../../_lib/pay.js";
export const onRequestGet = ({ request, env }) => waffoAdminSetup(request, env);
export const onRequestPost = ({ request, env }) => waffoAdminSetup(request, env);
