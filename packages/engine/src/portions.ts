/**
 * How much one child eats compared with one adult. A simple planning estimate, not nutrition advice.
 * The app says so next to the number, and the recipe page lets people change the amount.
 */
export const CHILD_PORTION = 0.5;

/** Adult-size portions per meal. `people` is everyone, `children` is how many of them are children. */
export function portionsFor(req: { people: number; children?: number }): number {
  const children = req.children ?? 0;
  return req.people - children + children * CHILD_PORTION;
}
