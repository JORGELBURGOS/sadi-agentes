"""Agente redes oficiales: lineas de transporte AT y redes de distribucion (media y alta tension) publicadas por la
Secretaria de Energia en datos.gob.ar. El servidor de origen (datos.energia.gob.ar) no responde desde EEUU, asi que
los archivos se bajan de la copia de Wayback Machine. Las lineas de >=30 kV van a lineas_mt; las de menos tension
(13,2 / 7,6 kV...) se resumen en celdas de ~1 km (red_celdas), porque son millones de tramos."""
import csv
import io
import json
import math
import re
import sys
import time
import zipfile

import requests

from db import abrir_corrida, cerrar_corrida, conectar

csv.field_size_limit(sys.maxsize)
H = {"User-Agent": "Mozilla/5.0 sadi-agentes/1.0"}
CKAN = "https://datos.gob.ar/api/3/action/package_show?id="
PAQS = ["redes-de-distribucion-electrica-del-consejo-federal", "transporte-electrico-at-lineas", "distribucion-electrica-edenor",
        "distribucion-electrica-edesur", "distribucion-electrica-edelap"]
CELDA = 0.01  # grados (~1,1 km)
SQL_L = """insert into lineas_mt(nombre,tension_kv,coords,s,w,n,e,fuente,fuente_id) values (%s,%s,%s::jsonb,%s,%s,%s,%s,%s,%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tension_kv=excluded.tension_kv,coords=excluded.coords,s=excluded.s,w=excluded.w,n=excluded.n,e=excluded.e"""


def get(url, tries=3, **kw):
    err = None
    for _ in range(tries):
        try:
            r = requests.get(url, timeout=(20, 240), headers=H, **kw)
            r.raise_for_status()
            return r
        except Exception as ex:  # noqa: BLE001
            err = ex
            time.sleep(6)
    raise err


CID = [None]


def prog(msg):
    print(msg, flush=True)
    try:
        c = conectar()
        k = c.cursor()
        k.execute("update corridas set detalle=%s::jsonb where id=%s", (json.dumps({"prog": msg[:300]}), CID[0]))
        c.commit()
        c.close()
    except Exception:  # noqa: BLE001
        pass


def bajar(url):
    for y in ("2026", "2025", "2024", "2023"):
        t0 = time.time()
        try:
            r = requests.get(f"https://web.archive.org/web/{y}id_/{url}", timeout=(15, 60), headers=H, stream=True)
            r.raise_for_status()
            partes = []
            for ch in r.iter_content(1 << 20):
                partes.append(ch)
                if time.time() - t0 > 600:
                    raise TimeoutError("mas de 600 s")
            b = b"".join(partes)
            prog(f"bajado {y} {len(b)} B en {time.time() - t0:.0f}s")
            return b
        except Exception as ex:  # noqa: BLE001
            prog(f"sin copia {y}: {type(ex).__name__} {str(ex)[:80]} ({time.time() - t0:.0f}s)")
    return None


def kvnorm(v):
    m = re.search(r"\d+(?:[.,]\d+)?", str(v or ""))
    if not m:
        return None
    x = float(m.group(0).replace(",", "."))
    if x == 76:
        x = 7.6  # 7,62 kV mal cargado en una distribuidora
    if x >= 1000:
        x /= 1000
    elif 100 < x < 1000 and x not in (132, 138, 220, 330, 500):
        x /= 1000  # volts (400, 240...)
    return round(x, 2)


def partes(geo):
    """Devuelve lista de lineas [[lon,lat],...] de un GeoJSON (Line/MultiLine/GeometryCollection)."""
    if not geo:
        return []
    t = geo.get("type")
    if t == "LineString":
        return [geo["coordinates"]]
    if t == "MultiLineString":
        return geo["coordinates"]
    if t == "GeometryCollection":
        return [p for g in geo.get("geometries", []) for p in partes(g)]
    return []


def simplificar(c):
    out = [c[0]]
    for p in c[1:-1]:
        if abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1]) > 0.0004:
            out.append(p)
    out.append(c[-1])
    return out


TILE = 0.05  # grados por teja de trazos; las coordenadas van en unidades de 1e-4 grados desde la esquina de la teja


def codificar(trazos, c):
    """c = [[lat,lon],...]. Guarda la polilinea simplificada (~11 m) como enteros: lat0, lon0, dlat, dlon, ..."""
    pts = []
    for la, lo in c:
        p = (round(la * 1e4), round(lo * 1e4))
        if not pts or p != pts[-1]:
            pts.append(p)
    if len(pts) < 2:
        return
    ti, tj = math.floor(pts[0][0] / (TILE * 1e4)), math.floor(pts[0][1] / (TILE * 1e4))
    o = (round(ti * TILE * 1e4), round(tj * TILE * 1e4))
    fl = [pts[0][0] - o[0], pts[0][1] - o[1]]
    for a, b in zip(pts, pts[1:]):
        fl += [b[0] - a[0], b[1] - a[1]]
    trazos.setdefault((ti, tj), []).append(fl)


