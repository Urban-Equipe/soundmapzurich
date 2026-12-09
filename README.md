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

6. Open [http://localhost:3000](http://localhost:3000). The map is tilted 30°, limited to the Zurich basin. Drag the pin to set a recording location (the map itself pans for looking around). The 1 m grid is a storage model, not a visual overlay.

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
