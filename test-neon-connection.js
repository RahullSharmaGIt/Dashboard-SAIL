import { getPool } from "./src/lib/postgres.ts";

async function testConnection() {
  try {
    const pool = getPool();
    const result = await pool.query("SELECT NOW()");
    console.log("✓ Connection to Neon successful!");
    console.log("Current time from Neon:", result.rows[0]);
    
    // Check if records table exists
    const tableResult = await pool.query(
      "SELECT to_regclass('public.records')"
    );
    if (tableResult.rows[0].to_regclass) {
      console.log("✓ 'records' table exists in Neon");
    } else {
      console.log("⚠ 'records' table does not exist yet - you may need to run migrations");
    }
    
    process.exit(0);
  } catch (error) {
    console.error("✗ Error connecting to Neon:", error.message);
    process.exit(1);
  }
}

testConnection();
