// Muestra el último error al activar el aviso (para revisar sin pedirle nada al autor).
const r = await fetch('https://firestore.googleapis.com/v1/projects/la-libreta-d5996/databases/(default)/documents/ajustes/avisos', { headers: { Authorization: `Bearer ${process.env.TOKEN}` } });
const d = await r.json();
const f = d.fields || {};
const e = f.error?.mapValue?.fields || {};
console.log('activo:', f.activo?.booleanValue, 'hora:', f.hora?.integerValue ?? f.hora?.doubleValue, 'tokens:', (f.tokens?.arrayValue?.values || []).length);
for (const [k, v] of Object.entries(e)) console.log(`error.${k}:`, v.stringValue ?? v.booleanValue ?? v.timestampValue);
