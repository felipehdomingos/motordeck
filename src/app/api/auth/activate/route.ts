import { NextResponse } from 'next/server';
import { normalizeAccessCode, resetAdminPasswordWithCode } from '@/lib/admin-access';
import { isSameOrigin } from '@/lib/origin';
import { getTenant } from '@/lib/tenant';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ message: 'Origem inválida.' }, { status: 403 });
  const tenant = await getTenant(request.headers);
  const body = await request.json().catch(() => null);
  const identity = typeof body?.identity === 'string' ? body.identity.trim().toLowerCase() : '';
  const code = normalizeAccessCode(body?.code);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!tenant || !identity || code.length !== 8) return NextResponse.json({ message: 'Código inválido ou expirado.' }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ message: 'Use uma senha com pelo menos 8 caracteres.' }, { status: 400 });
  if (!(await resetAdminPasswordWithCode(tenant.id, identity, code, password))) return NextResponse.json({ message: 'Código inválido ou expirado.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
