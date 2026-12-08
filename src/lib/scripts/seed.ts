import postgres from 'postgres';

const sql = postgres(process.env.POSTGRES_URL!);

async function main() {
  await sql`
    CREATE TABLE IF NOT EXISTS customers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      image_url TEXT
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS invoices (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'paid')),
      date DATE NOT NULL DEFAULT CURRENT_DATE
    )
  `;

  console.log('Database tables created');

  await sql.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});