"""Demanda nacional en tiempo real (CAMMESA, region 1002) -> parametros.demanda_media_nacional_mw."""
import requests

from db import abrir_corrida, cerrar_corrida, conectar

U = "https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion?id_region=1002"


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "demanda_rt")
    con.commit()
    try:
        d = None
        for _ in range(4):
            try:
                d = requests.get(U, headers={"User-Agent": "Mozilla/5.0 sadi-agentes"}, timeout=(8, 40)).json()
                break
            except Exception:  # noqa: BLE001
                pass
        if not d:
            raise RuntimeError("CAMMESA no respondio")
        v = [x for x in d if x.get("demHoy")]
        ult = v[-1]
        prom = round(sum(x["demHoy"] for x in v) / len(v))
        nota = f"CAMMESA tiempo real {ult['fecha'][:16]} (prom. del dia {prom} MW)"
        cur.execute("update parametros set valor=%s, nota=%s where clave='demanda_media_nacional_mw'", (str(ult["demHoy"]), nota))
        cerrar_corrida(cur, cid, "ok", {"mw": ult["demHoy"], "prom_dia": prom, "fecha": ult["fecha"]})
    except Exception as e:  # noqa: BLE001
        cerrar_corrida(cur, cid, "error", {"error": str(e)[:200]})
    con.commit()


if __name__ == "__main__":
    main()
