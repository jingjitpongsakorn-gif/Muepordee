/** Money is summed in satang (integers) to avoid float drift, then shown as THB. */
export const toSatang = (thb: number): number => Math.round(thb * 100);
export const toThb = (satang: number): number => satang / 100;
