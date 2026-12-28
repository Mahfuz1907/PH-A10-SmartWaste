import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Standard ShadCN `cn` helper for merging Tailwind classes. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
