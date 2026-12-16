"""Agente red inferida: traza, para cada localidad, un camino hacia la red conocida mas cercana (arbol de minimo
recorrido entre localidades, anclado en subestaciones y lineas de >=30 kV). NO es un dato oficial: es un trazado
indicativo en linea recta. Se guarda en red_trazos con src='inferida' para que el mapa lo dibuje aparte."""
import json
import math
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import minimum_spanning_tree
from scipy.spatial import cKDTree

from db import abrir_corrida, cerrar_corrida, conectar

TILE = 0.05
MAXKM = 60.0
K = 6


def codificar(trazos, c):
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


def tejar(trazos, a, b):
    """Parte el segmento a-b en trozos de ~2 km y los agrupa por teja."""
    n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02))
    pts = [(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n + 1)]
    cur = [pts[0]]
    ti = (math.floor(pts[0][0] / TILE), math.floor(pts[0][1] / TILE))
    for p in pts[1:]:
        t2 = (math.floor(p[0] / TILE), math.floor(p[1] / TILE))
        cur.append(p)
        if t2 != ti:
            codificar(trazos, cur)
            cur, ti = [p], t2
    codificar(trazos, cur)


def main():
    con = conectar()
    cur = con.cursor()
    cid = abrir_corrida(cur, "red_inferida")
    con.commit()
    try:
        cur.execute("select id,lat,lon,coalesce(poblacion,0) from localidades where lat is not null and lon is not null")
        loc = cur.fetchall()
        anc = []
        cur.execute("select lat,lon from subestaciones where lat is not null")
        anc += [(a, b) for a, b in cur.fetchall()]
        for tab in ("lineas", "lineas_mt"):
            cur.execute(f"select coords from {tab}" + (" where tension_kv>=30" if tab == "lineas_mt" else ""))
            for (cs,) in cur.fetchall():
                cs = cs if isinstance(cs, list) else json.loads(cs)
                for p, q in zip(cs, cs[1:]):
                    n = max(1, int(math.hypot(q[0] - p[0], q[1] - p[1]) / 0.03))
                    for t in range(n):
                        anc.append((p[0] + (q[0] - p[0]) * t / n, p[1] + (q[1] - p[1]) * t / n))
        print("localidades", len(loc), "anclas", len(anc), flush=True)
        # localidades que ya tienen red oficial cerca (celdas de 1 km a menos de 2 km): no se infieren
        cur.execute("select count(*) from red_celdas")
        hay = cur.fetchone()[0] > 0
        P = np.array([(r[1], r[2]) for r in loc])
        keep = np.ones(len(loc), bool)
        if hay:
            cur.execute("select i,j from red_celdas")
            cc = np.array([((i + .5) * 0.01, (j + .5) * 0.01) for i, j in cur.fetchall()])
            d, _ = cKDTree(cc * [1, 0.8]).query(P * [1, 0.8])
            keep = d > 0.02
        idx = np.where(keep)[0]
        P = P[idx]
        n = len(P)
        A = np.array(anc)
        sc = np.array([1.0, math.cos(math.radians(-38))])
        ta = cKDTree(A * sc)
        da, ia = ta.query(P * sc)
        tl = cKDTree(P * sc)
        dd, ii = tl.query(P * sc, k=min(K + 1, n))
        f, c, w = [], [], []
        for a in range(n):
            if da[a] * 111.2 <= MAXKM:
                f.append(n); c.append(a); w.append(da[a] + 1e-9)
            for dist, b in zip(dd[a][1:], ii[a][1:]):
                if dist * 111.2 <= MAXKM and a < b:
                    f.append(a); c.append(b); w.append(dist + 1e-9)
        G = coo_matrix((w, (f, c)), shape=(n + 1, n + 1))
        T = minimum_spanning_tree(G.tocsr()).tocoo()
        trazos, km = {}, 0.0
        for a, b in zip(T.row, T.col):
            if a == n or b == n:
                u = b if a == n else a
                pa, pb = tuple(P[u]), tuple(A[ia[u]])
            else:
                pa, pb = tuple(P[a]), tuple(P[b])
            km += math.hypot((pa[0] - pb[0]) * 111.2, (pa[1] - pb[1]) * 111.2 * sc[1])
            tejar(trazos, pa, pb)
        print("tramos", T.nnz, "km", round(km), "tejas", len(trazos), flush=True)
        if not trazos:
            raise RuntimeError("sin trazos")
        cur.execute("delete from red_trazos where src='inferida'")
        filas = [(i, j, "inferida", json.dumps(v, separators=(",", ":"))) for (i, j), v in trazos.items()]
        for q in range(0, len(filas), 2000):
            cur.executemany("insert into red_trazos(i,j,src,k) values (%s,%s,%s,%s) on conflict (i,j,src) do update set k=excluded.k", filas[q:q + 2000])
            con.commit()
        cerrar_corrida(cur, cid, "ok", {"localidades": int(n), "tramos": int(T.nnz), "km": round(km), "tejas": len(trazos)})
        con.commit()
    except Exception as e:  # noqa: BLE001
        con.rollback()
        cerrar_corrida(cur, cid, "error", {"error": str(e)[:300]})
        con.commit()
        print("ERROR", e)
        sys.exit(1)


if __name__ == "__main__":
    main()
