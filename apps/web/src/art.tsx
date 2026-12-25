import type { ComponentChildren } from "preact";
import type { CookStyle, KitchenTool, Recipe } from "@muepordee/schema";
import type { Tab } from "./nav.ts";

/* Every picture here is drawn in code for this app: no image files, so it works offline.
   Only palette colours, one ink outline: enamel tableware from a market stall. */

const ICONS = {
  back: "M15 5l-7 7 7 7",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  swap: "M5 9h13l-3-3M19 15H6l3 3",
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" stroke-linejoin="miter">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Pictures for the bottom bar. The class "tint" gets its colour when the tab is open. */
export function TabArt({ tab }: { tab: Tab }) {
  return (
    <svg class="tab-art" viewBox="0 0 32 32" aria-hidden="true" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round">
      {tab === "menu" && (
        <>
          <path d="M5 28V11Q5 3 16 3t11 8v17" fill="none" />
          <path class="tint" d="M8 12h16v5H8z" />
          <path d="M8 17h16v5H8z" />
          <path class="tint" d="M8 22h16v6H8z" />
        </>
      )}
      {tab === "shop" && (
        <>
          <path d="M9 14Q9 4 16 4t7 10" fill="none" />
          <path class="tint" d="M3 13h26l-4 15H7z" />
          <path d="M11 17l1 7M16 17v7M21 17l-1 7" />
        </>
      )}
      {tab === "chat" && (
        <>
          <path class="tint" d="M3 5h26v17H15l-7 6v-6H3z" />
          <path d="M9 11h14M9 16h9" />
        </>
      )}
    </svg>
  );
}

/** Small drawings for the kitchen page. */
export function ToolArt({ tool }: { tool: KitchenTool }) {
  return (
    <svg class="row-art" viewBox="0 0 48 40" aria-hidden="true" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      {tool === "pan" && (
        <>
          <path d="M31 21h14" stroke-width="6" />
          <path d="M3 17h30l-4 12H7z" fill="var(--enamel)" />
          <path d="M3 17q4-6 9-3 3-6 8-1 8-3 13 4z" fill="#fff" />
          <circle cx="18" cy="15" r="3" fill="var(--turmeric)" stroke-width="2" />
        </>
      )}
      {tool === "pot" && (
        <>
          <path d="M9 21H4M39 21h5" stroke-width="5" />
          <path d="M9 14h30v18q0 4-4 4H13q-4 0-4-4z" fill="var(--chili)" />
          <path d="M7 14q3-7 17-7t17 7z" fill="var(--enamel-l)" />
          <path d="M22 5h4" stroke-width="4" />
        </>
      )}
      {tool === "rice_cooker" && (
        <>
          <path d="M8 16h32v14q0 7-7 7H15q-7 0-7-7z" fill="#fff" />
          <path d="M7 16Q9 5 24 5t17 11z" fill="var(--lime)" />
          <path d="M8 21h32" />
          <circle cx="24" cy="29" r="3" fill="var(--chili)" stroke-width="2" />
        </>
      )}
      {tool === "microwave" && (
        <>
          <path d="M3 8h42v25H3z" fill="var(--enamel-l)" />
          <path d="M8 13h22v15H8z" fill="var(--turmeric)" />
          <path d="M37 14v0M37 20v0M37 27v0" stroke-width="4" />
          <path d="M9 33v3M39 33v3" />
        </>
      )}
      {tool === "kettle" && (
        <>
          <path d="M34 13q9 0 9 8t-8 8" fill="none" stroke-width="3" />
          <path d="M14 17L4 13l7 14" fill="var(--turmeric)" />
          <path d="M14 11h20l3 25H10z" fill="var(--turmeric)" />
          <path d="M14 11q10-8 20 0z" fill="var(--paper)" />
        </>
      )}
      {tool === "electric_pan" && (
        <>
          <path d="M8 18H3M40 18h5" stroke-width="5" />
          <path d="M6 15h36l-4 14H10z" fill="var(--enamel)" />
          <path d="M9 15q4-9 15-9t15 9z" fill="var(--enamel-l)" />
          <path d="M22 4h4" stroke-width="4" />
          <path d="M13 29h22v6H13z" fill="var(--paper)" />
          <circle cx="24" cy="32" r="1.4" fill="var(--chili)" />
        </>
      )}
      {tool === "electric_pot" && (
        <>
          <path d="M9 18H4M39 18h5" stroke-width="5" />
          <path d="M9 12h30v14q0 3-3 3H12q-3 0-3-3z" fill="var(--turmeric)" />
          <path d="M15 12q2-7 6-3 3-6 7 0 4-3 6 3z" fill="var(--lime)" />
          <path d="M12 29h24v7H12z" fill="var(--paper)" />
          <path d="M19 32.5h10" stroke="var(--chili)" />
        </>
      )}
      {tool === "multi_cooker" && (
        <>
          <path d="M8 14h32v17q0 5-5 5H13q-5 0-5-5z" fill="var(--enamel)" />
          <path d="M6 14q3-7 18-7t18 7z" fill="var(--paper)" />
          <path d="M24 7V3M20 3h8" stroke-width="3" />
          <path d="M15 20h18v9H15z" fill="var(--turmeric-l)" />
          <path d="M20 24.5h8" />
        </>
      )}
      {tool === "slow_cooker" && (
        <>
          <path d="M8 22H4M40 22h4" stroke-width="5" />
          <path d="M7 16h34l-2 15q-1 5-6 5H15q-5 0-6-5z" fill="var(--chili)" />
          <path d="M8 16q3-8 16-8t16 8z" fill="var(--enamel-l)" />
          <path d="M24 8V5" stroke-width="4" />
          <circle cx="24" cy="27" r="4" fill="var(--paper)" stroke-width="2" />
          <path d="M24 27v-3" stroke-width="2" />
        </>
      )}
      {tool === "steamer" && (
        <>
          <path d="M8 25h32v11H8z" fill="var(--turmeric)" />
          <path d="M8 14h32v11H8z" fill="var(--turmeric-l)" />
          <path d="M8 30.5h32M8 19.5h32" stroke-width="1.6" />
          <path d="M17 9q-3-3 0-6M24 9q-3-3 0-6M31 9q-3-3 0-6" fill="none" />
        </>
      )}
      {tool === "air_fryer" && (
        <>
          <path d="M10 4h28q3 0 3 4v24q0 4-4 4H11q-4 0-4-4V8q0-4 3-4z" fill="var(--lime)" />
          <path d="M7 19h34" />
          <path d="M18 26h12" stroke-width="6" />
          <circle cx="24" cy="11.5" r="3" fill="var(--paper)" stroke-width="2" />
        </>
      )}
      {tool === "oven" && (
        <>
          <path d="M6 4h36v32H6z" fill="var(--paper)" />
          <path d="M11 17h26v14H11z" fill="var(--turmeric)" />
          <path d="M11 25h26" stroke-width="1.8" />
          <path d="M13 10.5v0M20 10.5v0M35 10.5h-7" stroke-width="4" />
        </>
      )}
      {tool === "grill" && (
        <>
          <path d="M5 20h38l-4 11H9z" fill="var(--chili)" />
          <path d="M13 31l-2 5M35 31l2 5" />
          <path d="M12 20v-6M20 20v-6M28 20v-6M36 20v-6" stroke-width="1.8" />
          <path d="M9 14q0-6 7-6h16q7 0 7 6z" fill="var(--turmeric)" />
        </>
      )}
    </svg>
  );
}

/** A frozen meal box: a snowflake on the lid and a slot that shows the food. */
export function ReadyArt() {
  return (
    <svg class="row-art" viewBox="0 0 48 40" aria-hidden="true" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      <path d="M4 8h40v27H4z" fill="var(--enamel-l)" />
      <path d="M4 25h40v10H4z" fill="var(--chili)" />
      <path d="M24 10.5v12M18.8 13.5l10.4 6M29.2 13.5l-10.4 6" fill="none" />
      <path d="M12 30h24" stroke="var(--paper)" />
    </svg>
  );
}

/** Small drawings for the cooking style page. */
export function StyleArt({ style }: { style: CookStyle | "any" }) {
  if (style === "one_pot") return <ToolArt tool="pot" />;
  return (
    <svg class="row-art" viewBox="0 0 48 40" aria-hidden="true" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      {style === "any" && (
        <>
          <circle cx="15" cy="16" r="12" fill="var(--lime)" />
          <circle cx="15" cy="16" r="6" />
          <circle cx="33" cy="24" r="12" fill="var(--chili)" />
          <circle cx="33" cy="24" r="6" />
        </>
      )}
      {style === "easy" && (
        <>
          <path d="M9 17q3-12 15-12t15 12z" fill="#fff" />
          <circle cx="19" cy="12" r="2.6" fill="var(--chili)" stroke-width="2" />
          <circle cx="29" cy="12" r="2.6" fill="var(--lime)" stroke-width="2" />
          <path d="M8 22H3M40 22h5" stroke-width="5" />
          <path d="M8 17h32v14q0 5-5 5H13q-5 0-5-5z" fill="var(--turmeric)" />
        </>
      )}
      {style === "soup" && (
        <>
          <path d="M17 4q-4 4 0 8M27 4q-4 4 0 8" fill="none" />
          <path d="M6 19h34c0 11-7 17-17 17S6 30 6 19z" fill="var(--enamel)" />
          <path d="M3 16h40v5H3z" fill="var(--turmeric-l)" />
        </>
      )}
      {style === "batch" && (
        <>
          <path d="M9 27h30v10H9z" fill="var(--chili)" />
          <path d="M9 17h30v10H9z" fill="var(--turmeric)" />
          <path d="M9 7h30v10H9z" fill="var(--lime)" />
          <path d="M7 7h34M7 17h34M7 27h34" stroke-width="4" />
        </>
      )}
    </svg>
  );
}

/** One colour per question. The page top uses the same colour, so each page fills "its" tier. */
const TIERS = ["var(--turmeric)", "var(--lime)", "var(--enamel)", "var(--enamel-l)", "var(--lime)", "var(--turmeric)", "var(--chili)", "var(--lime)"];
const DARK = ["var(--enamel)", "var(--chili)"];
const TIER_H = 21;

/** A tiffin carrier (ปิ่นโต): one tier is added for every answered question, and the lid closes at the end. */
export function Pinto({ tiers = TIERS.length, closed = false }: { tiers?: number; closed?: boolean }) {
  const top = 212 - TIERS.length * TIER_H;
  return (
    <svg class="pinto" viewBox="0 0 150 220" aria-hidden="true">
      <path d={`M17 216V${top - 8}Q17 12 75 12T133 ${top - 8}V216`} fill="none" stroke="var(--ink)" stroke-width="5" />
      <rect x="52" y="4" width="46" height="15" rx="4" fill="var(--paper)" stroke="var(--ink)" stroke-width="4" />
      <path d="M10 216h130" stroke="var(--ink)" stroke-width="8" />
      {TIERS.map((color, i) => {
        const y = 212 - (i + 1) * TIER_H;
        if (i >= tiers) {
          return <rect key={i} x="28" y={y + 2} width="94" height={TIER_H - 4} rx="4" fill="var(--paper)" fill-opacity=".3" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 5" />;
        }
        const petal = DARK.includes(color) ? "var(--paper)" : "var(--chili)";
        return (
          <g key={i} class={i === tiers - 1 && !closed ? "tier drop" : "tier"}>
            <rect x="25" y={y} width="100" height={TIER_H} rx="4" fill={color} stroke="var(--ink)" stroke-width="4" />
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx="75" cy={y + TIER_H / 2 - 4.5} r="3" fill={petal} transform={`rotate(${a} 75 ${y + TIER_H / 2})`} />
            ))}
            <circle cx="75" cy={y + TIER_H / 2} r="2" fill="var(--turmeric-l)" />
          </g>
        );
      })}
      {closed && (
        <g class="tier drop">
          <path d={`M23 ${top}q4-20 52-20t52 20z`} fill="var(--turmeric)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" />
        </g>
      )}
    </svg>
  );
}

