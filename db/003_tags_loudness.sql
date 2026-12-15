ALTER TABLE recordings
  ADD COLUMN IF NOT EXISTS tags_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS tags_suggested text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS tags_chosen text[],
  ADD COLUMN IF NOT EXISTS lufs real,
  ADD COLUMN IF NOT EXISTS playback_gain real;

COMMENT ON COLUMN recordings.tags_status IS
  'pending | ready | failed. Suggested tags come from the sidecar; tags_chosen is the editable set.';
COMMENT ON COLUMN recordings.playback_gain IS
  'Linear gain toward -16 LUFS for playback only. Original file is never rewritten.';
