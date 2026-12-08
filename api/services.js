// Cultos / Oraciones: pertenecen a UNA iglesia (header X-Church-Id).
// Leer: cualquier miembro de esa iglesia. Crear/editar/borrar: admin de esa iglesia o superadmin.
import { getDb, ensureSchema, parseBody, getQueryParam } from './_lib/db.js';
import { requireUser, getChurchContext, sendForbidden } from './_lib/auth.js';

function normalizeCategory(c) {
  return c === 'oracion' ? 'oracion' : 'culto';
}

async function upsertService(sql, s, churchId) {
  // El WHERE del DO UPDATE impide sobrescribir un servicio que pertenece a otra iglesia.
  const result = await sql`
    INSERT INTO chords_services (id, title, date, location, type, category, notes, song_ids, church_id, updated_at)
    VALUES (
      ${s.id},
      ${s.title},
      ${s.date || null},
      ${s.location || null},
      ${s.type || 'servicio'},
      ${normalizeCategory(s.category)},
      ${s.notes || null},
      ${JSON.stringify(Array.isArray(s.songIds) ? s.songIds : [])}::jsonb,
      ${churchId},
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      date = EXCLUDED.date,
      location = EXCLUDED.location,
      type = EXCLUDED.type,
      category = EXCLUDED.category,
      notes = EXCLUDED.notes,
      song_ids = EXCLUDED.song_ids,
      updated_at = NOW()
    WHERE chords_services.church_id = EXCLUDED.church_id
    RETURNING id
  `;
  return result.length > 0;
}

export default async function handler(req, res) {
  try {
    const sql = getDb();
    await ensureSchema(sql);

    const user = await requireUser(req, res, sql);
    if (!user) return;

    const church = getChurchContext(req, user);
    if (!church) return sendForbidden(res, 'Selecciona una iglesia a la que pertenezcas');
    const churchId = church.churchId;

    if (req.method === 'GET' || req.method === 'HEAD') {
      const rows = await sql`
        SELECT id, title, date, location, type, category, notes, song_ids,
               EXTRACT(EPOCH FROM created_at) * 1000 AS created_at,
               EXTRACT(EPOCH FROM updated_at) * 1000 AS updated_at
        FROM chords_services
        WHERE church_id = ${churchId}
        ORDER BY updated_at DESC
      `;

      const services = rows.map(r => ({
        id: r.id,
        title: r.title,
        date: r.date || '',
        location: r.location || '',
        type: r.type || 'servicio',
        category: normalizeCategory(r.category),
        notes: r.notes || '',
        songIds: Array.isArray(r.song_ids) ? r.song_ids : [],
        churchId,
        createdAt: Number(r.created_at || Date.now()),
        updatedAt: Number(r.updated_at || Date.now())
      }));

      return res.status(200).json({ success: true, services });
    }

    // Escritura: solo admin de la iglesia (el superadmin aparece como admin en todas)
    if (church.role !== 'admin') {
      return sendForbidden(res, 'Solo un administrador puede modificar cultos y oraciones');
    }

    if (req.method === 'POST') {
      const { services, service } = parseBody(req);

      if (Array.isArray(services)) {
        let count = 0;
        for (const s of services) {
          if (s && s.id && s.title && (await upsertService(sql, s, churchId))) count++;
        }
        return res.status(200).json({ success: true, count });
      }

      if (service && service.id && service.title) {
        const ok = await upsertService(sql, service, churchId);
        if (!ok) return sendForbidden(res, 'Ese registro pertenece a otra iglesia');
        return res.status(200).json({ success: true, serviceId: service.id });
      }

      return res.status(400).json({ error: 'Falta objeto service o services' });
    }

    if (req.method === 'DELETE') {
      let id = getQueryParam(req, 'id');
      if (!id) id = parseBody(req).id;
      if (!id) return res.status(400).json({ error: 'Falta id de servicio' });

      await sql`DELETE FROM chords_services WHERE id = ${id} AND church_id = ${churchId}`;
      return res.status(200).json({ success: true, deletedId: id });
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('API Services Error:', error);
    return res.status(500).json({ error: 'Error en servidor' });
  }
}
