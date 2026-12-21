import { wordsConsume } from "../../_lib/pay.js";
export const onRequestPost = ({ request, env }) => wordsConsume(request, env);