/** The table for this group: one plate each, and a small one for a child, who eats about half. */
export function Plates({ adults, children }: { adults: number; children: number }) {
  const plate = (key: string, rim: string, kid: boolean) => (
    <svg key={key} class={kid ? "plate kid" : "plate"} viewBox="0 0 64 64" stroke="var(--ink)">
      <circle cx="32" cy="32" r="29" fill={rim} stroke-width={kid ? 5 : 3} />
      <circle cx="32" cy="32" r="20" fill="var(--paper)" stroke-width={kid ? 4 : 2.5} />
    </svg>
  );
  return (
    <div class="plates" aria-hidden="true">
      {Array.from({ length: adults }, (_, i) => plate(`a${i}`, "var(--enamel)", false))}
      {Array.from({ length: children }, (_, i) => plate(`c${i}`, "var(--turmeric)", true))}
    </div>
  );
}

/** The money meter: an enamel bowl that fills up as the budget is used. Over budget it is full to the rim. */
export function BowlMeter({ percent }: { percent: number }) {
  const full = Math.min(100, Math.max(0, percent));
  const level = 88 - full * 0.7;
  return (
    <svg class="bowl" viewBox="0 0 132 98" role="img" aria-label={`${percent}%`}>
      <clipPath id="bowl-inside">
        <path d="M14 16h104c0 46-20 72-52 72S14 62 14 16z" />
      </clipPath>
      <g clip-path="url(#bowl-inside)">
        <path d="M0 0h132v98H0z" fill="var(--paper)" />
        <g class="bowl-fill" style={{ transform: `translateY(${level}px)` }}>
          <path d="M-4 0h140v100H-4z" fill="var(--turmeric)" stroke="var(--ink)" stroke-width="3" />
        </g>
      </g>
      <path d="M14 16h104c0 46-20 72-52 72S14 62 14 16z" fill="none" stroke="var(--ink)" stroke-width="4" />
      <path d="M44 93h44" stroke="var(--ink)" stroke-width="7" />
      <rect x="4" y="7" width="124" height="13" rx="4" fill="var(--turmeric-l)" stroke="var(--ink)" stroke-width="4" />
      <text x="66" y="60" text-anchor="middle">{percent}%</text>
    </svg>
  );
}

