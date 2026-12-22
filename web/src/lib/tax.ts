// Tax calculation for checkout. // Rates are stored in basis points (1% = 100 bps):
// the settings form collects percents and updateTaxAction converts to bps,
// including per-country overrides in tax_settings.rates.

export type TaxSettingsLike = {
  taxIncluded: boolean;
  defaultRateBps: number;
  // jsonb column: values are numbers (bps) but typed unknown by Drizzle.
  rates: unknown;
} | null | undefined;

/** Effective rate (bps) for a destination country code. */
export function pickTaxRateBps(settings: TaxSettingsLike, country: string | null | undefined): number {
  if (!settings) return 0;
  const code = (country ?? "").toUpperCase();
  const rates = settings.rates && typeof settings.rates === "object" ? (settings.rates as Record<string, unknown>) : {};
  const byCountry = code ? Number(rates[code]) : NaN;
  const bps = Number.isFinite(byCountry) && byCountry > 0 ? Math.round(byCountry) : settings.defaultRateBps;
  return Math.max(0, Math.min(10_000, bps || 0));
}

export function computeTax(input: {
  subtotalCents: number;
  discountCents: number;
  rateBps: number;
  taxIncluded: boolean;
}): { taxCents: number; totalCents: number } {
  const taxable = Math.max(0, input.subtotalCents - input.discountCents);
  if (input.rateBps <= 0) return { taxCents: 0, totalCents: taxable };
  if (input.taxIncluded) {
    // Prices already include tax: split out the tax portion of the gross.
    const taxCents = Math.round((taxable * input.rateBps) / (10_000 + input.rateBps));
    return { taxCents, totalCents: taxable };
  }
  const taxCents = Math.round((taxable * input.rateBps) / 10_000);
  return { taxCents, totalCents: taxable + taxCents };
}
