-- Bring existing calves tables up to date with the fields used by the app.
ALTER TABLE public.calves
    ADD COLUMN IF NOT EXISTS birth_weight NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS current_weight NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS sire_details TEXT,
    ADD COLUMN IF NOT EXISTS stage VARCHAR(30) NOT NULL DEFAULT 'milk_fed',
    ADD COLUMN IF NOT EXISTS health_status VARCHAR(30) NOT NULL DEFAULT 'healthy',
    ADD COLUMN IF NOT EXISTS milk_intake_liters NUMERIC(4, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS feed_type VARCHAR(50) DEFAULT 'milk_and_starter',
    ADD COLUMN IF NOT EXISTS colostrum_fed BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS dewormings JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS next_deworming_date DATE,
    ADD COLUMN IF NOT EXISTS deworming_interval_days INTEGER DEFAULT 30,
    ADD COLUMN IF NOT EXISTS vaccines_given TEXT,
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW()),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::text, NOW());

NOTIFY pgrst, 'reload schema';
