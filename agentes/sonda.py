"""Sonda CAMMESA tiempo real: prueba endpoints desde GitHub Actions y deja el resultado en corridas.detalle."""
import json

import requests

from db import abrir_corrida, conectar

H = {"User-Agent": "Mozilla/5.0 (compatible; sadi-agentes/1.0)", "Accept": "application/json"}
URLS = [
    "https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion?id_region=1002",
    "https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion?id_region=425",
    "https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion?id_region=418",
    "https://api.cammesa.com/demanda-svc/generacion/ObtieneGeneracioEnergiaPorRegion",
    "https://api.cammesa.com/demanda-svc/generacion/ObtieneGeneracionEnergiaPorRegion",
    "https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion",
    "https://aplic.cammesa.com/complemento-portal/demandas.xhtml",
    "https://cammesaweb.cammesa.com/",
]


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "sonda")
    con.commit()
    res = {}
    for u in URLS:
        try:
            r = requests.get(u, headers=H, timeout=(8, 20))
            res[u[8:110]] = {"status": r.status_code, "tipo": r.headers.get("content-type"), "largo": len(r.content), "inicio": r.text[:500]}
        except Exception as e:  # noqa: BLE001
            res[u[8:110]] = f"ERR {str(e)[:120]}"
        cur.execute("update corridas set detalle = %s::jsonb where id = %s", (json.dumps(res), cid))
        con.commit()
    cur.execute("update corridas set estado='ok', fin=now() where id=%s", (cid,))
    con.commit()


if __name__ == "__main__":
    main()
