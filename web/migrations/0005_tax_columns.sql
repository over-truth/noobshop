-- Record the tax portion of every checkout/order so totals can be audited
-- and shown on receipts. tax_settings (rates, included flag) already exists.
ALTER TABLE "checkout_sessions" ADD COLUMN IF NOT EXISTS "tax_cents" integer NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "tax_cents" integer NOT NULL DEFAULT 0;
