-- Review and apply in a staging project before production. Existing admins
-- remain eligible without approval, provided their profile is not disabled.
BEGIN;
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT public.has_role(_user_id, 'admin')
    AND EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _user_id AND is_disabled IS FALSE)
$$;

CREATE OR REPLACE FUNCTION public.can_access_datasets(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _user_id
    AND is_disabled IS FALSE AND (is_approved IS TRUE OR public.has_role(_user_id, 'admin')))
$$;

-- Signup's SECURITY DEFINER trigger creates profiles. Do not allow users
-- to insert a profile with self-selected approval or disabled flags.
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

DROP POLICY IF EXISTS "Authenticated users can view processed datasets" ON public.datasets;
CREATE POLICY "Eligible users can view processed datasets"
ON public.datasets FOR SELECT TO authenticated
USING (status = 'completed' AND public.can_access_datasets(auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can view dataset files" ON storage.objects;
CREATE POLICY "Eligible users can view completed dataset files"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'datasets' AND public.can_access_datasets(auth.uid())
  AND EXISTS (SELECT 1 FROM public.datasets d WHERE d.file_path = storage.objects.name AND d.status = 'completed'));

-- Service-role-only RPC: the authenticated Edge Function checks the acting admin.
CREATE OR REPLACE FUNCTION public.set_user_role_atomic(target_user_id uuid, target_role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE user_id = target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Target profile not found'; END IF;
  DELETE FROM public.user_roles WHERE user_id = target_user_id;
  INSERT INTO public.user_roles(user_id, role) VALUES (target_user_id, target_role);
END;
$$;
REVOKE ALL ON FUNCTION public.set_user_role_atomic(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_role_atomic(uuid, public.app_role) TO service_role;
COMMIT;
