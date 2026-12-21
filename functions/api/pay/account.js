import { accountView } from "../../_lib/pay.js";
export const onRequestGet = ({ request, env }) => accountView(request, env);
