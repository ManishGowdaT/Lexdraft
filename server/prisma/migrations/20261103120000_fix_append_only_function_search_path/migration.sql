-- Fix Supabase's Function Search Path Mutable warning for the append-only
-- trigger function. This function uses no relations or unqualified objects.
BEGIN;

ALTER FUNCTION public.lexdraft_intake_append_only() SET search_path = '';

COMMIT;
