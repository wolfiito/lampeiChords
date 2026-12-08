// Arranque inicial: crea el superadmin desde variables de entorno SOLO si no existe ningún usuario.
// Variables (en Vercel o .env.local, nunca en el código):
//   SUPERADMIN_USERNAME (3-32: minúsculas, números, . _ -), SUPERADMIN_PASSWORD (mín. 8), SUPERADMIN_NAME (opcional)
//   INITIAL_CHURCH_NAME (default "Lampei CDMX"), INITIAL_CHURCH_CITY (default "CDMX")
// Una vez creado el superadmin, estas variables ya no tienen efecto: se recomienda borrar
// SUPERADMIN_PASSWORD de Vercel tras el primer inicio de sesión.
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { MIN_PASSWORD_LENGTH, USERNAME_RE } from './auth.js';

const INITIAL_CHURCH_ID = 'iglesia-inicial';
let bootstrapChecked = false;

// Asigna los cultos/oraciones sin iglesia a la iglesia inicial (se crea si no existe).
export async function assignOrphanServices(sql) {
  const name = (process.env.INITIAL_CHURCH_NAME || 'Lampei CDMX').trim();
  const city = (process.env.INITIAL_CHURCH_CITY || 'CDMX').trim();

  let church = (await sql`SELECT id FROM churches WHERE name = ${name}`)[0];
  if (!church) {
    await sql`
      INSERT INTO churches (id, name, city) VALUES (${INITIAL_CHURCH_ID}, ${name}, ${city})
      ON CONFLICT (id) DO NOTHING
    `;
    church = (await sql`SELECT id FROM churches WHERE id = ${INITIAL_CHURCH_ID}`)[0];
  }

  const migrated = await sql`
    UPDATE chords_services SET church_id = ${church.id} WHERE church_id IS NULL RETURNING id
  `;
  return { churchId: church.id, churchName: name, migrated: migrated.length };
}

// Crea o actualiza el superadmin. `overwrite` = false no toca un usuario existente.
export async function upsertSuperadmin(sql, { username, password, name }, { overwrite }) {
  const hash = await bcrypt.hash(password, 10);
  if (overwrite) {
    await sql`
      INSERT INTO users (id, username, name, password_hash, is_superadmin, active, must_change_password)
      VALUES (${randomUUID()}, ${username}, ${name}, ${hash}, TRUE, TRUE, TRUE)
      ON CONFLICT (username) DO UPDATE SET
        password_hash = EXCLUDED.password_hash, is_superadmin = TRUE, active = TRUE,
        must_change_password = TRUE,
        name = EXCLUDED.name, updated_at = NOW()
    `;
  } else {
    await sql`
      INSERT INTO users (id, username, name, password_hash, is_superadmin, active, must_change_password)
      VALUES (${randomUUID()}, ${username}, ${name}, ${hash}, TRUE, TRUE, TRUE)
      ON CONFLICT (username) DO NOTHING
    `;
  }
}

export function readSuperadminEnv() {
  const username = (process.env.SUPERADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD || '';
  const name = (process.env.SUPERADMIN_NAME || 'Superadmin').trim();
  if (!USERNAME_RE.test(username) || password.length < MIN_PASSWORD_LENGTH) return null;
  return { username, password, name };
}

// Se llama desde /api/auth. Solo actúa cuando la tabla de usuarios está vacía.
export async function ensureInitialSuperadmin(sql) {
  if (bootstrapChecked) return;

  const count = (await sql`SELECT COUNT(*)::int AS n FROM users`)[0]?.n ?? 0;
  if (count > 0) {
    bootstrapChecked = true;
    return;
  }

  const creds = readSuperadminEnv();
  if (!creds) {
    console.warn(
      `No hay usuarios y SUPERADMIN_USERNAME / SUPERADMIN_PASSWORD (mín. ${MIN_PASSWORD_LENGTH}) faltan o no son válidos.`
    );
    return; // se reintenta en la siguiente petición
  }

  await assignOrphanServices(sql);
  await upsertSuperadmin(sql, creds, { overwrite: false });
  bootstrapChecked = true;
  console.log('Superadmin inicial creado desde variables de entorno.');
}
