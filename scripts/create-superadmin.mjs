// Alternativa manual a crear el superadmin desde las variables de Vercel.
// A diferencia del arranque automático, este script SÍ actualiza al usuario si ya existe
// (útil para recuperar el acceso si se olvidó la contraseña del superadmin).
//
// Uso (las variables se leen del entorno; .env.local NO se versiona):
//   node --env-file=.env.local scripts/create-superadmin.mjs
//
// Variables: DATABASE_URL, SUPERADMIN_USERNAME, SUPERADMIN_PASSWORD (mín. 8),
//            opcionales SUPERADMIN_NAME, INITIAL_CHURCH_NAME, INITIAL_CHURCH_CITY
import { getDb, ensureSchema } from '../api/_lib/db.js';
import { MIN_PASSWORD_LENGTH } from '../api/_lib/auth.js';
import { assignOrphanServices, readSuperadminEnv, upsertSuperadmin } from '../api/_lib/bootstrap.js';

const creds = readSuperadminEnv();
if (!creds) {
  console.error(
    `SUPERADMIN_USERNAME (3-32: minúsculas, números, . _ -) o SUPERADMIN_PASSWORD (mín. ${MIN_PASSWORD_LENGTH}) faltan o no son válidos.`
  );
  process.exit(1);
}

const sql = getDb();
await ensureSchema(sql);

const { churchName, migrated } = await assignOrphanServices(sql);
console.log(`Iglesia inicial: ${churchName}. Cultos/oraciones asignados: ${migrated}`);

await upsertSuperadmin(sql, creds, { overwrite: true });
console.log('Superadmin listo. Recuerda borrar SUPERADMIN_PASSWORD de tu .env.local.');
