-- Analysis geometry in the official Swiss metre CRS. Display maps may use WGS84;
-- this column is the scientific geometry.

ALTER TABLE recordings
  ADD COLUMN IF NOT EXISTS geom geometry(Polygon, 2056)
  GENERATED ALWAYS AS (
    ST_MakeEnvelope(cell_x, cell_y, cell_x + 1, cell_y + 1, 2056)
  ) STORED;

CREATE INDEX IF NOT EXISTS recordings_geom_gix ON recordings USING GIST (geom);

COMMENT ON TABLE recordings IS
  'Ambient recordings snapped to a 1 m grid in EPSG:2056 (CH1903+ / LV95). Timestamps are timestamptz (UTC).';
COMMENT ON COLUMN recordings.cell_x IS
  'Integer LV95 easting (metres) of the cell southwest corner.';
COMMENT ON COLUMN recordings.cell_y IS
  'Integer LV95 northing (metres) of the cell southwest corner.';
COMMENT ON COLUMN recordings.geom IS
  '1 m × 1 m polygon in EPSG:2056: [cell_x, cell_y, cell_x+1, cell_y+1]. Generated from cell indices.';
COMMENT ON COLUMN recordings.created_at IS
  'Insert time with time zone; store and export in UTC.';
