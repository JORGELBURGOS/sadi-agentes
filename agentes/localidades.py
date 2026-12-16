"""Agente localidades: pueblos y ciudades de Argentina (GeoNames, AR.zip) -> tabla localidades."""
import io
import zipfile

import requests

from db import abrir_corrida, cerrar_corrida, conectar

URL = "https://download.geonames.org/export/dump/AR.zip"
SQL = """insert into localidades(nombre,tipo,lat,lon,fuente,fuente_id,poblacion) values (%s,%s,%s,%s,'geonames',%s,%s)
   on conflict (fuente,fuente_id) do update set nombre=excluded.nombre,tipo=excluded.tipo,lat=excluded.lat,lon=excluded.lon,poblacion=excluded.poblacion"""


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "localidades")
    con.commit()
    try:
        r = requests.get(URL, timeout=120, headers={"User-Agent": "sadi-agentes/1.0"})
        r.raise_for_status()
        z = zipfile.ZipFile(io.BytesIO(r.content))
        filas = []
        for linea in z.open("AR.txt").read().decode("utf-8").splitlines():
            c = linea.split("\t")
            # c[6]=feature class, c[7]=feature code; P = lugares poblados
            if len(c) < 15 or c[6] != "P" or c[7] in ("PPLX", "PPLH", "PPLW", "PPLQ", "PPLCH"):
                continue
            filas.append((c[1], c[7], float(c[4]), float(c[5]), c[0], int(c[14] or 0) or None))
        n = len(filas)
        for i in range(0, n, 2000):
            cur.executemany(SQL, filas[i:i + 2000])
            con.commit()
        cerrar_corrida(cur, cid, "ok", {"localidades": n})
    except Exception as e:  # noqa: BLE001
        con.rollback()
        cerrar_corrida(cur, cid, "error", {"error": str(e)[:300]})
    con.commit()


if __name__ == "__main__":
    main()
