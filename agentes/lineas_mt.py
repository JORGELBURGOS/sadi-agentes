"""Agente lineas 66 kV: lineas de media/alta tension (66-69 kV) de Argentina por cuadriculas (OpenStreetMap)."""
import json
import re
import time

import requests

from db import abrir_corrida, cerrar_corrida, conectar

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
SQL = """insert into lineas_mt(nombre,tension_kv,coords,s,w,n,e,fuente,fuente_id) values (%s,%s,%s::jsonb,%s,%s,%s,%s,'osm',%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,coords=excluded.coords,s=excluded.s,w=excluded.w,n=excluded.n,e=excluded.e"""
PASO = 2.0


ERR = []


def consulta(s, w, n, e):
    q = (f'[out:json][timeout:50][bbox:{s},{w},{n},{e}];'
         'way["power"="line"]["voltage"~"(^|;)(66|69)[0-9]{3}(;|$)"];out tags geom qt;')
    for intento in range(2):
        for url in OVERPASS:
            try:
                r = requests.post(url, data={"data": q}, timeout=65, headers={"User-Agent": "sadi-agentes/1.0"})
                if r.status_code == 200 and r.text.lstrip().startswith("{"):
                    return r.json().get("elements", [])
                ERR.append(f"{url[8:24]} {r.status_code} {r.text[:80]!r}")
            except requests.RequestException as ex:
                ERR.append(f"{url[8:24]} {type(ex).__name__}")
        time.sleep(3)
    return None


def traer(s, w, n, e, prof=0):
    """Pide una celda; si Overpass falla, la parte en 4 y reintenta (hasta 2 niveles)."""
    els = consulta(s, w, n, e)
    if els is not None:
        return els, []
    if prof >= 2:
        return [], [[s, w]]
    ms, mw = (s + n) / 2, (w + e) / 2
    out, malas = [], []
    for a, b, c, d in ((s, w, ms, mw), (s, mw, ms, e), (ms, w, n, mw), (ms, mw, n, e)):
        x, m = traer(a, b, c, d, prof + 1)
        out += x
        malas += m
    return out, malas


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
        celdas = []
        la = -55.0
        while la < -21.5:
            lo = -73.6
            while lo < -53.5:
                celdas.append((la, lo))
                lo += PASO
            la += PASO
        celdas.sort(key=lambda c: (c[0] + 36) ** 2 + (c[1] + 62) ** 2)
        cur.execute("select s, w from lineas_mt_celdas")
        hechas_antes = {(a, b) for a, b in cur.fetchall()}
        celdas = [c for c in celdas if c not in hechas_antes]
        for lat, lon in celdas:
            if True:
                if time.time() - t0 > 100 * 60:
                    raise TimeoutError("limite de tiempo")
                s, w, n, e = lat, lon, lat + PASO, lon + PASO
                els, malas = traer(s, w, n, e)
                fallidas += malas
                if not malas:
                    cur.execute("insert into lineas_mt_celdas(s, w) values (%s, %s) on conflict do nothing", (s, w))
                if True:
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
                cur.execute("update corridas set detalle = %s::jsonb where id = %s",
                            (json.dumps({"progreso": hechas, "de": len(celdas), "lineas": total, "fallidas": len(fallidas), "err": ERR[-4:]}), cid))
                con.commit()
        cerrar_corrida(cur, cid, "ok", {"lineas": total, "cuadriculas": hechas, "fallidas": fallidas})
    except Exception as ex:  # noqa: BLE001
        con.rollback()
        cerrar_corrida(cur, cid, "error", {"error": str(ex)[:300], "lineas": total, "cuadriculas": hechas, "fallidas": fallidas})
    con.commit()


if __name__ == "__main__":
    main()
