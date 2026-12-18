// One helper for every request to the backend.
// Pass a FormData as the body to upload a file.
function headers(json) {
  const token = localStorage.getItem("token");
  return { ...(json && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) };
}

async function fail(res) {
  const data = await res.json().catch(() => ({}));
  const error = new Error(data.message || "Cannot reach the server");
  error.status = res.status;
  return error;
}

export async function api(path, method = "GET", body) {
  const isForm = body instanceof FormData;
  const res = await fetch("/api" + path, {
    method,
    headers: headers(!isForm),
    body: isForm ? body : body && JSON.stringify(body),
  });
  if (!res.ok) throw await fail(res);
  return res.json().catch(() => ({}));
}

// Download a protected file (the login token must travel with the request)
export async function download(path, filename) {
  const res = await fetch("/api" + path, { headers: headers(false) });
  if (!res.ok) throw await fail(res);
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
