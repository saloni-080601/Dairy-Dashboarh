-- Breeding attempt history: every heat / AI / pregnancy-check event is kept
-- as its own row so old dates are preserved while the newest one is shown on top.

CREATE TABLE IF NOT EXISTS public.cow_breeding_attempts (
    id TEXT PRIMARY KEY,
    cow_id VARCHAR(50) NOT NULL,
    heat_date DATE,
    ai_date DATE,
    sire_code VARCHAR(100),
    technician VARCHAR(100),
    result VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (result IN ('pending', 'pregnant', 'not_pregnant', 'repeat_heat')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_cow_breeding_attempts_cow_id
    ON public.cow_breeding_attempts (cow_id);
CREATE INDEX IF NOT EXISTS idx_cow_breeding_attempts_ai_date
    ON public.cow_breeding_attempts (ai_date);

ALTER TABLE public.cow_breeding_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage breeding attempts" ON public.cow_breeding_attempts;
CREATE POLICY "Admins can manage breeding attempts"
    ON public.cow_breeding_attempts
    FOR ALL
    TO authenticated
    USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
    WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

NOTIFY pgrst, 'reload schema';
