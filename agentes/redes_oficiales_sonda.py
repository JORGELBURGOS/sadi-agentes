"""Sonda 3: esquema de cada CSV oficial de redes (via Wayback, porque datos.energia.gob.ar no responde desde EEUU)."""
import csv, io, json, sys, time
import requests
csv.field_size_limit(sys.maxsize)
H = {"User-Agent": "Mozilla/5.0 sadi-agentes/1.0"}
def get(url, tries=3, **kw):
    for i in range(tries):
        try:
            r = requests.get(url, timeout=(20, 180), headers=H, **kw)
            r.raise_for_status(); return r
        except Exception as ex:
            err = ex; time.sleep(5)
    raise err
pk = None
for i in range(4):
    try:
        pk = get("https://datos.gob.ar/api/3/action/package_show?id=energia-redes-distribucion-electrica", 1).json()["result"]; break
    except Exception as ex:
        print("ckan reintento", i, type(ex).__name__)
res = [r for r in (pk["resources"] if pk else []) if (r.get("format") or "").upper() == "CSV"]
print("CSV:", len(res))
for r in res:
    u = r["url"]
    for y in ("2026", "2025", "2024", "2023"):
        try:
            b = get(f"https://web.archive.org/web/{y}id_/{u}").content; break
        except Exception as ex:
            b = None
    if b is None:
        print("SIN COPIA", r["name"][:70]); continue
    t = b.decode("utf-8-sig", "replace")
    rd = list(csv.DictReader(io.StringIO(t)))
    cols = list(rd[0].keys()) if rd else []
    tens = {}
    for x in rd:
        k = x.get("tension") or x.get("TENSION") or x.get("Tension") or "?"
        tens[k] = tens.get(k, 0) + 1
    print("==", r["name"][:80], "|", len(b), "B |", len(rd), "filas | cols:", cols)
    print("   tensiones:", dict(sorted(tens.items(), key=lambda a: -a[1])[:8]))
    if rd:
        print("   muestra:", {k: (v[:110] if isinstance(v, str) else v) for k, v in rd[0].items()})
