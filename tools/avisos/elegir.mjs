// Elige el aviso del día a partir de la fecha (America/Santiago) y los textos publicados.
import { PREGUNTAS, FECHAS, PLANTILLAS_FRASE, PLANTILLAS_ANIVERSARIO, PLANTILLAS_RECUERDO, LINEA_PESADA, textoPesado } from './banco.mjs';

const EPOCA = Date.UTC(2026, 0, 1);

export function partesSantiago(fecha = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(fecha).map((x) => [x.type, x.value]));
  return { anio: +p.year, mes: p.month, dia: p.day, hora: +p.hour };
}

function plano(html) {
  return String(html || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
}

// textos: [{ titulo, contenido, fecha: Date, publicado: bool }]
export function elegirAviso(textos, ahora = new Date()) {
  const { anio, mes, dia } = partesSantiago(ahora);
  const n = Math.floor((Date.UTC(anio, +mes - 1, +dia) - EPOCA) / 86400000);
  const visibles = textos.filter((t) => t.publicado && !textoPesado(plano(t.contenido)));

  const fija = FECHAS[`${mes}-${dia}`];
  if (fija) return { tipo: 'fecha', cuerpo: fija };

  const aniversarios = visibles.filter((t) => {
    const p = partesSantiago(t.fecha);
    return p.mes === mes && p.dia === dia && p.anio < anio;
  });
  if (aniversarios.length) {
    const t = aniversarios[n % aniversarios.length];
    const a = anio - partesSantiago(t.fecha).anio;
    const hace = a === 1 ? 'un año' : `${a} años`;
    return { tipo: 'aniversario', cuerpo: PLANTILLAS_ANIVERSARIO[n % PLANTILLAS_ANIVERSARIO.length](t.titulo, hace) };
  }

  // Recuerdos cercanos: lo que escribiste hace 3 o 6 meses, el mismo día del mes
  for (const [meses, hace] of [[3, 'tres meses'], [6, 'seis meses']]) {
    const ref = new Date(Date.UTC(anio, +mes - 1 - meses, +dia, 12));
    if (ref.getUTCDate() !== +dia) continue;
    const ra = ref.getUTCFullYear(), rm = String(ref.getUTCMonth() + 1).padStart(2, '0');
    const recuerdos = visibles.filter((t) => {
      const p = partesSantiago(t.fecha);
      return p.anio === ra && p.mes === rm && p.dia === dia;
    });
    if (recuerdos.length) {
      const t = recuerdos[n % recuerdos.length];
      return { tipo: 'recuerdo', cuerpo: PLANTILLAS_RECUERDO[n % PLANTILLAS_RECUERDO.length](t.titulo, hace) };
    }
  }

  if (n % 3 === 1) {
    const frases = [];
    for (const t of visibles) {
      for (let o of plano(t.contenido).match(/[^.!?…\n]+[.!?…]+/g) || []) {
        o = o.trim();
        if (o.length >= 40 && o.length <= 150 && !LINEA_PESADA.test(o)) frases.push({ f: o, t: t.titulo });
      }
    }
    if (frases.length) {
      const k = Math.floor(n / 3);
      const x = frases[(k * 7) % frases.length];
      return { tipo: 'frase', cuerpo: PLANTILLAS_FRASE[Math.floor(n / 3) % PLANTILLAS_FRASE.length](x.f, x.t) };
    }
  }
  return { tipo: 'pregunta', cuerpo: PREGUNTAS[(n - Math.floor((n + 2) / 3)) * 7 % PREGUNTAS.length] };
}
