-- Tenant isolation guard function used by the RLS policies.
CREATE OR REPLACE FUNCTION noobshop_current_store() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.store_id', true), '')::uuid $$;

-- Enable and enforce row-level security on every tenant-scoped table.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'memberships','domains','products','product_variants','collections','carts',
    'checkout_sessions','orders','order_items','fulfillments','refunds','discounts',
    'email_subscribers','abandoned_checkouts','popups','pages','shipping_profiles',
    'shipping_rates','tax_settings','currency_rates','api_keys','webhook_endpoints',
    'webhook_deliveries','audit_logs','email_messages'
  ]::text[]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (store_id = noobshop_current_store()) WITH CHECK (store_id = noobshop_current_store())',
      t
    );
  END LOOP;
END $$;

-- Storefronts are looked up by slug before a tenant is known: allow a narrow
-- read-only view through a security definer function instead of relaxing RLS.
CREATE OR REPLACE FUNCTION noobshop_store_by_slug(p_slug text)
RETURNS TABLE (id uuid, slug text, name text, settings jsonb, locale text, base_currency text)
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT s.id, s.slug::text, s.name::text, s.settings, s.locale::text, s.base_currency::text
  FROM stores s WHERE s.slug = p_slug
$$;
