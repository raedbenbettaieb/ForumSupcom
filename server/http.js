// Small helpers for JSON responses and request bodies (Web-standard Request/Response).
export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

export const fail = (status, message, extra = {}, headers = {}) => json({ error: message, ...extra }, status, headers);

// Reads the body as JSON, giving up as soon as it is larger than maxBytes (so a huge
// upload is never held in memory).
export async function readJson(request, maxBytes = 8_000) {
  const tooLarge = () => Object.assign(new Error("Request too large."), { status: 413 });
  if (Number(request.headers.get("content-length") || 0) > maxBytes) throw tooLarge();
  let text = "";
  if (request.body) {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { reader.cancel().catch(() => {}); throw tooLarge(); }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  }
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw Object.assign(new Error("Invalid JSON."), { status: 400 });
  }
}
