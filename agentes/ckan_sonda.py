import json, requests, time
H = {"User-Agent": "Mozilla/5.0 sadi-agentes/1.0"}
for p in ["ff99e7be-7bab-4617-9588-9a74ae046a40", "53014951-6ee1-4e99-a830-c4d0eb373496"]:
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

for u in ["https://datos.gob.ar/api/3/action/package_search?q=distribucion+electrica+redes&rows=10",
          "https://datos.gob.ar/api/3/action/package_search?q=transporte+electrico+lineas&rows=10"]:
    try:
        r = requests.get(u, timeout=(20, 120), headers=H)
        print("BUSCA", r.status_code, [x["name"] for x in r.json().get("result", {}).get("results", [])])
    except Exception as ex:
        print("FALLA busca", type(ex).__name__)
