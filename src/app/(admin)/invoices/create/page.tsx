


import CreateForm from '@/ui/create-form';
import sql from '@/lib/db';
import { Customer } from '@/lib/definition';


export async function fetchCustomers(): Promise<Customer[]> {
  await initializeDatabase();
  const customers = await sql<Customer[]>`
    SELECT id, name
    FROM customers
    ORDER BY name
  `;

  return customers;
}
export default async function Page() {
  const customers = await fetchCustomers();

  return (
    <main>
      <h1 className="mb-6 text-2xl font-bold">
        Create Invoice
      </h1>

      

      <CreateForm customers={customers} />
    </main>
  );
}



export async function initializeDatabase() {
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
      status VARCHAR(20) NOT NULL
        CHECK (status IN ('pending', 'paid')),
      date DATE NOT NULL DEFAULT CURRENT_DATE
    )
  `;
}
