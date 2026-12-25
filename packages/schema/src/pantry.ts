/**
 * Everything the recipes can use, as the user sees it on the "what do you have" page (25 Dec 2026).
 * This is also the only list the photo reader may answer from: any other word is thrown away.
 */
export type PantryGroup = "protein" | "veg" | "dry" | "season";

export interface PantryItemInfo {
  id: string;
  group: PantryGroup;
  th: string;
  en: string;
  /**
   * Counted items: grams of one tap, how many taps to start with, and the piece name when people count in pieces.
   * Left out for things people simply have or do not have (garlic, fish sauce, rice).
   */
  count?: { grams: number; start: number; piece?: readonly [th: string, en: string] };
}

/** What the user already has. `grams: null` means "enough for the whole plan". */
export interface PantryItem {
  item_id: string;
  grams: number | null;
}

export const PANTRY_MAX_GRAMS = 5_000;

const pieces = (grams: number, start: number, th: string, en: string) => ({ grams, start, piece: [th, en] as const });
const GRAMS = { grams: 100, start: 3 };
const SMALL = { grams: 50, start: 2 };

const row = (group: PantryGroup, id: string, th: string, en: string, count?: PantryItemInfo["count"]): PantryItemInfo =>
  count ? { id, group, th, en, count } : { id, group, th, en };

export const PANTRY_ITEMS: readonly PantryItemInfo[] = [
  row("protein", "egg", "ไข่ไก่", "Eggs", pieces(50, 4, "ฟอง", "eggs")),
  row("protein", "duckegg", "ไข่เป็ด", "Duck eggs", pieces(60, 2, "ฟอง", "eggs")),
  row("protein", "saltedegg", "ไข่เค็ม", "Salted eggs", pieces(60, 2, "ฟอง", "eggs")),
  row("protein", "porkmince", "หมูสับ", "Minced pork", GRAMS),
  row("protein", "porkbelly", "หมูสามชั้น", "Pork belly", GRAMS),
  row("protein", "porkneck", "สันคอหมู", "Pork neck", GRAMS),
  row("protein", "porkrib", "ซี่โครงหมู", "Pork ribs", GRAMS),
  row("protein", "meatball", "ลูกชิ้นหมู", "Pork meatballs", GRAMS),
  row("protein", "chickbreast", "อกไก่", "Chicken breast", GRAMS),
  row("protein", "chickthigh", "น่องไก่", "Chicken legs", GRAMS),
  row("protein", "chickwing", "ปีกไก่", "Chicken wings", GRAMS),
  row("protein", "chickliver", "ตับไก่", "Chicken liver", GRAMS),
  row("protein", "tilapia", "ปลานิล", "Tilapia", GRAMS),
  row("protein", "mackerel", "ปลาทู", "Mackerel", GRAMS),
  row("protein", "shrimp", "กุ้ง", "Shrimp", GRAMS),
  row("protein", "tuna", "ทูน่ากระป๋อง", "Canned tuna", SMALL),
  row("protein", "sardine", "ปลากระป๋อง", "Canned sardines", SMALL),
  row("protein", "tofufirm", "เต้าหู้ขาว", "Firm tofu", GRAMS),
  row("protein", "tofuegg", "เต้าหู้ไข่", "Egg tofu", pieces(120, 1, "หลอด", "tubes")),
  row("protein", "soymilk", "นมถั่วเหลือง", "Soy milk", { grams: 100, start: 2 }),

  row("veg", "cabbage", "กะหล่ำปลี", "Cabbage", GRAMS),
  row("veg", "chinacab", "ผักกาดขาว", "Napa cabbage", GRAMS),
  row("veg", "morning", "ผักบุ้ง", "Morning glory", GRAMS),
  row("veg", "kale", "คะน้า", "Chinese kale", GRAMS),
  row("veg", "choy", "กวางตุ้ง", "Choy sum", GRAMS),
  row("veg", "lettuce", "ผักกาดหอม", "Lettuce", SMALL),
  row("veg", "broccoli", "บร็อคโคลี", "Broccoli", GRAMS),
  row("veg", "carrot", "แครอท", "Carrots", GRAMS),
  row("veg", "potato", "มันฝรั่ง", "Potatoes", GRAMS),
  row("veg", "pumpkin", "ฟักทอง", "Pumpkin", GRAMS),
  row("veg", "corn", "ข้าวโพด", "Sweet corn", GRAMS),
  row("veg", "babycorn", "ข้าวโพดอ่อน", "Baby corn", SMALL),
  row("veg", "tomato", "มะเขือเทศ", "Tomatoes", SMALL),
  row("veg", "cucumber", "แตงกวา", "Cucumbers", GRAMS),
  row("veg", "eggplant", "มะเขือยาว", "Long eggplant", GRAMS),
  row("veg", "luffa", "บวบ", "Luffa", GRAMS),
  row("veg", "longbean", "ถั่วฝักยาว", "Long beans", GRAMS),
  row("veg", "sprout", "ถั่วงอก", "Bean sprouts", SMALL),
  row("veg", "mushroom", "เห็ด", "Mushrooms", SMALL),
  row("veg", "onion", "หอมใหญ่", "Onions", SMALL),
  row("veg", "banana", "กล้วยหอม", "Bananas", pieces(90, 2, "ลูก", "bananas")),

  row("dry", "rice", "ข้าวสาร", "Rice"),
  row("dry", "sticky", "ข้าวเหนียว", "Sticky rice"),
  row("dry", "bread", "ขนมปัง", "Bread", pieces(30, 4, "แผ่น", "slices")),
  row("dry", "oats", "ข้าวโอ๊ต", "Oats"),
  row("dry", "glass", "วุ้นเส้น", "Glass noodles"),
  row("dry", "rnoodle", "เส้นเล็กแห้ง", "Dried rice noodles"),
  row("dry", "mama", "บะหมี่ซอง", "Instant noodles", pieces(55, 2, "ซอง", "packs")),
  row("dry", "coconut", "กะทิ", "Coconut milk"),
  row("dry", "starch", "แป้งมัน", "Tapioca starch"),

  row("season", "garlic", "กระเทียม", "Garlic"),
  row("season", "shallot", "หอมแดง", "Shallots"),
  row("season", "ginger", "ขิง", "Ginger"),
  row("season", "galangal", "ข่า", "Galangal"),
  row("season", "lemongrass", "ตะไคร้", "Lemongrass"),
  row("season", "kaffir", "ใบมะกรูด", "Makrut lime leaves"),
  row("season", "lime", "มะนาว", "Limes"),
  row("season", "birdchili", "พริกขี้หนู", "Bird's eye chilies"),
  row("season", "spurchili", "พริกชี้ฟ้า", "Red spur chilies"),
  row("season", "scallion", "ต้นหอม", "Spring onions"),
  row("season", "coriander", "ผักชี", "Coriander"),
  row("season", "holybasil", "ใบกะเพรา", "Holy basil"),
  row("season", "basil", "โหระพา", "Thai basil"),
  row("season", "oil", "น้ำมันพืช", "Cooking oil"),
  row("season", "soy", "ซีอิ๊วขาว", "Light soy sauce"),
  row("season", "fishsauce", "น้ำปลา", "Fish sauce"),
  row("season", "oyster", "ซอสหอยนางรม", "Oyster sauce"),
  row("season", "seasoning", "ซอสปรุงรส", "Seasoning sauce"),
  row("season", "salt", "เกลือ", "Salt"),
  row("season", "sugar", "น้ำตาล", "Sugar"),
  row("season", "palmsugar", "น้ำตาลมะพร้าว", "Coconut sugar"),
  row("season", "pepper", "พริกไทย", "Pepper"),
  row("season", "vinegar", "น้ำส้มสายชู", "Vinegar"),
  row("season", "ketchup", "ซอสมะเขือเทศ", "Ketchup"),
  row("season", "sriracha", "ซอสพริก", "Chili sauce"),
  row("season", "chilipaste", "น้ำพริกเผา", "Chili paste"),
  row("season", "redcurry", "พริกแกงเผ็ด", "Red curry paste"),
  row("season", "greencurry", "พริกแกงเขียวหวาน", "Green curry paste"),
  row("season", "beanpaste", "เต้าเจี้ยว", "Soybean paste"),
  row("season", "stock", "ซุปก้อน", "Stock cubes"),
];

