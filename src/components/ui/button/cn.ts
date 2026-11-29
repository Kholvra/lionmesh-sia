import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge class recipes with caller classes so the caller wins conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}
