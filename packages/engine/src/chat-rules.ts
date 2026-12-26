import {
  CHAT_MAX_DISLIKES,
  CHAT_MAX_TERM_CHARS,
  isEmptyPatch,
  parseChatPatch,
  type ChatPatch,
  type ChatReply,
} from "@muepordee/schema";
import { FOOD_PHRASES } from "./foods.ts";

/**
 * Rule-based reading of a chat message (Thai and English). No AI, no network.
 * It is the fallback when AI is down, and what the app uses until AI is connected.
 * It only ever returns fields of ChatPatch, and every patch is checked by parseChatPatch before it leaves.
 */

const norm = (s: string): string =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))
    .replace(/’/g, "'")
    .replace(/\s+/g, " ")
    .trim();

/** Allergy talk never goes through chat: health data stays on the device. */
const ALLERGY = /แพ้|allerg|anaphyla/;

/** "No pork belly" is about one cut, not about all pork. */
const ALL_PORK = "หมู(?!\\s*(?:สาม|สับ|บด|กรอบ|ทอด|แดง|ยอ|เด้ง|ปิ้ง|ย่าง|หยอง))";
const ALL_PORK_EN = "pork(?!\\s+(?:bell|rib|neck|liver|meatball|mince|chop))";
const NO_PORK = new RegExp(
  `งด(?:เนื้อ)?${ALL_PORK}|ไม่(?:กิน|ทาน|เอา|ใส่|ชอบ|อยากกิน)(?:เนื้อ)?${ALL_PORK}|เลิกกิน${ALL_PORK}|no[- ]${ALL_PORK_EN}|(?:without|avoid|skip|no more|hate|dislike) ${ALL_PORK_EN}|(?:don'?t|do not) (?:eat|want|like) ${ALL_PORK_EN}`,
);
/** Taking a diet back: "ไม่งดหมู", "not vegetarian". Read before the diets, because it contains their words. */
const DIET_OFF = /(?:ไม่(?:ต้อง|ได้)?|เลิก|หยุด)\s*(?:งดหมู|(?:กิน|ทาน|เป็น|เอา|ชอบ|อยากกิน)?\s*(?:อาหาร)?(?:มังสวิรัติ|เจ(?![ก-ฮ])))|(?:not|no longer|stop being)\s+(?:an?\s+)?(?:vegetarian|veggie)/;
const VEGETARIAN = /มังสวิรัติ|อาหารเจ|กินเจ|vegetarian|veggie only/;
const ANY_DIET = /กินได้ทุกอย่าง|กินได้หมด|ไม่จำกัดอาหาร|any food|no diet limit/;
const MORE_PROTEIN = /(?:เพิ่ม|ขอ|อยากได้|อยากกิน)โปรตีน|โปรตีน(?:เยอะ|มาก|สูง)|(?:more|extra|add|high)[- ]protein|protein[- ]rich/;

