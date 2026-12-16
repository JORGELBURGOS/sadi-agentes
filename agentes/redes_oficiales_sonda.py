"""Sonda 2: prueba de acceso a los archivos oficiales (http/https, hosts alternativos)."""
import requests, time
H = {"User-Agent": "Mozilla/5.0 sadi-agentes/1.0"}
RUTA = "/dataset/53014951-6ee1-4e99-a830-c4d0eb373496/resource/32c751ba-d887-4b6b-91bb-14e3f2639b51/download/transporte-elctrico-at-lneas.csv"
for u in ["https://datos.energia.gob.ar" + RUTA, "http://datos.energia.gob.ar" + RUTA,
          "https://datos.gob.ar/dataset/energia-transporte-electrico-at-lineas/archivo/energia_32c751ba-d887-4b6b-91bb-14e3f2639b51",
          "https://datos.energia.gob.ar/", "https://web.archive.org/web/2024/http://datos.energia.gob.ar" + RUTA,
          "https://web.archive.org/web/2024id_/https://datos.energia.gob.ar" + RUTA]:
    t = time.time()
    try:
        r = requests.get(u, timeout=(15, 60), headers=H, stream=True)
        b = next(r.iter_content(2000), b"")
        print("OK", r.status_code, u[:110], round(time.time() - t, 1), "s", r.headers.get("content-type"), "\n", b[:500].decode("utf-8", "replace"))
    except Exception as ex:
        print("FALLA", u[:110], type(ex).__name__, str(ex)[:120], round(time.time() - t, 1), "s")
