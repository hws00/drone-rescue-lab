const P = require("../src/maze.js"),
  fs = require("fs");
const rows = [],
  summary = [];
for (let level = 1; level <= 5; level++) {
  for (let seed = 2001; seed <= 2010; seed++)
    for (const on of [false, true])
      rows.push(P.run(P.scenario(seed, level), on));
  for (const on of [false, true]) {
    const r = rows.filter((x) => x.level === level && x.on === on),
      ok = r.filter((x) => x.success),
      mean = (k) => r.reduce((a, b) => a + b[k], 0) / r.length;
    summary.push({
      level,
      on,
      n: r.length,
      successRate: ok.length / r.length,
      collisionFree:
        r.filter((x) => x.success && x.collisions === 0).length / r.length,
      collisions: mean("collisions"),
      wallHits: mean("wallHits"),
      projectileHits: mean("projectileHits"),
      moverHits: mean("moverHits"),
      intervention: mean("intervention"),
      successfulTime: ok.length
        ? ok.reduce((a, b) => a + b.time, 0) / ok.length
        : null,
    });
  }
}
fs.mkdirSync("results/v2", { recursive: true });
const fields = Object.keys(rows[0]).filter((k) => k !== "frames");
fs.writeFileSync(
  "results/v2/trials.csv",
  fields.join(",") +
    "\n" +
    rows.map((r) => fields.map((k) => r[k]).join(",")).join("\n"),
);
fs.writeFileSync("results/v2/summary.json", JSON.stringify(summary, null, 2));
fs.writeFileSync(
  "results/v2/summary.js",
  "window.EXPERIMENT_SUMMARY=" + JSON.stringify(summary) + ";",
);
console.log(summary);
