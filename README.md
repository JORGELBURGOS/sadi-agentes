# SADI agentes

Agentes que traen datos reales del sistema eléctrico argentino a la base `sadi-generacion` (Neon).
La web https://sadi-generacion.vercel.app los lee desde ahí.

- `agentes/osm.py`: centrales, subestaciones y líneas de alta tensión desde OpenStreetMap.
- `agentes/cammesa.py`: CSV de CAMMESA (potencia instalada, disponibilidad, generación) desde datos.gob.ar.

Secret necesario en GitHub: `DATABASE_URL` (usuario `agente_sadi`).
