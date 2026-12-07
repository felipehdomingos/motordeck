import { createHash, randomBytes, randomInt, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './postgres';
import { getTenant } from './tenant';

export const adminSessionCookie = 'motordeck_admin_session';
export const platformSessionCookie = 'motordeck_platform_session';
export const adminSessionMaxAge = 8 * 60 * 60;
export const inviteTtlHours = 72;
// Código de 8 dígitos: o cliente pode pedir outro a cada 60 s; vale 15 min e erra no máximo 5 vezes.
export const accessCodeCooldownSeconds = 60;
export const accessCodeTtlHours = 0.25;
export const accessCodeMaxAttempts = 5;
// Hash que nunca confere com senha alguma: o usuário convidado só entra depois de definir a senha.
export const pendingPasswordHash = '!';
export const adminPermissions = ['vehicles:read', 'vehicles:write', 'vehicles:delete', 'plate:lookup', 'crm:read', 'crm:write', 'consortium:read', 'consortium:write', 'finance:read', 'finance:write', 'users:manage'] as const;
export type AdminPermission = typeof adminPermissions[number];
export type AdminSession = { id: string; tenantId: string | null; username: string; email: string; name: string; role: string; permissions: AdminPermission[] };
type AdminRow = { id: string; tenant_id: string | null; username: string; email: string; name: string; role: string; permissions: unknown; password_hash: string };
const scrypt = promisify(nodeScrypt) as unknown as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options?: { N?: number; r?: number; p?: number; maxmem?: number },
) => Promise<Buffer>;

function equalBytes(left: Buffer, right: Buffer) {
  return left.length === right.length && timingSafeEqual(left, right);
}

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function cookieValue(headers: Headers, name = adminSessionCookie) {
  const cookie = headers.get('cookie') || '';
  const entry = cookie.split(';').map(item => item.trim()).find(item => item.startsWith(`${name}=`));
  return entry?.slice(name.length + 1) || '';
}

function normalizePermissions(value: unknown): AdminPermission[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is AdminPermission => typeof item === 'string' && adminPermissions.includes(item as AdminPermission));
}

function publicUser(row: Pick<AdminRow, 'id' | 'tenant_id' | 'username' | 'email' | 'name' | 'role' | 'permissions'>): AdminSession {
  return { id: row.id, tenantId: row.tenant_id, username: row.username, email: row.email, name: row.name, role: row.role, permissions: normalizePermissions(row.permissions) };
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64, { N: 16_384, r: 8, p: 1 }) as Buffer;
  return `scrypt$16384$8$1$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, n, r, p, saltText, hashText] = stored.split('$');
  if (n !== '16384' || r !== '8' || p !== '1' || !saltText || !hashText) return false;
  const salt = Buffer.from(saltText, 'base64url');
  const expected = Buffer.from(hashText, 'base64url');
  const actual = await scrypt(password, salt, expected.length, { N: Number(n), r: Number(r), p: Number(p) }) as Buffer;
  return equalBytes(actual, expected);
}

export async function hasAdminUsers(tenantId: string) {
  const [row] = await query<{ count: number }>('SELECT count(*)::int AS count FROM admin_users WHERE tenant_id = $1', [tenantId]);
  return Number(row?.count || 0) > 0;
}

export async function findAdminByUsername(tenantId: string, username: string) {
  const identity = username.toLowerCase();
  const [row] = await query<AdminRow>('SELECT id, tenant_id, username, email, name, role, permissions, password_hash FROM admin_users WHERE tenant_id = $2 AND (username = $1 OR email = $1) AND active = true', [identity, tenantId]);
  return row;
}

export async function authenticateAdmin(tenantId: string, username: string, password: string) {
  const row = await findAdminByUsername(tenantId, username);
  if (!row || !(await verifyPassword(password, row.password_hash))) return;
  return publicUser(row);
}

// password null = convite: a conta nasce sem senha e a pessoa define a sua pelo link recebido.
export async function createAdminUser(input: { tenantId: string | null; username: string; email: string; name: string; password: string | null; role: string; permissions: AdminPermission[] }) {
  const id = randomBytes(16).toString('hex');
  const passwordHash = input.password === null ? pendingPasswordHash : await hashPassword(input.password);
  const [row] = await query<AdminRow>(
    `INSERT INTO admin_users (id, tenant_id, username, email, name, password_hash, role, permissions)
     VALUES ($1, $8, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING id, tenant_id, username, email, name, role, permissions, password_hash`,
    [id, input.username.toLowerCase(), input.email.toLowerCase(), input.name.trim(), passwordHash, input.role, JSON.stringify(input.permissions), input.tenantId],
  );
  return publicUser(row);
}

export async function createAdminSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO admin_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 * interval '1 second'))`,
    [tokenHash(token), userId, adminSessionMaxAge],
  );
  return token;
}

export async function revokeAdminSession(headers: Headers, cookieName = adminSessionCookie) {
  const token = cookieValue(headers, cookieName);
  if (token) await query('DELETE FROM admin_sessions WHERE token_hash = $1', [tokenHash(token)]);
}

