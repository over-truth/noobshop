-- Additional controlled entry points for lookups that happen before a tenant
-- is known. Each is SECURITY DEFINER and returns only what the caller needs.

-- A signed-in user must see their own memberships before selecting a store.
CREATE POLICY memberships_self ON memberships
  FOR SELECT
  USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

-- Resolve a storefront by custom domain without opening the domains table.
CREATE OR REPLACE FUNCTION noobshop_store_by_hostname(p_host text)
RETURNS TABLE (id uuid, slug text, name text, description text, logo_url text, contact_email text,
               base_currency text, locale text, country text, settings jsonb)
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT s.id, s.slug::text, s.name::text, s.description, s.logo_url, s.contact_email,
         s.base_currency::text, s.locale::text, s.country::text, s.settings
  FROM stores s
  JOIN domains d ON d.store_id = s.id
  WHERE d.hostname = p_host AND d.verified = true
  LIMIT 1
$$;

-- Resolve the owning store for a presented public API key.
CREATE OR REPLACE FUNCTION noobshop_store_for_api_key(p_prefix text, p_hash text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT store_id FROM api_keys WHERE key_prefix = p_prefix AND key_hash = p_hash LIMIT 1
$$;
