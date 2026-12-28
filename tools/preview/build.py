"""Genera páginas de vista previa del panel con datos de ejemplo (sin Firebase).
Uso: python3 tools/preview/build.py <respaldo.json> <salida_dir>
No se publica: vive fuera de public/."""
import json, re, sys, pathlib

raiz = pathlib.Path(__file__).resolve().parents[2]
admin = (raiz / 'public/admin/index.html').read_text(encoding='utf-8')
respaldo = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
salida = pathlib.Path(sys.argv[2]); salida.mkdir(parents=True, exist_ok=True)

def val(v):
    if 'stringValue' in v: return v['stringValue']
    if 'booleanValue' in v: return v['booleanValue']
    if 'timestampValue' in v: return {'__ts': v['timestampValue']}
    return None

docs = []
for d in respaldo['documents']:
    f = {k: val(v) for k, v in d['fields'].items()}
    f['id'] = d['name'].rsplit('/', 1)[1]
    docs.append(f)

stub = r"""
<script>
(function(){
  var DOCS = __DOCS__;
  // Un texto programado de ejemplo (sintético) para ver ese estado.
  var fut = new Date(); fut.setDate(fut.getDate()+2); fut.setHours(21,0,0,0);
  DOCS.push({id:'demo-prog', titulo:'Antes del año nuevo', contenido:'Texto de ejemplo para la vista previa.', borrador:false, oculto:false, __fut: fut.toISOString()});
  function Ts(d){ this._d = d; }
  Ts.prototype.toDate = function(){ return this._d; };
  Ts.prototype.toMillis = function(){ return this._d.getTime(); };
  Ts.fromDate = function(d){ return new Ts(d); };
  DOCS.forEach(function(x){
    if (x.timestamp && x.timestamp.__ts) x.timestamp = new Ts(new Date(x.timestamp.__ts));
    if (x.__fut) { x.timestamp = new Ts(new Date(x.__fut)); delete x.__fut; }
  });
  var logueado = location.hash.indexOf('entrar') < 0;
  function snap(){ var arr = DOCS.slice().sort(function(a,b){ return b.timestamp.toMillis()-a.timestamp.toMillis(); });
    return { docs: arr.map(function(x){ var c = Object.assign({}, x); var id = c.id; delete c.id; return { id: id, data: function(){ return c; } }; }) }; }
  var col = { orderBy: function(){ return { get: function(){ return Promise.resolve(snap()); } }; },
    doc: function(id){ return {
      update: function(c){ var x = DOCS.find(function(d){ return d.id === id; }); if (x) Object.assign(x, c); return Promise.resolve(); },
      delete: function(){ DOCS = DOCS.filter(function(d){ return d.id !== id; }); return Promise.resolve(); } }; },
    add: function(c){ var id = 'nuevo-' + Date.now(); DOCS.push(Object.assign({ id: id }, c)); return Promise.resolve({ id: id }); } };
  var AJ = {};
  var ajustes = { doc: function(){ return {
    get: function(){ return Promise.resolve({ exists: Object.keys(AJ).length > 0, data: function(){ return AJ; } }); },
    set: function(c){ Object.assign(AJ, c); return Promise.resolve(); } }; } };
  window.firebase = { apps: [1],
    auth: function(){ return { onAuthStateChanged: function(cb){ cb(logueado ? {uid:'x'} : null); }, signInWithEmailAndPassword: function(){ return Promise.reject({code:'x'}); }, signOut: function(){} }; },
    firestore: Object.assign(function(){ return { collection: function(n){ return n === 'ajustes' ? ajustes : col; } }; },
      { Timestamp: Ts, FieldValue: { arrayUnion: function(v){ return [v]; }, serverTimestamp: function(){ return null; } } }) };
  window.__DOCS = DOCS;
})();
</script>
"""
stub = stub.replace('__DOCS__', json.dumps(docs, ensure_ascii=False))

pasos = r"""
<script>
window.addEventListener('load', function(){
  var h = location.hash;
  function click(sel){ var e = document.querySelector(sel); if (e) e.click(); }
  setTimeout(function(){
    if (h.indexOf('editor') >= 0) {
      var filas = Array.prototype.slice.call(document.querySelectorAll('.fila'));
      var objetivo = filas.find(function(f){ return f.textContent.indexOf('Deo Gratias') >= 0; }) || filas[3];
      if (objetivo) objetivo.click();
    }
    if (h.indexOf('nuevo') >= 0) { click('#btn-escribir'); setTimeout(function(){ document.activeElement && document.activeElement.blur(); }, 200); }
    if (h.indexOf('cuando') >= 0) setTimeout(function(){ click('#btn-cuando'); }, 300);
  }, 400);
});
</script>
"""

logo = '<svg xmlns="http://www.w3.org/2000/svg" width="103" height="75"><text x="0" y="30" font-family="IM Fell DW Pica SC, Georgia, serif" font-size="30">la</text><text x="0" y="66" font-family="IM Fell DW Pica SC, Georgia, serif" font-size="30">libreta</text></svg>'
(salida / 'logo.svg').write_text(logo, encoding='utf-8')

base = re.sub(r'\s*<script defer src="/__/firebase/[^"]+"></script>', '', admin)
base = base.replace('/logo.png?v=2', 'logo.svg')
base = base.replace('<script>\n  (function () {', stub + '\n<script>\n  (function () {', 1)
base = base.replace('</body>', pasos + '</body>')

claro = base.replace('(prefers-color-scheme: dark)', '(max-width: 1px)')
oscuro = base.replace('(prefers-color-scheme: dark)', 'all')
(salida / 'claro.html').write_text(claro, encoding='utf-8')
(salida / 'oscuro.html').write_text(oscuro, encoding='utf-8')

# Versión para claude.ai: sigue el tema del visor (data-theme) y el del sistema.
m = re.search(r'@media \(prefers-color-scheme: dark\) \{\n      :root \{(.*?)\n      \}\n      \.logo \{ filter: invert\(0\.92\); \}\n    \}', base, re.S)
vars_osc = m.group(1)
nuevo = ('@media (prefers-color-scheme: dark) {\n      :root:not([data-theme=light]) {' + vars_osc + '\n      }\n      :root:not([data-theme=light]) .logo { filter: invert(0.92); }\n    }\n'
         '    :root[data-theme=dark] {' + vars_osc + '\n    }\n    :root[data-theme=dark] .logo { filter: invert(0.92); }')
art = base[:m.start()] + nuevo + base[m.end():]
art = art.replace('<title>La Libreta</title>', '<title>Panel de La Libreta (vista previa)</title>\n  <meta name="claude:search" content="Vista previa interactiva del panel privado de escritura de La Libreta, pensado para celular. Muestra la lista de textos (borradores, programados y publicados), una hoja para escribir con negrita y cursiva, y un panel para elegir cuándo se publica. Minimalista, de pocos colores, con tema claro y oscuro.">', 1)
art = art.replace("aviso._t = setTimeout", "aviso._t = setTimeout", 1)
art = art.replace('</body>', "<script>setTimeout(function(){ var a=document.getElementById('aviso'); a.textContent='Vista previa: nada se guarda'; a.classList.add('visible'); setTimeout(function(){a.classList.remove('visible');},3200); }, 900);</script></body>")
art = art.replace('logo.svg', 'data:image/svg+xml;utf8,' + logo.replace('#','%23').replace('"', "'"))
(salida / 'artifact.html').write_text(art, encoding='utf-8')
print('ok', len(docs))
