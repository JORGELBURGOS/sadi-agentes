import { neon } from "@neondatabase/serverless";

// Celdas de ~1 km con red de distribución (13,2 kV y menores) dentro de un recuadro, para dibujarlas en el mapa.
export default async function handler(req, res) {
  try {
    const q = req.query || {};
    const s = +q.s, w = +q.w, n = +q.n, e = +q.e, C = 0.01;
    if (![s, w, n, e].every(Number.isFinite) || n - s > 3 || e - w > 3) return res.status(400).json({ error: "recuadro" });
    const sql = neon(process.env.DATABASE_URL);
    const f = await sql`select i, j, kv from red_celdas where i between ${Math.floor(s / C)} and ${Math.floor(n / C)} and j between ${Math.floor(w / C)} and ${Math.floor(e / C)} limit 12000`;
    res.setHeader("Cache-Control", "s-maxage=3600");
    res.status(200).json(f.map((x) => [x.i, x.j, +x.kv]));
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
