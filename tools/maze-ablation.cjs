const P = require("../src/maze.js"),
  fs = require("fs");
const conditions = {
  none: { wind: false, movers: false, projectiles: false },
  wind: { wind: true, movers: false, projectiles: false },
  movers: { wind: false, movers: true, projectiles: false },
  projectiles: { wind: false, movers: false, projectiles: true },
  all: { wind: true, movers: true, projectiles: true },
};
const rows = [],
  summary = [];
for (const [condition, options] of Object.entries(conditions)) {
  for (let seed = 2001; seed <= 2010; seed++)
    for (const on of [false, true])
      rows.push({ condition, ...P.run(P.scenario(seed, 5, options), on) });
  for (const on of [false, true]) {
    const r = rows.filter((x) => x.condition === condition && x.on === on),
      ok = r.filter((x) => x.success),
      mean = (k) => r.reduce((a, b) => a + b[k], 0) / r.length;
    summary.push({
      condition,
      on,
      n: r.length,
      successRate: ok.length / r.length,
      collisions: mean("collisions"),
      wallHits: mean("wallHits"),
      moverHits: mean("moverHits"),
      projectileHits: mean("projectileHits"),
      successfulTime: ok.length
        ? ok.reduce((a, b) => a + b.time, 0) / ok.length
        : null,
    });
  }
}
const fields = Object.keys(rows[0]).filter((k) => k !== "frames");
fs.writeFileSync(
  "results/v2/ablation.csv",
  fields.join(",") +
    "\n" +
    rows.map((r) => fields.map((k) => r[k]).join(",")).join("\n"),
);
fs.writeFileSync("results/v2/ablation.json", JSON.stringify(summary, null, 2));
console.table(summary);
