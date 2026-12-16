export default async function handler(req, res) {
  try {
    const r = await fetch("https://api.cammesa.com/demanda-svc/demanda/ObtieneDemandaYTemperaturaRegion?id_region=1002", {
      headers: { "User-Agent": "Mozilla/5.0 sadi-generacion" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error("CAMMESA HTTP " + r.status);
    const d = await r.json();
    const v = d.filter((x) => x.demHoy);
    if (!v.length) throw new Error("sin datos");
    const u = v[v.length - 1];
    const prom = Math.round(v.reduce((s, x) => s + x.demHoy, 0) / v.length);
    const serie = d
      .filter((x, i) => i % 6 === 0)
      .map((x) => ({ h: String(x.fecha).slice(11, 16), hoy: x.demHoy || null, ayer: x.demAyer || null, prev: x.demPrevista || null }));
    res.setHeader("Cache-Control", "s-maxage=120");
    res.status(200).json({ mw: u.demHoy, fecha: u.fecha, prom_dia: prom, serie });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
