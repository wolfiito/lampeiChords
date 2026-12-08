// GET  /api/auth                          -> usuario de la sesión actual (401 si no hay)
// POST /api/auth { action: 'login', username, password }
// POST /api/auth { action: 'logout' }
// POST /api/auth { action: 'changePassword', currentPassword, newPassword }
import bcrypt from 'bcryptjs';
import { getDb, ensureSchema, parseBody } from './_lib/db.js';
import { ensureInitialSuperadmin } from './_lib/bootstrap.js';
import {
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  getSessionUser,
  loadUser,
  MIN_PASSWORD_LENGTH
} from './_lib/auth.js';

// Hash ficticio para que un usuario inexistente tarde lo mismo que una contraseña incorrecta.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-not-a-real-password', 10);

export default async function handler(req, res) {
  try {
    const sql = getDb();
    await ensureSchema(sql);
    await ensureInitialSuperadmin(sql); // solo actúa si aún no existe ningún usuario

    if (req.method === 'GET') {
      const user = await getSessionUser(req, sql);
      if (!user) return res.status(401).json({ error: 'No autenticado' });
      return res.status(200).json({ success: true, user });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    const body = parseBody(req);

    if (body.action === 'login') {
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!username || !password) {
        return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' });
      }

      const rows = await sql`
        SELECT id, password_hash, active FROM users WHERE username = ${username}
      `;
      const row = rows[0];
      const ok = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);
      if (!row || !ok || !row.active) {
        return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
      }

      const token = await createSessionToken(row.id);
      setSessionCookie(req, res, token);
      const user = await loadUser(sql, row.id);
      return res.status(200).json({ success: true, user });
    }

    if (body.action === 'logout') {
      clearSessionCookie(req, res);
      return res.status(200).json({ success: true });
    }

    if (body.action === 'changePassword') {
      const user = await getSessionUser(req, sql);
      if (!user) return res.status(401).json({ error: 'No autenticado' });

      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return res
          .status(400)
          .json({ error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` });
      }

      const rows = await sql`SELECT password_hash FROM users WHERE id = ${user.id}`;
      const ok = rows[0] && (await bcrypt.compare(currentPassword, rows[0].password_hash));
      if (!ok) return res.status(400).json({ error: 'La contraseña actual no es correcta' });
      if (newPassword === currentPassword) {
        return res.status(400).json({ error: 'La nueva contraseña debe ser distinta a la actual' });
      }

      const hash = await bcrypt.hash(newPassword, 10);
      await sql`
        UPDATE users SET password_hash = ${hash}, must_change_password = FALSE, updated_at = NOW()
        WHERE id = ${user.id}
      `;
      return res.status(200).json({ success: true, user: await loadUser(sql, user.id) });
    }

    return res.status(400).json({ error: 'Acción no válida' });
  } catch (error) {
    console.error('API Auth Error:', error);
    return res.status(500).json({ error: 'Error en servidor' });
  }
}
