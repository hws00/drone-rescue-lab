const fs = require("fs"),
  P = require("../src/physics.js");
const lines = fs.readFileSync("results/trials.csv", "utf8").trim().split("\n"),
  keys = lines.shift().split(",");
const rows = lines.map((l) =>
  Object.fromEntries(
    l
      .split(",")
      .map((v, i) => [
        keys[i],
        v === "true" ? true : v === "false" ? false : Number(v),
      ]),
  ),
);
const out = [];
for (const level of [0.5, 1, 2, 4]) {
  const pairs = [];
  for (let seed = 1001; seed <= 1030; seed++) {
    const a = rows.find((r) => r.seed === seed && r.level === level && !r.on),
      b = rows.find((r) => r.seed === seed && r.level === level && r.on);
    pairs.push({
      seed,
      safeDelta: Number(!b.collisions) - Number(!a.collisions),
      timeDelta: b.time - a.time,
      collisionDelta: b.collisions - a.collisions,
    });
  }
  const rand = P.rng(715),
    samples = [];
  for (let i = 0; i < 5000; i++) {
    let d = 0;
    for (let j = 0; j < pairs.length; j++)
      d += pairs[Math.floor(rand() * pairs.length)].safeDelta;
    samples.push(d / pairs.length);
  }
  samples.sort((a, b) => a - b);
  out.push({
    level,
    pairs,
    safeDifference: pairs.reduce((a, b) => a + b.safeDelta, 0) / 30,
    bootstrap95: [samples[125], samples[4875]],
    note: "Paired percentile bootstrap over 30 fixed scenarios; exploratory uncertainty, not population guarantee.",
  });
}
fs.writeFileSync("results/paired_analysis.json", JSON.stringify(out, null, 2));
console.log(
  out.map((x) => ({
    level: x.level,
    difference: x.safeDifference,
    interval: x.bootstrap95,
  })),
);
