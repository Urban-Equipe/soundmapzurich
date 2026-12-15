# soundmapzurich

Public map of ambient sound recordings on a 1 m × 1 m grid, focused on Zurich.

Development happens **locally**. GitHub is the source of truth. The live server only pulls, builds, and runs — never edit production files by hand.

## Local setup

1. Copy env defaults:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL (PostGIS) with Docker:

   ```bash
   docker compose up -d
   ```

3. Run the app:

   ```bash
   npm install
   npm run dev
   ```

4. Apply the database schema:

   ```bash
   npm run db:migrate
   ```

5. Fetch the cropped Zurich basemap (same Protomaps extract as [Chreis+](https://chreis.plus/?karte=voll)):

   ```bash
   npm run map:basemap
   ```

6. Start the tagger sidecar (Python, PANNs + loudness). The first build pulls PyTorch and is slow; the first start downloads the ~300 MB model into the `tagger_models` volume:

   ```bash
   docker compose up -d --build tagger
   ```

   After each upload, the app calls `TAGGER_URL/analyze` in the background (the upload response does not wait). The sidecar suggests tags (traffic, train/tram, people, kids, natural, mechanical), which listeners can edit, and measures LUFS. Playback is levelled to about −16 LUFS on the client with the stored `playback_gain`; original files are never rewritten. If the tagger is down, recordings are saved with `tags_status = 'failed'`.

   Existing databases need migration `db/003_tags_loudness.sql` (included in `npm run db:migrate`), or on its own:

   ```bash
   docker compose exec -T db psql -U soundmap -d soundmapzurich -f - < db/003_tags_loudness.sql
   ```

   Migration `db/004_device_metadata.sql` adds the recording device: browser, OS, microphone label, and sample rate, as reported by the browser at record time (`getUserMedia` track label and settings plus the user agent). None of it is inferred from the audio.

7. Open [http://localhost:3000](http://localhost:3000). Drag the pin to record. Click a dark spot on the map to listen (clusters zoom in). The 1 m grid is a storage model, not a visual overlay.

## Spatial data (for later scientific use)

| Item | Value |
| --- | --- |
| Analysis CRS | **EPSG:2056** (CH1903+ / LV95), metres |
| Input / map display | WGS84 **EPSG:4326** (GPS, MapLibre) |
| Cell | 1 m × 1 m, `cell_x = floor(E)`, `cell_y = floor(N)` |
| Cell polygon | southwest-inclusive: `[E, N]–[E+1, N+1]` |
| Geometry column | `recordings.geom` (`geometry(Polygon, 2056)`), generated from cell indices |
| Time | `created_at` as `timestamptz` (UTC) |

Do not treat web-map pixels or WGS84 degrees as the analysis grid. Transform into LV95, then snap. A GeoPackage / CSV export can come later; the table is already PostGIS-ready.
