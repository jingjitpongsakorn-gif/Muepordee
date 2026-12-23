import type { ComponentChildren } from "preact";
import type { Recipe } from "@muepordee/schema";

/* Every picture here is drawn in code for this app: no image files, so it works offline. */

const ICONS = {
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  menu: "M5 11h14c0 5-3 8-7 8s-7-3-7-8zM9 4v3M12 3v4M15 4v3",
  shop: "M4 9h16l-1.6 10H5.6L4 9zM8.5 9l2-5M15.5 9l-2-5",
  chat: "M4 5h16v11h-8l-4 4v-4H4z",
  edit: "M5 19h4L19 9l-4-4L5 15z",
  swap: "M5 9h13l-3-3M19 15H6l3 3",
  heart: "M12 19s-7-4.4-7-9.3A3.8 3.8 0 0 1 12 7.6a3.8 3.8 0 0 1 7 2.1C19 14.6 12 19 12 19z",
  clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.5l3 1.5",
} as const;

export function Icon({ name, fill = false }: { name: keyof typeof ICONS; fill?: boolean }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? "currentColor" : "none"} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

const TIERS = ["var(--chili)", "var(--turmeric)", "var(--enamel)", "var(--lime)", "var(--paper)", "var(--chili)"];
const TIER_H = 27;

/** A tiffin carrier (ปิ่นโต): one tier is added for every answered question, and the lid closes at the end. */
export function Pinto({ tiers, closed = false }: { tiers: number; closed?: boolean }) {
  const top = 212 - TIERS.length * TIER_H;
  return (
    <svg class="pinto" viewBox="0 0 150 226" aria-hidden="true">
      <g fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d={`M17 214V${top - 8}Q17 12 75 12T133 ${top - 8}V214`} />
      </g>
      <rect x="52" y="4" width="46" height="15" rx="7.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="4" />
      <path d="M12 216h126" stroke="var(--ink)" stroke-width="7" stroke-linecap="round" />
      {TIERS.map((color, i) => {
        const y = 212 - (i + 1) * TIER_H;
        if (i >= tiers) {
          return <rect key={i} x="27" y={y + 2} width="96" height={TIER_H - 5} rx="7" fill="var(--paper)" opacity=".34" />;
        }
        const petal = color === "var(--paper)" || color === "var(--turmeric)" || color === "var(--lime)" ? "var(--chili)" : "var(--paper)";
        return (
          <g key={i} class={i === tiers - 1 ? "tier drop" : "tier"}>
            <rect x="25" y={y} width="100" height={TIER_H} rx="7" fill={color} stroke="var(--ink)" stroke-width="4" />
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx="75" cy={y + 9} r="3" fill={petal} transform={`rotate(${a} 75 ${y + 13.5})`} />
            ))}
            <circle cx="75" cy={y + 13.5} r="2" fill="var(--turmeric-l)" />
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

const TOPPING: Record<string, ComponentChildren> = {
  egg: (
    <>
      <path d="M33 47c-6-7 1-16 9-14 4-7 17-6 18 2 8 1 9 11 2 14-3 7-13 6-16 2-5 3-11 1-13-4z" fill="#fff" stroke="var(--ink)" stroke-width="2.5" />
      <circle cx="48" cy="43" r="7" fill="var(--turmeric)" />
    </>
  ),
  chicken: (
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      <path d="M58 52l8 8" stroke-width="7" stroke-linecap="round" />
      <path d="M59 53l6 6" stroke="#fff" stroke-width="3.5" stroke-linecap="round" />
      <path d="M33 40c0-9 9-14 17-10 9 4 13 14 9 22-7 5-26 4-26-12z" fill="#c9782f" />
      <path d="M39 38c1-3 4-5 7-4" fill="none" stroke="#fce3a4" stroke-linecap="round" />
    </g>
  ),
  pork: (
    <g stroke="var(--ink)" stroke-width="2.5">
      {[0, 11, 22].map((x) => (
        <g key={x} transform={`rotate(-14 48 45) translate(${x} 0)`}>
          <rect x="28" y="33" width="14" height="24" rx="6" fill="#e58a76" />
          <path d="M33 37v16" stroke="#fff4dc" stroke-linecap="round" />
        </g>
      ))}
    </g>
  ),
  fish_seafood: (
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      <path d="M59 45l12-8v16z" fill="var(--enamel)" />
      <path d="M26 45c8-14 27-14 35 0-8 14-27 14-35 0z" fill="#7fbac2" />
      <circle cx="35" cy="42" r="2" fill="var(--ink)" stroke="none" />
      <path d="M44 38c4 4 4 10 0 14" fill="none" stroke-linecap="round" />
    </g>
  ),
  tofu: (
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      <rect x="30" y="41" width="17" height="15" rx="3" fill="#fff" />
      <rect x="49" y="41" width="17" height="15" rx="3" fill="#fff" />
      <rect x="39" y="28" width="17" height="15" rx="3" fill="#fce3a4" />
    </g>
  ),
  vegetable: (
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      <path d="M46 57c-16-3-19-17-13-26 11 2 18 12 13 26z" fill="#7fae3c" />
      <path d="M49 57c-3-14 5-24 17-25 4 12-3 24-17 25z" fill="var(--lime)" />
      <path d="M47 56c-2-8-5-13-9-18M50 56c2-7 6-13 10-17" fill="none" stroke-linecap="round" />
    </g>
  ),
};

const TILE: Record<string, string> = {
  egg: "var(--turmeric-l)",
  chicken: "var(--lime)",
  pork: "var(--enamel-l)",
  fish_seafood: "var(--turmeric-l)",
  tofu: "var(--enamel-l)",
  vegetable: "var(--turmeric)",
};

/** A small picture of the kind of dish (from its protein), not a photo of the real dish. */
export function FoodArt({ recipe }: { recipe: Recipe }) {
  const kind = recipe.protein_source === "veg" ? "vegetable" : recipe.protein_source;
  const soup = /ต้ม|แกง|ซุป|โจ๊ก|ตุ๋น/.test(recipe.name_th) && !/ไข่ต้ม|ต้มสุก/.test(recipe.name_th);
  return (
    <svg class="food" viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="22" fill={TILE[kind] ?? "var(--turmeric-l)"} />
      {soup ? (
        <>
          <g transform="translate(0 -1)">{TOPPING[kind] ?? TOPPING["vegetable"]}</g>
          <path d="M14 51h68c0 19-13 30-34 30S14 70 14 51z" fill="var(--paper)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" />
          <path d="M20 60c7 4 13-3 20 0s12 4 18 0 11-2 17 1" fill="none" stroke="var(--chili)" stroke-width="3" stroke-linecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="48" cy="52" rx="39" ry="31" fill="var(--paper)" stroke="var(--ink)" stroke-width="3" />
          <ellipse cx="48" cy="50" rx="29" ry="21" fill="none" stroke="var(--line)" stroke-width="3" />
          <g transform="translate(0 4)">{TOPPING[kind] ?? TOPPING["vegetable"]}</g>
        </>
      )}
    </svg>
  );
}
