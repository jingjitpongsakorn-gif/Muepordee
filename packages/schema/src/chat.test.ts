import { describe, expect, it } from "vitest";
import { isEmptyPatch, parseChatPatch } from "./chat.ts";

describe("parseChatPatch", () => {
  it("accepts every allowed field", () => {
    const r = parseChatPatch({ add_dislikes: ["กุ้ง", " mushroom "], diet: "no_pork", prefer_protein: true, budget_delta_thb: -100 });
    expect(r).toEqual({
      ok: true,
      patch: { add_dislikes: ["กุ้ง", "mushroom"], diet: "no_pork", prefer_protein: true, budget_delta_thb: -100 },
    });
  });

  it("accepts an empty object as an empty patch", () => {
    const r = parseChatPatch({});
    expect(r.ok && isEmptyPatch(r.patch)).toBe(true);
  });

  it("rejects fields that are not on the allowlist, allergies included", () => {
    for (const bad of [{ allergies: ["egg"] }, { constraints: {} }, { budget_thb: 5 }, { diet: "any", extra: 1 }]) {
      const r = parseChatPatch(bad);
      expect(r.ok).toBe(false);
    }
  });

  it("rejects things that are not objects", () => {
    for (const bad of [null, undefined, "no pork", 5, [], [{ diet: "any" }]]) {
      expect(parseChatPatch(bad).ok).toBe(false);
    }
  });

  it("checks types and ranges", () => {
    const bad = [
      { diet: "keto" },
      { diet: 3 },
      { prefer_protein: "yes" },
      { budget_delta_thb: "100" },
      { budget_delta_thb: Number.NaN },
      { budget_delta_thb: 1_000_000 },
      { add_dislikes: "กุ้ง" },
      { add_dislikes: [1] },
      { add_dislikes: [""] },
      { add_dislikes: ["x".repeat(31)] },
      { add_dislikes: ["a", "b", "c", "d", "e", "f"] },
    ];
    for (const b of bad) expect(parseChatPatch(b).ok, JSON.stringify(b)).toBe(false);
  });

  it("drops duplicates and zero changes", () => {
    const r = parseChatPatch({ add_dislikes: ["กุ้ง", "กุ้ง"], budget_delta_thb: 0.2 });
    expect(r).toEqual({ ok: true, patch: { add_dislikes: ["กุ้ง"] } });
  });

  it("rounds the budget change to whole baht", () => {
    expect(parseChatPatch({ budget_delta_thb: -99.6 })).toEqual({ ok: true, patch: { budget_delta_thb: -100 } });
  });
});
