// Pure pricing rules shared by checkout and tests.
export function discountEvaluation(
  discount: { kind: "percentage" | "fixed"; value: number },
  subtotalCents: number,
): number {
  if (discount.kind === "percentage") {
    return Math.round((subtotalCents * Math.min(discount.value, 100)) / 100);
  }
  return Math.min(discount.value, subtotalCents);
}
