"""Agente subestaciones: TODAS las subestaciones de Argentina en OpenStreetMap (cualquier tension, con o sin nombre)
-> tabla subestaciones_todas. Sirve para buscar y ubicar; el mapa principal sigue mostrando solo las de >=132 kV."""
import json
import sys

from db import abrir_corrida, cerrar_corrida, conectar
from osm import AREA, kv, overpass, punto

Q = f"""[out:json][timeout:300];{AREA}
(nwr["power"="substation"](area.a););out tags center;"""
Q2 = f"""[out:json][timeout:300];{AREA}
(nwr["power"="station"](area.a);nwr["power"="transformer"]["name"](area.a););out tags center;"""
SQL = """insert into subestaciones_todas(nombre,tension_kv,lat,lon,operador,fuente_id) values (%s,%s,%s,%s,%s,%s)
   on conflict (fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,lat=excluded.lat,lon=excluded.lon,operador=excluded.operador"""


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "subestaciones_osm")
    con.commit()
    try:
        n = 0
        for q in (Q, Q2):
            els = overpass(q)
            filas = []
            for e in els:
                t = e.get("tags", {})
                lat, lon = punto(e)
                if lat is None:
                    continue
                nom = t.get("name") or t.get("ref") or None
                filas.append((nom, kv(t), lat, lon, t.get("operator"), f"{e['type']}/{e['id']}"))
            for i in range(0, len(filas), 2000):
                cur.executemany(SQL, filas[i:i + 2000])
                con.commit()
            n += len(filas)
            print("recibidas", len(filas), flush=True)
        cerrar_corrida(cur, cid, "ok", {"subestaciones": n})
        con.commit()
    except Exception as e:  # noqa: BLE001
        con.rollback()
        cerrar_corrida(cur, cid, "error", {"error": str(e)[:300]})
        con.commit()
        print("ERROR", e)
        sys.exit(1)


if __name__ == "__main__":
    main()
