ALTER TABLE public.datasets
ADD COLUMN IF NOT EXISTS provenance TEXT NOT NULL DEFAULT 'demo';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'datasets_provenance_check'
      AND conrelid = 'public.datasets'::regclass
  ) THEN
    ALTER TABLE public.datasets
    ADD CONSTRAINT datasets_provenance_check CHECK (provenance IN ('demo', 'real'));
  END IF;
END $$;

COMMENT ON COLUMN public.datasets.provenance IS
'Uploader-attested provenance. Defaults to demo; real is not independently verified.';