const TOPPING: Record<string, ComponentChildren> = {
  egg: (
    <>
      <path d="M33 47c-6-7 1-16 9-14 4-7 17-6 18 2 8 1 9 11 2 14-3 7-13 6-16 2-5 3-11 1-13-4z" fill="#fff" />
      <circle cx="48" cy="43" r="7" fill="var(--turmeric)" />
    </>
  ),
  chicken: (
    <>
      <path d="M58 52l8 8" stroke-width="7" stroke-linecap="round" />
      <path d="M59 53l6 6" stroke="#fff" stroke-width="3" stroke-linecap="round" />
      <path d="M33 40c0-9 9-14 17-10 9 4 13 14 9 22-7 5-26 4-26-12z" fill="var(--turmeric)" />
      <path d="M39 38c1-3 4-5 7-4M44 46h1M51 42h1" fill="none" stroke-linecap="round" />
    </>
  ),
  pork: (
    <>
      {[0, 11, 22].map((x) => (
        <g key={x} transform={`rotate(-14 48 45) translate(${x} 0)`}>
          <rect x="28" y="33" width="14" height="24" rx="4" fill="var(--chili)" />
          <path d="M35 36v18" stroke="var(--turmeric-l)" stroke-width="3" />
        </g>
      ))}
    </>
  ),
  fish_seafood: (
    <>
      <path d="M59 45l12-8v16z" fill="var(--enamel)" />
      <path d="M26 45c8-14 27-14 35 0-8 14-27 14-35 0z" fill="var(--enamel-l)" />
      <circle cx="35" cy="42" r="2" fill="var(--ink)" stroke="none" />
      <path d="M44 38c4 4 4 10 0 14" fill="none" stroke-linecap="round" />
    </>
  ),
  tofu: (
    <>
      <path d="M30 41h17v15H30zM49 41h17v15H49z" fill="#fff" />
      <path d="M39 27h17v14H39z" fill="var(--turmeric-l)" />
    </>
  ),
  vegetable: (
    <>
      <path d="M46 57c-16-3-19-17-13-26 11 2 18 12 13 26z" fill="var(--enamel)" />
      <path d="M49 57c-3-14 5-24 17-25 4 12-3 24-17 25z" fill="var(--lime)" />
      <path d="M50 56c2-7 6-13 10-17" fill="none" stroke-linecap="round" />
    </>
  ),
};

