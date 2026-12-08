// Utilidades compartidas de base de datos.
// Los archivos dentro de api/_lib no se publican como endpoints en Vercel (prefijo "_").
import { neon } from '@neondatabase/serverless';

export function getDb() {
  // La cadena de conexión viene SOLO de variables de entorno (Vercel / .env.local, nunca versionado).
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) {
    throw new Error('Database connection string is missing.');
  }
  return neon(dbUrl);
}

let schemaEnsured = false;

// Crea/migra las tablas de usuarios, iglesias y membresías de forma idempotente.
export async function ensureSchema(sql) {
  if (schemaEnsured) return;

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      is_superadmin BOOLEAN NOT NULL DEFAULT FALSE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;
  // Contraseña temporal (asignada por el superadmin): se exige cambiarla en el siguiente login.
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT TRUE`;
  await sql`
    CREATE TABLE IF NOT EXISTS churches (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS church_members (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      church_id TEXT NOT NULL REFERENCES churches(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('admin', 'musico')),
      PRIMARY KEY (user_id, church_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS chords_services (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      date TEXT,
      location TEXT,
      type TEXT,
      notes TEXT,
      song_ids JSONB DEFAULT '[]'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE chords_services ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'culto'`;
  await sql`ALTER TABLE chords_services ADD COLUMN IF NOT EXISTS church_id TEXT REFERENCES churches(id) ON DELETE CASCADE`;
  await sql`CREATE INDEX IF NOT EXISTS idx_chords_services_church ON chords_services(church_id)`;

  schemaEnsured = true;
}

export function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export function getQueryParam(req, name) {
  if (req.query && req.query[name] !== undefined) return req.query[name];
  if (req.url) {
    try {
      return new URL(req.url, 'http://localhost').searchParams.get(name);
    } catch {}
  }
  return null;
}