const NOT_SPICY = /ไม่(?:ต้อง|เอา|กิน|ทาน|ชอบ|ใส่)?\s*(?:ของ|อาหาร|รส)?เผ็ด|(?:not|less|non)[- ](?:too |so )?spicy/;
/** "ไม่ต้องเพิ่มโปรตีน" and "ไม่ต้องลดงบ 100" ask for nothing. */
const PROTEIN_STAYS = /(?:ไม่|อย่า)(?:ต้อง|ได้|อยาก)?\s*(?:เพิ่ม|ขอ|อยากได้|อยากกิน)?โปรตีน|(?:\bno|not|don'?t (?:need|want|add)|do not (?:need|want|add))\s+(?:any\s+)?(?:more |extra |high[- ])?protein/;
const BUDGET_STAYS = /(?:ไม่|อย่า|ห้าม)(?:ต้อง|ได้|อยาก)?\s*(?:ลด|ตัด|เพิ่ม)\s*(?:งบ|[0-9])|(?:don'?t|do not|never)\s+(?:reduce|lower|cut|decrease|drop|increase|raise|boost|add to)\s+(?:the\s+|my\s+)?budget/;

const NUM = "([0-9][0-9,]{0,7})(?!\\.?[0-9])";
/** "100 ต่อวัน", "10%" or "2 คน" is not an amount for the whole plan, so it is not guessed. */
const WHOLE =
  "(?!\\s*(?:บาท|฿|baht|thb)?\\s*(?:%|/|ต่อ|ละ|วันละ|คนละ|มื้อละ|คน|มื้อ|เปอร์|(?:วัน|อาทิตย์|สัปดาห์|เดือน)(?!นี้)|per\\b|percent|a (?:day|week|month|meal|person)|each|people|days|meals))";
const amount = (...patterns: string[]): RegExp[] => patterns.map((p) => new RegExp(p + WHOLE));
const LOWER_BUDGET = amount(
  `(?:ลด|ตัด)\\s*งบ(?:\\s*ลง)?\\s*(?:อีก\\s*)?${NUM}`,
  `งบ\\s*(?:ลด|ลดลง)\\s*${NUM}`,
  `ลด\\s*${NUM}\\s*(?:บาท|฿|baht|thb)`,
  `(?:reduce|lower|cut|decrease|drop)\\s+(?:the\\s+|my\\s+)?budget\\s+(?:by\\s+)?(?:฿|thb\\s*)?${NUM}`,
);
const RAISE_BUDGET = amount(
  `(?:เพิ่ม|เพิ่มขึ้น)\\s*งบ(?:\\s*ขึ้น)?\\s*(?:อีก\\s*)?${NUM}`,
  `งบ\\s*(?:เพิ่ม|เพิ่มขึ้น)\\s*${NUM}`,
  `เพิ่ม\\s*${NUM}\\s*(?:บาท|฿|baht|thb)`,
  `(?:increase|raise|add to|boost)\\s+(?:the\\s+|my\\s+)?budget\\s+(?:by\\s+)?(?:฿|thb\\s*)?${NUM}`,
);
/** "งบ 500", "ลดงบเหลือ 500": the whole budget. */
const SET_BUDGET = amount(
  `งบ\\s*(?:(?:ลง|ให้|เหลือ|เป็น|แค่|ไม่เกิน|ประมาณ|สัก|รวม|ทั้งหมด|มี)\\s*)*${NUM}`,
  `ลด(?:ลง)?\\s*(?:ให้)?เหลือ\\s*${NUM}\\s*(?:บาท|฿|baht|thb)`,
  `budget\\s*(?:(?:is|of|to|at|max|under|down to|up to|only|=|:)\\s*)*(?:฿|thb\\s*)?${NUM}`,
);

/** Words after "don't eat / not X" that are not food. */
const TH_TRIGGER = /(?:ไม่กิน|ไม่ทาน|ไม่เอา|ไม่ใส่|ไม่ชอบ|งด)\s*([^\s,.!?;()]+(?:\s*(?:และ|กับ)\s*[^\s,.!?;()]+)*)/g;
const EN_WORD = "(?!(?:not|less|lower|reduce|cut|decrease|drop|raise|increase|boost|set|add|make|budget|i|i'm|no|without|avoid|skip|please|and|but|dislike|hate|don|do)\\b)[a-z][a-z-]*";
const EN_FOOD = `(?:(?:${FOOD_PHRASES.join("|")})(?:e?s)?\\b|${EN_WORD})`;
const EN_TRIGGER = new RegExp(
  `(?:\\bno\\b|without|avoid|skip|don'?t (?:eat|want|like)|do not (?:eat|want|like)|dislike|hate)\\s+(?:(?:any|more|the)\\s+)*(${EN_FOOD}(?:\\s*(?:,|and|&|or)\\s*${EN_FOOD})*)`,
  "g",
);
/** Where a new wish starts, so "ไม่เอาไข่และลดงบ 100" is eggs and a budget, not a food called "ลดงบ". */
const TH_NEXT_WISH = /(?:(?:และ|กับ|แล้วก็|แล้ว|ก็)\s*(?=ไม่|งด|งบ|ตั้งงบ|ลด|เพิ่ม|ขอ(?!ง)|อยาก))|(?=ลดงบ|เพิ่มงบ|ตั้งงบ|เพิ่มโปรตีน|ไม่(?:กิน|ทาน|เอา|ใส่|ชอบ))/g;
const TH_PARTICLES = ["เลยนะ", "เลย", "ด้วยนะ", "ด้วย", "หน่อย", "นะครับ", "นะคะ", "นะ", "ครับ", "ค่ะ", "คะ", "จ้า", "จ้ะ", "ก็ได้", "แล้ว"];
const SKIP_TERMS = new Set(["หมู", "pork", "โปรตีน", "protein", "budget", "งบ", "อะไร", "อะไรเลย", "any", "more", "much", "แล้ว", "เผ็ด", "ของเผ็ด", "อาหารเผ็ด", "รสเผ็ด", "spicy", "spicy food", "มังสวิรัติ", "อาหารมังสวิรัติ", "เจ", "อาหารเจ", "เนื้อหมู", "thanks", "thank", "problem", "worries", "need", "idea", "way", "this", "that", "these", "it", "to", "the", "a", "เมนูนี้", "อันนี้", "แบบนี้", "แผนนี้", "เมนูซ้ำ"]);

function cleanThaiTerm(raw: string): string {
  let t = raw.trim();
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of TH_PARTICLES) {
      if (t.length > p.length && t.endsWith(p)) {
        t = t.slice(0, -p.length);
        changed = true;
      }
    }
  }
  return t;
}

