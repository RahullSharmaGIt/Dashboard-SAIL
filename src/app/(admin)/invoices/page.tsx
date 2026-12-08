import sql from "@/lib/db";
import { fetchInvoices } from "@/lib/data";
export default async function Page() {
  const invoices = await fetchInvoices();

  return (
    <main>
      <h1 className="text-2xl font-bold">
        Invoices
      </h1>

      <pre>
        {JSON.stringify(invoices, null, 2)}
      </pre>
    </main>
  );

  
}
