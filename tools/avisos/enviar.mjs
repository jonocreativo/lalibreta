// Envía el aviso diario a los celulares registrados en el panel (Firestore: ajustes/avisos).
// Lo corre GitHub Actions cada hora; solo envía en la hora elegida en el panel.
// PROBAR=1 envía ahora sin mirar la hora. MOSTRAR=1 solo muestra el aviso, sin enviar.
import { elegirAviso, partesSantiago } from './elegir.mjs';

const PROYECTO = 'la-libreta-d5996';
const TOKEN = process.env.TOKEN;
const FS = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents`;
const probar = process.env.PROBAR === '1';
const mostrar = process.env.MOSTRAR === '1';

async function api(url, opciones = {}) {
  const r = await fetch(url, { ...opciones, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', ...(opciones.headers || {}) } });
  const texto = await r.text();
  return { ok: r.ok, status: r.status, datos: texto ? JSON.parse(texto) : {} };
}

const valor = (c) => c == null ? undefined : c.stringValue ?? c.booleanValue ?? c.integerValue ?? c.doubleValue ?? c.timestampValue
  ?? (c.arrayValue ? (c.arrayValue.values || []).map(valor) : undefined);

if (!TOKEN && !mostrar) throw new Error('Falta TOKEN.');

let ajustes = { activo: true, hora: 21, tokens: [] };
if (!mostrar) {
  const r = await api(`${FS}/ajustes/avisos`);
  if (r.status === 404) { console.log('Avisos sin configurar todavía.'); process.exit(0); }
  if (!r.ok) throw new Error(`No se pudo leer ajustes: HTTP ${r.status}`);
  const f = r.datos.fields || {};
  ajustes = { activo: valor(f.activo) !== false, hora: Number(valor(f.hora) ?? 21), tokens: valor(f.tokens) || [] };
}

const { hora } = partesSantiago();
if (!probar && !mostrar) {
  if (!ajustes.activo) { console.log('Avisos apagados.'); process.exit(0); }
  if (hora !== ajustes.hora) { console.log(`Son las ${hora}; el aviso va a las ${ajustes.hora}.`); process.exit(0); }
}

// Textos publicados
const textos = [];
let pagina = '';
do {
  const r = await api(`${FS}/posts?pageSize=300${pagina ? `&pageToken=${pagina}` : ''}`);
  if (!r.ok) throw new Error(`No se pudieron leer los textos: HTTP ${r.status}`);
  for (const d of r.datos.documents || []) {
    const f = d.fields || {};
    const fecha = new Date(valor(f.timestamp) || 0);
    textos.push({
      titulo: valor(f.titulo) || '',
      contenido: valor(f.contenido) || '',
      fecha,
      publicado: valor(f.borrador) !== true && valor(f.oculto) !== true && fecha <= new Date(),
    });
  }
  pagina = r.datos.nextPageToken || '';
} while (pagina);

const aviso = elegirAviso(textos);
console.log(`Aviso (${aviso.tipo}): ${aviso.cuerpo}`);
if (mostrar) process.exit(0);

let enviados = 0;
for (const token of ajustes.tokens) {
  const r = await api(`https://fcm.googleapis.com/v1/projects/${PROYECTO}/messages:send`, {
    method: 'POST',
    body: JSON.stringify({ message: { token, webpush: {
      headers: { TTL: '21600', Urgency: 'normal' },
      data: { titulo: 'La Libreta', cuerpo: aviso.cuerpo, url: '/admin', tipo: aviso.tipo },
    } } }),
  });
  if (r.ok) enviados++;
  else console.log(`Un celular no recibió el aviso: HTTP ${r.status} ${r.datos?.error?.status || ''}`);
}
console.log(`Enviado a ${enviados} de ${ajustes.tokens.length} celulares.`);
