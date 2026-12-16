import { neon } from "@neondatabase/serverless";

// Resumen de la red de distribución (13,2 kV y menores) alrededor de un punto, desde celdas de ~1 km.
export default async function handler(req, res) {
  try {
    const lat = +req.query.lat, lon = +req.query.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return res.status(400).json({ error: "punto" });
    const R = 0.35, C = 0.01;
    const sql = neon(process.env.DATABASE_URL);
    const f = await sql`select i, j, kv, km, fuente from red_celdas where i between ${Math.floor((lat - R) / C)} and ${Math.floor((lat + R) / C)} and j between ${Math.floor((lon - R) / C)} and ${Math.floor((lon + R) / C)}`;
    const kx = 111.2 * Math.cos((lat * Math.PI) / 180);
    const rad = [2, 5, 10, 25].map((r) => ({ r, km: 0, celdas: 0, kv: 0 }));
    let cerca = null;
    const fu = {};
    for (const c of f) {
      const la = (c.i + 0.5) * C, lo = (c.j + 0.5) * C;
      const d = Math.hypot((la - lat) * 111.2, (lo - lon) * kx);
      if (!cerca || d < cerca.d) cerca = { d, kv: +c.kv, fuente: c.fuente };
      for (const q of rad) if (d <= q.r) { q.km += +c.km; q.celdas++; q.kv = Math.max(q.kv, +c.kv); }
      if (d <= 10) fu[c.fuente] = (fu[c.fuente] || 0) + +c.km;
    }
    res.setHeader("Cache-Control", "s-maxage=3600");
    res.status(200).json({
      total: f.length,
      cerca: cerca && { km: +cerca.d.toFixed(1), kv: cerca.kv, fuente: cerca.fuente },
      rad: rad.map((q) => ({ r: q.r, km: Math.round(q.km), celdas: q.celdas, kv: q.kv })),
      fuentes: Object.entries(fu).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, km]) => ({ n, km: Math.round(km) })),
    });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
