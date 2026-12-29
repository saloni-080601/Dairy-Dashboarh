-- Multi-dairy tenancy foundation.
-- Each auth user belongs to exactly one farm. Existing data is assigned to one
-- legacy farm so the current installation remains accessible after migration.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.dairy_farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL CHECK (length(trim(name)) > 0),
    location TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    rate_chart_enabled BOOLEAN NOT NULL DEFAULT false,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.dairy_farms ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE public.dairy_farms ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE public.dairy_farms ADD COLUMN IF NOT EXISTS rate_chart_enabled BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.dairy_farm_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES public.dairy_farms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
    permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (farm_id, email)
);

CREATE TABLE IF NOT EXISTS public.rate_charts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID,
    milk_type VARCHAR(20) NOT NULL CHECK (milk_type IN ('cow', 'buffalo')),
    clr INTEGER NOT NULL CHECK (clr >= 20 AND clr <= 40),
    fat NUMERIC(4, 1) NOT NULL CHECK (fat >= 0 AND fat <= 20),
    rate NUMERIC(6, 2) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.farm_sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID,
    sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
    customer_name TEXT NOT NULL DEFAULT '',
    product_name TEXT NOT NULL,
    quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT 'L',
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.farm_inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    quantity NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    unit TEXT NOT NULL DEFAULT 'kg',
    reorder_level NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (farm_id, name)
);

