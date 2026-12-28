"""Copia todos los textos de Firestore (colección posts) a un archivo JSON comprimido.
Uso: python tools/respaldo.py salida.json.gz  (usa las credenciales de Google del entorno)."""
import gzip, json, sys
import google.auth
from google.auth.transport.requests import AuthorizedSession

PROYECTO = 'la-libreta-d5996'
URL = f'https://firestore.googleapis.com/v1/projects/{PROYECTO}/databases/(default)/documents/posts'

cred, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/datastore'])
s = AuthorizedSession(cred)
docs, pagina = [], None
while True:
    r = s.get(URL, params={'pageSize': 300, **({'pageToken': pagina} if pagina else {})}, timeout=60)
    r.raise_for_status()
    d = r.json()
    docs += d.get('documents', [])
    pagina = d.get('nextPageToken')
    if not pagina:
        break
with gzip.open(sys.argv[1], 'wt', encoding='utf-8') as f:
    json.dump({'proyecto': PROYECTO, 'coleccion': 'posts', 'documentos': docs}, f, ensure_ascii=False)
print(f'Respaldo listo: {len(docs)} textos.')
