ALTER TABLE recordings
  ADD COLUMN IF NOT EXISTS device_user_agent text,
  ADD COLUMN IF NOT EXISTS device_browser text,
  ADD COLUMN IF NOT EXISTS device_os text,
  ADD COLUMN IF NOT EXISTS mic_label text,
  ADD COLUMN IF NOT EXISTS sample_rate integer;

COMMENT ON COLUMN recordings.mic_label IS
  'MediaStreamTrack.label reported by the browser at record time. Not inferred from audio.';
COMMENT ON COLUMN recordings.sample_rate IS
  'MediaStreamTrack.getSettings().sampleRate at record time, in Hz. NULL when the browser does not report it.';
