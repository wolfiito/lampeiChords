// Panel de superadministrador: usuarios, iglesias y membresías.
// GET  /api/admin                          -> { users, churches }
// POST /api/admin { action, ... }          -> createUser | updateUser | setMemberships | createChurch | updateChurch
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { getDb, ensureSchema, parseBody } from './_lib/db.js';
import { requireUser, sendForbidden, MIN_PASSWORD_LENGTH, USERNAME_RE, USERNAME_RULE } from './_lib/auth.js';

const VALID_ROLES = new Set(['admin', 'musico']);

function normalizeMemberships(list) {
  if (!Array.isArray(list)) return [];
  const map = new Map();
  for (const m of list) {
    if (m && typeof m.churchId === 'string' && VALID_ROLES.has(m.role)) {
      map.set(m.churchId, m.role);
    }
  }
  return Array.from(map, ([churchId, role]) => ({ churchId, role }));
}

async function replaceMemberships(sql, userId, memberships) {
  const churches = await sql`SELECT id FROM churches`;
  const validIds = new Set(churches.map(c => c.id));
  await sql`DELETE FROM church_members WHERE user_id = ${userId}`;
  for (const m of memberships.filter(x => validIds.has(x.churchId))) {
    await sql`
      INSERT INTO church_members (user_id, church_id, role)
      VALUES (${userId}, ${m.churchId}, ${m.role})
      ON CONFLICT (user_id, church_id) DO UPDATE SET role = EXCLUDED.role
    `;
  }
}

export default async function handler(req, res) {
  try {
    const sql = getDb();
    await ensureSchema(sql);

    const me = await requireUser(req, res, sql);
    if (!me) return;
    if (!me.isSuperadmin) return sendForbidden(res, 'Solo el superadministrador puede entrar aquí');

    if (req.method === 'GET') {
      const users = await sql`
        SELECT id, username, name, is_superadmin, active FROM users ORDER BY name, username
      `;
      const members = await sql`SELECT user_id, church_id, role FROM church_members`;
      const churches = await sql`SELECT id, name, city FROM churches ORDER BY name`;

      return res.status(200).json({
        success: true,
        users: users.map(u => ({
          id: u.id,
          username: u.username,
          name: u.name,
          isSuperadmin: Boolean(u.is_superadmin),
          active: Boolean(u.active),
          memberships: members
            .filter(m => m.user_id === u.id)
            .map(m => ({ churchId: m.church_id, role: m.role }))
        })),
        churches: churches.map(c => ({ id: c.id, name: c.name, city: c.city || '' }))
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    const body = parseBody(req);

    switch (body.action) {
      case 'createUser': {
        const username = String(body.username || '').trim().toLowerCase();
        const name = String(body.name || '').trim();
        const password = String(body.password || '');
        if (!USERNAME_RE.test(username)) return res.status(400).json({ error: USERNAME_RULE });
        if (password.length < MIN_PASSWORD_LENGTH) {
          return res
            .status(400)
            .json({ error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` });
        }

        const exists = await sql`SELECT 1 FROM users WHERE username = ${username}`;
        if (exists.length > 0) return res.status(409).json({ error: 'Ya existe ese nombre de usuario' });

        const id = randomUUID();
        const hash = await bcrypt.hash(password, 10);
        await sql`
          INSERT INTO users (id, username, name, password_hash, is_superadmin, active, must_change_password)
          VALUES (${id}, ${username}, ${name}, ${hash}, ${Boolean(body.isSuperadmin)}, TRUE, TRUE)
        `;
        await replaceMemberships(sql, id, normalizeMemberships(body.memberships));
        return res.status(200).json({ success: true, id });
      }

      case 'updateUser': {
        const id = String(body.id || '');
        const rows = await sql`SELECT id FROM users WHERE id = ${id}`;
        if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });

        const isSelf = id === me.id;
        if (isSelf && (body.active === false || body.isSuperadmin === false)) {
          return res
            .status(400)
            .json({ error: 'No puedes desactivarte ni quitarte el rol de superadministrador a ti mismo' });
        }

        if (typeof body.name === 'string') {
          await sql`UPDATE users SET name = ${body.name.trim()}, updated_at = NOW() WHERE id = ${id}`;
        }
        if (typeof body.username === 'string') {
          const username = body.username.trim().toLowerCase();
          if (!USERNAME_RE.test(username)) return res.status(400).json({ error: USERNAME_RULE });
          const dup = await sql`SELECT 1 FROM users WHERE username = ${username} AND id <> ${id}`;
          if (dup.length > 0) return res.status(409).json({ error: 'Ya existe ese nombre de usuario' });
          await sql`UPDATE users SET username = ${username}, updated_at = NOW() WHERE id = ${id}`;
        }
        if (typeof body.active === 'boolean') {
          await sql`UPDATE users SET active = ${body.active}, updated_at = NOW() WHERE id = ${id}`;
        }
        if (typeof body.isSuperadmin === 'boolean') {
          await sql`UPDATE users SET is_superadmin = ${body.isSuperadmin}, updated_at = NOW() WHERE id = ${id}`;
        }
        if (typeof body.password === 'string' && body.password.length > 0) {
          if (body.password.length < MIN_PASSWORD_LENGTH) {
            return res
              .status(400)
              .json({ error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` });
          }
          const hash = await bcrypt.hash(body.password, 10);
          // Contraseña restablecida por el superadmin: el usuario debe cambiarla al entrar
          await sql`
            UPDATE users SET password_hash = ${hash}, must_change_password = TRUE, updated_at = NOW()
            WHERE id = ${id}
          `;
        }
        return res.status(200).json({ success: true });
      }

      case 'setMemberships': {
        const userId = String(body.userId || '');
        const rows = await sql`SELECT id FROM users WHERE id = ${userId}`;
        if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
        await replaceMemberships(sql, userId, normalizeMemberships(body.memberships));
        return res.status(200).json({ success: true });
      }

      case 'createChurch': {
        const name = String(body.name || '').trim();
        if (!name) return res.status(400).json({ error: 'El nombre de la iglesia es obligatorio' });
        const id = randomUUID();
        await sql`
          INSERT INTO churches (id, name, city) VALUES (${id}, ${name}, ${String(body.city || '').trim()})
        `;
        return res.status(200).json({ success: true, id });
      }

      case 'updateChurch': {
        const id = String(body.id || '');
        const name = String(body.name || '').trim();
        if (!name) return res.status(400).json({ error: 'El nombre de la iglesia es obligatorio' });
        await sql`
          UPDATE churches SET name = ${name}, city = ${String(body.city || '').trim()} WHERE id = ${id}
        `;
        return res.status(200).json({ success: true });
      }

      default:
        return res.status(400).json({ error: 'Acción no válida' });
    }
  } catch (error) {
    console.error('API Admin Error:', error);
    return res.status(500).json({ error: 'Error en servidor' });
  }
}
