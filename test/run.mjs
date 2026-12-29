import { spawn } from "node:child_process";
import { once } from "node:events";
import { fixtureServer } from "./server.mjs";

const server = fixtureServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");

try {
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const args of [["test"], ["run", "examples/consumer"]]) {
    const child = spawn("emela", args, {
      cwd: new URL("../", import.meta.url),
      env: { ...process.env, TEST_ORIGIN: origin },
      stdio: "inherit",
    });
    const [code] = await once(child, "exit");
    if (code !== 0) {
      process.exitCode = code ?? 1;
      break;
    }
  }
} finally {
  server.close();
  server.closeAllConnections();
}
