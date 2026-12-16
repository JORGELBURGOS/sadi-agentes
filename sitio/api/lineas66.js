import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  try {
    const q = req.query || {};
    const s = +q.s, w = +q.w, n = +q.n, e = +q.e;
    if (![s, w, n, e].every(Number.isFinite)) return res.status(400).json({ error: "bbox" });
    const sql = neon(process.env.DATABASE_URL);
    const f = await sql`select id, nombre, tension_kv, coords from lineas_mt where n >= ${s} and s <= ${n} and e >= ${w} and w <= ${e} order by tension_kv desc nulls last limit 12000`;
    const out = f.map((x) => {
      const c = [];
      for (const p of x.coords) {
        const l = c[c.length - 1];
        if (!l || Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) > 0.004) c.push([+p[0].toFixed(4), +p[1].toFixed(4)]);
      }
      const last = x.coords[x.coords.length - 1];
      if (c.length < 2 || c[c.length - 1][0] !== +last[0].toFixed(4)) c.push([+last[0].toFixed(4), +last[1].toFixed(4)]);
      return { id: x.id, nombre: x.nombre, tension_kv: x.tension_kv ? +x.tension_kv : null, coords: c };
    });
    res.setHeader("Cache-Control", "s-maxage=3600");
    res.status(200).json(out);
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
