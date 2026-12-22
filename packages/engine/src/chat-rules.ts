import {
  CHAT_MAX_DISLIKES,
  CHAT_MAX_TERM_CHARS,
  isEmptyPatch,
  parseChatPatch,
  type ChatPatch,
  type ChatReply,
} from "@muepordee/schema";

/**
 * Rule-based reading of a chat message (Thai and English). No AI, no network.
 * It is the fallback when AI is down, and what the app uses until AI is connected.
 * It only ever returns fields of ChatPatch, and every patch is checked by parseChatPatch before it leaves.
 */

const norm = (s: string): string => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

/** Allergy talk never goes through chat: health data stays on the device. */
const ALLERGY = /แพ้|allerg|anaphyla/;

const NO_PORK = /งดหมู|ไม่(?:กิน|ทาน|เอา|ใส่|กินเนื้อ)หมู|เลิกกินหมู|no[- ]pork|(?:without|avoid|skip|no more) pork|(?:don'?t|do not) (?:eat|want|like) pork/;
const VEGETARIAN = /มังสวิรัติ|อาหารเจ|กินเจ|vegetarian|veggie only/;
const ANY_DIET = /กินได้ทุกอย่าง|กินได้หมด|ไม่จำกัดอาหาร|any food|no diet limit/;
const MORE_PROTEIN = /(?:เพิ่ม|ขอ|อยากได้|อยากกิน)โปรตีน|โปรตีน(?:เยอะ|มาก|สูง)|(?:more|extra|add|high)[- ]protein|protein[- ]rich/;

const NUM = "([0-9][0-9,]{0,7})";
const LOWER_BUDGET = [
  new RegExp(`(?:ลด|ตัด)\\s*งบ(?:\\s*ลง)?\\s*(?:อีก\\s*)?${NUM}`),
  new RegExp(`งบ\\s*(?:ลด|ลดลง)\\s*${NUM}`),
  new RegExp(`ลด\\s*${NUM}\\s*(?:บาท|฿|baht|thb)`),
  new RegExp(`(?:reduce|lower|cut|decrease|drop)\\s+(?:the\\s+|my\\s+)?budget\\s+(?:by\\s+)?(?:฿|thb\\s*)?${NUM}`),
];
const RAISE_BUDGET = [
  new RegExp(`(?:เพิ่ม|เพิ่มขึ้น)\\s*งบ(?:\\s*ขึ้น)?\\s*(?:อีก\\s*)?${NUM}`),
  new RegExp(`งบ\\s*(?:เพิ่ม|เพิ่มขึ้น)\\s*${NUM}`),
  new RegExp(`เพิ่ม\\s*${NUM}\\s*(?:บาท|฿|baht|thb)`),
  new RegExp(`(?:increase|raise|add to|boost)\\s+(?:the\\s+|my\\s+)?budget\\s+(?:by\\s+)?(?:฿|thb\\s*)?${NUM}`),
];

/** Words after "don't eat / not X" that are not food. */
const TH_TRIGGER = /(?:ไม่กิน|ไม่ทาน|ไม่เอา|ไม่ใส่|ไม่ชอบ|งด)\s*([^\s,.!?;()]+(?:\s*(?:และ|กับ)\s*[^\s,.!?;()]+)*)/g;
const EN_WORD = "(?!(?:no|without|avoid|skip|please|and|but|dislike|hate|don|do)\\b)[a-z][a-z-]*";
const EN_TRIGGER = new RegExp(
  `(?:\\bno\\b|without|avoid|skip|don'?t (?:eat|want|like)|do not (?:eat|want|like)|dislike|hate)\\s+(${EN_WORD}(?:\\s*(?:,|and|&)\\s*${EN_WORD})*)`,
  "g",
);
const TH_PARTICLES = ["เลยนะ", "เลย", "ด้วยนะ", "ด้วย", "หน่อย", "นะครับ", "นะคะ", "นะ", "ครับ", "ค่ะ", "คะ", "จ้า", "จ้ะ", "ก็ได้", "แล้ว"];
const SKIP_TERMS = new Set(["หมู", "pork", "โปรตีน", "protein", "budget", "งบ", "อะไร", "อะไรเลย", "any", "more", "much"]);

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

function dislikeTerms(text: string): string[] {
  const found: string[] = [];
  const push = (t: string) => {
    if (t === "" || t.length > CHAT_MAX_TERM_CHARS || SKIP_TERMS.has(t) || found.includes(t)) return;
    found.push(t);
  };
  for (const m of text.matchAll(TH_TRIGGER)) {
    for (const part of (m[1] as string).split(/และ|กับ/)) push(cleanThaiTerm(part));
  }
  for (const m of text.matchAll(EN_TRIGGER)) {
    for (const part of (m[1] as string).split(/\s*(?:,|and|&)\s*/)) push(part.trim());
  }
  return found.slice(0, CHAT_MAX_DISLIKES);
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
  return { th: th.join(" · "), en: en.join(" · ") };
}

const NOT_UNDERSTOOD: Pick<ChatReply, "reply_th" | "reply_en"> = {
  reply_th: "ยังไม่เข้าใจ ลองพิมพ์สั้นๆ เช่น “งดหมู” “ลดงบ 100” หรือ “เพิ่มโปรตีน”",
  reply_en: 'Sorry, I did not get that. Try something short like "no pork", "lower budget by 100" or "more protein".',
};
const ALLERGY_REPLY: Pick<ChatReply, "reply_th" | "reply_en"> = {
  reply_th: "เรื่องแพ้อาหาร ให้ตั้งในช่องแพ้อาหารบนเครื่องคุณ ข้อมูลนี้ไม่ส่งผ่านแชต",
  reply_en: "Set allergies in the allergy field on your device. That information is never sent through chat.",
};

const empty = (): ChatPatch => ({});

/** Read one message. Never throws; unknown text gives understood=false and an empty patch. */
export function interpretMessage(message: string): ChatReply {
  const text = norm(message);

  if (ALLERGY.test(text)) return { understood: false, patch: empty(), source: "rules", ...ALLERGY_REPLY };

  const patch: ChatPatch = {};
  if (NO_PORK.test(text)) patch.diet = "no_pork";
  else if (VEGETARIAN.test(text)) patch.diet = "vegetarian";
  else if (ANY_DIET.test(text)) patch.diet = "any";

  if (MORE_PROTEIN.test(text)) patch.prefer_protein = true;

  const lower = firstNumber(text, LOWER_BUDGET);
  const raise = lower === null ? firstNumber(text, RAISE_BUDGET) : null;
  if (lower !== null) patch.budget_delta_thb = -lower;
  else if (raise !== null) patch.budget_delta_thb = raise;

  const dislikes = dislikeTerms(text);
  if (dislikes.length > 0) patch.add_dislikes = dislikes;

  // Belt and braces: the same validator the app will use.
  const checked = parseChatPatch(patch);
  if (!checked.ok || isEmptyPatch(checked.patch)) {
    return { understood: false, patch: empty(), source: "rules", ...NOT_UNDERSTOOD };
  }
  const said = describePatch(checked.patch);
  return {
    understood: true,
    patch: checked.patch,
    source: "rules",
    reply_th: `รับทราบ: ${said.th}`,
    reply_en: `Got it: ${said.en}`,
  };
}

/** True when a message talks about allergies. The app never sends such a message anywhere. */
export function mentionsAllergy(message: string): boolean {
  return ALLERGY.test(norm(message));
}
