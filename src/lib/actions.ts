
'use server';

import { z } from 'zod';
import sql from './db';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

const FormSchema = z.object({
  customerId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  status: z.enum(['pending', 'paid']),
});

export async function createInvoice(formData: FormData) {
  const validatedFields = FormSchema.safeParse({
    customerId: formData.get('customerId'),
    amount: formData.get('amount'),
    status: formData.get('status'),
  });

  if (!validatedFields.success) {
    throw new Error('Invalid form data');
  }

  const {
    customerId,
    amount,
    status,
  } = validatedFields.data;

  const amountInCents = Math.round(amount * 100);

  await sql`
    INSERT INTO invoices (
      customer_id,
      amount,
      status,
      date
    )
    VALUES (
      ${customerId},
      ${amountInCents},
      ${status},
      CURRENT_DATE
    )
  `;

  revalidatePath('/dashboard/invoices');

  redirect('/dashboard/invoices');
}   