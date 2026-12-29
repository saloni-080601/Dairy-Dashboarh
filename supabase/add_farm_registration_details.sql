ALTER TABLE public.dairy_farms ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE public.dairy_farms ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.create_my_dairy_farm(farm_name TEXT, farm_location TEXT, farm_phone TEXT)
RETURNS public.dairy_farms
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE caller_id UUID := auth.uid();
DECLARE created_farm public.dairy_farms;
DECLARE user_email TEXT;
BEGIN
    IF caller_id IS NULL THEN RAISE EXCEPTION 'Sign in before creating a dairy farm'; END IF;
    IF EXISTS (SELECT 1 FROM public.dairy_farm_memberships membership WHERE membership.user_id = caller_id) THEN
        RAISE EXCEPTION 'This account already belongs to a dairy farm';
    END IF;
    IF length(trim(COALESCE(farm_name, ''))) < 2 THEN RAISE EXCEPTION 'Enter a dairy farm name'; END IF;

    SELECT email INTO user_email FROM auth.users WHERE id = caller_id;
    INSERT INTO public.dairy_farms (name, location, phone, created_by)
    VALUES (trim(farm_name), trim(COALESCE(farm_location, '')), trim(COALESCE(farm_phone, '')), caller_id)
    RETURNING * INTO created_farm;
    INSERT INTO public.dairy_farm_memberships (farm_id, user_id, email, role, permissions)
    VALUES (created_farm.id, caller_id, COALESCE(user_email, caller_id::text), 'admin', '{}'::jsonb);
    INSERT INTO public.rate_settings (farm_id, setting_name, dairy_name)
    VALUES (created_farm.id, 'default', trim(farm_name));

    RETURN created_farm;
END $$;

GRANT EXECUTE ON FUNCTION public.create_my_dairy_farm(TEXT, TEXT, TEXT) TO authenticated;
