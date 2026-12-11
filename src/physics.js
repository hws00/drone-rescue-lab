/* 수동 게임, 비교 재생, 자동 실험이 공유하는 결정적 물리 엔진.
 * 단위: 위치 px, 속도 px/s, 가속도 px/s². 실제 드론 모델이 아닌 2D 게임 모델.
 * 외란은 scenario()에서 먼저 생성하므로 ON/OFF 실행 경로에 영향을 받지 않는다.
 */
(function (root) {
  "use strict";
  const DT = 1 / 120,
    R = 12,
    W = 1200,
    H = 700,
    MAX_A = 230,
    DRAG = 0.65;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function scenario(seed = 1, level = 1) {
    const rand = rng(seed);
    let obstacles = [];
    for (let i = 0; i < 5; i++) {
      const side = i % 2;
      obstacles.push({
        x: 310 + i * 155,
        y: side ? 475 : 225,
        r: 30 + rand() * 18,
        amp: 15 + rand() * 45,
        phase: rand() * 6.28,
        freq: 0.35 + rand() * 0.3,
      });
    }
    const events = Array.from({ length: 30 }, (_, i) => ({
      start: i * 3 + rand(),
      duration: 1 + rand() * 1.4,
      ax: (rand() - 0.5) * 65 * level,
      ay: (rand() - 0.5) * 200 * level,
    }));
    return {
      seed,
      level,
      obstacles,
      events,
      targets: [
        { x: 360, y: 350, label: "전력 노드 A" },
        { x: 720, y: 350, label: "전력 노드 B" },
        { x: 1060, y: 350, label: "구조 대상" },
        { x: 140, y: 350, label: "귀환 착륙장" },
      ],
    };
  }
  function obstaclesAt(sc, t) {
    return sc.obstacles.map((o) => ({
      ...o,
      y: o.y + Math.sin(t * o.freq + o.phase) * o.amp,
      vy: Math.cos(t * o.freq + o.phase) * o.amp * o.freq,
    }));
  }
  function windAt(sc, t) {
    let x = 0,
      y = 0;
    for (const e of sc.events)
      if (t >= e.start && t < e.start + e.duration) {
        const k = Math.sin((Math.PI * (t - e.start)) / e.duration);
        x += e.ax * k;
        y += e.ay * k;
      }
    return { x, y };
  }
  function initial() {
    return {
      x: 140,
      y: 350,
      vx: 0,
      vy: 0,
      t: 0,
      target: 0,
      dwell: 0,
      done: false,
      success: false,
      collisions: 0,
      impactSum: 0,
      maxImpact: 0,
      path: 0,
      intervention: 0,
      minClearance: 1e9,
      error: 0,
      steps: 0,
      contacts: [],
      health: 100,
    };
  }
  function pilot(s, sc) {
    // 실험용 기본 PD 목표 추종기. 장애물은 보지 않으며 ON/OFF 양쪽에서 동일하다.
    if (s.done) return { x: 0, y: 0 };
    const g = sc.targets[s.target];
    return {
      x: clamp((g.x - s.x) * 1.6 - s.vx * 1.8, -MAX_A, MAX_A),
      y: clamp((g.y - s.y) * 1.6 - s.vy * 1.8, -MAX_A, MAX_A),
    };
  }
  // Predict closest approach within a finite horizon; never uses future gust events.
  function assist(s, cmd, obs) {
    let ax = cmd.x,
      ay = cmd.y,
      risk = 0;
    const horizon = 1.15;
    for (const o of obs) {
      let px = s.x - o.x,
        py = s.y - o.y,
        vx = s.vx,
        vy = s.vy - o.vy;
      const tau = clamp(
        -(px * vx + py * vy) / (vx * vx + vy * vy + 1),
        0,
        horizon,
      );
      const fx = px + vx * tau,
        fy = py + vy * tau,
        d = Math.hypot(fx, fy),
        safe = o.r + R + 46;
      if (Math.hypot(px, py) < 260 && d < safe) {
        const n = Math.hypot(px, py) || 1;
        let nx = px / n,
          ny = py / n;
        const closing = Math.min(0, vx * nx + vy * ny);
        const strength = (1 - d / safe) * MAX_A * 2.0;
        ax += nx * (strength - closing * 3);
        ay += ny * (strength - closing * 3);
        risk = Math.max(risk, 1 - d / safe);
      }
    }
    const margin = 90;
    for (const [dist, nx, ny, v] of [
      [s.x - R, 1, 0, s.vx],
      [W - R - s.x, -1, 0, -s.vx],
      [s.y - R, 0, 1, s.vy],
      [H - R - s.y, 0, -1, -s.vy],
    ]) {
      if (dist < margin + Math.max(0, -v) * 0.65) {
        const a = Math.max(0, (margin - dist) * 3 - Math.min(0, v) * 3);
        ax += nx * a;
        ay += ny * a;
        risk = Math.max(risk, clamp(a / MAX_A, 0, 1));
      }
    }
    const mag = Math.hypot(ax, ay);
    if (mag > MAX_A) {
      ax *= MAX_A / mag;
      ay *= MAX_A / mag;
    }
    return { x: ax, y: ay, risk };
  }
  function step(s, sc, cmd, on, dt = DT) {
    // 입력과 최종 보정에 동일한 추력 상한을 적용하여 비교의 공정성을 유지한다.
    if (s.done) return s;
    const cm = Math.hypot(cmd.x, cmd.y);
    if (cm > MAX_A) cmd = { x: (cmd.x * MAX_A) / cm, y: (cmd.y * MAX_A) / cm };
    const obs = obstaclesAt(sc, s.t),
      wind = windAt(sc, s.t),
      u = on ? assist(s, cmd, obs) : { ...cmd, risk: 0 };
    if (Math.hypot(u.x - cmd.x, u.y - cmd.y) > 1) s.intervention += dt;
    s.vx += (u.x + wind.x - DRAG * s.vx) * dt;
    s.vy += (u.y + wind.y - DRAG * s.vy) * dt;
    const ox = s.x,
      oy = s.y;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const contacts = [];
    function hit(id, nx, ny, penetration, ovx = 0, ovy = 0) {
      contacts.push(id);
      const speed = Math.max(0, -((s.vx - ovx) * nx + (s.vy - ovy) * ny));
      if (!s.contacts.includes(id)) {
        s.collisions++;
        s.impactSum += speed;
        s.maxImpact = Math.max(s.maxImpact, speed);
        s.health = Math.max(0, s.health - 8 - speed * 0.035);
      }
      s.x += nx * penetration;
      s.y += ny * penetration;
      const vn = (s.vx - ovx) * nx + (s.vy - ovy) * ny;
      if (vn < 0) {
        s.vx -= 1.15 * vn * nx;
        s.vy -= 1.15 * vn * ny;
      }
    }
    obs.forEach((o, i) => {
      const dx = s.x - o.x,
        dy = s.y - o.y,
        d = Math.hypot(dx, dy),
        limit = R + o.r;
      s.minClearance = Math.min(s.minClearance, d - limit);
      if (d < limit)
        hit("o" + i, dx / (d || 1), dy / (d || 1), limit - d, 0, o.vy);
    });
    if (s.x < R) hit("l", 1, 0, R - s.x);
    if (s.x > W - R) hit("r", -1, 0, s.x - W + R);
    if (s.y < R) hit("t", 0, 1, R - s.y);
    if (s.y > H - R) hit("b", 0, -1, s.y - H + R);
    s.contacts = contacts;
    s.path += Math.hypot(s.x - ox, s.y - oy);
    s.error += Math.abs(s.y - 350) * dt;
    s.steps++;
    s.t += dt;
    s.risk = u.risk;
    s.wind = wind;
    const goal = sc.targets[s.target];
    if (
      Math.hypot(s.x - goal.x, s.y - goal.y) < 45 &&
      Math.hypot(s.vx, s.vy) < 65
    )
      s.dwell += dt;
    else s.dwell = 0;
    if (s.dwell >= 0.55) {
      s.target++;
      s.dwell = 0;
      if (s.target === sc.targets.length) {
        s.done = true;
        s.success = true;
      }
    }
    if (s.t >= 90 || s.health <= 0) s.done = true;
    return s;
  }
  function run(sc, on, trace = false) {
    const s = initial(),
      frames = [];
    while (!s.done) {
      step(s, sc, pilot(s, sc), on);
      if (trace && s.steps % 12 === 0)
        frames.push({ x: s.x, y: s.y, t: s.t, target: s.target, risk: s.risk });
    }
    return {
      seed: sc.seed,
      level: sc.level,
      on,
      success: s.success,
      time: s.t,
      collisions: s.collisions,
      maxImpact: s.maxImpact,
      path: s.path,
      intervention: s.intervention / s.t,
      meanDeviation: s.error / s.t,
      frames,
    };
  }
  const api = {
    DT,
    R,
    W,
    H,
    MAX_A,
    DRAG,
    clamp,
    rng,
    scenario,
    obstaclesAt,
    windAt,
    initial,
    pilot,
    assist,
    step,
    run,
  };
  if (typeof module !== "undefined") module.exports = api;
  root.DronePhysics = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
