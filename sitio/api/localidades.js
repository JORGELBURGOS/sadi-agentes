import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  try {
    const sql = neon(process.env.DATABASE_URL);
    const f = await sql`select nombre, lat, lon, poblacion from localidades`;
    res.setHeader("Cache-Control", "s-maxage=3600");
    res.status(200).json(f.map((x) => [x.nombre, +x.lat.toFixed(4), +x.lon.toFixed(4), x.poblacion || 0]));
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
