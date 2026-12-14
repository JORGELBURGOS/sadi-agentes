"""Sonda CAMMESA: barre id_region y guarda demanda/temperatura de los que responden."""
import json
from concurrent.futures import ThreadPoolExecutor

import requests

from db import abrir_corrida, conectar

H = {"User-Agent": "Mozilla/5.0 (compatible; sadi-agentes/1.0)", "Accept": "application/json"}
U = "https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion?id_region="


def probar(i):
    try:
        r = requests.get(U + str(i), headers=H, timeout=(5, 8))
        if r.status_code != 200:
            return i, None
        d = r.json()
        if not isinstance(d, list) or not d:
            return i, None
        dem = [x["demHoy"] for x in d if x.get("demHoy") is not None]
        tem = [x["tempHoy"] for x in d if x.get("tempHoy") is not None]
        return i, {"n": len(d), "dem_ult": dem[-1] if dem else None, "dem_prom": round(sum(dem) / len(dem)) if dem else None,
                   "temp": tem[-1] if tem else None, "claves": sorted(d[0].keys())[:9]}
    except Exception:  # noqa: BLE001
        return i, None


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "sonda")
    con.commit()
    res = {}
    ids = list(range(1000, 1030)) + list(range(400, 470)) + list(range(1, 60))
    with ThreadPoolExecutor(12) as ex:
        for i, v in ex.map(probar, ids):
            if v:
                res[str(i)] = v
                cur.execute('update corridas set detalle=%s::jsonb where id=%s', (json.dumps(res), cid))
                con.commit()
    # pagina publica: busca pistas de nombres
    try:
        t = requests.get("https://cammesaweb.cammesa.com/", headers=H, timeout=20).text
        res["_pista_regiones"] = [l[:200] for l in t.splitlines() if "id_region" in l or "idRegion" in l][:10]
    except Exception as e:  # noqa: BLE001
        res["_pista_regiones"] = str(e)[:100]
    cur.execute("update corridas set estado='ok', fin=now(), detalle=%s::jsonb where id=%s", (json.dumps(res), cid))
    con.commit()


if __name__ == "__main__":
    main()
