-- Complete tenant isolation coverage:
-- 1. themes and theme_versions carry store_id but were missed by
--    0001_rls.sql (media_assets was already covered by 0003_media.sql).
--    Enable + FORCE row-level security with the same policy.
-- 2. Checkout completion (browser redirect and Stripe webhook) resolves a
--    checkout session by its bearer token before the tenant is known. Allow
--    that single lookup through a SECURITY DEFINER function returning only
--    the columns callers need, instead of relaxing RLS on checkout_sessions.

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['themes', 'theme_versions']::text[]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (store_id = noobshop_current_store()) WITH CHECK (store_id = noobshop_current_store())',
      t
    );
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION noobshop_checkout_session_by_token(p_token text)
RETURNS TABLE (id uuid, store_id uuid, token text, status text)
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT cs.id, cs.store_id, cs.token::text, cs.status::text
  FROM checkout_sessions cs
  WHERE cs.token = p_token
  LIMIT 1
$$;