/** Rim colour of the enamel plate. */
const RIM: Record<string, string> = {
  egg: "var(--enamel)",
  chicken: "var(--chili)",
  pork: "var(--lime)",
  fish_seafood: "var(--turmeric)",
  tofu: "var(--enamel)",
  vegetable: "var(--turmeric)",
};

/** A small picture of the kind of dish (from its protein), not a photo of the real dish. */
export function FoodArt({ recipe }: { recipe: Recipe }) {
  const kind = recipe.protein_source === "veg" ? "vegetable" : recipe.protein_source;
  const soup = /ต้ม|แกง|ซุป|โจ๊ก|ตุ๋น/.test(recipe.name_th) && !/ไข่ต้ม|ต้มสุก/.test(recipe.name_th);
  const rim = RIM[kind] ?? "var(--enamel)";
  const topping = TOPPING[kind] ?? TOPPING["vegetable"];
  return (
    <svg class="food" viewBox="2 8 92 80" aria-hidden="true" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      {soup ? (
        <>
          <g transform="translate(0 -1)">{topping}</g>
          <path d="M12 54h72c0 18-13 28-36 28S12 72 12 54z" fill="var(--paper)" stroke-width="3" />
          <path d="M8 48h80v8H8z" fill={rim} stroke-width="3" />
          <path d="M34 84h28" stroke-width="5" />
        </>
      ) : (
        <>
          <ellipse cx="48" cy="52" rx="43" ry="33" fill={rim} stroke-width="3" />
          <ellipse cx="48" cy="50" rx="35" ry="26" fill="var(--paper)" />
          <g transform="translate(0 6)">{topping}</g>
        </>
      )}
    </svg>
  );
}
