import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const root = new URL("../../../", import.meta.url);
const run = (...args: string[]) =>
  spawnSync(process.execPath, ["scripts/plan-cli.ts", ...args], { cwd: root, encoding: "utf8" });

describe("plan CLI (npm run plan)", () => {
  it("prints a menu and a shopping list, labels prices as SAMPLE and as estimates", () => {
    const r = run("--budget", "3000", "--people", "1", "--days", "3");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("SAMPLE");
    expect(r.stdout).toContain("วันที่ 1");
    expect(r.stdout).toContain("รายการซื้อของ");
    expect(r.stdout).toContain("ราคาประมาณ");
  });

  it("exits 2 and prints the shortfall when the budget is too low", () => {
    const r = run("--budget", "10", "--people", "2", "--days", "7");
    expect(r.status).toBe(2);
    expect(r.stdout).toContain("งบไม่พอ");
  });

  it("refuses an allergy it cannot resolve instead of guessing", () => {
    const r = run("--allergy", "peanut");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("ไม่เดา");
  });

  it("adds sample frozen meals when asked", () => {
    const r = run("--budget", "3000", "--days", "3", "--ready", "--style", "easy");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("อุ่นตามฉลาก");
    expect(r.stdout).toContain("(ตัวอย่าง)");
  });

  it("same seed prints the same plan", () => {
    const a = run("--budget", "3000", "--days", "3", "--seed", "5");
    const b = run("--budget", "3000", "--days", "3", "--seed", "5");
    expect(b.stdout).toBe(a.stdout);
  });
});
