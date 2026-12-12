/* Local V2: grid maze, explicit interaction, warning-before-shot hazards.
 * V1 physics.js is retained so its published experiment remains reproducible.
 */
(function (root) {
  const B =
    typeof module !== "undefined" ? require("./physics.js") : root.DronePhysics;
  const { clamp, rng, DT, R, W, H, MAX_A, DRAG } = B,
    C = 50,
    CONTACT_GRACE = 0.25; // s, 같은 대상 재접촉을 한 사건으로 묶는 시간
  const names = [
    "훈련 구역",
    "연속 코너",
    "교차 사격",
    "격리 시설",
    "최종 구조",
  ];
  function scenario(seed = 1011, level = 1, options = {}) {
    level = clamp(Math.round(level), 1, 5);
    const random = rng(seed),
      grid = Array.from({ length: 14 }, (_, y) =>
        Array.from({ length: 24 }, (_, x) =>
          x === 0 || x === 23 || y === 0 || y === 13 ? 1 : 0,
        ),
      );
    const columns =
      level === 1 ? [8, 16] : level === 2 ? [5, 12, 19] : [5, 10, 15, 20];
    columns.forEach((col, i) => {
      const top = i % 2 === 0,
        gap = level <= 2 ? 5 : 4;
      for (let y = 1; y < 13; y++)
        if (!(top ? y <= gap : y >= 13 - gap)) grid[y][col] = 1;
    });
    const walls = [];
    grid.forEach((row, y) =>
      row.forEach((v, x) => {
        if (v) walls.push({ x: x * C, y: y * C, w: C, h: C });
      }),
    );
    const events = Array.from({ length: 60 }, (_, i) => ({
      start: 2 + i * 4 + random(),
      duration: 1.3 + random(),
      ax: (random() - 0.5) * 35 * level,
      ay: (random() - 0.5) * 55 * level,
    }));
    const turrets =
      level < 3
        ? []
        : [
            { x: 425, y: 75, vx: 0, vy: 210 },
            { x: 925, y: 625, vx: 0, vy: -230 },
          ];
    if (level === 5) turrets.push({ x: 675, y: 75, vx: 0, vy: 250 });
    const shots = [];
    turrets.forEach((o, j) => {
      for (let i = 0; i < 40; i++)
        shots.push({
          ...o,
          id: `${j}-${i}`,
          start: 3 + i * (level === 5 ? 4.5 : 6) + j * 1.6 + random() * 0.5,
          r: 7,
        });
    });
    const targets = [
      { x: 375, y: 175, label: "전력 A" },
      { x: 825, y: 525, label: "전력 B" },
      { x: 1125, y: 175, label: "연구원" },
      { x: 75, y: 350, label: "탈출" },
    ];
    const obstacles =
      level < 2
        ? []
        : [
            {
              x: 575,
              y: 350,
              r: 22,
              amp: 105,
              phase: random() * 6.28,
              freq: 0.8,
            },
          ];
    if (level >= 4)
      obstacles.push({
        x: 875,
        y: 350,
        r: 25,
        amp: 130,
        phase: random() * 6.28,
        freq: 1,
      });
    const sc = {
      seed,
      level,
      name: names[level - 1],
      grid,
      walls,
      events: options.wind === false ? [] : events,
      shots: options.projectiles === false ? [] : shots,
      turrets,
      obstacles: options.movers === false ? [] : obstacles,
      targets,
      limit: 210,
      options,
    };
    // Static navigation fields are identical in OFF/ON; no hazard foresight.
    sc.fields = targets.map((g) => distanceField(sc, g));
    return sc;
  }
  function blocked(sc, x, y) {
    return sc.grid[y]?.[x] !== 0;
  }
  function distanceField(sc, g) {
    const dist = Array.from({ length: 14 }, () => Array(24).fill(Infinity)),
      q = [[Math.floor(g.x / C), Math.floor(g.y / C)]];
    dist[q[0][1]][q[0][0]] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const a = x + dx,
          b = y + dy;
        if (!blocked(sc, a, b) && !Number.isFinite(dist[b][a])) {
          dist[b][a] = dist[y][x] + 1;
          q.push([a, b]);
        }
      }
    }
    return dist;
  }
  function initial() {
    return {
      ...B.initial(),
      x: 75,
      y: 350,
      wallHits: 0,
      projectileHits: 0,
      moverHits: 0,
      shotIds: [],
      risk: 0,
      interact: false,
      lastHit: -100,
      lastTouch: {},
    };
  }
  function lineFree(sc, a, b, pad = R + 9) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12);
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / (n || 1),
        y = a.y + ((b.y - a.y) * i) / (n || 1);
      for (const dx of [-pad, pad])
        for (const dy of [-pad, pad])
          if (blocked(sc, Math.floor((x + dx) / C), Math.floor((y + dy) / C)))
            return false;
    }
    return true;
  }
  function route(s, sc) {
    const field = sc.fields[Math.min(s.target, 3)];
    let x = clamp(Math.floor(s.x / C), 1, 22),
      y = clamp(Math.floor(s.y / C), 1, 12),
      out = [];
    for (let i = 0; i < 100 && field[y][x] > 0; i++) {
      let next = null;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (
          !blocked(sc, x + dx, y + dy) &&
          field[y + dy][x + dx] < field[y][x]
        ) {
          next = [x + dx, y + dy];
          break;
        }
      if (!next) break;
      [x, y] = next;
      out.push({ x: x * C + 25, y: y * C + 25 });
    }
    out.push(sc.targets[Math.min(s.target, 3)]);
    return out;
  }
  function pilot(s, sc) {
    if (s.done) return { x: 0, y: 0, interact: false };
    const path = route(s, sc);
    let g = path[0];
    for (const p of path) {
      if (Math.hypot(p.x - s.x, p.y - s.y) > 160 || !lineFree(sc, s, p)) break;
      g = p;
    }
    const dx = g.x - s.x,
      dy = g.y - s.y,
      d = Math.hypot(dx, dy),
      speed = Math.min(105, d * 2.2);
    return {
      x: clamp(((dx / (d || 1)) * speed - s.vx) * 3, -MAX_A, MAX_A),
      y: clamp(((dy / (d || 1)) * speed - s.vy) * 3, -MAX_A, MAX_A),
      interact: true,
    };
  }
  function projectilesAt(sc, t) {
    return sc.shots
      .filter((o) => t >= o.start - 0.95 && t < o.start + 3)
      .map((o) => {
        const age = Math.max(0, t - o.start);
        return {
          ...o,
          x: o.x + o.vx * age,
          y: o.y + o.vy * age,
          warning: t < o.start,
          age,
        };
      })
      .filter((o) => o.x > 50 && o.x < 1150 && o.y > 50 && o.y < 650);
  }
  function hazardsAt(sc, t) {
    return B.obstaclesAt(sc, t)
      .map((o) => ({ ...o, vx: 0, kind: "mover" }))
      .concat(
        projectilesAt(sc, t)
          .filter((o) => !o.warning)
          .map((o) => ({ ...o, kind: "projectile" })),
      );
  }
  function support(s, cmd, sc, hazards) {
    let u = { ...cmd },
      risk = 0;
    // Predict local collision along the requested motion. Use relative velocity for moving hazards.
    for (const o of hazards) {
      const px = s.x - o.x,
        py = s.y - o.y,
        vx = s.vx - (o.vx || 0),
        vy = s.vy - (o.vy || 0),
        tau = clamp(-(px * vx + py * vy) / (vx * vx + vy * vy + 1), 0, 0.85),
        fx = px + vx * tau,
        fy = py + vy * tau,
        d = Math.hypot(fx, fy),
        safe = o.r + R + (o.kind === "projectile" ? 35 : 25);
      if (Math.hypot(px, py) < 230 && d < safe) {
        let nx = fx,
          ny = fy,
          n = Math.hypot(nx, ny);
        if (n < 3) {
          nx = -vy;
          ny = vx;
          n = Math.hypot(nx, ny) || 1;
        }
        const a = (1 - d / safe) * 340;
        u.x += (nx / n) * a;
        u.y += (ny / n) * a;
        risk = 1;
      }
    }
    // Near-wall braking acts on approach, not an unconditional repulsion between two walls.
    for (const wall of sc.walls) {
      const qx = clamp(s.x, wall.x, wall.x + C),
        qy = clamp(s.y, wall.y, wall.y + C),
        dx = s.x - qx,
        dy = s.y - qy,
        d = Math.hypot(dx, dy);
      if (d < 100 && d > 0) {
        const nx = dx / d,
          ny = dy / d,
          closing = -(s.vx * nx + s.vy * ny),
          gap = d - R;
        if (closing > 0 && gap < closing * 0.5 + 18) {
          const a = Math.max(0, closing * 4 + (18 - gap) * 5);
          u.x += nx * a;
          u.y += ny * a;
          risk = Math.max(risk, 0.6);
        }
      }
    }
    const n = Math.hypot(u.x, u.y);
    if (n > MAX_A) {
      u.x *= MAX_A / n;
      u.y *= MAX_A / n;
    }
    return { ...u, risk };
  }
  function step(s, sc, cmd, on, dt = DT) {
    if (s.done) return s;
    const mag = Math.hypot(cmd.x, cmd.y);
    if (mag > MAX_A)
      cmd = { ...cmd, x: (cmd.x * MAX_A) / mag, y: (cmd.y * MAX_A) / mag };
    const hz = hazardsAt(sc, s.t),
      wind = B.windAt(sc, s.t),
      u = on ? support(s, cmd, sc, hz) : { ...cmd, risk: 0 };
    if (Math.hypot(u.x - cmd.x, u.y - cmd.y) > 1) s.intervention += dt;
    const ox = s.x,
      oy = s.y;
    s.vx += (u.x + wind.x - DRAG * s.vx) * dt;
    s.vy += (u.y + wind.y - DRAG * s.vy) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const contacts = [];
    function contact(id, nx, ny, depth, kind, vx = 0, vy = 0) {
      // 벽 칸 여러 개를 따라 미끄러지거나 경계에서 떨리며 다시 닿는 경우를
      // 새 충돌로 세지 않도록, 벽은 하나의 키로 묶고 0.25초 안의 재접촉은 같은 사건으로 본다.
      const key = kind === "wallHits" ? "wall" : id;
      contacts.push(key);
      const speed = Math.max(0, -((s.vx - vx) * nx + (s.vy - vy) * ny));
      const recent = s.t - (s.lastTouch[key] ?? -Infinity) < CONTACT_GRACE;
      s.lastTouch[key] = s.t;
      if (!s.contacts.includes(key) && !recent) {
        s.collisions++;
        s[kind]++;
        s.maxImpact = Math.max(s.maxImpact, speed);
        s.health -= kind === "projectileHits" ? 18 : 4 + speed * 0.025;
        s.lastHit = s.t;
        s.dwell = 0;
      }
      s.x += nx * depth;
      s.y += ny * depth;
      const v = (s.vx - vx) * nx + (s.vy - vy) * ny;
      if (v < 0) {
        s.vx -= v * nx;
        s.vy -= v * ny;
      }
    }
    for (const w of sc.walls) {
      let dx = s.x - clamp(s.x, w.x, w.x + C),
        dy = s.y - clamp(s.y, w.y, w.y + C),
        d = Math.hypot(dx, dy);
      if (d < R) {
        if (d === 0) {
          const edges = [
            [s.x - w.x, -1, 0],
            [w.x + C - s.x, 1, 0],
            [s.y - w.y, 0, -1],
            [w.y + C - s.y, 0, 1],
          ].sort((a, b) => a[0] - b[0]);
          contact(
            `w${w.x},${w.y}`,
            edges[0][1],
            edges[0][2],
            R + edges[0][0],
            "wallHits",
          );
        } else contact(`w${w.x},${w.y}`, dx / d, dy / d, R - d, "wallHits");
      }
    }
    hz.forEach((o, i) => {
      const dx = s.x - o.x,
        dy = s.y - o.y,
        d = Math.hypot(dx, dy);
      if (d < o.r + R) {
        if (o.kind === "projectile") {
          if (!s.shotIds.includes(o.id)) {
            s.shotIds.push(o.id);
            s.projectileHits++;
            s.collisions++;
            s.health -= 18;
            s.lastHit = s.t;
            s.dwell = 0;
            s.maxImpact = Math.max(
              s.maxImpact,
              Math.hypot(s.vx - o.vx, s.vy - o.vy),
            );
          }
        } else
          contact(
            "m" + i,
            dx / (d || 1),
            dy / (d || 1),
            o.r + R - d,
            "moverHits",
            o.vx,
            o.vy,
          );
      }
    });
    s.contacts = contacts;
    s.path += Math.hypot(s.x - ox, s.y - oy);
    s.steps++;
    s.t += dt;
    s.risk = u.risk;
    s.wind = wind;
    const g = sc.targets[s.target];
    s.canInteract =
      Math.hypot(s.x - g.x, s.y - g.y) < 32 && Math.hypot(s.vx, s.vy) < 55;
    if (cmd.interact && s.canInteract && s.t - s.lastHit > 0.3) s.dwell += dt;
    else s.dwell = 0;
    if (s.dwell >= 0.8) {
      s.target++;
      s.dwell = 0;
      if (s.target === 4) {
        s.done = true;
        s.success = true;
      }
    }
    if (s.health <= 0 || s.t >= sc.limit) {
      s.done = true;
      s.success = false;
    }
    s.health = Math.max(0, s.health);
    return s;
  }
  function run(sc, on, trace = false) {
    const s = initial(),
      frames = [];
    while (!s.done) {
      step(s, sc, pilot(s, sc), on);
      if (trace && s.steps % 24 === 0)
        frames.push({ x: s.x, y: s.y, t: s.t, target: s.target });
    }
    return {
      seed: sc.seed,
      level: sc.level,
      on,
      success: s.success,
      time: s.t,
      collisions: s.collisions,
      wallHits: s.wallHits,
      projectileHits: s.projectileHits,
      moverHits: s.moverHits,
      maxImpact: s.maxImpact,
      path: s.path,
      intervention: s.intervention / s.t,
      frames,
    };
  }
  const api = {
    ...B,
    scenario,
    initial,
    pilot,
    step,
    run,
    support,
    route,
    lineFree,
    projectilesAt,
    hazardsAt,
    names,
    CONTACT_GRACE,
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.DronePhysics = api;
})(globalThis);
