import { createInvoice } from '@/lib/actions';

type Customer = {
  id: string;
  name: string;
};

import sql from '@/lib/db';

export async function fetchCustomers(): Promise<Customer[]> {
  const customers = await sql<Customer[]>`
    SELECT id, name
    FROM customers
    ORDER BY name
  `;

  return customers;
}


export default function CreateForm({
  customers,
}: {
  customers: Customer[];
}) {
  return (
    <form action={createInvoice} className="space-y-6">

      <div>
        <label className="block mb-2">
          Customer
        </label>

        <select
          name="customerId"
          required
          className="border rounded-md p-2 w-full"
        >
          <option value="">
            Select customer
          </option>

          {customers.map((customer) => (
            <option
              key={customer.id}
              value={customer.id}
            >
              {customer.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block mb-2">
          Amount
        </label>

        <input
          type="number"
          name="amount"
          step="0.01"
          required
          className="border rounded-md p-2 w-full"
        />
      </div>

      <div>
        <p className="mb-2">
          Status
        </p>

        <label className="mr-4">
          <input
            type="radio"
            name="status"
            value="pending"
            defaultChecked
          />
          {' '}Pending
        </label>

        <label>
          <input
            type="radio"
            name="status"
            value="paid"
          />
          {' '}Paid
        </label>
      </div>

      <button
        type="submit"
        className="rounded-md bg-black px-4 py-2 text-white"
      >
        Create Invoice
      </button>

    </form>
  );
}