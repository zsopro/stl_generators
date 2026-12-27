import { clearSession, credentialsConfigured, issueSession, readSession, secureHeaders, verifyCredentials } from "./_auth.js";

const json = (res, status, body) => res.status(status).json(body);
export default async function handler(req, res) {
  secureHeaders(res);
  if (req.method === "GET") {
    const session = readSession(req);
    return session ? json(res, 200, { authenticated: true, username: session.username, expiresAt: session.expiresAt }) :
      json(res, 401, { authenticated: false });
  }
  if (req.method === "DELETE") {
    clearSession(res);
    return json(res, 200, { authenticated: false });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return json(res, 405, { error: "Method not allowed." });
  }
  if (!credentialsConfigured()) return json(res, 503, { error: "Admin authentication is not configured on the server." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const username = typeof body.username === "string" ? body.username.slice(0, 160) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 1024) : "";
  if (!username || !password || !verifyCredentials(username, password)) {
    await new Promise(resolve => setTimeout(resolve, 350));
    return json(res, 401, { error: "Hibás felhasználónév vagy jelszó." });
  }
  issueSession(res, username);
  return json(res, 200, { authenticated: true, username, expiresIn: 8 * 60 * 60 });
}
