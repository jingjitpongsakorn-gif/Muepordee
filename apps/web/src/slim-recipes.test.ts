import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseRecipes } from "@muepordee/schema";
import { slimRecipes } from "../slim-recipes.ts";

it.each(["recipes.json", "ready-made-sample.json"])("the smaller %s in the build gives exactly the same recipes", (file) => {
  const full = readFileSync(new URL(`../../../data/${file}`, import.meta.url), "utf8");
  const slim = slimRecipes(full);
  expect(parseRecipes(JSON.parse(slim))).toEqual(parseRecipes(JSON.parse(full)));
  expect(slim.length).toBeLessThan(full.length);
});