const PORK_TERMS = new Set(["หมู", "เนื้อหมู", "pork"]);

function dislikeTerms(text: string): { terms: string[]; pork: boolean } {
  const found: string[] = [];
  let pork = false;
  const push = (t: string) => {
    if (PORK_TERMS.has(t)) pork = true;
    if (t === "" || t.length > CHAT_MAX_TERM_CHARS || SKIP_TERMS.has(t) || found.includes(t)) return;
    found.push(t);
  };
  for (const m of text.replace(TH_NEXT_WISH, ", ").matchAll(TH_TRIGGER)) {
    for (const part of (m[1] as string).split(/และ|กับ/)) push(cleanThaiTerm(part));
  }
  for (const m of text.matchAll(EN_TRIGGER)) {
    for (const part of (m[1] as string).split(/\s*(?:,|&|\band\b|\bor\b)\s*/)) push(part.trim());
  }
  return { terms: found.slice(0, CHAT_MAX_DISLIKES), pork };
}

const toNumber = (s: string): number => Number(s.replace(/,/g, ""));

function firstNumber(text: string, patterns: RegExp[]): number | null {
  for (const re of patterns) {
    const m = re.exec(text);
    if (m?.[1]) {
      const n = toNumber(m[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

const baht = (n: number) => n.toLocaleString("en-US");

/** Short, plain text for what a patch does, in both languages. */
export function describePatch(p: ChatPatch): { th: string; en: string } {
  const th: string[] = [];
  const en: string[] = [];
  const add = (thText: string, enText: string): void => {
    th.push(thText);
    en.push(enText);
  };
  if (p.diet === "no_pork") add("งดหมู", "no pork");
  if (p.diet === "vegetarian") add("เมนูมังสวิรัติ", "vegetarian meals");
  if (p.diet === "any") add("กินได้ทุกอย่าง", "any food");
  if (p.add_dislikes?.length) add(`ไม่เอา ${p.add_dislikes.join(", ")}`, `skip ${p.add_dislikes.join(", ")}`);
  if (p.prefer_protein) add("เน้นโปรตีนมากขึ้น", "more protein");
  if (p.budget_delta_thb !== undefined) {
    const n = baht(Math.abs(p.budget_delta_thb));
    if (p.budget_delta_thb < 0) add(`ลดงบ ${n} บาท`, `budget down ${n} THB`);
    else add(`เพิ่มงบ ${n} บาท`, `budget up ${n} THB`);
  }
  if (p.budget_set_thb !== undefined) add(`ตั้งงบเป็น ${baht(p.budget_set_thb)} บาท`, `budget set to ${baht(p.budget_set_thb)} THB`);
  return { th: th.join(" · "), en: en.join(" · ") };
}

/** The "Got it" answer for a patch. */
export function confirmPatch(p: ChatPatch): Pick<ChatReply, "reply_th" | "reply_en"> {
  const said = describePatch(p);
  return { reply_th: `รับทราบ: ${said.th}`, reply_en: `Got it: ${said.en}` };
}

const NOT_UNDERSTOOD: Pick<ChatReply, "reply_th" | "reply_en"> = {
  reply_th: "ยังไม่เข้าใจ ลองพิมพ์สั้นๆ เช่น “งดหมู” “งบ 500” หรือ “เพิ่มโปรตีน”",
  reply_en: 'Sorry, I did not get that. Try something short like "no pork", "budget 500" or "more protein".',
};
const ALLERGY_REPLY: Pick<ChatReply, "reply_th" | "reply_en"> = {
  reply_th: "เรื่องแพ้อาหาร ให้ตั้งในหน้าแพ้อาหารบนเครื่องคุณ ข้อมูลนี้ไม่ส่งผ่านแชต",
  reply_en: "Set allergies on the allergy page on your device. That information is never sent through chat.",
};

const empty = (): ChatPatch => ({});

/** Read one message. Never throws; unknown text gives understood=false and an empty patch. */
export function interpretMessage(message: string): ChatReply {
  const text = norm(message);

  if (ALLERGY.test(text)) return { understood: false, patch: empty(), source: "rules", ...ALLERGY_REPLY };

  const patch: ChatPatch = {};
  if (DIET_OFF.test(text)) patch.diet = "any";
  else if (NO_PORK.test(text)) patch.diet = "no_pork";
  else if (VEGETARIAN.test(text)) patch.diet = "vegetarian";
  else if (ANY_DIET.test(text)) patch.diet = "any";

  if (MORE_PROTEIN.test(text) && !PROTEIN_STAYS.test(text)) patch.prefer_protein = true;

  const stays = BUDGET_STAYS.test(text);
  const lower = stays ? null : firstNumber(text, LOWER_BUDGET);
  const raise = stays || lower !== null ? null : firstNumber(text, RAISE_BUDGET);
  const whole = stays || lower !== null || raise !== null ? null : firstNumber(text, SET_BUDGET);
  if (lower !== null) patch.budget_delta_thb = -lower;
  else if (raise !== null) patch.budget_delta_thb = raise;
  else if (whole !== null) patch.budget_set_thb = whole;

  const { terms: dislikes, pork } = dislikeTerms(text);
  if (pork && patch.diet === undefined) patch.diet = "no_pork"; // "no fish or pork"
  if (NOT_SPICY.test(text) || /(?:\bno|without|avoid|don'?t (?:eat|want|like)|do not (?:eat|want|like)|hate|dislike) spicy/.test(text)) {
    dislikes.unshift(/เผ็ด/.test(text) ? "เผ็ด" : "spicy");
    dislikes.splice(CHAT_MAX_DISLIKES);
  }
  if (dislikes.length > 0) patch.add_dislikes = dislikes;

  // Belt and braces: the same validator the app will use.
  const checked = parseChatPatch(patch);
  if (!checked.ok || isEmptyPatch(checked.patch)) {
    return { understood: false, patch: empty(), source: "rules", ...NOT_UNDERSTOOD };
  }
  return { understood: true, patch: checked.patch, source: "rules", ...confirmPatch(checked.patch) };
}

/** True when a message talks about allergies. The app never sends such a message anywhere. */
export function mentionsAllergy(message: string): boolean {
  return ALLERGY.test(norm(message));
}