export async function createPasswordReset(tenantId: string, email: string) {
  const [user] = await query<{ id: string; email: string; name: string }>('SELECT id, email, name FROM admin_users WHERE tenant_id = $2 AND email = $1 AND active = true', [email.toLowerCase(), tenantId]);
  if (!user) return;
  const token = randomBytes(32).toString('base64url');
  await query('DELETE FROM admin_password_resets WHERE user_id = $1 OR expires_at <= now()', [user.id]);
  await query(
    `INSERT INTO admin_password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')`,
    [tokenHash(token), user.id],
  );
  return { token, user };
}

// Convite e redefinição usam o mesmo mecanismo: link de uso único que define a senha.
export async function createInvite(userId: string, hours = inviteTtlHours) {
  const token = randomBytes(32).toString('base64url');
  await query('DELETE FROM admin_password_resets WHERE user_id = $1 OR expires_at <= now()', [userId]);
  await query(
    `INSERT INTO admin_password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 * interval '1 hour'))`,
    [tokenHash(token), userId, hours],
  );
  return token;
}

const codeHash = (userId: string, code: string) => createHash('sha256').update(`${userId}:${code}`).digest('hex');
export const normalizeAccessCode = (value: unknown) => (typeof value === 'string' ? value.replace(/\D/g, '') : '');

// Acrescenta um código de 8 dígitos ao convite (mesma linha do link): usar um ou outro encerra os dois.
export async function attachInviteCode(token: string) {
  const [reset] = await query<{ user_id: string }>('SELECT user_id FROM admin_password_resets WHERE token_hash = $1', [tokenHash(token)]);
  if (!reset) return;
  const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
  await query('UPDATE admin_password_resets SET code_hash = $2, attempts = 0 WHERE token_hash = $1', [tokenHash(token), codeHash(reset.user_id, code)]);
  return code;
}

export type CodeTarget = { identity?: string; token?: string };
type Contact = { id: string; email: string; name: string };

// Quem é a conta: pelo convite (link) ou pelo e-mail/usuário digitado.
async function resolveContact(tenantId: string, target: CodeTarget): Promise<Contact | undefined> {
  if (target.token) return findInviteContact(tenantId, target.token);
  if (target.identity) {
    const user = await findAdminByUsername(tenantId, target.identity);
    return user && { id: user.id, email: user.email, name: user.name };
  }
}

// Só quem tem o convite válido enxerga de qual conta ele é (a tela mostra o e-mail mascarado).
export async function findInviteContact(tenantId: string, token: string) {
  const [row] = await query<Contact>(
    `SELECT u.id, u.email, u.name FROM admin_password_resets r JOIN admin_users u ON u.id = r.user_id
     WHERE r.token_hash = $1 AND r.used_at IS NULL AND r.expires_at > now() AND u.tenant_id = $2 AND u.active = true`,
    [tokenHash(token), tenantId],
  );
  return row;
}

// Pedido feito pelo próprio cliente. Quem chama responde sempre igual, exista a conta ou não.
// Só gera se o último pedido tiver mais de 60 s; o código vai para o e-mail cadastrado da conta.
// Se já existe convite válido, o código novo entra nele (o link continua valendo).
export async function requestAccessCode(tenantId: string, target: CodeTarget) {
  const user = await resolveContact(tenantId, target);
  if (!user) return;
  const [recent] = await query<{ wait: boolean }>(
    `SELECT (code_requested_at > now() - ($2 * interval '1 second')) AS wait FROM admin_password_resets
     WHERE user_id = $1 AND code_hash IS NOT NULL AND code_requested_at IS NOT NULL ORDER BY code_requested_at DESC LIMIT 1`,
    [user.id, accessCodeCooldownSeconds],
  );
  if (recent?.wait) return;
  const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
  const hash = codeHash(user.id, code);
  // Convite ou pedido anterior ainda válido: o código novo entra nele. Senão, cria um pedido de 15 minutos.
  let [row] = await query<{ token_hash: string }>(
    `UPDATE admin_password_resets SET code_hash = $2, attempts = 0, code_requested_at = now()
     WHERE token_hash = (SELECT token_hash FROM admin_password_resets WHERE user_id = $1 AND used_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1)
     RETURNING token_hash`,
    [user.id, hash],
  );
  if (!row) {
    const created = tokenHash(await createInvite(user.id, accessCodeTtlHours));
    [row] = await query<{ token_hash: string }>(
      'UPDATE admin_password_resets SET code_hash = $1, attempts = 0, code_requested_at = now() WHERE token_hash = $2 RETURNING token_hash',
      [hash, created],
    );
  }
  return row ? { code, user: { email: user.email, name: user.name } } : undefined;
}

