"""Agente lineas 66 kV: lineas de media/alta tension (66-69 kV) de Argentina por cuadriculas (OpenStreetMap)."""
import json
import re
import time

import requests

from db import abrir_corrida, cerrar_corrida, conectar

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
SQL = """insert into lineas_mt(nombre,tension_kv,coords,s,w,n,e,fuente,fuente_id) values (%s,%s,%s::jsonb,%s,%s,%s,%s,'osm',%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,coords=excluded.coords,s=excluded.s,w=excluded.w,n=excluded.n,e=excluded.e"""
PASO = 3.0


def consulta(s, w, n, e):
    q = (f'[out:json][timeout:120][bbox:{s},{w},{n},{e}];'
         'way["power"="line"]["voltage"~"(^|;)(66|69)[0-9]{3}(;|$)"];out tags geom qt;')
    for intento in range(3):
        for url in OVERPASS:
            try:
                r = requests.post(url, data={"data": q}, timeout=150, headers={"User-Agent": "sadi-agentes/1.0"})
                if r.status_code == 200 and r.text.lstrip().startswith("{"):
                    return r.json().get("elements", [])
            except requests.RequestException:
                pass
        time.sleep(5 * (intento + 1))
    return None


def kv(tags):
    try:
        return max(int(v) for v in re.findall(r"\d+", tags.get("voltage", ""))) / 1000
    except ValueError:
        return None


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "lineas_mt")
    con.commit()
    total, fallidas, hechas = 0, [], 0
    t0 = time.time()
    try:
        lat = -55.0
        while lat < -21.5:
            lon = -73.6
            while lon < -53.5:
                if time.time() - t0 > 100 * 60:
                    raise TimeoutError("limite de tiempo")
                s, w, n, e = lat, lon, lat + PASO, lon + PASO
                els = consulta(s, w, n, e)
                if els is None:
                    fallidas.append([s, w])
                else:
                    for el in els:
                        g = [[p["lat"], p["lon"]] for p in el.get("geometry", [])]
                        if len(g) < 2:
                            continue
                        la = [p[0] for p in g]
                        lo = [p[1] for p in g]
                        cur.execute(SQL, (el.get("tags", {}).get("name"), kv(el.get("tags", {})), json.dumps(g),
                                          min(la), min(lo), max(la), max(lo), f"{el['type']}/{el['id']}"))
                        total += 1
                    con.commit()
                hechas += 1
                lon += PASO
            lat += PASO
        cerrar_corrida(cur, cid, "ok", {"lineas": total, "cuadriculas": hechas, "fallidas": fallidas})
    except Exception as ex:  # noqa: BLE001
        con.rollback()
        cerrar_corrida(cur, cid, "error", {"error": str(ex)[:300], "lineas": total, "cuadriculas": hechas, "fallidas": fallidas})
    con.commit()


if __name__ == "__main__":
    main()
