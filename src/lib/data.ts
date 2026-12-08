import sql from './db';
import { Customer } from './definition';

export async function fetchInvoices() {
  const invoices = await sql`
    SELECT
      invoices.id,
      invoices.amount,
      invoices.date,
      invoices.status,
      customers.name,
      customers.email
    FROM invoices
    JOIN customers
      ON invoices.customer_id = customers.id
    ORDER BY invoices.date DESC
  `;

  return invoices;
}

export async function fetchCustomers(): Promise<Customer[]> {
  const customers = await sql<Customer[]>`
    SELECT id, name
    FROM customers
    ORDER BY name
  `;

  return customers;
}
