-- Media assets uploaded by merchants (product images, logos, theme assets).
CREATE TABLE IF NOT EXISTS "media_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
  "filename" varchar(255) NOT NULL,
  "mime_type" varchar(120) NOT NULL,
  "size_bytes" integer DEFAULT 0 NOT NULL,
  "storage_key" text NOT NULL,
  "url" text NOT NULL,
  "alt" varchar(255),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "media_store_idx" ON "media_assets" ("store_id");

ALTER TABLE "media_assets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "media_assets" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "media_assets"
  USING (store_id = noobshop_current_store())
  WITH CHECK (store_id = noobshop_current_store());
