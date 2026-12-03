import { NextResponse } from 'next/server';
import { findInviteContact } from '@/lib/admin-access';
import { emailEnabled, maskEmail } from '@/lib/email';
import { isSameOrigin } from '@/lib/origin';
import { getTenant } from '@/lib/tenant';

// Quem chega com o convite vê o e-mail da conta mascarado; sem convite válido, nada é revelado.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ message: 'Origem inválida.' }, { status: 403 });
  const tenant = await getTenant(request.headers);
  const body = await request.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token : '';
  const contact = tenant && token ? await findInviteContact(tenant.id, token) : undefined;
  if (!contact) return NextResponse.json({ message: 'Link inválido ou expirado.' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
  return NextResponse.json({ email: maskEmail(contact.email), name: contact.name.split(' ')[0], canEmail: emailEnabled() }, { headers: { 'Cache-Control': 'private, no-store' } });
}
