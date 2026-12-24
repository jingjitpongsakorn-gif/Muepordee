// Run after the build. Fails when the installed app would miss a file without internet,
// or when a phone could not install it. Usage: node scripts/check-pwa.mjs [dist folder]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dist = process.argv[2] ?? "apps/web/dist";
const read = (f) => readFileSync(join(dist, f), "utf8");
const problems = [];

const sw = read("sw.js");
const saved = new Set([...sw.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1]));
const needSaved = (url, from) => {
  const file = url.replace(/^\//, "").replace(/[?#].*$/, "");
  if (!existsSync(join(dist, file))) problems.push(`${from} points to ${file}, which is not in the build`);
  else if (!saved.has(file)) problems.push(`${from} needs ${file}, but it is not saved for offline use`);
};

if (!saved.has("index.html")) problems.push("index.html is not saved for offline use");
if (!/NavigationRoute/.test(sw)) problems.push("the service worker does not answer page loads while offline");

const html = read("index.html");
for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (/^https?:/.test(url)) problems.push(`index.html loads ${url} from another site`);
  else if (!/^\/?(manifest\.webmanifest|registerSW\.js)$/.test(url)) needSaved(url, "index.html");
}
for (const css of readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".css"))) {
  // Old .woff copies are only for browsers without woff2, and those have no service worker.
  for (const [, url] of read(join("assets", css)).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (/^https?:/.test(url)) problems.push(`${css} loads ${url} from another site`);
    else if (!url.startsWith("data:") && !url.endsWith(".woff")) needSaved(url.startsWith("/") ? url : `assets/${url.replace(/^\.\//, "")}`, css);
  }
}

/** Width and height from the PNG header. */
const pngSize = (file) => {
  const b = readFileSync(join(dist, file));
  return b.toString("latin1", 1, 4) === "PNG" ? `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` : "not a PNG";
};
const manifest = JSON.parse(read("manifest.webmanifest"));
for (const key of ["id", "name", "short_name", "start_url", "scope", "display", "theme_color", "background_color"]) {
  if (!manifest[key]) problems.push(`the manifest has no ${key}`);
}
for (const icon of manifest.icons ?? []) {
  needSaved(icon.src, "the manifest");
  const file = icon.src.replace(/^\//, "");
  if (icon.type === "image/png" && existsSync(join(dist, file)) && pngSize(file) !== icon.sizes) {
    problems.push(`${file} is ${pngSize(file)}, the manifest says ${icon.sizes}`);
  }
}
const has = (sizes, purpose) => (manifest.icons ?? []).some((i) => i.type === "image/png" && i.sizes === sizes && i.purpose === purpose);
if (!has("192x192", "any") || !has("512x512", "any")) problems.push("the manifest needs 192 and 512 PNG icons to be installable");
if (!has("512x512", "maskable")) problems.push("the manifest needs a maskable 512 PNG icon");
if (!/rel="apple-touch-icon"/.test(html)) problems.push("iPhones need an apple-touch-icon in index.html");

if (problems.length) {
  console.error(`Offline and install check failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`Offline and install check passed: ${saved.size} files saved for offline use, ${manifest.icons.length} icons.`);
