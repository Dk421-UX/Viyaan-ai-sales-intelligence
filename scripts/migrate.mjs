import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(rootDir, "backend/.env") });

const dbUrl = process.env.DATABASE_URL;

async function main() {
  if (!dbUrl) {
    console.error(`
❌ Error: DATABASE_URL is not set in backend/.env!
To run migrations, please add DATABASE_URL to backend/.env:
DATABASE_URL=postgres://postgres:[YOUR_DB_PASSWORD]@db.[YOUR_SUPABASE_REF].supabase.co:6543/postgres?sslmode=require
`);
    process.exit(1);
  }

  console.log("Connecting to Postgres database to run migrations...");
  
  let client;
  const match = dbUrl.match(/^postgres(?:ql)?:\/\/([^:]+):(.*)@([^:/]+)(?::(\d+))?\/([^?]+)(?:\?(.*))?$/);
  if (match) {
    const [, user, password, host, port, database] = match;
    client = new pg.Client({
      user,
      password: decodeURIComponent(password),
      host,
      port: port ? parseInt(port, 10) : 5432,
      database,
      ssl: host.includes("localhost") || host.includes("127.0.0.1") ? false : { rejectUnauthorized: false }
    });
  } else {
    client = new pg.Client({
      connectionString: dbUrl,
      ssl: dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1") ? false : { rejectUnauthorized: false }
    });
  }

  await client.connect();
  console.log("Connected successfully!");

  try {
    // 1. Create migration table to track schema version
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // 2. Read migration directory
    const migrationsDir = path.join(rootDir, "backend/database/migrations");
    const files = await fs.readdir(migrationsDir);
    const sqlFiles = files.filter(f => f.endsWith(".sql")).sort();

    console.log(`Found ${sqlFiles.length} migration files.`);

    for (const file of sqlFiles) {
      // Check if migration already applied
      const { rows } = await client.query(
        "SELECT 1 FROM schema_migrations WHERE version = $1",
        [file]
      );

      if (rows.length > 0) {
        console.log(`⏭️ Migration ${file} is already applied.`);
        continue;
      }

      console.log(`🚀 Applying migration ${file}...`);
      const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");

      // Execute SQL inside transaction
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (version) VALUES ($1)",
          [file]
        );
        await client.query("COMMIT");
        console.log(`✅ Applied migration ${file} successfully.`);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`❌ Failed to apply migration ${file}:`, err.message);
        throw err;
      }
    }

    console.log("\n🎉 All migrations up to date!");
  } finally {
    await client.end();
  }
}

main().catch(error => {
  console.error("Migration runner failed:", error);
  process.exit(1);
});
