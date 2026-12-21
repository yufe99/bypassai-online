import { payStatus } from "../../_lib/pay.js";
export const onRequestGet = ({ env }) => payStatus(env);
