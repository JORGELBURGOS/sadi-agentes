import { neon } from "@neondatabase/serverless";

// Trazos de la red de distribución (menos de 30 kV): una fila por teja de 0,05 grados, con las polilíneas codificadas.
export default async function handler(req, res) {
  try {
    const q = req.query || {};
    const s = +q.s, w = +q.w, n = +q.n, e = +q.e, T = 0.05;
    if (![s, w, n, e].every(Number.isFinite) || n - s > 1.2 || e - w > 1.2) return res.status(400).json({ error: "recuadro" });
    const sql = neon(process.env.DATABASE_URL);
    const f = await sql`select i, j, k, src from red_trazos where i between ${Math.floor(s / T) - 1} and ${Math.floor(n / T)} and j between ${Math.floor(w / T) - 1} and ${Math.floor(e / T)} limit 900`;
    res.setHeader("Cache-Control", "s-maxage=3600");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(200).send("[" + f.map((x) => "[" + x.i + "," + x.j + "," + x.k + "," + (x.src === "inferida" ? 1 : 0) + "]").join(",") + "]");
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
