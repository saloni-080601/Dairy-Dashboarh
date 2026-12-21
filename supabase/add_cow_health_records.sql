-- Health history for cow illness, vaccination, treatment, and checkups.
CREATE TABLE IF NOT EXISTS public.cow_health_records (
    id TEXT PRIMARY KEY,
    cow_id VARCHAR(100) NOT NULL,
    event_date DATE NOT NULL,
    record_type VARCHAR(20) NOT NULL CHECK (record_type IN ('illness', 'vaccination', 'treatment', 'checkup', 'other')),
    condition TEXT,
    vaccine_name TEXT,
    medicine TEXT,
    dosage TEXT,
    provider TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW())
);

CREATE INDEX IF NOT EXISTS idx_cow_health_records_cow_date
    ON public.cow_health_records (cow_id, event_date DESC);

ALTER TABLE public.cow_health_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage cow health records" ON public.cow_health_records;
CREATE POLICY "Admins can manage cow health records"
    ON public.cow_health_records
    FOR ALL
    TO authenticated
    USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
    WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

NOTIFY pgrst, 'reload schema';
