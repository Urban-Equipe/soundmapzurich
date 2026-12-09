import postgres from "postgres";

const globalForSql = globalThis as unknown as { sql?: postgres.Sql };

function createSql(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return postgres(url, { max: 4 });
}

export const sql = globalForSql.sql ?? createSql();

if (process.env.NODE_ENV !== "production") {
  globalForSql.sql = sql;
}
