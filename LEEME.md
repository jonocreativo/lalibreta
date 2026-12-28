# La Libreta

Código de [lalibreta.cl](https://lalibreta.cl): la web pública (`public/index.html`) y el panel para escribir (`public/admin/`).

- **Publicar:** cada cambio que llega a `main` se publica solo en Firebase Hosting (proyecto `la-libreta-d5996`) con GitHub Actions, sin llaves (Workload Identity Federation). También se publican las reglas de Firestore (`firestore.rules`).
- **Textos:** viven en Firestore, colección `posts`. No están en este repo.
- **Escritura:** solo la cuenta del autor puede escribir (reglas por UID).
- **Configuración única de Google Cloud:** `tools/configurar-gcp.sh` (ya corrida).
- **Vista previa del panel sin Firebase:** `python3 tools/preview/build.py <respaldo.json> <carpeta>`.
