const fs = require("fs"),
  P = require("../src/physics.js");
const rows = [],
  scenarios = [];
for (const level of [0.5, 1, 2, 4])
  for (let seed = 1001; seed <= 1030; seed++) {
    const sc = P.scenario(seed, level);
    scenarios.push(sc);
    for (const on of [false, true]) rows.push(P.run(sc, on));
  }
const summary = [];
for (const level of [0.5, 1, 2, 4])
  for (const on of [false, true]) {
    const r = rows.filter((x) => x.level === level && x.on === on),
      success = r.filter((x) => x.success);
    const mean = (k) => r.reduce((a, b) => a + b[k], 0) / r.length;
    summary.push({
      level,
      on,
      n: r.length,
      success: success.length,
      successRate: success.length / r.length,
      collisionFree: r.filter((x) => !x.collisions).length / r.length,
      collisions: mean("collisions"),
      maxImpact: mean("maxImpact"),
      meanDeviation: mean("meanDeviation"),
      intervention: mean("intervention"),
      successfulTime: success.length
        ? success.reduce((a, b) => a + b.time, 0) / success.length
        : null,
    });
  }
const fields = Object.keys(rows[0]).filter((x) => x !== "frames");
fs.writeFileSync(
  "results/trials.csv",
  fields.join(",") +
    "\n" +
    rows.map((r) => fields.map((k) => r[k]).join(",")).join("\n"),
);
fs.writeFileSync("data/scenarios.json", JSON.stringify(scenarios));
fs.writeFileSync("results/summary.json", JSON.stringify(summary, null, 2));
fs.writeFileSync(
  "results/summary.js",
  "window.EXPERIMENT_SUMMARY=" + JSON.stringify(summary) + ";",
);
// Save every extreme-condition replay, including unfavorable assistance cases.
const replays = [];
for (let seed = 1001; seed <= 1030; seed++) {
  const sc = P.scenario(seed, 4);
  replays.push({ seed, a: P.run(sc, false, true), b: P.run(sc, true, true) });
}
fs.writeFileSync("results/replays.json", JSON.stringify(replays));
console.log(JSON.stringify(summary, null, 2));
