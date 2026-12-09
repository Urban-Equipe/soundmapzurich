CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cell_x integer NOT NULL,
  cell_y integer NOT NULL,
  duration_ms integer,
  mime text,
  file_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recordings_cell_idx ON recordings (cell_x, cell_y);
