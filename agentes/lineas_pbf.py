"""Agente redes chicas: lineas de 66/33/13.2 kV y media tension de Argentina, desde el extracto completo de
OpenStreetMap (Geofabrik) filtrado con osmium. No usa Overpass (saturado). Reemplaza la tabla lineas_mt."""
import json
import re
import subprocess
import sys
import time

import requests

from db import abrir_corrida, cerrar_corrida, conectar

URLS = ["https://download.geofabrik.de/south-america/argentina-latest.osm.pbf",
        "https://download.openstreetmap.fr/extracts/south-america/argentina-latest.osm.pbf"]
SQL = """insert into lineas_mt(nombre,tension_kv,coords,s,w,n,e,fuente,fuente_id) values (%s,%s,%s::jsonb,%s,%s,%s,%s,'osm',%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,coords=excluded.coords,s=excluded.s,w=excluded.w,n=excluded.n,e=excluded.e"""


def kv(v):
    try:
        return max(int(x) for x in re.findall(r"\d+", v or "")) / 1000
    except ValueError:
        return None


def simplificar(c):
    out = [c[0]]
    for p in c[1:-1]:
        if abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1]) > 0.0004:  # ~40 m
            out.append(p)
    out.append(c[-1])
    return out


def main():
    try:
        ok, ult = False, None
        for intento in range(4):
            for url in URLS:
                try:
                    with requests.get(url, stream=True, timeout=120, headers={"User-Agent": "sadi-agentes/1.0"}) as r:
                        r.raise_for_status()
                        with open("ar.osm.pbf", "wb") as f:
                            for b in r.iter_content(1 << 20):
                                f.write(b)
                    ok = True
                    break
                except Exception as ex:  # noqa: BLE001
                    ult = ex
                    print("descarga fallo", url, ex)
            if ok:
                break
            time.sleep(20)
        if not ok:
            raise RuntimeError(f"no pude descargar el extracto: {ult}")
        subprocess.run(["osmium", "tags-filter", "-o", "lineas.osm.pbf", "--overwrite", "ar.osm.pbf",
                        "w/power=line", "w/power=minor_line"], check=True)
        subprocess.run(["osmium", "export", "-f", "geojsonseq", "-u", "type_id", "--geometry-types=linestring",
                        "-o", "lineas.geojsonseq", "--overwrite", "lineas.osm.pbf"], check=True)
        con = conectar()  # recien ahora: durante la descarga la conexion se cortaba por inactividad
        cur = con.cursor()
        cid = abrir_corrida(cur, "lineas_pbf")
        con.commit()
        lote, total, omit = [], 0, 0
        with open("lineas.geojsonseq", encoding="utf-8") as f:
            for linea in f:
                linea = linea.strip("\x1e\n ")
                if not linea:
                    continue
                ft = json.loads(linea)
                pr = ft.get("properties", {})
                k = kv(pr.get("voltage"))
                if pr.get("power") == "line" and k is not None and k >= 132:
                    omit += 1  # ya estan en la tabla lineas
                    continue
                co = [[round(y, 5), round(x, 5)] for x, y in ft["geometry"]["coordinates"]]
                if len(co) < 2:
                    continue
                co = simplificar(co)
                la = [p[0] for p in co]
                lo = [p[1] for p in co]
                fid = str(ft.get("id", ""))
                lote.append((pr.get("name"), k, json.dumps(co), min(la), min(lo), max(la), max(lo),
                             ("way/" + fid[1:]) if fid.startswith("w") else fid))
                if len(lote) >= 1500:
                    cur.executemany(SQL, lote)
                    con.commit()
                    total += len(lote)
                    lote = []
                    cur.execute("update corridas set detalle=%s::jsonb where id=%s", (json.dumps({"lineas": total}), cid))
                    con.commit()
        if lote:
            cur.executemany(SQL, lote)
            total += len(lote)
        con.commit()
        cerrar_corrida(cur, cid, "ok", {"lineas": total, "omitidas_132kv": omit})
    except Exception as e:  # noqa: BLE001
        try:
            con2 = conectar()
            c2 = con2.cursor()
            i2 = abrir_corrida(c2, "lineas_pbf")
            cerrar_corrida(c2, i2, "error", {"error": str(e)[:300]})
            con2.commit()
        except Exception:  # noqa: BLE001
            pass
        print("ERROR", e)
        sys.exit(1)
    con.commit()


if __name__ == "__main__":
    main()
