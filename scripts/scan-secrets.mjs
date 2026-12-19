// Poor man's secret scan: fails if tracked files match common key/token patterns.
import { execFileSync } from "node:child_process";

const patterns = [
  "AIza[0-9A-Za-z_-]{20,}",
  "gh[pousr]_[A-Za-z0-9]{20,}",
  "sk-[A-Za-z0-9]{20,}",
  "-----BEGIN [A-Z ]*PRIVATE KEY-----",
  "(api[_-]?key|secret|token)[\"']?\\s*[:=]\\s*[\"'][A-Za-z0-9_\\-]{16,}[\"']",
];

let found = false;
for (const p of patterns) {
  try {
    const out = execFileSync("git", ["grep", "-nEi", "-e", p, "--", ".", ":!package-lock.json", ":!scripts/scan-secrets.mjs"], { encoding: "utf8" });
    if (out.trim()) {
      found = true;
      console.error(`Possible secret for pattern ${p}:\n${out}`);
    }
  } catch (e) {
    if (e.status !== 1) throw e; // status 1 = no match
  }
}
const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n");
for (const f of tracked) {
  if (/(^|\/)(\.env(\..*)?|\.dev\.vars)$/.test(f) && !f.endsWith(".example")) {
    found = true;
    console.error(`Secret-like file is tracked: ${f}`);
  }
}
if (found) process.exit(1);
console.log("scan-secrets: clean");
