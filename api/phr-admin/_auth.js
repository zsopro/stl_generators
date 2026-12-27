import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "phr_admin_session";
const MAX_AGE_SECONDS = 8 * 60 * 60;
const isProd = process.env.NODE_ENV === "production";
const secret = () => process.env.PHR_ADMIN_SESSION_SECRET || "";
function equalText(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && timingSafeEqual(left, right);
}
function sign(value) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}
function cookieValue(req) {
  const header = req.headers?.cookie || "";
  const item = header.split(";").map(x => x.trim()).find(x => x.startsWith(COOKIE + "="));
  return item ? decodeURIComponent(item.slice(COOKIE.length + 1)) : "";
}
export function clearSession(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/api/phr-admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}
export function issueSession(res, username) {
  const payload = Buffer.from(JSON.stringify({ sub: username, exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS })).toString("base64url");
  const token = payload + "." + sign(payload);
  res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(token)}; Path=/api/phr-admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE_SECONDS}`);
}
export function readSession(req) {
  if (!secret()) return null;
  const token = cookieValue(req);
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = sign(payload);
  if (!equalText(signature, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.sub || !Number.isFinite(data.exp) || data.exp <= Date.now() / 1000) return null;
    return { username: data.sub, expiresAt: data.exp };
  } catch { return null; }
}
export function credentialsConfigured() {
  return Boolean(secret() && process.env.PHR_ADMIN_USERNAME && process.env.PHR_ADMIN_PASSWORD);
}
export function verifyCredentials(username, password) {
  return credentialsConfigured() &&
    equalText(username, process.env.PHR_ADMIN_USERNAME) &&
    equalText(password, process.env.PHR_ADMIN_PASSWORD);
}
export function secureHeaders(res) {
  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("Vary", "Cookie");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
}
