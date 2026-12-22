import { describe, expect, it } from "vitest";
import { parseChatMessage } from "./chat.ts";

describe("parseChatMessage (deterministic fallback)", () => {
  it("maps 'งดหมู' to a pork exclusion", () => {
    expect(parseChatMessage("งดหมู", "th")).toEqual({ ok: true, patch: { excludeIngredients: ["หมู"] }, reply: "ปรับให้แล้ว" });
  });
  it("maps English 'no pork' to a pork exclusion", () => {
    const r = parseChatMessage("no pork please", "en");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.excludeIngredients).toEqual(["หมู"]);
  });
  it("maps 'เพิ่มโปรตีน' to a protein boost", () => {
    const r = parseChatMessage("เพิ่มโปรตีน", "th");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.boost).toEqual(["protein"]);
  });
  it("maps 'ลด 100 บาท' to a negative budget delta", () => {
    const r = parseChatMessage("ลด 100 บาท", "th");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.patch.budgetDelta).toBe(-100);
  });
  it("combines several commands into one patch", () => {
    const r = parseChatMessage("งดหมู เพิ่มโปรตีน ลด 100 บาท", "th");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.patch.excludeIngredients).toEqual(["หมู"]);
      expect(r.patch.boost).toEqual(["protein"]);
      expect(r.patch.budgetDelta).toBe(-100);
    }
  });
  it("returns not-understood for unknown text", () => {
    const r = parseChatMessage("อะไรก็ได้", "th");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reply).toContain("ไม่เข้าใจ");
  });
  it("does not treat a bare food word as a command (fail safe)", () => {
    expect(parseChatMessage("กุ้ง", "th").ok).toBe(false);
    expect(parseChatMessage("pork", "en").ok).toBe(false);
  });
});
