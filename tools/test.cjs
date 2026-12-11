const assert = require("assert/strict"),
  P = require("../src/physics.js");
assert.deepEqual(P.scenario(42), P.scenario(42));
assert.deepEqual(P.run(P.scenario(42), true), P.run(P.scenario(42), true));
const sc = P.scenario(3);
const original = JSON.stringify(sc);
P.run(sc, false);
P.run(sc, true);
assert.equal(JSON.stringify(sc), original);
assert.deepEqual(P.windAt(sc, 5), P.windAt(sc, 5));
const s = P.initial();
s.x = 400;
s.y = 350;
s.vx = 160;
const u = P.assist(s, { x: 200, y: 0 }, [{ x: 490, y: 350, r: 40, vy: 0 }]);
assert(u.x < 200);
assert(Math.hypot(u.x, u.y) <= P.MAX_A + 1e-8);
const empty = {
  ...P.scenario(1),
  obstacles: [],
  events: [],
  targets: [{ x: 1100, y: 350 }],
};
// Exact x(t) for constant acceleration and linear drag, v0=0.
const exact = 140 + (100 / P.DRAG) * (2 - (1 - Math.exp(-P.DRAG * 2)) / P.DRAG);
const errors = [1 / 30, 1 / 60, 1 / 120, 1 / 240].map((dt) => {
  const a = P.initial();
  for (let i = 0; i < Math.round(2 / dt); i++)
    P.step(a, empty, { x: 100, y: 0 }, false, dt);
  return { dt, x: a.x, exact, error: Math.abs(a.x - exact) };
});
for (let i = 1; i < errors.length; i++)
  assert(errors[i].error < errors[i - 1].error);
require("fs").writeFileSync(
  "results/integration.json",
  JSON.stringify(errors, null, 2),
);
console.log(
  "PASS: deterministic replay, immutable events, thrust cap, predicted braking, integration convergence",
);
console.log(errors);
