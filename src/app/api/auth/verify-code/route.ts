import { NextResponse } from 'next/server';
import { normalizeAccessCode, verifyAccessCode } from '@/lib/admin-access';
import { isSameOrigin } from '@/lib/origin';
import { getTenant } from '@/lib/tenant';

// Passo 2: confere o código. Certo, devolve uma autorização de 10 minutos que o passo 3 usa em /api/auth/reset-password.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ message: 'Origem inválida.' }, { status: 403 });
  const tenant = await getTenant(request.headers);
  const body = await request.json().catch(() => null);
  const identity = typeof body?.identity === 'string' ? body.identity.trim().toLowerCase() : '';
  const token = typeof body?.token === 'string' ? body.token : '';
  const code = normalizeAccessCode(body?.code);
  const ticket = tenant && code.length === 8 && (token || identity) ? await verifyAccessCode(tenant.id, token ? { token } : { identity }, code) : undefined;
  if (!ticket) return NextResponse.json({ message: 'Código inválido ou expirado.' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
  return NextResponse.json({ ticket }, { headers: { 'Cache-Control': 'private, no-store' } });
}
