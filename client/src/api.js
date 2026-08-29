const BASE = import.meta.env.VITE_API_URL || "/api";
export async function api(path, options = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) localStorage.removeItem("token");
    throw new Error(body.message || "Request failed");
  }
  return body;
}