// Passo 2: confere o código. A tentativa é contada antes de conferir, para não haver corrida de palpites.
// Se estiver certo, devolve uma autorização de 10 minutos, que o passo 3 usa para definir a senha.
export async function verifyAccessCode(tenantId: string, target: CodeTarget, rawCode: string) {
  const code = normalizeAccessCode(rawCode);
  if (code.length !== 8) return;
  const user = await resolveContact(tenantId, target);
  if (!user) return;
  const [reset] = await query<{ token_hash: string; code_hash: string }>(
    `UPDATE admin_password_resets SET attempts = attempts + 1
     WHERE token_hash = (SELECT token_hash FROM admin_password_resets
       WHERE user_id = $1 AND used_at IS NULL AND expires_at > now() AND code_hash IS NOT NULL AND attempts < $2
         AND (code_requested_at IS NULL OR code_requested_at > now() - ($3 * interval '1 hour'))
       ORDER BY created_at DESC LIMIT 1)
       AND attempts < $2 AND used_at IS NULL
     RETURNING token_hash, code_hash`,
    [user.id, accessCodeMaxAttempts, accessCodeTtlHours],
  );
  if (!reset || !equalBytes(Buffer.from(reset.code_hash, 'hex'), Buffer.from(codeHash(user.id, code), 'hex'))) return;
  const ticket = randomBytes(32).toString('base64url');
  await query(`UPDATE admin_password_resets SET token_hash = $2, code_hash = NULL, expires_at = now() + interval '10 minutes' WHERE token_hash = $1`, [reset.token_hash, tokenHash(ticket)]);
  return ticket;
}

export async function resetAdminPassword(tenantId: string, token: string, password: string) {
  const [reset] = await query<{ user_id: string }>(
    `SELECT r.user_id FROM admin_password_resets r JOIN admin_users u ON u.id = r.user_id
     WHERE r.token_hash = $1 AND r.expires_at > now() AND r.used_at IS NULL AND u.tenant_id = $2`,
    [tokenHash(token), tenantId],
  );
  if (!reset) return false;
  const passwordHash = await hashPassword(password);
  await query('UPDATE admin_users SET password_hash = $1 WHERE id = $2', [passwordHash, reset.user_id]);
  await query('UPDATE admin_password_resets SET used_at = now() WHERE token_hash = $1', [tokenHash(token)]);
  await query('DELETE FROM admin_sessions WHERE user_id = $1', [reset.user_id]);
  return true;
}

export async function getAdminSession(headers: Headers): Promise<AdminSession | undefined> {
  const token = cookieValue(headers);
  if (!token) return;
  // A sessão só vale no domínio do cliente a que o usuário pertence.
  const tenant = await getTenant(headers);
  if (!tenant) return;
  const [row] = await query<AdminRow>(
    `SELECT u.id, u.tenant_id, u.username, u.email, u.name, u.role, u.permissions, u.password_hash
     FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active = true AND u.tenant_id = $2`,
    [tokenHash(token), tenant.id],
  );
  return row && publicUser(row);
}

// Administrador da plataforma (você): sem cliente, sessão em cookie próprio e só nos domínios da plataforma.
export function platformHosts() {
  const configured = (process.env.PLATFORM_HOSTS || '').split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
  if (configured.length) return configured;
  try { return process.env.APP_ORIGIN ? [new URL(process.env.APP_ORIGIN).host.toLowerCase()] : []; } catch { return []; }
}

export function isPlatformHost(headers: Headers) {
  return platformHosts().includes((headers.get('host') || '').trim().toLowerCase());
}

export async function hasPlatformAdmin() {
  const [row] = await query<{ count: number }>(`SELECT count(*)::int AS count FROM admin_users WHERE role = 'superadmin'`);
  return Number(row?.count || 0) > 0;
}

export async function authenticatePlatform(identity: string, password: string) {
  const login = identity.toLowerCase();
  const [row] = await query<AdminRow>(
    `SELECT id, tenant_id, username, email, name, role, permissions, password_hash FROM admin_users
     WHERE role = 'superadmin' AND tenant_id IS NULL AND (username = $1 OR email = $1) AND active = true`,
    [login],
  );
  if (!row || !(await verifyPassword(password, row.password_hash))) return;
  return publicUser(row);
}

export async function getPlatformSession(headers: Headers): Promise<AdminSession | undefined> {
  const token = cookieValue(headers, platformSessionCookie);
  if (!token || !isPlatformHost(headers)) return;
  const [row] = await query<AdminRow>(
    `SELECT u.id, u.tenant_id, u.username, u.email, u.name, u.role, u.permissions, u.password_hash
     FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active = true AND u.role = 'superadmin' AND u.tenant_id IS NULL`,
    [tokenHash(token)],
  );
  return row && publicUser(row);
}

export async function hasAdminAccess(headers: Headers) {
  return Boolean(await getAdminSession(headers));
}

export function hasPermission(session: AdminSession | undefined, permission: AdminPermission) {
  return Boolean(session && (session.role === 'owner' || session.permissions.includes(permission)));
}

export function sessionCookieOptions(value: string, maxAge = adminSessionMaxAge, name = adminSessionCookie) {
  return {
    name,
    value,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function setupTokenIsValid(value: string) {
  const configured = process.env.ADMIN_SETUP_TOKEN || '';
  return Boolean(configured && equalBytes(createHash('sha256').update(value).digest(), createHash('sha256').update(configured).digest()));
}
