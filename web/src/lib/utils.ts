import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Multi-language content helpers. Content fields are stored as { en: "...", zh: "..." }.
export type LocalizedText = Record<string, string>;

export function localized(value: unknown, locale: string, fallback = "en"): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const map = value as LocalizedText;
  return map[locale] ?? map[fallback] ?? Object.values(map)[0] ?? "";
}

export function formatMoney(cents: number, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}
