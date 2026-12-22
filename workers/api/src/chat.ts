import type { ChatResponse, ConstraintsPatch } from "@muepordee/schema";

type Lang = "th" | "en";

const NOT_UNDERSTOOD = {
  th: 'ยังไม่เข้าใจ ลองใช้คำเช่น "งดหมู" "เพิ่มโปรตีน" "ลด 100 บาท"',
  en: 'I didn\'t understand. Try e.g. "no pork", "more protein", "reduce 100".',
} as const;

const OK_REPLY = { th: "ปรับให้แล้ว", en: "Done." } as const;

/**
 * Deterministic fallback (AI down / no key / over quota): a tiny, safe set of
 * phrases maps to a ConstraintsPatch. Anything else returns ok:false so the app
 * keeps the current plan untouched. Never a half-guessed change.
 */
export function parseChatMessage(raw: string, lang: Lang): ChatResponse {
  const m = raw.trim();
  const excludeIngredients: string[] = [];
  const boost: string[] = [];
  let budgetDelta: number | undefined;

  if (/(งด|ไม่กิน|เลิก)\s*หมู|no\s+pork|without\s+pork/i.test(m)) excludeIngredients.push("หมู");
  if (/(งด|ไม่กิน|เลิก)\s*ไก่|no\s+chicken|without\s+chicken/i.test(m)) excludeIngredients.push("ไก่");
  if (/(งด|ไม่กิน|เลิก)\s*ปลา|no\s+fish|without\s+fish/i.test(m)) excludeIngredients.push("ปลา");

  if (/(เพิ่ม|เน้น|boost|more|high)[^,.]*โปรตีน|โปรตีน[^,.]*(เพิ่ม|boost)|(more|high)\s+protein/i.test(m)) boost.push("protein");
  if (/(เพิ่ม|เน้น|more)[^,.]*ผัก|ผัก[^,.]*(เพิ่ม|เน้น)|more\s+(vegetables?|veg\b)/i.test(m)) boost.push("veg");

  const budget = m.match(/(?:ลด|ถูกกว่า|ประหยัด|reduce|cheaper|save)[^\d]*(\d+)/i);
  if (budget?.[1]) {
    const n = Number(budget[1]);
    if (n > 0 && n <= 100_000) budgetDelta = -n;
  }

  if (excludeIngredients.length === 0 && boost.length === 0 && budgetDelta === undefined) {
    return { ok: false, reply: NOT_UNDERSTOOD[lang] };
  }

  const patch: ConstraintsPatch = {};
  if (excludeIngredients.length > 0) patch.excludeIngredients = excludeIngredients;
  if (boost.length > 0) patch.boost = boost;
  if (budgetDelta !== undefined) patch.budgetDelta = budgetDelta;
  return { ok: true, patch, reply: OK_REPLY[lang] };
}
