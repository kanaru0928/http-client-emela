import { createServer } from "node:http";
import { gzipSync } from "node:zlib";

const all = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
const empty = Buffer.alloc(0);
const gzip = gzipSync(Buffer.concat([all, all]));
const uploads = new Map([["/upload/all", all], ["/upload/png", png], ["/upload/empty", empty]]);

function reply(res, status, body = empty, headers = {}) {
  res.writeHead(status, { "Content-Length": body.length, ...headers });
  res.end(body);
}

function streamProbe() {
  const started = Promise.withResolvers();
  const closed = Promise.withResolvers();
  return async (res, event) => {
    if (!event) {
      res.on("close", () => closed.resolve(!res.writableEnded));
      res.write(all.subarray(0, 2));
      started.resolve(true);
      // A client waiting for EOF must fail instead of hanging the suite.
      res.setTimeout(5000, () => res.end());
      return;
    }
    const signal = event === "started" ? started : closed;
    const timeout = AbortSignal.timeout(3000);
    const ok = await Promise.race([
      signal.promise,
      new Promise(resolve => timeout.addEventListener("abort", () => resolve(false))),
    ]);
    reply(res, ok ? 200 : 504);
  };
}

export function fixtureServer() {
  const forbidden = new Map();
  const pending = streamProbe();
  const overflow = streamProbe();

  return createServer(async (req, res) => {
    const path = req.url;
    if (path.startsWith("/forbidden/")) {
      forbidden.set(path, (forbidden.get(path) ?? 0) + 1);
      return reply(res, 400);
    }
    if (path.startsWith("/forbidden-count/")) {
      const count = forbidden.get(path.replace("/forbidden-count/", "/forbidden/")) ?? 0;
      return reply(res, 200, Buffer.from(String(count)));
    }
    if (uploads.has(path)) {
      const expected = uploads.get(path);
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const valid = req.method === "POST" && body.equals(expected)
        && (expected !== png || req.headers["content-type"] === "image/png");
      return reply(res, valid ? 200 : 400, expected);
    }

    switch (path) {
      case "/text": return reply(res, 200, Buffer.from("hello"));
      case "/all": return reply(res, 200, all);
      case "/text-type": return reply(res, 200, all, { "Content-Type": "text/plain" });
      case "/png": return reply(res, 200, png, { "Content-Type": "image/png" });
      case "/empty": return reply(res, 200);
      case "/gzip": return reply(res, 200, gzip, { "Content-Encoding": "gzip" });
      case "/chunked":
        res.write(all.subarray(0, 127));
        return res.end(all.subarray(127));
      case "/status/204":
        res.writeHead(204);
        return res.end();
      case "/status/205": return reply(res, 205);
      case "/status/304":
        res.writeHead(304, { "Content-Length": all.length });
        return res.end();
      case "/status/302":
        res.setHeader("Location", "/all");
        // fall through
      case "/status/404":
      case "/status/503":
        return reply(res, Number(path.slice(8)), all, { "Set-Cookie": ["a=1", "b=2"] });
      case "/truncated":
        res.writeHead(200, { "Content-Length": all.length });
        return res.write(all.subarray(0, 128), () => res.destroy());
      case "/pending": return pending(res);
      case "/pending/started": return pending(res, "started");
      case "/pending/closed": return pending(res, "closed");
      case "/overflow": return overflow(res);
      case "/overflow/closed": return overflow(res, "closed");
      default: return reply(res, 404);
    }
  });
}
