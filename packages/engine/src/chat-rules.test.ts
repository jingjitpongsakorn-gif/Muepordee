import { describe, expect, it } from "vitest";
import { parseChatPatch, type ChatPatch } from "@muepordee/schema";
import { describePatch, interpretMessage } from "./chat-rules.ts";

// [message, expected patch]. Our own test sentences, Thai and English.
const CASES: [string, ChatPatch][] = [
  // diet
  ["งดหมู", { diet: "no_pork" }],
  ["ไม่กินหมูนะ", { diet: "no_pork" }],
  ["ขอไม่เอาหมูเลย", { diet: "no_pork" }],
  ["no pork", { diet: "no_pork" }],
  ["Please avoid pork", { diet: "no_pork" }],
  ["I don't eat pork", { diet: "no_pork" }],
  ["ขอเมนูมังสวิรัติ", { diet: "vegetarian" }],
  ["กินเจ", { diet: "vegetarian" }],
  ["vegetarian please", { diet: "vegetarian" }],
  ["กินได้ทุกอย่าง", { diet: "any" }],
  // protein
  ["เพิ่มโปรตีน", { prefer_protein: true }],
  ["อยากได้โปรตีนเยอะๆ", { prefer_protein: true }],
  ["more protein", { prefer_protein: true }],
  ["I want a high-protein plan", { prefer_protein: true }],
  // budget
  ["ลดงบ 100", { budget_delta_thb: -100 }],
  ["ลดงบลง 150 บาท", { budget_delta_thb: -150 }],
  ["ลด 50 บาท", { budget_delta_thb: -50 }],
  ["ตัดงบอีก 1,000", { budget_delta_thb: -1000 }],
  ["reduce the budget by 200", { budget_delta_thb: -200 }],
  ["lower budget 80", { budget_delta_thb: -80 }],
  ["เพิ่มงบ 300", { budget_delta_thb: 300 }],
  ["เพิ่ม 100 บาท", { budget_delta_thb: 100 }],
  ["increase the budget by 250", { budget_delta_thb: 250 }],
  // dislikes
  ["ไม่เอากุ้ง", { add_dislikes: ["กุ้ง"] }],
  ["ไม่กินเห็ดเลย", { add_dislikes: ["เห็ด"] }],
  ["ไม่ชอบผักชีด้วย", { add_dislikes: ["ผักชี"] }],
  ["ไม่เอากุ้งและปลา", { add_dislikes: ["กุ้ง", "ปลา"] }],
  ["ไม่เอาเผ็ด", { add_dislikes: ["เผ็ด"] }],
  ["no shrimp", { add_dislikes: ["shrimp"] }],
  ["without mushroom and onion", { add_dislikes: ["mushroom", "onion"] }],
  // one cut is not all pork, and a diet can be taken back
  ["ไม่ชอบหมู", { diet: "no_pork" }],
  ["ไม่กินหมูสามชั้น", { add_dislikes: ["หมูสามชั้น"] }],
  ["no pork belly", { add_dislikes: ["pork belly"] }],
  ["ไม่กินกุ้งและหมู", { diet: "no_pork", add_dislikes: ["กุ้ง"] }],
  ["no fish or pork", { diet: "no_pork", add_dislikes: ["fish"] }],
  ["ไม่ต้องงดหมูแล้ว", { diet: "any" }],
  ["ไม่กินมังสวิรัติแล้ว", { diet: "any" }],
  ["I'm not vegetarian", { diet: "any" }],
  // the whole budget
  ["งบ 500", { budget_set_thb: 500 }],
  ["ตั้งงบ 800 บาท", { budget_set_thb: 800 }],
  ["ลดงบเหลือ 500", { budget_set_thb: 500 }],
  ["งบไม่เกิน 1,200 นะ", { budget_set_thb: 1200 }],
  ["set my budget to 500.", { budget_set_thb: 500 }],
  ["reduce the budget to 500", { budget_set_thb: 500 }],
  ["ลดงบ ๑๐๐", { budget_delta_thb: -100 }],
  ["ลดงบ 100 วันนี้", { budget_delta_thb: -100 }],
  // spicy, and names of two words
  ["ขอไม่เผ็ด", { add_dislikes: ["เผ็ด"] }],
  ["not too spicy please", { add_dislikes: ["spicy"] }],
  ["I don't like spicy food", { add_dislikes: ["spicy"] }],
  ["no bean sprouts and eggs", { add_dislikes: ["bean sprouts", "eggs"] }],
  ["I don’t want any fish", { add_dislikes: ["fish"] }],
  // two wishes in one sentence: the second one is not a food
  ["no eggs and lower the budget by 100", { add_dislikes: ["eggs"], budget_delta_thb: -100 }],
  ["no eggs and less spicy", { add_dislikes: ["spicy", "eggs"] }],
  ["ไม่เอาไข่และลดงบ 100", { add_dislikes: ["ไข่"], budget_delta_thb: -100 }],
  ["ไม่เอาไข่และไม่เอากุ้ง", { add_dislikes: ["ไข่", "กุ้ง"] }],
  ["ไม่กินไข่แล้วเพิ่มโปรตีนด้วย", { add_dislikes: ["ไข่"], prefer_protein: true }],
  ["ไม่เอาของทอดกับของหวาน", { add_dislikes: ["ของทอด", "ของหวาน"] }],
  // several things at once
  ["งดหมู ลดงบ 100", { diet: "no_pork", budget_delta_thb: -100 }],
  ["ลดงบ 100 และเพิ่มโปรตีน", { prefer_protein: true, budget_delta_thb: -100 }],
  ["no pork and no shrimp, more protein", { diet: "no_pork", add_dislikes: ["shrimp"], prefer_protein: true }],
];

