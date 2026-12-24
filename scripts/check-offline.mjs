// Runs the real service worker from the build with the internet cut off, and checks that the whole app still opens.
// Node plays the browser here: it installs sw.js, then answers every request with "no internet".
// Usage: node scripts/check-offline.mjs [dist folder]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const dist = process.argv[2] ?? "apps/web/dist";
const ORIGIN = "https://muepordee.test";
let online = true;
let missed = 0;

const abs = (r) => new URL(typeof r === "string" ? r : r.url, ORIGIN).href;
async function network(r) {
  if (!online) {
    missed++;
    throw new TypeError("no internet");
  }
  const path = decodeURIComponent(new URL(abs(r)).pathname);
  const file = join(dist, path === "/" ? "index.html" : path);
  return existsSync(file) ? new Response(readFileSync(file), { status: 200 }) : new Response("", { status: 404 });
}

class FakeCache {
  items = new Map();
  async match(r) {
    return this.items.get(abs(r))?.clone();
  }
  async put(r, res) {
    this.items.set(abs(r), res.clone());
  }
  async keys() {
    return [...this.items.keys()].map((u) => new Request(u));
  }
  async delete(r) {
    return this.items.delete(abs(r));
  }
}
const stores = new Map();
const caches = {
  open: async (name) => stores.get(name) ?? (stores.set(name, new FakeCache()), stores.get(name)),
  keys: async () => [...stores.keys()],
  delete: async (name) => stores.delete(name),
  has: async (name) => stores.has(name),
  match: async (r, o) => (o?.cacheName ? stores.get(o.cacheName)?.match(r) : (await Promise.all([...stores.values()].map((c) => c.match(r)))).find(Boolean)),
};

class ExtendableEvent extends Event {
  waiting = [];
  waitUntil(p) {
    this.waiting.push(p);
  }
}
class FetchEvent extends ExtendableEvent {
  constructor(request) {
    super("fetch");
    this.request = request;
  }
  respondWith(p) {
    this.answer = Promise.resolve(p);
  }
}

/** In a browser a request may use a short address ("index.html"). Node needs the full one. */
class SiteRequest extends Request {
  constructor(input, init) {
    super(typeof input === "string" ? new URL(input, `${ORIGIN}/`) : input, init);
  }
}

const listeners = new Map();
const sandbox = {
  console: { log() {}, debug() {}, warn() {}, error: console.error, groupCollapsed() {}, groupEnd() {} },
  URL, Request: SiteRequest, Response, Headers, Event, ExtendableEvent, FetchEvent, setTimeout, clearTimeout, performance, caches,
  fetch: network,
  location: new URL("/sw.js", ORIGIN),
  registration: { scope: `${ORIGIN}/` },
  clients: { claim: async () => undefined },
  skipWaiting: async () => undefined,
  addEventListener: (type, fn) => listeners.set(type, [...(listeners.get(type) ?? []), fn]),
};
sandbox.self = sandbox;
vm.createContext(sandbox);
const runFile = (name) => vm.runInContext(readFileSync(join(dist, name), "utf8"), sandbox, { filename: name });
sandbox.importScripts = (...urls) => urls.forEach((u) => runFile(new URL(u, `${ORIGIN}/sw.js`).pathname.slice(1)));

async function fire(event) {
  for (const fn of listeners.get(event.type) ?? []) fn(event);
  for (let i = 0; i < event.waiting.length; i++) await event.waiting[i];
  return event;
}
async function ask(path, mode) {
  const request = new Request(new URL(path, ORIGIN));
  // Node cannot build a "navigate" request, so the page load is marked by hand.
  if (mode) Object.defineProperty(request, "mode", { value: mode });
  const event = new FetchEvent(request);
  for (const fn of listeners.get("fetch") ?? []) fn(event);
  if (!event.answer) return null;
  return event.answer.catch(() => null);
}

runFile("sw.js");
await new Promise((r) => setTimeout(r, 50)); // sw.js loads its library before it adds the listeners
await fire(new ExtendableEvent("install"));
await fire(new ExtendableEvent("activate"));
online = false;

const problems = [];
const html = readFileSync(join(dist, "index.html"), "utf8");
for (const [path, why] of [["/", "opening the app"], ["/?from=home", "opening it from the home screen"], ["/any/page", "an old link"]]) {
  const res = await ask(path, "navigate");
  if (!res?.ok || (await res.text()) !== html) problems.push(`${why} (${path}) does not show the app without internet`);
}
const files = readdirSync(join(dist, "assets")).filter((f) => !f.endsWith(".woff")).map((f) => `/assets/${f}`);
const extra = readdirSync(dist).filter((f) => /\.(png|svg|webmanifest)$/.test(f)).map((f) => `/${f}`);
for (const path of [...files, ...extra, "/registerSW.js"]) {
  const res = await ask(path);
  const same = res?.ok && Buffer.from(await res.arrayBuffer()).equals(readFileSync(join(dist, path)));
  if (!same) problems.push(`${path} is not available without internet`);
}
if (await ask("/not-in-the-build.js")) problems.push("a file that was never saved got an answer, so this check proves nothing");

if (problems.length) {
  console.error(`Offline run failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`Offline run passed: the app page and ${files.length + extra.length + 1} files open with no internet (${missed} network calls).`);