const BY_ID = new Map(PANTRY_ITEMS.map((i) => [i.id, i]));
export const pantryItem = (id: string): PantryItemInfo | undefined => BY_ID.get(id);

/** What the photo reader found. `sure: false` is shown to the user as a question. */
export interface SeenItem {
  item_id: string;
  sure: boolean;
}

export const VISION_MAX_ITEMS = 40;

/** Longest photo we send, in base64 characters. A 1024 pixel JPEG is far below this. */
export const VISION_MAX_IMAGE_CHARS = 1_400_000;

/**
 * Checks what a server or an AI model says it saw. Only known items pass, each one once.
 * An unknown item is dropped, because a model may name real food we have no recipe for. Any extra field fails
 * the whole answer, so words written on a label in the photo have nowhere to go.
 */
export function parseSeen(input: unknown): SeenItem[] | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  if (Object.keys(input).join() !== "items") return null;
  const items = (input as { items: unknown }).items;
  if (!Array.isArray(items) || items.length > VISION_MAX_ITEMS * 3) return null;
  const seen = new Map<string, boolean>();
  for (const entry of items as unknown[]) {
    if (typeof entry !== "object" || entry === null || Object.keys(entry).sort().join() !== "item_id,sure") return null;
    const { item_id, sure } = entry as { item_id: unknown; sure: unknown };
    if (typeof item_id !== "string" || typeof sure !== "boolean") return null;
    if (BY_ID.has(item_id)) seen.set(item_id, sure || seen.get(item_id) === true);
  }
  return [...seen].slice(0, VISION_MAX_ITEMS).map(([item_id, sure]) => ({ item_id, sure }));
}
