import { extname, resolve, sep } from "node:path";

/**
 * Map a request URL to a file inside `root`, or return null.
 *
 * Request paths are untrusted: `/../.env.local` must not climb out of dist/.
 * Decode first, resolve against the root, then require the result to still be
 * inside it. Routes without an extension fall back to index.html (SPA routing).
 */
export function resolveStaticPath(root, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url ?? "/", "http://localhost").pathname);
  } catch {
    return null; // malformed percent-encoding
  }
  if (pathname.includes("\0")) return null;

  const base = resolve(root);
  const relative = pathname === "/" || !extname(pathname) ? "index.html" : pathname;
  const file = resolve(base, `.${relative.startsWith("/") ? "" : "/"}${relative}`);
  return file.startsWith(base + sep) ? file : null;
}
