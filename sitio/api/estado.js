import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  try {
    const sql = neon(process.env.DATABASE_URL);
    const [ult, ok, cnt] = await Promise.all([
      sql`select distinct on (agente) agente, estado, inicio, fin, detalle from corridas order by agente, id desc`,
      sql`select distinct on (agente) agente, fin, detalle from corridas where estado in ('ok','parcial') order by agente, id desc`,
      sql`select (select count(*) from centrales) centrales, (select count(*) from lineas) lineas, (select count(*) from subestaciones) subestaciones,
                 (select count(*) from localidades) localidades, (select count(*) from lineas_mt) lineas_mt`,
    ]);
    res.setHeader("Cache-Control", "s-maxage=60");
    res.status(200).json({ ultima: ult, ultima_ok: ok, conteos: cnt[0] });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
