-- Configure the number of days after AI before a pregnancy check is due.
ALTER TABLE public.rate_settings
    ADD COLUMN IF NOT EXISTS pregnancy_check_days INTEGER NOT NULL DEFAULT 60;
