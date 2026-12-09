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

4. Open [http://localhost:3000](http://localhost:3000). You should see a map of Zurich.

The database is not used yet. It is running so later steps (grid cells, recordings) can connect without changing the local stack.
