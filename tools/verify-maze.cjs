const assert = require("node:assert/strict");
const P = require("../src/maze.js");
for (let level = 1; level <= 5; level++) {
  const sc = P.scenario(2001, level, {
    wind: false,
    movers: false,
    projectiles: false,
  });
  for (const g of sc.targets)
    assert.equal(sc.grid[Math.floor(g.y / 50)][Math.floor(g.x / 50)], 0);
  for (const on of [false, true])
    assert.equal(P.run(sc, on).success, true, `level ${level}, assist ${on}`);
}
const sc = P.scenario(2001, 5),
  original = JSON.stringify(sc);
assert.deepEqual(P.run(sc, true), P.run(sc, true));
assert.equal(JSON.stringify(sc), original);
const quiet = P.scenario(2001, 1, {
  wind: false,
  movers: false,
  projectiles: false,
});
const s = P.initial();
Object.assign(s, quiet.targets[0]);
for (let i = 0; i < 240; i++) P.step(s, quiet, { x: 0, y: 0 }, false);
assert.equal(s.target, 0, "Waiting alone must not finish an objective");
for (let i = 0; i < 100; i++)
  P.step(s, quiet, { x: 0, y: 0, interact: true }, false);
assert.equal(s.target, 1, "Explicit interaction completes objective");
const shot = sc.shots[0];
assert(
  P.projectilesAt(sc, shot.start - 0.5).some(
    (x) => x.id === shot.id && x.warning,
  ),
);
const hit = P.initial();
Object.assign(hit, {
  t: shot.start + 0.1,
  x: shot.x + shot.vx * 0.1,
  y: shot.y + shot.vy * 0.1,
});
P.step(hit, sc, { x: 0, y: 0 }, false);
assert.equal(hit.projectileHits, 1);
assert.equal(hit.health, 82);
P.step(hit, sc, { x: 0, y: 0 }, false);
assert.equal(hit.projectileHits, 1, "One projectile damages only once");
console.log(
  "V2 checks passed: reachability, completion, determinism, interaction, warning, damage.",
);
