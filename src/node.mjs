// Emela supplies the waiting fiber's AbortSignal as the last argument.
export async function send(method, url, headers, body, maxResponse, signal) {
  let request;
  try {
    const target = new URL(url);
    if (target.protocol !== "http:" && target.protocol !== "https:") {
      return { kind: "invalid", message: "Expected an HTTP or HTTPS URL" };
    }
    request = new Request(target, {
      method,
      headers,
      body: method === "GET" || method === "HEAD" ? undefined : body,
      redirect: "manual",
      signal,
    });
  } catch (error) {
    return { kind: "invalid", message: error.message };
  }

  try {
    const response = await fetch(request);
    const chunks = [];
    let size = 0;
    // fetch decodes gzip before yielding chunks. Returning early cancels the stream.
    if (response.body) {
      for await (const chunk of response.body) {
        size += chunk.byteLength;
        if (size > maxResponse) return { kind: "overflow" };
        chunks.push(chunk);
      }
    }
    return {
      kind: "response",
      status: response.status,
      headers: Array.from(response.headers),
      body: Buffer.concat(chunks, size),
    };
  } catch (error) {
    const code = error.cause?.code;
    const invalid = code === "UND_ERR_INVALID_ARG" || code === "UND_ERR_REQ_CONTENT_LENGTH_MISMATCH";
    return { kind: invalid ? "invalid" : "failed", message: error.cause?.message ?? error.message };
  }
}

export const kind = result => result.kind;
export const message = result => result.message;
export const status = result => result.status;
export const body = result => result.body;
export const headerCount = result => result.headers.length;
export const headerName = (result, index) => result.headers[index][0];
export const headerValue = (result, index) => result.headers[index][1];
