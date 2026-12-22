import { describe, expect, it } from "vitest";
import { ChatSchemaError, parseChatResponse, parseConstraintsPatch } from "./chat.ts";

describe("parseConstraintsPatch", () => {
  it("accepts a valid patch", () => {
    expect(parseConstraintsPatch({ excludeIngredients: ["หมู"], budgetDelta: -50, boost: ["protein"] })).toEqual({
      excludeIngredients: ["หมู"],
      budgetDelta: -50,
      boost: ["protein"],
    });
  });
  it("accepts an empty patch", () => {
    expect(parseConstraintsPatch({})).toEqual({});
  });
  it("rejects unknown fields (allowlist only)", () => {
    expect(() => parseConstraintsPatch({ evil: "drop x" })).toThrow(ChatSchemaError);
  });
  it("rejects a non-finite budget delta", () => {
    expect(() => parseConstraintsPatch({ budgetDelta: Number.NaN })).toThrow(ChatSchemaError);
  });
  it("rejects non-string array entries", () => {
    expect(() => parseConstraintsPatch({ excludeIngredients: [1] })).toThrow(ChatSchemaError);
  });
});

describe("parseChatResponse", () => {
  it("accepts ok:true with a patch and reply", () => {
    expect(parseChatResponse({ ok: true, patch: {}, reply: "ดี" })).toEqual({ ok: true, patch: {}, reply: "ดี" });
  });
  it("accepts ok:false with a reply", () => {
    expect(parseChatResponse({ ok: false, reply: "ไม่เข้าใจ" })).toEqual({ ok: false, reply: "ไม่เข้าใจ" });
  });
  it("rejects ok:true without a patch", () => {
    expect(() => parseChatResponse({ ok: true, reply: "ดี" })).toThrow(ChatSchemaError);
  });
  it("rejects a missing reply", () => {
    expect(() => parseChatResponse({ ok: false })).toThrow(ChatSchemaError);
  });
});
