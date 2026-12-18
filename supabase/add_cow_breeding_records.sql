-- Create/update the table used for mother calving and breeding records.
CREATE TABLE IF NOT EXISTS public.cow_breeding (
    id TEXT PRIMARY KEY,
    cow_id VARCHAR(50) NOT NULL UNIQUE,
    last_calving_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'resting',
    last_heat_date DATE,
    ai_date DATE,
    ai_sire_code VARCHAR(100),
    ai_technician VARCHAR(100),
    pd_date DATE,
    is_pregnant BOOLEAN DEFAULT FALSE,
    expected_calving_date DATE,
    expected_dry_date DATE,
    next_heat_expected_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

ALTER TABLE public.cow_breeding
    ADD COLUMN IF NOT EXISTS last_heat_date DATE,
    ADD COLUMN IF NOT EXISTS ai_date DATE,
    ADD COLUMN IF NOT EXISTS ai_sire_code VARCHAR(100),
    ADD COLUMN IF NOT EXISTS ai_technician VARCHAR(100),
    ADD COLUMN IF NOT EXISTS pd_date DATE,
    ADD COLUMN IF NOT EXISTS is_pregnant BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS expected_calving_date DATE,
    ADD COLUMN IF NOT EXISTS expected_dry_date DATE,
    ADD COLUMN IF NOT EXISTS next_heat_expected_date DATE,
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW());

ALTER TABLE public.cow_breeding ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anonymous all access on cow_breeding" ON public.cow_breeding;
DROP POLICY IF EXISTS "Admins can manage breeding records" ON public.cow_breeding;
CREATE POLICY "Admins can manage breeding records"
    ON public.cow_breeding
    FOR ALL
    TO authenticated
    USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
    WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

NOTIFY pgrst, 'reload schema';
