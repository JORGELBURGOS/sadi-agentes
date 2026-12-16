"""Sonda: lista los recursos oficiales de redes electricas en datos.gob.ar (CKAN) y muestra columnas y muestras."""
import io, json, sys, zipfile
import requests

BASE = "https://datos.gob.ar/api/3/action/package_show?id="
IDS = ["energia-transporte-electrico-at-lineas", "energia-transporte-electrico-at-estaciones-transformadoras",
       "energia-redes-distribucion-electrica"]
H = {"User-Agent": "sadi-agentes/1.0"}

for pid in IDS:
    try:
        j = requests.get(BASE + pid, timeout=60, headers=H).json()["result"]
    except Exception as ex:
        print("ERR paquete", pid, ex); continue
    print("=== ", pid, j.get("title"), "| recursos:", len(j["resources"]), "| modificado:", j.get("metadata_modified"))
    for r in j["resources"]:
        print(" -", r.get("format"), "|", r.get("name"), "|", r.get("url"), "|", r.get("size"), "|", (r.get("last_modified") or "")[:10])
    # muestra del primer csv y del primer shp
    for fmt in ("CSV", "SHP"):
        rs = [r for r in j["resources"] if (r.get("format") or "").upper() == fmt][:1]
        for r in rs:
            try:
                b = requests.get(r["url"], timeout=120, headers=H).content
                print("  >>", fmt, r["name"], len(b), "bytes")
                if fmt == "CSV":
                    print(b[:1500].decode("utf-8", "replace"))
                else:
                    z = zipfile.ZipFile(io.BytesIO(b)) if b[:2] == b"PK" else None
                    print("   zip:", z.namelist() if z else b[:200])
            except Exception as ex:
                print("  ERR descarga", r.get("url"), ex)
