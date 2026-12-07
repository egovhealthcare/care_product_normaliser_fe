import { TRAILING_ZERO } from "./rules";

/** Numbers written with a trailing zero ("5.0", "10.00") in a name. */
export const trailingZeros = (name: string): string[] => name.match(TRAILING_ZERO) ?? [];
