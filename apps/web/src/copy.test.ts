import { describe, expect, it } from "vitest";
import { COPY } from "./copy.ts";

describe("copy deck", () => {
  it("has the same keys in Thai and English", () => {
    expect(Object.keys(COPY.en).sort()).toEqual(Object.keys(COPY.th).sort());
  });
  it("has no empty strings", () => {
    for (const lang of ["th", "en"] as const) {
      for (const [k, v] of Object.entries(COPY[lang])) {
        if (typeof v === "string") expect(v.trim().length, `${lang}.${k}`).toBeGreaterThan(0);
      }
    }
  });
  it("keeps the allergy and price wording from the deck", () => {
    expect(COPY.th.allergyLabelWarn).toBe("อ่านฉลากสินค้าจริงเสมอ");
    expect(COPY.th.approxPrice).toContain("ราคาประมาณ");
    expect(COPY.th.privacy).toContain("อยู่ในเครื่องคุณเท่านั้น");
  });
});

describe("who wrote the recipes", () => {
  it("says in both languages that most of them were drafted with AI", () => {
    expect(COPY.th.disclaimerRecipe).toContain("ร่างด้วย AI");
    expect(COPY.en.disclaimerRecipe).toContain("drafted with AI");
  });
});