CREATE TABLE IF NOT EXISTS public.cow_breeding_attempts (
    id TEXT PRIMARY KEY,
    cow_id VARCHAR(50) NOT NULL,
    heat_date DATE,
    ai_date DATE,
    sire_code VARCHAR(100),
    technician VARCHAR(100),
    result VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (result IN ('pending', 'pregnant', 'not_pregnant', 'repeat_heat')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dairy_farm_memberships_farm ON public.dairy_farm_memberships (farm_id, is_active);

-- Preserve existing single-farm data in one farm, and attach current auth users.
INSERT INTO public.dairy_farms (id, name)
VALUES (
    '00000000-0000-4000-8000-000000000001',
    COALESCE((SELECT NULLIF(trim(dairy_name), '') FROM public.rate_settings ORDER BY updated_at DESC NULLS LAST LIMIT 1), 'My Dairy Farm')
)
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
    owner_user_id UUID;
    existing_user RECORD;
    active_count INTEGER;
    admin_count INTEGER;
    assigned_role TEXT;
    should_be_active BOOLEAN;
BEGIN
    SELECT id INTO owner_user_id
    FROM auth.users
    WHERE COALESCE(raw_app_meta_data ->> 'role', '') = 'admin'
    ORDER BY created_at
    LIMIT 1;

    IF owner_user_id IS NULL THEN
        SELECT id INTO owner_user_id FROM auth.users ORDER BY created_at LIMIT 1;
    END IF;

    UPDATE public.dairy_farms
    SET created_by = owner_user_id
    WHERE id = '00000000-0000-4000-8000-000000000001' AND created_by IS NULL;

    -- Keep every legacy login represented in memberships, while activating no
    -- more than the supported three users. Prefer the selected owner, then oldest users.
    FOR existing_user IN
        SELECT u.id, u.email
        FROM auth.users u
        WHERE NOT EXISTS (
            SELECT 1 FROM public.dairy_farm_memberships membership WHERE membership.user_id = u.id
        )
        ORDER BY (u.id = owner_user_id) DESC, u.created_at
    LOOP
        SELECT count(*) FILTER (WHERE is_active),
               count(*) FILTER (WHERE is_active AND role = 'admin')
        INTO active_count, admin_count
        FROM public.dairy_farm_memberships
        WHERE farm_id = '00000000-0000-4000-8000-000000000001';

        assigned_role := CASE WHEN existing_user.id = owner_user_id AND admin_count = 0 THEN 'admin' ELSE 'staff' END;
        should_be_active := active_count < 3;

        INSERT INTO public.dairy_farm_memberships (farm_id, user_id, email, role, permissions, is_active)
        VALUES (
            '00000000-0000-4000-8000-000000000001'::uuid,
            existing_user.id,
            COALESCE(existing_user.email, existing_user.id::text),
            assigned_role,
            CASE WHEN assigned_role = 'admin' THEN '{}'::jsonb ELSE '{"milk_collection": true, "cattle": true}'::jsonb END,
            should_be_active
        );
    END LOOP;
END $$;

-- Add tenant keys to every existing farm-owned data table.
ALTER TABLE public.milk_entries ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.rate_settings ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.cows ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.cow_milk_records ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.calves ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.cow_breeding ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.cow_breeding_attempts ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.cow_health_records ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.farm_sales ADD COLUMN IF NOT EXISTS farm_id UUID;
ALTER TABLE public.farm_inventory_items ADD COLUMN IF NOT EXISTS farm_id UUID;

UPDATE public.milk_entries SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.rate_settings SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.cows SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.cow_milk_records SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.expenses SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.calves SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.cow_breeding SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.cow_breeding_attempts SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.cow_health_records SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.farm_sales SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;
UPDATE public.farm_inventory_items SET farm_id = '00000000-0000-4000-8000-000000000001' WHERE farm_id IS NULL;

ALTER TABLE public.milk_entries ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.rate_settings ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.cows ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.cow_milk_records ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.expenses ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.calves ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.cow_breeding ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.cow_breeding_attempts ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.cow_health_records ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.farm_sales ALTER COLUMN farm_id SET NOT NULL;
ALTER TABLE public.farm_inventory_items ALTER COLUMN farm_id SET NOT NULL;

-- Keep multiple collection batches for the same date/session. Farm isolation
-- is enforced by RLS; date/session is not a tenant key and may already repeat.
ALTER TABLE public.milk_entries DROP CONSTRAINT IF EXISTS unique_date_session;
ALTER TABLE public.calves DROP CONSTRAINT IF EXISTS calves_tag_number_key;
ALTER TABLE public.calves ADD CONSTRAINT calves_tag_number_key UNIQUE (farm_id, tag_number);

DO $$
BEGIN
    IF to_regclass('public.rate_charts') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.rate_charts ADD COLUMN IF NOT EXISTS farm_id UUID';
        EXECUTE 'UPDATE public.rate_charts SET farm_id = ''00000000-0000-4000-8000-000000000001'' WHERE farm_id IS NULL';
        EXECUTE 'ALTER TABLE public.rate_charts ALTER COLUMN farm_id SET NOT NULL';
        EXECUTE 'ALTER TABLE public.rate_charts DROP CONSTRAINT IF EXISTS unique_rate_lookup';
        EXECUTE 'ALTER TABLE public.rate_charts ADD CONSTRAINT unique_rate_lookup UNIQUE (farm_id, milk_type, clr, fat)';
        EXECUTE 'ALTER TABLE public.rate_charts DROP CONSTRAINT IF EXISTS rate_charts_farm_id_fkey';
        EXECUTE 'ALTER TABLE public.rate_charts ADD CONSTRAINT rate_charts_farm_id_fkey FOREIGN KEY (farm_id) REFERENCES public.dairy_farms(id) ON DELETE CASCADE';
        UPDATE public.dairy_farms farm
        SET rate_chart_enabled = true
        WHERE farm.id = '00000000-0000-4000-8000-000000000001'
          AND EXISTS (SELECT 1 FROM public.rate_charts chart WHERE chart.farm_id = farm.id);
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
    END IF;
END $$;

-- Cow IDs such as G1 are farm-local, so their keys and milk-record reference
-- must include farm_id instead of being globally unique.
DO $$
DECLARE
    constraint_row RECORD;
BEGIN
    FOR constraint_row IN
        SELECT conname FROM pg_constraint
        WHERE conrelid = 'public.cow_milk_records'::regclass AND contype = 'f'
    LOOP
        EXECUTE format('ALTER TABLE public.cow_milk_records DROP CONSTRAINT %I', constraint_row.conname);
    END LOOP;
    ALTER TABLE public.cow_milk_records DROP CONSTRAINT IF EXISTS unique_cow_date_session;
    ALTER TABLE public.cows DROP CONSTRAINT IF EXISTS cows_name_key;
    ALTER TABLE public.cows DROP CONSTRAINT IF EXISTS cows_pkey;
    ALTER TABLE public.cows ADD CONSTRAINT cows_pkey PRIMARY KEY (farm_id, id);
    ALTER TABLE public.cow_milk_records
        ADD CONSTRAINT cow_milk_records_farm_cow_fkey
        FOREIGN KEY (farm_id, cow_id) REFERENCES public.cows (farm_id, id) ON DELETE CASCADE;
    ALTER TABLE public.cow_milk_records
        ADD CONSTRAINT unique_cow_date_session UNIQUE (farm_id, cow_id, date, session);
END $$;

DO $$
DECLARE table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'milk_entries', 'rate_settings', 'cows', 'cow_milk_records', 'expenses', 'calves',
        'cow_breeding', 'cow_breeding_attempts', 'cow_health_records', 'farm_sales', 'farm_inventory_items'
    ] LOOP
        EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', table_name, table_name || '_farm_id_fkey');
        EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (farm_id) REFERENCES public.dairy_farms(id) ON DELETE CASCADE', table_name, table_name || '_farm_id_fkey');
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.current_user_farm_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT farm_id FROM public.dairy_farm_memberships
    WHERE user_id = auth.uid() AND is_active = true
    LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.current_user_farm_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.dairy_farm_memberships
    WHERE user_id = auth.uid() AND is_active = true
    LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.has_farm_permission(permission_key TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE((
        SELECT role = 'admin' OR COALESCE((permissions ->> permission_key)::boolean, false)
        FROM public.dairy_farm_memberships
        WHERE user_id = auth.uid() AND is_active = true
        LIMIT 1
    ), false)
$$;

CREATE OR REPLACE FUNCTION public.assign_current_farm_id()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE assigned_farm UUID := public.current_user_farm_id();
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN NEW;
    END IF;
    IF assigned_farm IS NULL THEN
        RAISE EXCEPTION 'User is not assigned to an active dairy farm';
    END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.farm_id := assigned_farm;
    ELSIF OLD.farm_id <> assigned_farm OR NEW.farm_id <> OLD.farm_id THEN
        RAISE EXCEPTION 'Farm ownership cannot be changed';
    END IF;
    RETURN NEW;
END $$;

DO $$
DECLARE table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'milk_entries', 'rate_settings', 'cows', 'cow_milk_records', 'expenses',
        'calves', 'cow_breeding', 'cow_breeding_attempts', 'cow_health_records', 'farm_sales', 'farm_inventory_items'
    ] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS assign_current_farm_id ON public.%I', table_name);
        EXECUTE format('CREATE TRIGGER assign_current_farm_id BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.assign_current_farm_id()', table_name);
    END LOOP;
    IF to_regclass('public.rate_charts') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS assign_current_farm_id ON public.rate_charts';
        EXECUTE 'CREATE TRIGGER assign_current_farm_id BEFORE INSERT OR UPDATE ON public.rate_charts FOR EACH ROW EXECUTE FUNCTION public.assign_current_farm_id()';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_farm_user_limit()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE active_count INTEGER;
DECLARE admin_count INTEGER;
BEGIN
    IF NEW.is_active THEN
        SELECT count(*) FILTER (WHERE is_active), count(*) FILTER (WHERE is_active AND role = 'admin')
        INTO active_count, admin_count
        FROM public.dairy_farm_memberships
        WHERE farm_id = NEW.farm_id AND id IS DISTINCT FROM NEW.id;
        IF active_count >= 3 THEN RAISE EXCEPTION 'A dairy farm can have at most 3 active users'; END IF;
        IF NEW.role = 'admin' AND admin_count >= 1 THEN RAISE EXCEPTION 'A dairy farm can have only one admin'; END IF;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS enforce_farm_user_limit ON public.dairy_farm_memberships;
CREATE TRIGGER enforce_farm_user_limit BEFORE INSERT OR UPDATE ON public.dairy_farm_memberships
FOR EACH ROW EXECUTE FUNCTION public.enforce_farm_user_limit();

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

ALTER TABLE public.dairy_farms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dairy_farm_memberships ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF to_regclass('public.v_daily_milk_summary') IS NOT NULL THEN
        EXECUTE 'ALTER VIEW public.v_daily_milk_summary SET (security_invoker = true)';
    END IF;
END $$;
DROP POLICY IF EXISTS dairy_farms_read_member ON public.dairy_farms;
CREATE POLICY dairy_farms_read_member ON public.dairy_farms FOR SELECT TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.dairy_farm_memberships membership
    WHERE membership.farm_id = dairy_farms.id AND membership.user_id = auth.uid()
));
DROP POLICY IF EXISTS dairy_farms_update_admin ON public.dairy_farms;
CREATE POLICY dairy_farms_update_admin ON public.dairy_farms FOR UPDATE TO authenticated
USING (id = public.current_user_farm_id() AND public.current_user_farm_role() = 'admin')
WITH CHECK (id = public.current_user_farm_id() AND public.current_user_farm_role() = 'admin');
DROP POLICY IF EXISTS memberships_read_farm ON public.dairy_farm_memberships;
CREATE POLICY memberships_read_farm ON public.dairy_farm_memberships FOR SELECT TO authenticated
USING (user_id = auth.uid() OR (farm_id = public.current_user_farm_id() AND public.current_user_farm_role() = 'admin'));
DROP POLICY IF EXISTS memberships_update_admin ON public.dairy_farm_memberships;
CREATE POLICY memberships_update_admin ON public.dairy_farm_memberships FOR UPDATE TO authenticated
USING (farm_id = public.current_user_farm_id() AND public.current_user_farm_role() = 'admin' AND role = 'staff')
WITH CHECK (farm_id = public.current_user_farm_id() AND role = 'staff');

