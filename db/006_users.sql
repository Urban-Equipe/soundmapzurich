CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE recordings
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users (id);

CREATE INDEX IF NOT EXISTS recordings_user_id_idx ON recordings (user_id)
  WHERE user_id IS NOT NULL;
