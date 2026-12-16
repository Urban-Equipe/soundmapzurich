ALTER TABLE recordings
  ADD COLUMN IF NOT EXISTS edit_token_hash text;

CREATE INDEX IF NOT EXISTS recordings_edit_token_hash_idx
  ON recordings (edit_token_hash)
  WHERE edit_token_hash IS NOT NULL;
