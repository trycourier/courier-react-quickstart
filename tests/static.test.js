import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { join, resolve } from "node:path";
import { resolveStaticPath } from "../static.js";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");

test("serves files inside dist and falls back to index.html", () => {
  assert.equal(resolveStaticPath(dist, "/"), join(dist, "index.html"));
  assert.equal(resolveStaticPath(dist, "/inbox"), join(dist, "index.html"));
  assert.equal(resolveStaticPath(dist, "/assets/app.js?v=1"), join(dist, "assets", "app.js"));
});

test("never resolves outside dist", () => {
  for (const url of [
    "/../server.js",
    "/../.env",
    "/../.env.local",
    "/..%2fserver.js",
    "/%2e%2e/%2e%2e/etc/passwd.txt",
    "/assets/..%2f..%2fpackage.json",
    "/..%5cserver.js",
    "/%00.js",
    "/%E0%A4%A.js",
  ]) {
    const path = resolveStaticPath(dist, url);
    assert.ok(path === null || path.startsWith(dist + "/"), `${url} -> ${path}`);
  }
});

// Raw request so the client does not normalize the path first, like curl --path-as-is.
function get(port, path) {
  return new Promise((ok, fail) => {
    request({ host: "localhost", port, path, method: "GET" }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => ok({ status: res.statusCode, body }));
    }).on("error", fail).end();
  });
}

test("the running server does not leak files above dist", async (t) => {
  const port = 39000 + Math.floor(Math.random() * 1000);
  const server = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), COURIER_API_KEY: "" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => server.kill());
  await new Promise((ok) => server.stdout.once("data", ok));

  for (const path of ["/../server.js", "/../package.json", "/../.env.example", "/..%2fserver.js"]) {
    const { body } = await get(port, path);
    assert.ok(!body.includes("createServer") && !body.includes('"dependencies"') && !body.includes("COURIER_API_KEY="), path);
  }
});
