-- Only the registered Codex client receives the MCP-specific resource audience.
CREATE OR REPLACE FUNCTION public.pk665_codex_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  claims jsonb := event->'claims';
BEGIN
  IF claims->>'client_id' = '1d47a6ec-0fdc-4f3e-b893-790daa676ca5' THEN
    claims := jsonb_set(claims, '{aud}', to_jsonb('https://phukien665q10.ap.vn/api/mcp'::text));
    claims := jsonb_set(claims, '{pk665_scope}', to_jsonb('store:drafts'::text));
  END IF;
  RETURN jsonb_set(event, '{claims}', claims);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.pk665_codex_access_token_hook(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pk665_codex_access_token_hook(jsonb) TO supabase_auth_admin;
