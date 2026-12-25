import { auth, logout } from "../Firebase/config";

async function send(path, method, body, forceRefresh) {
  const token = await auth.currentUser?.getIdToken(forceRefresh);
  return fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
}

// Resolves with the response data, or throws an Error carrying the server's message.
export async function apiRequest(path, { method = "GET", body } = {}) {
  let response = await send(path, method, body, false);
  if (response.status === 401) {
    response = await send(path, method, body, true);
    if (response.status === 401) await logout();
  }

  const isJson = (response.headers.get("content-type") || "").includes("json");
  const data = isJson ? await response.json() : await response.text();
  if (!response.ok) {
    const message =
      typeof data === "string"
        ? data
        : data.missing
        ? `Unknown teams: ${data.missing.join(", ")}`
        : data.message;
    throw new Error(message || `Request failed (${response.status})`);
  }
  return data;
}
