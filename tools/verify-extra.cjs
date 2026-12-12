// 추가 검증: V2 step의 수치적분 수렴, 충돌 사건 중복 집계 방지
const assert = require("node:assert/strict");
const P = require("../src/maze.js");
// 1) V2 step 자체를 해석해와 비교 (일정 추력 100 px/s², 선형 저항, 2초)
const base = P.scenario(2001, 1, { wind: false, movers: false, projectiles: false });
const open = { ...base, walls: [] };
const exact = 75 + (100 / P.DRAG) * (2 - (1 - Math.exp(-P.DRAG * 2)) / P.DRAG);
const errors = [1 / 30, 1 / 60, 1 / 120, 1 / 240].map((dt) => {
  const s = P.initial();
  for (let i = 0; i < Math.round(2 / dt); i++) P.step(s, open, { x: 100, y: 0 }, false, dt);
  return Math.abs(s.x - exact);
});
for (let i = 1; i < errors.length; i++) assert(errors[i] < errors[i - 1] * 0.6, "1차 수렴");
// 2) 한 벽면을 따라 여러 칸을 미끄러져도 충돌 1회
const slide = P.initial();
Object.assign(slide, { x: 300 + P.R - 1, y: 300, vx: -5, vy: 0 }); // 기둥(x 250~300) 오른쪽에 살짝 겹침
const lv3 = P.scenario(2001, 3, { wind: false, movers: false, projectiles: false });
for (let i = 0; i < 240; i++) P.step(slide, lv3, { x: -40, y: 120 }, false); // 벽을 누르며 아래로 이동
assert.equal(slide.wallHits, 1, `wall slide counted ${slide.wallHits}`);
// 3) 개발 시드 2004 OFF에서 0.12초에 9회 같은 장애물 충돌 같은 떨림이 없어야 함
const r = P.run(P.scenario(2004, 3), false);
assert(r.collisions < 12, `seed 2004 L3 OFF collisions ${r.collisions}`);
console.log("extra checks passed:", errors.map((e) => e.toFixed(4)).join(", "), "| slide wallHits", slide.wallHits, "| 2004 L3 OFF", r.collisions);
// 충분히 떨어졌다가 돌아오면 별개 사건이며, 벽 grace가 투사체를 무효화하지 않는다.
const again=P.initial();
Object.assign(again,{x:311,y:300});
P.step(again,lv3,{x:-40,y:0},false);
Object.assign(again,{x:400,y:300,vx:0,vy:0});
for(let i=0;i<40;i++)P.step(again,lv3,{x:0,y:0},false);
Object.assign(again,{x:311,y:300,vx:0,vy:0});
P.step(again,lv3,{x:-40,y:0},false);
assert.equal(again.wallHits,2,'Separated wall contact starts a new episode');
const shotWorld=P.scenario(2001,5),shot=shotWorld.shots[0];
Object.assign(again,{t:shot.start+.1,x:shot.x,y:shot.y+shot.vy*.1,vx:0,vy:0});
again.lastTouch.wall=again.t;
P.step(again,shotWorld,{x:0,y:0},false);
assert.equal(again.projectileHits,1,'Wall grace must not grant global invulnerability');