-- Replace legacy global role policies with farm-scoped permission policies.
DO $$
DECLARE table_name TEXT;
DECLARE permission_key TEXT;
DECLARE tenant_row TEXT[];
DECLARE policy_row RECORD;
DECLARE tenant_tables TEXT[][] := ARRAY[
    ARRAY['milk_entries', 'milk_collection'],
    ARRAY['cow_milk_records', 'production'],
    ARRAY['cows', 'cattle'],
    ARRAY['calves', 'cattle'],
    ARRAY['cow_breeding', 'cattle'],
    ARRAY['cow_breeding_attempts', 'cattle'],
    ARRAY['cow_health_records', 'cattle'],
    ARRAY['expenses', 'expenses'],
    ARRAY['farm_sales', 'sales'],
    ARRAY['farm_inventory_items', 'inventory'],
    ARRAY['rate_settings', 'admin_only'],
    ARRAY['rate_charts', 'milk_collection']
];
BEGIN
    FOREACH tenant_row SLICE 1 IN ARRAY tenant_tables LOOP
        table_name := tenant_row[1];
        permission_key := tenant_row[2];
        IF to_regclass(format('public.%I', table_name)) IS NULL THEN CONTINUE; END IF;
        FOR policy_row IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = table_name LOOP
            EXECUTE format('DROP POLICY %I ON public.%I', policy_row.policyname, table_name);
        END LOOP;
        IF table_name = 'cows' THEN
            EXECUTE format('CREATE POLICY farm_select ON public.%I FOR SELECT TO authenticated USING (farm_id = public.current_user_farm_id() AND (public.has_farm_permission(''cattle'') OR public.has_farm_permission(''production'') OR public.has_farm_permission(''reports'')))', table_name);
            EXECUTE format('CREATE POLICY farm_write ON public.%I FOR ALL TO authenticated USING (farm_id = public.current_user_farm_id() AND public.has_farm_permission(''cattle'')) WITH CHECK (farm_id = public.current_user_farm_id() AND public.has_farm_permission(''cattle''))', table_name);
        ELSIF permission_key = 'admin_only' THEN
            EXECUTE format('CREATE POLICY farm_select ON public.%I FOR SELECT TO authenticated USING (farm_id = public.current_user_farm_id())', table_name);
            EXECUTE format('CREATE POLICY farm_admin_write ON public.%I FOR ALL TO authenticated USING (farm_id = public.current_user_farm_id() AND public.current_user_farm_role() = ''admin'') WITH CHECK (farm_id = public.current_user_farm_id() AND public.current_user_farm_role() = ''admin'')', table_name);
        ELSIF table_name = 'rate_charts' THEN
            EXECUTE format('CREATE POLICY farm_select ON public.%I FOR SELECT TO authenticated USING (farm_id = public.current_user_farm_id() AND (public.has_farm_permission(''milk_collection'') OR public.has_farm_permission(''reports'')))', table_name);
            EXECUTE format('CREATE POLICY farm_admin_write ON public.%I FOR ALL TO authenticated USING (farm_id = public.current_user_farm_id() AND public.current_user_farm_role() = ''admin'') WITH CHECK (farm_id = public.current_user_farm_id() AND public.current_user_farm_role() = ''admin'')', table_name);
        ELSE
            EXECUTE format('CREATE POLICY farm_select ON public.%I FOR SELECT TO authenticated USING (farm_id = public.current_user_farm_id() AND (public.has_farm_permission(%L) OR public.has_farm_permission(''reports'')))', table_name, permission_key);
            EXECUTE format('CREATE POLICY farm_write ON public.%I FOR ALL TO authenticated USING (farm_id = public.current_user_farm_id() AND public.has_farm_permission(%L)) WITH CHECK (farm_id = public.current_user_farm_id() AND public.has_farm_permission(%L))', table_name, permission_key, permission_key);
        END IF;
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION public.create_my_dairy_farm(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_my_dairy_farm(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_farm_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_farm_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_farm_permission(TEXT) TO authenticated;
GRANT SELECT, UPDATE ON public.dairy_farms TO authenticated;
GRANT SELECT, UPDATE ON public.dairy_farm_memberships TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.farm_sales TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.farm_inventory_items TO authenticated;

