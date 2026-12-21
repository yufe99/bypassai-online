import { waffoCheckout } from "../../_lib/pay.js";
export const onRequestPost = ({ request, env }) => waffoCheckout(request, env);
