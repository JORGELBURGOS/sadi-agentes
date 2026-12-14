"""Sonda: prueba que fuentes oficiales responden desde GitHub Actions y deja el resultado en corridas."""
import json
import time

import requests

from db import abrir_corrida, cerrar_corrida, conectar

H = {"User-Agent": "Mozilla/5.0 (compatible; sadi-agentes/1.0)"}
DATASETS = [
    "energia-generacion-electrica---centrales-generacion",
    "energia-datos-compania-administradora-mercado-mayorista-electrico-sa-cammesa",
    "energia-transporte-electrico-at-estructuras",
]
BASES = ["https://datos.gob.ar/api/3/action/package_show", "https://www.datos.gob.ar/api/3/action/package_show"]


def probar(url):
    out = {}
    for esquema in (url, url.replace("https://", "http://", 1), url.replace("http://", "https://", 1)):
        try:
            r = requests.get(esquema, headers=H, timeout=(8, 15), stream=True)
            ch = next(r.iter_content(300), b"")
            out[esquema[:8] + esquema[8:90]] = {"status": r.status_code, "tipo": r.headers.get("content-type"), "inicio": ch[:120].decode("utf-8", "replace")}
            if r.status_code == 200:
                break
        except Exception as e:  # noqa: BLE001
            out[esquema[:90]] = f"ERR {str(e)[:100]}"
    return out


def guardar(cur, con, cid, res):
    cur.execute("update corridas set detalle = %s::jsonb where id = %s", (json.dumps(res), cid))
    con.commit()


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "sonda")
    con.commit()
    res = {}
    for d in DATASETS:
        info = None
        for base in BASES:
            for i in range(2):
                try:
                    r = requests.get(base, params={"id": d}, headers=H, timeout=(8, 15))
                    if r.status_code == 200:
                        info = r.json()["result"]
                        break
                    res[f"{d}|{base[:25]}|{i}"] = r.status_code
                except Exception as e:  # noqa: BLE001
                    res[f"{d}|{base[:25]}|{i}"] = f"ERR {str(e)[:80]}"
                time.sleep(2)
            if info:
                break
        guardar(cur, con, cid, res)
        if not info:
            continue
        for rec in info["resources"]:
            if (rec.get("format") or "").lower() in ("csv", "shp"):
                res[f"{d}::{rec.get('name')}::{rec.get('format')}"] = {"url": rec["url"], "prueba": probar(rec["url"])}
                guardar(cur, con, cid, res)
    cerrar_corrida(cur, cid, "ok", res)
    con.commit()
    print(json.dumps(res, ensure_ascii=False)[:3000])


if __name__ == "__main__":
    main()
