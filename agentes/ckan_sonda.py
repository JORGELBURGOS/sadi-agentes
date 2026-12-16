import json, requests, time
H = {"User-Agent": "Mozilla/5.0 sadi-agentes/1.0"}
for p in ["energia-redes-distribucion-electrica", "energia-transporte-electrico-at-lineas"]:
    for u in ["https://datos.gob.ar/api/3/action/package_show?id=" + p,
              "https://web.archive.org/web/2026id_/https://datos.gob.ar/api/3/action/package_show?id=" + p]:
        try:
            r = requests.get(u, timeout=(20, 120), headers=H)
            print("STATUS", r.status_code, u[:100], len(r.content), r.text[:150].replace("\n", " "))
            if r.status_code == 200:
                res = [{"name": x["name"], "format": x.get("format"), "url": x["url"]} for x in r.json()["result"]["resources"]]
                print("RES " + json.dumps({"p": p, "res": res}, ensure_ascii=False))
                break
        except Exception as ex:
            print("FALLA", u[:90], type(ex).__name__, str(ex)[:100])
