/**
 * COPY DECK v1 (20 Dec 2026) from the project lead. Drop-in replacement for apps/web/src/copy.ts.
 * - Every key of the old file is kept with the same meaning, so no component breaks.
 * - New keys (below the "NEW" comments) are optional for Build #2; use them where the screen exists.
 * - th and en have exactly the same keys. Thai is the main language.
 * - Disclaimer lines come from 07-disclaimer_TH-EN.md (draft, lawyer has not reviewed). Do not reword them.
 * - Do not translate or soften the allergy wording. Do not add health or "lose weight" claims.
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

    // NEW: setup form
    formTitle: "จัดมื้อให้พอดีกับงบ",
    allergiesPlaceholder: "เช่น ไข่, กุ้ง, ถั่วเหลือง",
    allergiesKnown: "แพ้ได้ 5 กลุ่ม: ไข่ กลูเตน(แป้งสาลี) ถั่วเหลือง ปลา กุ้ง/หอย/ปู",
    allergiesUnknownHelp: "ถ้าแพ้อย่างอื่น เช่น ถั่วลิสง นม งา เรายังไม่รองรับ จึงจะไม่จัดเมนูให้ เพื่อความปลอดภัย",
    dislikesPlaceholder: "เช่น ผักชี, เครื่องใน",
    kitTitle: "อุปกรณ์ที่มี",
    kitDorm: "หอพัก (ไมโครเวฟ + หม้อหุงข้าว)",
    kitFull: "ครัวเต็ม (เตา ฯลฯ)",
    kitHint: "เลือกหอพัก เราจะเลือกเฉพาะเมนูที่ทำด้วยไมโครเวฟหรือหม้อหุงข้าวได้",
    dietTitle: "สไตล์การกิน",
    dietNone: "กินได้ทุกอย่าง",
    dietVeg: "มังสวิรัติ",
    perPersonHint: "งบรวมทุกคนตลอดทั้งช่วง",

    // NEW: results
    planTitle: "แผนมื้อของคุณ",
    mealBreakfast: "เช้า",
    mealMain: "หลัก",
    mealSnack: "ของว่าง",
    totalLabel: "รวม",
    withinBudget: "อยู่ในงบ",
    overBudget: "เกินงบ",
    approxPrice: "ราคาประมาณ ตรวจที่ร้านอีกครั้งก่อนซื้อ",
    approxNutrition: "ค่าประมาณ ไม่ใช่คำแนะนำทางการแพทย์",
    allergyLabelWarn: "อ่านฉลากสินค้าจริงเสมอ",
    dormBadge: "ทำในหอได้",
    notCookedYet: "สูตรนี้ทีมยังไม่ได้ลองทำจริง เวลาและปริมาณเป็นค่าโดยประมาณ",
    copyList: "คัดลอกรายการซื้อ",
    copied: "คัดลอกแล้ว",
    newPlan: "จัดใหม่",
    reroll: "สลับเมนู",
    why: "ทำไมเลือกเมนูนี้",

    // NEW: empty and error states
    noBreakfast: "เงื่อนไขของคุณทำให้ไม่เหลือเมนูมื้อเช้า ลองใช้ครัวเต็ม หรือลดข้อจำกัดลง",
    noRecipesAllergy: "หลังตัดสิ่งที่แพ้แล้วไม่เหลือสูตรพอจัดมื้อ ลองลดข้อจำกัดหรือเปลี่ยนอุปกรณ์",
    unresolvedHint: "ลองพิมพ์ใหม่ด้วยชื่ออื่น เช่น ไข่ กุ้ง ถั่วเหลือง หรือกลูเตน",
    genericError: "มีบางอย่างผิดพลาด ลองอีกครั้ง",
    loading: "กำลังจัดมื้อให้...",
    offline: "ตอนนี้ออฟไลน์ แต่ยังจัดมื้อได้ตามปกติ",

    // NEW: privacy and legal
    privacy: "ข้อมูลสุขภาพและสิ่งที่แพ้อยู่ในเครื่องคุณเท่านั้น ไม่ถูกส่งออก",
    disclaimerTitle: "ข้อควรรู้",
    disclaimerAllergy:
      "ข้อมูลสารก่อภูมิแพ้มาจากส่วนประกอบหลักในสูตรและอาจไม่ครบ ซอส พริกแกง และเครื่องปรุงสำเร็จแต่ละยี่ห้อต่างกัน ต้องอ่านฉลากสินค้าจริงทุกครั้ง",
    disclaimerHealth:
      "หากมีโรคประจำตัว ตั้งครรภ์ ให้นมบุตร หรือใช้ยา ควรปรึกษาแพทย์หรือนักกำหนดอาหารก่อนใช้แผนนี้",
    disclaimerPrice: "ราคาเป็นราคาโดยประมาณ ราคาจริงขึ้นกับร้าน สาขา วันที่ และโปรโมชัน",
    disclaimerRecipe: "สูตรเขียนโดยทีมงาน ยังไม่ได้ลองทำครบทุกสูตร ปรุงให้สุกและระวังน้ำมันร้อนกับไฟ",
    disclaimerAi: "ผลจาก AI อาจอ่านหรือแนะนำผิด ตรวจทานก่อนใช้เสมอ",
    langSwitch: "English",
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

    formTitle: "Plan meals that fit your budget",
    allergiesPlaceholder: "e.g. egg, shrimp, soy",
    allergiesKnown: "We cover 5 groups: egg, gluten (wheat), soy, fish, shellfish",
    allergiesUnknownHelp:
      "If you are allergic to something else, such as peanut, milk or sesame, we can't cover it yet, so we won't make a plan, for your safety",
    dislikesPlaceholder: "e.g. coriander, offal",
    kitTitle: "Kitchen kit",
    kitDorm: "Dorm (microwave + rice cooker)",
    kitFull: "Full kitchen (stove etc.)",
    kitHint: "Pick dorm and we only choose meals you can make with a microwave or rice cooker",
    dietTitle: "Eating style",
    dietNone: "I eat everything",
    dietVeg: "Vegetarian",
    perPersonHint: "Budget is the total for everyone for the whole period",

    planTitle: "Your meal plan",
    mealBreakfast: "Breakfast",
    mealMain: "Main",
    mealSnack: "Snack",
    totalLabel: "Total",
    withinBudget: "Within budget",
    overBudget: "Over budget",
    approxPrice: "Approximate price; check in store before buying",
    approxNutrition: "Estimate, not medical advice",
    allergyLabelWarn: "Always read the actual product label",
    dormBadge: "Dorm-friendly",
    notCookedYet: "The team has not test-cooked this recipe yet. Times and amounts are approximate.",
    copyList: "Copy shopping list",
    copied: "Copied",
    newPlan: "Plan again",
    reroll: "Swap meals",
    why: "Why this meal",

    noBreakfast: "Your limits leave no breakfast options. Try the full kitchen, or fewer limits.",
    noRecipesAllergy: "After removing what you can't eat, there aren't enough recipes to plan with. Try fewer limits or a different kit.",
    unresolvedHint: "Try again with another name, such as egg, shrimp, soy or gluten",
    genericError: "Something went wrong. Please try again.",
    loading: "Planning your meals...",
    offline: "You are offline, but planning still works",

    privacy: "Your health and allergy info stays on your device and is never sent out",
    disclaimerTitle: "Good to know",
    disclaimerAllergy:
      "Allergen info comes from the main ingredients in each recipe and may be incomplete. Sauces, curry pastes and ready-made seasonings differ by brand. Always read the actual product label.",
    disclaimerHealth:
      "If you have a medical condition, are pregnant or breastfeeding, or take medication, consult a doctor or dietitian before using any plan.",
    disclaimerPrice: "Prices are approximate. Actual prices depend on store, branch, date and promotions.",
    disclaimerRecipe: "Recipes are written by our team and not every one has been test-cooked. Cook food thoroughly and take care with hot oil and flames.",
    disclaimerAi: "AI output can misread or suggest unsuitable items. Always review before use.",
    langSwitch: "ไทย",
  },
} as const;

export type CopyText = (typeof COPY)[Lang];