def km(a, b):
    return math.hypot((a[1] - b[1]) * 111.2, (a[0] - b[0]) * 111.2 * math.cos(math.radians(a[1])))


def filas_csv(b):
    for x in csv.DictReader(io.StringIO(b.decode("utf-8-sig", "replace"))):
        g = None
        try:
            g = json.loads(x.get("geojson") or "")
        except ValueError:
            pass
        yield (x.get("tension") or x.get("layer") or ""), g, x


def filas_shp(b):
    import shapefile  # pyshp
    z = zipfile.ZipFile(io.BytesIO(b))
    nom = {n.lower(): n for n in z.namelist()}
    base = next(n[:-4] for n in nom if n.endswith(".shp"))
    rd = shapefile.Reader(shp=io.BytesIO(z.read(nom[base + ".shp"])), dbf=io.BytesIO(z.read(nom[base + ".dbf"])),
                          shx=io.BytesIO(z.read(nom[base + ".shx"])) if base + ".shx" in nom else None)
    campos = [f[0] for f in rd.fields[1:]]
    for sr in rd.iterShapeRecords():
        rec = dict(zip(campos, sr.record))
        ten = next((rec[k] for k in campos if k.lower().startswith("tens")), "") or rec.get("layer") or ""
        pts = sr.shape.points
        idx = list(sr.shape.parts) + [len(pts)]
        ls = [[list(p[:2]) for p in pts[idx[i]:idx[i + 1]]] for i in range(len(idx) - 1)]
        yield ten, {"type": "MultiLineString", "coordinates": ls}, rec


