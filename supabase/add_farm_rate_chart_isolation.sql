ALTER TABLE public.dairy_farms
    ADD COLUMN IF NOT EXISTS rate_chart_enabled BOOLEAN NOT NULL DEFAULT false;

-- Keep the existing legacy farm's configured chart active. Newly created farms
-- stay without a chart unless an admin saves one for that farm.
UPDATE public.dairy_farms farm
SET rate_chart_enabled = true
WHERE farm.id = '00000000-0000-4000-8000-000000000001'
  AND EXISTS (SELECT 1 FROM public.rate_charts chart WHERE chart.farm_id = farm.id);

-- Preserve charts that were already customized on a non-legacy farm. Rows that
-- are an exact copy of the old legacy defaults remain disabled.
UPDATE public.dairy_farms farm
SET rate_chart_enabled = true
WHERE farm.id <> '00000000-0000-4000-8000-000000000001'
  AND farm.rate_chart_enabled = false
  AND EXISTS (
      SELECT 1
      FROM public.rate_charts own_chart
      LEFT JOIN public.rate_charts legacy_chart
        ON legacy_chart.farm_id = '00000000-0000-4000-8000-000000000001'
       AND legacy_chart.milk_type = own_chart.milk_type
       AND legacy_chart.clr = own_chart.clr
       AND legacy_chart.fat = own_chart.fat
      WHERE own_chart.farm_id = farm.id
        AND (legacy_chart.id IS NULL OR legacy_chart.rate <> own_chart.rate)
  );

-- New farm creation must not copy another farm's chart rows.
CREATE OR REPLACE FUNCTION public.create_my_dairy_farm(farm_name TEXT)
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
    INSERT INTO public.dairy_farms (name, created_by) VALUES (trim(farm_name), caller_id) RETURNING * INTO created_farm;
    INSERT INTO public.dairy_farm_memberships (farm_id, user_id, email, role, permissions)
    VALUES (created_farm.id, caller_id, COALESCE(user_email, caller_id::text), 'admin', '{}'::jsonb);
    INSERT INTO public.rate_settings (farm_id, setting_name, dairy_name)
    VALUES (created_farm.id, 'default', trim(farm_name));
    RETURN created_farm;
END $$;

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

GRANT EXECUTE ON FUNCTION public.create_my_dairy_farm(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_my_dairy_farm(TEXT, TEXT, TEXT) TO authenticated;
