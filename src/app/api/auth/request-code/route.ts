import { NextResponse } from 'next/server';
import { accessCodeCooldownSeconds, accessCodeTtlHours, requestAccessCode } from '@/lib/admin-access';
import { sendAccessCodeEmail } from '@/lib/email';
import { isSameOrigin, requestOrigin } from '@/lib/origin';
import { getTenant } from '@/lib/tenant';

// O cliente pede um código novo a cada 60 s, pelo convite ou pelo e-mail/usuário. A resposta é sempre a mesma,
// exista a conta ou não, e o código só vai para o e-mail cadastrado da conta.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ message: 'Origem inválida.' }, { status: 403 });
  const tenant = await getTenant(request.headers);
  const body = await request.json().catch(() => null);
  const identity = typeof body?.identity === 'string' ? body.identity.trim().toLowerCase() : '';
  const token = typeof body?.token === 'string' ? body.token : '';
  if (tenant && (token || (identity.length >= 3 && identity.length <= 120))) {
    const issued = await requestAccessCode(tenant.id, token ? { token } : { identity }).catch(() => undefined);
    if (issued) {
      await sendAccessCodeEmail({ to: issued.user.email, name: issued.user.name, code: issued.code, origin: requestOrigin(request.headers), siteName: tenant.name, minutes: Math.round(accessCodeTtlHours * 60) });
    }
  }
  return NextResponse.json({ ok: true, cooldown: accessCodeCooldownSeconds }, { headers: { 'Cache-Control': 'private, no-store' } });
}
