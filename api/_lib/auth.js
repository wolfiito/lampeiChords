// Sesiones con JWT en cookie httpOnly + verificación de roles por iglesia.
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'lc_session';
export const MIN_PASSWORD_LENGTH = 8;
// Nombre de usuario: 3 a 32 caracteres en minúsculas, números, punto, guion o guion bajo.
export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const USERNAME_RULE =
  'Nombre de usuario no válido: usa de 3 a 32 caracteres (minúsculas, números, punto, guion o guion bajo)';
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 días (uso offline en el culto)

function getSecret() {
  // JWT_SECRET debe definirse en Vercel y en .env.local (no versionado). Mínimo 32 caracteres.
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET no está configurado (mínimo 32 caracteres).');
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(userId) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(getSecret());
}

function isLocalRequest(req) {
  const host = String(req.headers?.host || '');
  return host.startsWith('localhost') || host.startsWith('127.0.0.1');
}

export function setSessionCookie(req, res, token) {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE_SEC}`
  ];
  if (!isLocalRequest(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (!isLocalRequest(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function readCookie(req, name) {
  const header = req.headers?.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

// Carga el usuario (activo) con sus membresías. El superadmin ve todas las iglesias como admin.
export async function loadUser(sql, userId) {
  const rows = await sql`
    SELECT id, username, name, is_superadmin, must_change_password
    FROM users
    WHERE id = ${userId} AND active = TRUE
  `;
  const u = rows[0];
  if (!u) return null;

  const memberships = u.is_superadmin
    ? await sql`
        SELECT id AS church_id, name AS church_name, city, 'admin' AS role
        FROM churches ORDER BY name
      `
    : await sql`
        SELECT c.id AS church_id, c.name AS church_name, c.city, m.role
        FROM church_members m
        JOIN churches c ON c.id = m.church_id
        WHERE m.user_id = ${userId}
        ORDER BY c.name
      `;

  return {
    id: u.id,
    username: u.username,
    name: u.name,
    isSuperadmin: Boolean(u.is_superadmin),
    mustChangePassword: Boolean(u.must_change_password),
    memberships: memberships.map(m => ({
      churchId: m.church_id,
      churchName: m.church_name,
      city: m.city || '',
      role: m.role
    }))
  };
}

export async function getSessionUser(req, sql) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ['HS256'] });
    if (!payload.sub) return null;
    return await loadUser(sql, payload.sub);
  } catch {
    return null;
  }
}

// Devuelve el usuario o responde 401. Con contraseña temporal responde 403 hasta que la cambie.
export async function requireUser(req, res, sql) {
  const user = await getSessionUser(req, sql);
  if (!user) {
    res.status(401).json({ error: 'No autenticado' });
    return null;
  }
  if (user.mustChangePassword) {
    res.status(403).json({ error: 'Debes cambiar tu contraseña', code: 'PASSWORD_CHANGE_REQUIRED' });
    return null;
  }
  return user;
}

// Iglesia activa enviada por el cliente en el header X-Church-Id. Valida que el usuario pertenezca.
export function getChurchContext(req, user) {
  const churchId = req.headers?.['x-church-id'];
  if (!churchId || typeof churchId !== 'string') return null;
  const membership = user.memberships.find(m => m.churchId === churchId);
  if (!membership) return null;
  return membership;
}

export function sendForbidden(res, message = 'No tienes permiso para esta acción') {
  res.status(403).json({ error: message });
}