def etiqueta(nombre):
    n = re.sub(r"^Redes de distribuci[oó]n el[eé]ctrica\s*(del Consejo Federal|de|del)?\s*[-–]?\s*", "", nombre).strip()
    n = re.split(r"\s+[–-]\s*L[ií]neas|\s+[–-]\s*Media|\s+[–-]\s*Alta", n)[0]
    return n.strip(" -–")[:60]


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "redes_oficiales")
    CID[0] = cid
    con.commit()
    try:
        pk = {}
        for p in PAQS:
            for i in range(8):
                try:
                    pk[p] = get(CKAN + p, 1).json()["result"]
                    break
                except Exception as ex:  # noqa: BLE001
                    print("ckan reintento", p, i, type(ex).__name__)
                    time.sleep(45)
        # agrupa recursos por nombre: prefiere CSV, si no hay copia usa SHP
        grupos = {}
        for p, d in pk.items():
            for r in d["resources"]:
                f = (r.get("format") or "").upper()
                nm = r["name"].lower()
                if p not in ("redes-de-distribucion-electrica-del-consejo-federal", "transporte-electrico-at-lineas") and \
                        (not re.search(r"l[ií]neas|lineas", nm) or re.search(r"acometida|cabecera|subestaci", nm)):
                    continue
                if f in ("CSV", "SHP"):
                    grupos.setdefault((p, r["name"].strip().lower()), {})[f] = r
        # duplicados entre archivos: San Juan figura dos veces y Santa Fe tiene una version de 2017 y otra (EPE) de 2022
        grupos = {k: v for k, v in grupos.items() if "ENERGIA SAN JUAN" not in k[1].upper().replace("Í", "I") or "ENERGÍA" in k[1].upper()}
        grupos = {k: v for k, v in grupos.items() if not ("santa fé" in k[1] and "epe" not in k[1])}
        print("grupos de recursos:", len(grupos))
        if len(grupos) < 20:
            raise RuntimeError("CKAN no respondio bien (grupos=%d); no toco la base" % len(grupos))
        cur.execute("delete from lineas_mt where fuente in ('se_dist','se_at')")
        cur.execute("delete from red_trazos where src<>'inferida'")
        celdas = {}
        resumen = []
        con.commit()
        for (p, _), fm in grupos.items():
            try:
                r0 = fm.get("CSV") or fm.get("SHP")
                nombre = r0["name"].strip()
                es_at = p == "transporte-electrico-at-lineas"
                prog("recurso: " + nombre[:70])
                b, formato = None, None
                for f in ("CSV", "SHP"):
                    if f in fm:
                        b = bajar(fm[f]["url"])
                        if b:
                            formato = f
                            break
                if not b:
                    print("SIN COPIA", nombre[:70])
                    resumen.append({"n": nombre[:60], "estado": "sin copia"})
                    continue
                try:
                    con.close()
                except Exception:  # noqa: BLE001
                    pass
                con = conectar()  # la conexion se corta durante las descargas largas
                cur = con.cursor()
                tag = "AT nacional" if es_at else etiqueta(nombre)
                fuente = "se_at" if es_at else "se_dist"
                filas = filas_csv(b) if formato == "CSV" else filas_shp(b)
                nl = nc = n_ok = n_mal = 0
                trazos = {}  # (ti,tj) -> lista de polilineas codificadas (redes de menos de 30 kV)
                lote = []
                kvs = {}
                for k, (ten, g, raw) in enumerate(filas):
                    kvv = kvnorm(ten)
                    ps = partes(g)
                    if not ps:
                        n_mal += 1
                        continue
                    for q, c in enumerate(ps):
                        c = [[round(pt[1], 5), round(pt[0], 5)] for pt in c if len(pt) >= 2]
                        if len(c) < 2 or not (-56 < c[0][0] < -21 and -74 < c[0][1] < -53):
                            n_mal += 1
                            continue
                        n_ok += 1
                        kvs[kvv] = kvs.get(kvv, 0) + 1
                        if kvv is not None and kvv >= 30 and not (es_at and kvv >= 132):
                            cs = simplificar(c)
                            la = [pt[0] for pt in cs]
                            lo = [pt[1] for pt in cs]
                            nm = (raw.get("nombre") if isinstance(raw, dict) and es_at else None) or f"Línea {kvv:g} kV · {tag}"
                            lote.append((str(nm)[:120], kvv, json.dumps(cs), min(la), min(lo), max(la), max(lo), fuente, f"{tag}|{k}|{q}"))
                            nl += 1
                        elif not es_at:
                            codificar(trazos, c)
                            for a, bb in zip(c, c[1:]):
                                m = ((a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2)
                                ij = (math.floor(m[0] / CELDA), math.floor(m[1] / CELDA))
                                e = celdas.get(ij)
                                L = km(a, bb)
                                if e is None:
                                    celdas[ij] = [kvv or 0, L, tag]
                                else:
                                    e[0] = max(e[0], kvv or 0)
                                    e[1] += L
                            nc += 1
                    if len(lote) >= 1500:
                        cur.executemany(SQL_L, lote)
                        con.commit()
                        lote = []
                if lote:
                    cur.executemany(SQL_L, lote)
                    con.commit()
                if trazos:
                    filas = [(ti, tj, tag, json.dumps(pl, separators=(",", ":"))) for (ti, tj), pl in trazos.items()]
                    for q in range(0, len(filas), 2000):
                        cur.executemany("insert into red_trazos(i,j,src,k) values (%s,%s,%s,%s) on conflict (i,j,src) do update set k=excluded.k", filas[q:q + 2000])
                        con.commit()
                top = dict(sorted(kvs.items(), key=lambda a: -a[1])[:6])
                print(f"OK {tag} [{formato}] tramos={n_ok} descartados={n_mal} lineas>=30kV={nl} menores={nc} tensiones={top}")
                resumen.append({"n": tag, "f": formato, "tramos": n_ok, "malos": n_mal, "lineas_30kv": nl, "menores": nc})
            except Exception as ex:  # noqa: BLE001
                print('FALLO', (r0['name'] if 'r0' in dir() else '?')[:70], type(ex).__name__, str(ex)[:150])
                try:
                    con.close()
                except Exception:  # noqa: BLE001
                    pass
                con = conectar()
                cur = con.cursor()
        # celdas (reemplazo completo)
        print("celdas:", len(celdas))
        if not celdas:
            raise RuntimeError("sin celdas; no borro red_celdas")
        cur.execute("delete from red_celdas")
        it = list(celdas.items())
        for i in range(0, len(it), 5000):
            cur.executemany("insert into red_celdas(i,j,kv,km,fuente) values (%s,%s,%s,%s,%s) on conflict (i,j) do update set kv=greatest(red_celdas.kv,excluded.kv), km=red_celdas.km+excluded.km",
                            [(k[0], k[1], v[0], round(v[1], 2), v[2]) for k, v in it[i:i + 5000]])
            con.commit()
        cerrar_corrida(cur, cid, "ok", {"recursos": resumen, "celdas": len(celdas)})
        con.commit()
    except Exception as e:  # noqa: BLE001
        print("ERROR", e)
        try:
            con.rollback()
            cerrar_corrida(cur, cid, "error", {"error": str(e)[:300]})
            con.commit()
        except Exception:  # noqa: BLE001
            pass
        sys.exit(1)


if __name__ == "__main__":
    main()
