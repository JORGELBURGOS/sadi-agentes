"""Agente OSM: trae centrales, subestaciones y lineas de alta tension de Argentina desde
OpenStreetMap (Overpass API) y las guarda en Neon. Es un agente sin IA: solo datos abiertos."""
import json
import re
import sys
import time

import requests

from db import abrir_corrida, cerrar_corrida, conectar

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
AREA = 'area["ISO3166-1"="AR"][admin_level=2]->.a;'

Q_CENTRALES = f"""[out:json][timeout:300];{AREA}
(nwr["power"="plant"](area.a););out tags center;"""
Q_SUBESTACIONES = f"""[out:json][timeout:300];{AREA}
(nwr["power"="substation"]["voltage"~"(^|;)(132|220|330|345|500)[0-9]{{3}}(;|$)"](area.a););out tags center;"""
Q_LINEAS = f"""[out:json][timeout:300];{AREA}
(way["power"="line"]["voltage"~"(^|;)(132|220|330|345|500)[0-9]{{3}}(;|$)"](area.a););out tags geom qt;"""
Q_LOCALIDADES = f"""[out:json][timeout:300];{AREA}
(node["place"~"^(city|town|village)$"](area.a););out tags;"""


def overpass(q):
    ultimo = None
    for intento in range(6):
        for url in OVERPASS:
            try:
                r = requests.post(url, data={"data": q}, timeout=330, headers={"User-Agent": "sadi-agentes/1.0"})
                if r.status_code == 200:
                    try:
                        return r.json()["elements"]
                    except Exception:  # noqa: BLE001
                        ultimo = f"{url} -> 200 sin JSON: {r.text[:150]!r}"
                        continue
                ultimo = f"{url} -> HTTP {r.status_code}"
            except Exception as e:  # noqa: BLE001
                ultimo = f"{url} -> {e}"
        time.sleep(30 * (intento + 1))
    raise RuntimeError(f"Overpass no respondio: {ultimo}")


def mw(txt):
    """OSM: '1.2 GW', '300 MW', '500 kW' o un numero solo (vatios)."""
    if not txt:
        return 0.0
    m = re.search(r"([\d]+(?:[.,]\d+)?)\s*(GW|MW|kW|W)?", str(txt).replace(" ", "") if False else str(txt), re.I)
    if not m:
        return 0.0
    v = float(m.group(1).replace(",", "."))
    u = (m.group(2) or "W").lower()
    return v * {"gw": 1000, "mw": 1, "kw": 0.001, "w": 0.000001}[u]


def tecnologia(tags):
    s = (tags.get("plant:source") or tags.get("generator:source") or "").lower()
    if "nuclear" in s:
        return "N"
    if "wind" in s:
        return "E"
    if "solar" in s:
        return "S"
    if "hydro" in s or "water" in s:
        return "H"
    return "T"


def punto(e):
    if "lat" in e:
        return e["lat"], e["lon"]
    c = e.get("center")
    return (c["lat"], c["lon"]) if c else (None, None)


def kv(tags):
    try:
        return max(int(v) for v in re.findall(r"\d+", tags.get("voltage", ""))) / 1000
    except ValueError:
        return None


SQL_CENTRAL = """insert into centrales(nombre,lat,lon,tecnologia,potencia_mw,fuente,fuente_id,operador,detalle,verificada,actualizado_en)
   values (%s,%s,%s,%s,%s,'osm',%s,%s,%s::jsonb,false,now())
   on conflict (fuente,fuente_id) where fuente_id is not null
   do update set nombre=excluded.nombre,lat=excluded.lat,lon=excluded.lon,tecnologia=excluded.tecnologia,
   potencia_mw=excluded.potencia_mw,operador=excluded.operador,detalle=excluded.detalle,actualizado_en=now()"""
SQL_SUB = """insert into subestaciones(nombre,tension_kv,lat,lon,fuente,fuente_id) values (%s,%s,%s,%s,'osm',%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,lat=excluded.lat,lon=excluded.lon"""
SQL_LIN = """insert into lineas(nombre,tension_kv,coords,fuente,fuente_id) values (%s,%s,%s::jsonb,'osm',%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,coords=excluded.coords"""


def seccion_centrales(cur):
    n = 0
    for e in overpass(Q_CENTRALES):
        t = e.get("tags", {})
        lat, lon = punto(e)
        if lat is None:
            continue
        cur.execute(SQL_CENTRAL, (t.get("name") or t.get("operator") or f"Central sin nombre ({e['type']}/{e['id']})", lat, lon,
                                  tecnologia(t), mw(t.get("plant:output:electricity")), f"{e['type']}/{e['id']}",
                                  t.get("operator"), json.dumps(t)))
        n += 1
    return n


def seccion_subestaciones(cur):
    n = 0
    for e in overpass(Q_SUBESTACIONES):
        t = e.get("tags", {})
        lat, lon = punto(e)
        if lat is None:
            continue
        cur.execute(SQL_SUB, (t.get("name"), kv(t), lat, lon, f"{e['type']}/{e['id']}"))
        n += 1
    return n


def seccion_lineas(cur):
    n = 0
    for e in overpass(Q_LINEAS):
        geom = [[p["lat"], p["lon"]] for p in e.get("geometry", [])]
        if len(geom) < 2:
            continue
        t = e.get("tags", {})
        cur.execute(SQL_LIN, (t.get("name"), kv(t), json.dumps(geom), f"{e['type']}/{e['id']}"))
        n += 1
    return n

SQL_LOC = """insert into localidades(nombre,tipo,lat,lon,fuente,fuente_id) values (%s,%s,%s,%s,'osm',%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tipo=excluded.tipo,lat=excluded.lat,lon=excluded.lon"""


def seccion_localidades(cur):
    n = 0
    for e in overpass(Q_LOCALIDADES):
        t = e.get("tags", {})
        if "lat" not in e or not t.get("name"):
            continue
        cur.execute(SQL_LOC, (t["name"], t["place"], e["lat"], e["lon"], f"{e['type']}/{e['id']}"))
        n += 1
    return n


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "osm")
    con.commit()
    res, fallas = {}, {}
    for nombre, fn in (("centrales", seccion_centrales), ("subestaciones", seccion_subestaciones), ("lineas", seccion_lineas), ("localidades", seccion_localidades)):
        try:
            res[nombre] = fn(cur)
            con.commit()
        except Exception as e:  # noqa: BLE001
            con.rollback()
            fallas[nombre] = str(e)[:300]
            print("FALLA", nombre, e, file=sys.stderr)
    if fallas:
        res["fallas"] = fallas
    estado = "ok" if not fallas else ("parcial" if res.keys() - {"fallas"} else "error")
    cerrar_corrida(cur, cid, estado, res)
    con.commit()
    print(estado.upper(), res)
    if estado == "error":
        sys.exit(1)


if __name__ == "__main__":
    main()
