"""Agente CAMMESA: baja los CSV de potencia instalada, generacion y disponibilidad desde
datos.gob.ar y los guarda crudos (jsonb) en cammesa_raw para reconciliarlos despues con las centrales."""
import csv
import io
import json
import sys
import time

import requests

from db import abrir_corrida, cerrar_corrida, conectar

CKAN = "https://datos.gob.ar/api/3/action/package_show"
DATASET = "energia-datos-compania-administradora-mercado-mayorista-electrico-sa-cammesa"
QUIERO = ("potencia instalada", "disponibilidad por central", "generacion ultimos", "generación últimos")


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "cammesa")
    con.commit()
    res = {}
    try:
        h = {"User-Agent": "Mozilla/5.0 (compatible; sadi-agentes/1.0)", "Accept": "application/json"}
        for intento in range(6):
            rp = requests.get(CKAN, params={"id": DATASET}, timeout=60, headers=h)
            if rp.status_code == 200:
                break
            time.sleep(30 * (intento + 1))
        try:
            pkg = rp.json()["result"]
        except Exception:  # noqa: BLE001
            raise RuntimeError(f"CKAN HTTP {rp.status_code} {rp.headers.get('content-type')}: {rp.text[:300]!r}")
        for r in pkg["resources"]:
            nombre = (r.get("name") or "").lower()
            if (r.get("format") or "").lower() != "csv" or not any(q in nombre for q in QUIERO):
                continue
            url = r["url"].replace("http://", "https://", 1)
            try:
                resp = requests.get(url, timeout=(20, 120), headers=h)
                resp.raise_for_status()
            except Exception as e:  # noqa: BLE001
                res.setdefault("fallas", {})[nombre] = str(e)[:200]
                continue
            texto = resp.content.decode("utf-8-sig", errors="replace")
            filas = list(csv.DictReader(io.StringIO(texto)))
            cur.execute("delete from cammesa_raw where dataset = %s", (nombre,))
            for f in filas[:200000]:
                cur.execute("insert into cammesa_raw(dataset, fila) values (%s, %s::jsonb)", (nombre, json.dumps(f)))
            res[nombre] = {"filas": len(filas), "columnas": list(filas[0].keys()) if filas else []}
        cerrar_corrida(cur, cid, "ok" if not res.get("fallas") else "parcial", res)
        con.commit()
        print("OK", json.dumps(res, ensure_ascii=False))
    except Exception as e:  # noqa: BLE001
        con.rollback()
        cerrar_corrida(cur, cid, "error", {"error": str(e)[:500], **res})
        con.commit()
        print("ERROR", e, file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
