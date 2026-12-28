// Libera espacio del Hosting de Firebase antes de publicar.
// El plan gratuito tiene un límite de almacenamiento y cada publicación guarda una versión
// completa del sitio (imágenes incluidas). Este script deja solo las versiones más recientes
// y las que están en uso, borra las demás y fija la retención para que no se vuelva a llenar.
import { createSign } from 'node:crypto';

// Token: o viene listo (TOKEN) o se saca de la llave de la cuenta de servicio (CREDENCIALES, JSON)
async function tokenDesdeLlave(json) {
  const llave = JSON.parse(json);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: llave.client_email,
    scope: 'https://www.googleapis.com/auth/firebase https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: ahora,
    exp: ahora + 3600,
  })}`;
  const firma = createSign('RSA-SHA256').update(cuerpo).sign(llave.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${cuerpo}.${firma}`,
    }),
  });
  const d = await r.json();
  if (!r.ok || !d.access_token) throw new Error(`No se pudo obtener el token: HTTP ${r.status}`);
  return d.access_token;
}

const TOKEN = process.env.TOKEN || (process.env.CREDENCIALES ? await tokenDesdeLlave(process.env.CREDENCIALES) : '');
const SITIO = process.env.SITIO;
const GUARDAR = Number(process.env.GUARDAR || 10);
const API = 'https://firebasehosting.googleapis.com/v1beta1';

if (!TOKEN) throw new Error('Falta el token de acceso (TOKEN o CREDENCIALES).');
if (!SITIO) throw new Error('Falta el sitio (SITIO).');

async function api(ruta, opciones = {}) {
  const r = await fetch(`${API}/${ruta}`, {
    ...opciones,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${opciones.method || 'GET'} ${ruta}: HTTP ${r.status} ${texto}`);
  return texto ? JSON.parse(texto) : {};
}

// 1. Cuántas versiones guarda el sitio de aquí en adelante
await api(`sites/${SITIO}/config?updateMask=maxVersions`, {
  method: 'PATCH',
  body: JSON.stringify({ maxVersions: GUARDAR }),
});
console.log(`Retención fijada en ${GUARDAR} versiones.`);

// 2. Versiones que están publicadas en algún canal (nunca se borran)
const canales = (await api(`sites/${SITIO}/channels?pageSize=100`)).channels || [];
const enUso = new Set(canales.map((c) => c.release?.version?.name).filter(Boolean));

// 3. Todas las versiones del sitio
const versiones = [];
let pagina = '';
do {
  const r = await api(`sites/${SITIO}/versions?pageSize=100${pagina ? `&pageToken=${pagina}` : ''}`);
  versiones.push(...(r.versions || []));
  pagina = r.nextPageToken || '';
} while (pagina);

const finalizadas = versiones
  .filter((v) => v.status === 'FINALIZED')
  .sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));
const conservar = new Set([...finalizadas.slice(0, GUARDAR).map((v) => v.name), ...enUso]);
const borrar = finalizadas.filter((v) => !conservar.has(v.name));

console.log(`Versiones guardadas: ${finalizadas.length}. En uso: ${enUso.size}. A borrar: ${borrar.length}.`);
for (const v of borrar) {
  const id = v.name.split('/').pop();
  try {
    await api(v.name, { method: 'DELETE' });
    console.log(`  Borrada ${id} (${v.createTime})`);
  } catch (e) {
    // Si otra publicación ya la borró, seguir
    if (String(e.message).includes('HTTP 404')) console.log(`  Ya no estaba ${id}`);
    else throw e;
  }
}
console.log('Listo.');