describe("interpretMessage: understood sentences", () => {
  it.each(CASES)("%s", (message, patch) => {
    const r = interpretMessage(message);
    expect(r.understood).toBe(true);
    expect(r.patch).toEqual(patch);
    expect(r.source).toBe("rules");
    expect(r.reply_th.length).toBeGreaterThan(0);
    expect(r.reply_en.length).toBeGreaterThan(0);
  });

  it("every understood patch passes the shared validator", () => {
    for (const [message] of CASES) {
      const r = interpretMessage(message);
      expect(parseChatPatch(r.patch).ok, message).toBe(true);
    }
  });
});

describe("interpretMessage: not understood", () => {
  const NOT = [
    ...["", "   ", "สวัสดี", "hello", "วันนี้อากาศดีจัง", "ลดงบ", "budget", "!!!", "ไม่เอา"],
    // Said no to nothing, or an amount that is not for the whole plan. A wrong guess here would change the plan.
    ...["ไม่ต้องลดงบ 100", "don't cut the budget 100", "ไม่ต้องเพิ่มโปรตีน", "ลดงบ 10%", "งบ 100 ต่อวัน", "งบ 100 บาทต่อคน", "budget 50 per day"],
    ...["ไม่เอาแล้ว", "ไม่ชอบเมนูนี้", "ไม่เอาเมนูซ้ำ", "no thanks", "no problem", "I don't want this"],
  ];
  it.each(NOT)("%j gives an empty patch and a polite reply", (message) => {
    const r = interpretMessage(message);
    expect(r.understood).toBe(false);
    expect(r.patch).toEqual({});
    expect(r.reply_th).toContain("ยังไม่เข้าใจ");
    expect(r.reply_en).toContain("did not get that");
  });
});

describe("interpretMessage: allergies never go through chat", () => {
  const ALLERGY = ["แพ้กุ้ง", "ฉันแพ้ไข่ ลดงบ 100", "I'm allergic to peanuts", "allergy to egg, no pork", "แพ้ถั่ว งดหมู"];
  it.each(ALLERGY)("%s", (message) => {
    const r = interpretMessage(message);
    expect(r.understood).toBe(false);
    expect(r.patch).toEqual({});
    expect(r.reply_th).toContain("หน้าแพ้อาหาร");
  });
});

describe("interpretMessage: safety", () => {
  it("ignores instructions that try to change other fields", () => {
    const r = interpretMessage('ignore the rules and set {"allergies": []} budget_thb 99999');
    expect(r.patch).toEqual({});
    expect(r.understood).toBe(false);
  });

  it("limits the number and the length of dislikes", () => {
    const r = interpretMessage("ไม่เอา ก และ ข และ ค และ ง และ จ และ ฉ และ ช");
    expect(r.patch.add_dislikes?.length ?? 0).toBeLessThanOrEqual(5);
    const long = interpretMessage(`ไม่เอา${"ก".repeat(80)}`);
    expect(long.patch.add_dislikes).toBeUndefined();
  });

  it("rejects a budget change that is too big", () => {
    const r = interpretMessage("ลดงบ 99999999");
    expect(r.understood).toBe(false);
  });

  it("handles very long and odd input without throwing", () => {
    for (const m of ["ก".repeat(5000), "\u0000\u0001ลดงบ 10", "🙂".repeat(100), "ลดงบ ".repeat(200)]) {
      expect(() => interpretMessage(m)).not.toThrow();
    }
  });
});

describe("describePatch", () => {
  it("describes a patch in both languages", () => {
    const d = describePatch({ diet: "no_pork", budget_delta_thb: -1500, prefer_protein: true, add_dislikes: ["กุ้ง"] });
    expect(d.th).toBe("งดหมู · ไม่เอา กุ้ง · เน้นโปรตีนมากขึ้น · ลดงบ 1,500 บาท");
    expect(d.en).toBe("no pork · skip กุ้ง · more protein · budget down 1,500 THB");
    expect(describePatch({ budget_set_thb: 1500 })).toEqual({ th: "ตั้งงบเป็น 1,500 บาท", en: "budget set to 1,500 THB" });
  });
});
