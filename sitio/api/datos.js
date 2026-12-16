import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  try {
    const sql = neon(process.env.DATABASE_URL);
    const [centrales, troncales, subestaciones, lineas, corrida, demanda, param] = await Promise.all([
      sql`select nombre, provincia, lat, lon, tecnologia, potencia_mw, fuente, verificada, operador from centrales c
          where fuente <> 'muestra-referencia'
             or not exists (select 1 from centrales o where o.fuente = 'osm' and abs(o.lat - c.lat) < 0.15 and abs(o.lon - c.lon) < 0.15)
          order by potencia_mw desc`,
      sql`select nombre, tension_kv, coords from troncales order by id`,
      sql`select nombre, tension_kv, lat, lon from subestaciones`,
      sql`select nombre, tension_kv, coords from lineas`,
      sql`select agente, estado, fin from corridas where estado in ('ok','parcial') order by id desc limit 5`,
      sql`select provincia, poblacion_millones, fuente from demanda_prov`,
      sql`select clave, valor, nota from parametros`,
    ]);
    const simp = (c) => {
      const out = [];
      let u = null;
      c.forEach((p, i) => {
        if (!u || i === c.length - 1 || Math.abs(p[0] - u[0]) + Math.abs(p[1] - u[1]) > 0.02) {
          u = [+p[0].toFixed(3), +p[1].toFixed(3)];
          out.push(u);
        }
      });
      return out;
    };
    const lineasS = lineas.map((l) => ({ nombre: l.nombre, tension_kv: l.tension_kv, coords: simp(l.coords) }));
    res.setHeader("Cache-Control", "s-maxage=300");
    res.status(200).json({ centrales, troncales, subestaciones, lineas: lineasS, corridas: corrida, demanda, param });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
