/**
 * All user-facing text. Thai first, English second. PLACEHOLDER wording until the
 * copy deck from the project lead arrives; swap values here, not in components.
 */
export type Lang = "th" | "en";

export const COPY = {
  th: {
    appName: "มื้อพอดี",
    tagline: "บอกงบ เราจัดมื้อทั้งสัปดาห์ให้",
    samplePrices: "ราคาตัวอย่าง ยังไม่ใช่ราคาจริง (เดโมเท่านั้น)",
    budget: "งบ (บาท)",
    people: "จำนวนคน",
    days: "กี่วัน",
    meals: "กี่มื้อต่อวัน",
    mealsOpt: { 1: "1 มื้อ", 2: "2 มื้อ (กลางวัน+เย็น)", 3: "3 มื้อ" },
    allergies: "แพ้อะไร (คั่นด้วยจุลภาค)",
    allergiesHint: "ข้อมูลนี้อยู่ในเครื่องคุณเท่านั้น",
    dislikes: "ไม่กิน",
    submit: "จัดมื้อให้เลย",
    menu: "เมนู",
    shopping: "รายการซื้อ",
    left: "งบเหลือ",
    day: "วัน",
    errBudget: "ใส่งบเป็นตัวเลขมากกว่า 0",
    errPeople: "จำนวนคนต้องเป็น 1 ถึง 20",
    errDays: "จำนวนวันต้องเป็น 1 ถึง 14",
    short: "งบไม่พอ ขาดอีกประมาณ",
    unresolved: "ยังไม่รู้จักคำที่แพ้เหล่านี้ เลยยังไม่จัดเมนูให้ เพื่อความปลอดภัย:",
    noRecipes: "ไม่มีสูตรที่ตรงเงื่อนไขทั้งหมด ลองลดข้อจำกัดดู",
  },
  en: {
    appName: "MuePordee",
    tagline: "Tell us your budget, we plan the week's meals",
    samplePrices: "SAMPLE prices, not real (demo only)",
    budget: "Budget (THB)",
    people: "People",
    days: "Days",
    meals: "Meals per day",
    mealsOpt: { 1: "1 meal", 2: "2 meals (lunch + dinner)", 3: "3 meals" },
    allergies: "Allergies (comma separated)",
    allergiesHint: "Stays on your device only",
    dislikes: "Dislikes",
    submit: "Plan my meals",
    menu: "Menu",
    shopping: "Shopping list",
    left: "Budget left",
    day: "Day",
    errBudget: "Enter a budget greater than 0",
    errPeople: "People must be 1 to 20",
    errDays: "Days must be 1 to 14",
    short: "Not enough budget, short by about",
    unresolved: "We don't recognise these allergy words, so no plan was made (safety first):",
    noRecipes: "No recipe fits all the limits. Try fewer limits.",
  },
} as const;

export type CopyText = (typeof COPY)[Lang];
