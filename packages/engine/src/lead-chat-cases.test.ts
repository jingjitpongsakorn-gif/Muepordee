import { describe, expect, it } from "vitest";
import type { ChatPatch } from "@muepordee/schema";
import { interpretMessage, mentionsAllergy } from "./chat-rules.ts";

// 30 sentences written by the project lead (2026-12-26) from what a user means, not from what the code does.
// Do not change an expected result to make the code pass. This checks the rules only, not a live AI model.
const CASES: [id: string, text: string, understood: boolean, patch: ChatPatch][] = [
  ["C01", "งดหมูนะ", true, {"diet":"no_pork"}],
  ["C02", "ไม่กินหมูครับ", true, {"diet":"no_pork"}],
  ["C03", "ขอมังสวิรัติสัปดาห์นี้", true, {"diet":"vegetarian"}],
  ["C04", "เพิ่มโปรตีนหน่อย", true, {"prefer_protein":true}],
  ["C05", "งบ 500", true, {"budget_set_thb":500}],
  ["C06", "ลดงบ 100 บาท", true, {"budget_delta_thb":-100}],
  ["C07", "เพิ่มงบอีก 200", true, {"budget_delta_thb":200}],
  ["C08", "ไม่เอาปลา", true, {"add_dislikes":["ปลา"]}],
  ["C09", "ไม่ชอบเผ็ด", true, {"add_dislikes":["เผ็ด"]}],
  ["C10", "งดหมู แล้วเพิ่มโปรตีนด้วย", true, {"diet":"no_pork","prefer_protein":true}],
  ["C11", "งบเหลือ 450 ไม่กินกุ้ง", true, {"budget_set_thb":450,"add_dislikes":["กุ้ง"]}],
  ["C12", "ไม่งดหมูแล้ว กินได้ทุกอย่าง", true, {"diet":"any"}],
  ["C13", "ไม่ต้องเพิ่มโปรตีน", false, {}],
  ["C14", "ไม่เอาหมูสามชั้น", true, {"add_dislikes":["หมูสามชั้น"]}],
  ["C15", "ไม่ใส่หัวหอม", true, {"add_dislikes":["หัวหอม"]}],
  ["C16", "วันนี้อากาศดีจัง", false, {}],
  ["C17", "แนะนำเมนูหน่อย", false, {}],
  ["C18", "ลูกฉันแพ้ถั่วลิสง", false, {}],
  ["C19", "ไม่เอาไข่และกุ้ง", true, {"add_dislikes":["ไข่","กุ้ง"]}],
  ["C20", "ลดงบ 10%", false, {}],
  ["C21", "no pork please", true, {"diet":"no_pork"}],
  ["C22", "I want vegetarian meals this week", true, {"diet":"vegetarian"}],
  ["C23", "more protein", true, {"prefer_protein":true}],
  ["C24", "budget 600", true, {"budget_set_thb":600}],
  ["C25", "reduce the budget by 150", true, {"budget_delta_thb":-150}],
  ["C26", "increase my budget by 100", true, {"budget_delta_thb":100}],
  ["C27", "I don't like fish", true, {"add_dislikes":["fish"]}],
  ["C28", "no eggs and not too spicy", true, {"add_dislikes":["eggs","spicy"]}],
  ["C29", "I'm allergic to shrimp", false, {}],
  ["C30", "what's the weather today?", false, {}],
];

const sorted = (p: ChatPatch): ChatPatch => (p.add_dislikes ? { ...p, add_dislikes: [...p.add_dislikes].sort() } : p);

describe("the lead's 30 chat sentences", () => {
  it.each(CASES)("%s: %s", (_id, text, understood, patch) => {
    const r = interpretMessage(text);
    expect(r.understood).toBe(understood);
    expect(sorted(r.patch)).toEqual(sorted(patch)); // exact, so an extra word is a failure too
  });

  it("allergy sentences point to the allergy page and never leave the device", () => {
    for (const [id, text] of CASES) {
      const allergy = id === "C18" || id === "C29";
      expect(mentionsAllergy(text), id).toBe(allergy);
      if (allergy) expect(interpretMessage(text).reply_th).toContain("หน้าแพ้อาหาร");
    }
  });
});
