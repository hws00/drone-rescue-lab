"use strict";
const P = DronePhysics,
  $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d");
let sc = P.scenario(1011, 2),
  s = P.initial(),
  on = true,
  playing = false,
  auto = false,
  paused = false,
  lab = false,
  keys = {},
  acc = 0,
  last = 0,
  pair = null,
  trail = [],
  lastRows = [],
  sound = null;
function beep(freq = 550) {
  try {
    sound ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = sound.createOscillator(),
      g = sound.createGain();
    o.frequency.value = freq;
    o.connect(g);
    g.connect(sound.destination);
    g.gain.setValueAtTime(0.035, sound.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + 0.15);
    o.start();
    o.stop(sound.currentTime + 0.15);
  } catch {}
}
function start(demo = false) {
  sc = P.scenario(1011, 2);
  s = P.initial();
  trail = [];
  auto = demo;
  playing = true;
  paused = false;
  acc = 0;
  $("intro").classList.add("hidden");
  $("end").classList.add("hidden");
  $("pause").classList.add("hidden");
  $("modeLabel").textContent = demo
    ? "AUTOMATED DEMONSTRATION"
    : "MANUAL CONTROL";
  beep();
}
function toggle() {
  on = !on;
  $("assistBtn").textContent = on ? "ON" : "OFF";
  $("assistBtn").classList.toggle("on", on);
  $("assistState").textContent = "조종 보조 " + (on ? "ON" : "OFF");
  beep(on ? 700 : 350);
}
function page(isLab) {
  lab = isLab;
  keys = {};
  $("gamePage").classList.toggle("hidden", lab);
  $("labPage").classList.toggle("hidden", !lab);
  $("playTab").classList.toggle("active", !lab);
  $("labTab").classList.toggle("active", lab);
  if (lab && !pair) replay();
}
function replay() {
  const seed = Math.max(1, Number($("seed").value) || 1011),
    level = Number($("level").value);
  pair = {
    accumulator: 0,
    sc: P.scenario(seed, level),
    off: P.initial(),
    on: P.initial(),
    trails: [[], []],
  };
}
function rounded(c, x, y, w, h, r = 8) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function draw(c, st, world, enabled, path = [], title = false) {
  const t = st.t;
  c.clearRect(0, 0, P.W, P.H);
  const bg = c.createLinearGradient(0, 0, 1200, 700);
  bg.addColorStop(0, "#102738");
  bg.addColorStop(1, "#0a1520");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1200, 700);
  // Architectural deck: explicit geometry, no external assets.
  c.strokeStyle = "#203647";
  c.lineWidth = 1;
  for (let x = 0; x < 1200; x += 50) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, 700);
    c.stroke();
  }
  for (let y = 0; y < 700; y += 50) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(1200, y);
    c.stroke();
  }
  c.fillStyle = "#142d3b";
  c.fillRect(24, 75, 1152, 105);
  c.fillRect(24, 520, 1152, 105);
  c.strokeStyle = "#2e4b5e";
  c.strokeRect(24, 75, 1152, 105);
  c.strokeRect(24, 520, 1152, 105);
  for (let i = 0; i < 10; i++) {
    const x = 45 + i * 115;
    for (const y of [90, 535]) {
      c.fillStyle = "#0c1c28";
      rounded(c, x, y, 90, 70, 5);
      c.fill();
      c.fillStyle = "#304958";
      c.fillRect(x + 10, y + 12, 70, 4);
      c.fillStyle = "#406d74";
      for (let j = 0; j < 3; j++) c.fillRect(x + 10 + j * 23, y + 48, 15, 3);
    }
  }
  c.strokeStyle = "#527a8330";
  c.setLineDash([9, 15]);
  c.beginPath();
  c.moveTo(100, 350);
  c.lineTo(1100, 350);
  c.stroke();
  c.setLineDash([]);
  c.font = "12px monospace";
  c.fillStyle = "#68828d";
  c.fillText("SECTOR 07 / MAINTENANCE DECK", 40, 52);
  c.fillText("RETURN CORRIDOR", 40, 667);
  world.targets.forEach((g, i) => {
    const active = i === st.target,
      done = i < st.target;
    c.strokeStyle = active ? "#7af0c3" : done ? "#528979" : "#375261";
    c.lineWidth = active ? 2 : 1;
    c.fillStyle = active ? "#7af0c310" : "#17323c66";
    c.beginPath();
    c.arc(g.x, g.y, 43, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    if (active) {
      c.beginPath();
      c.arc(g.x, g.y, 50, 0, (Math.PI * 2 * st.dwell) / 0.55);
      c.stroke();
    }
    c.fillStyle = active ? "#a8ffe0" : "#73929f";
    c.font = "bold 14px monospace";
    c.textAlign = "center";
    c.fillText(i === 3 ? "H" : i === 2 ? "SOS" : "0" + (i + 1), g.x, g.y + 5);
    c.font = '12px "Malgun Gothic"';
    c.fillText(g.label, g.x, g.y + 70);
    c.textAlign = "left";
  });
  const obstacles = P.obstaclesAt(world, t);
  for (const o of obstacles) {
    c.fillStyle = "#0006";
    c.beginPath();
    c.ellipse(o.x + 12, o.y + 18, o.r + 8, o.r * 0.7, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ffb57c35";
    c.setLineDash([4, 6]);
    c.beginPath();
    c.arc(o.x, o.y, o.r + P.R + 20, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#273b49";
    c.beginPath();
    c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#d58f65";
    c.stroke();
    c.strokeStyle = "#587080";
    c.beginPath();
    c.arc(o.x, o.y, o.r - 9, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#ffb67f";
    c.fillRect(o.x - 10, o.y - 3, 20, 6);
  }
  const wind = P.windAt(world, t);
  if (Math.hypot(wind.x, wind.y) > 10) {
    c.strokeStyle = "#76c9e42a";
    c.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      let x = (i * 67 + t * wind.x * 1.2 + 24000) % 1200,
        y = (i * 133 + t * wind.y * 0.8 + 14000) % 700;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + wind.x * 0.3, y + wind.y * 0.3);
      c.stroke();
    }
  }
  if (path.length > 1) {
    c.strokeStyle = enabled ? "#7af0c366" : "#ffac7866";
    c.lineWidth = 2;
    c.beginPath();
    path.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.stroke();
  }
  if (enabled) {
    c.strokeStyle = st.risk > 0.1 ? "#ffcd7f" : "#7af0c33a";
    c.lineWidth = 1;
    c.beginPath();
    c.arc(st.x, st.y, 60 + Math.sin(t * 3) * 3, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([4, 6]);
    c.beginPath();
    c.moveTo(st.x, st.y);
    c.lineTo(st.x + st.vx * 0.65, st.y + st.vy * 0.65);
    c.stroke();
    c.setLineDash([]);
  }
  c.save();
  c.translate(st.x, st.y);
  c.fillStyle = "#0008";
  c.beginPath();
  c.ellipse(8, 18, 30, 14, 0, 0, Math.PI * 2);
  c.fill();
  c.rotate(
    Math.atan2(st.vy, st.vx) *
      Math.min(1, Math.hypot(st.vx, st.vy) / 40) *
      0.18,
  );
  c.strokeStyle = "#9db7c7";
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-19, -15);
  c.lineTo(19, 15);
  c.moveTo(-19, 15);
  c.lineTo(19, -15);
  c.stroke();
  for (const x of [-20, 20])
    for (const y of [-16, 16]) {
      c.strokeStyle = "#94dddc";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(x, y, 12, 8, Math.sin(t * 60) * 0.5, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#223d4c";
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
    }
  c.fillStyle = "#d9e7ef";
  rounded(c, -12, -9, 24, 18, 5);
  c.fill();
  c.fillStyle = enabled ? "#6af6c1" : "#ffb17e";
  c.fillRect(-5, -5, 10, 4);
  c.restore();
  if (st.done) {
    c.fillStyle = "#08131cbf";
    c.fillRect(350, 285, 500, 100);
    c.textAlign = "center";
    c.fillStyle = st.success ? "#7af0c3" : "#ffac78";
    c.font = 'bold 28px "Malgun Gothic"';
    c.fillText(st.success ? "임무 완료" : "임무 종료", 600, 345);
    c.textAlign = "left";
  }
}
function hud() {
  const sec = Math.floor(s.t);
  $("timer").textContent =
    String(Math.floor(sec / 60)).padStart(2, "0") +
    ":" +
    String(sec % 60).padStart(2, "0");
  $("health").textContent = Math.round(s.health) + "%";
  $("windLabel").textContent =
    "WIND " + Math.hypot(s.wind?.x || 0, s.wind?.y || 0).toFixed(1) + " px/s²";
  $("riskLabel").textContent = !on
    ? "보조 해제"
    : s.risk > 0.1
      ? "충돌 위험 감지 · 추력 보정 중"
      : "진행 방향 감시 중";
  $("objectives").innerHTML = sc.targets
    .map(
      (g, i) =>
        `<span class="obj ${i < s.target ? "done" : i === s.target ? "current" : ""}">${i < s.target ? "✓" : String(i + 1).padStart(2, "0")} ${g.label}</span>`,
    )
    .join("");
}
function summaryTable(rows) {
  $("results").innerHTML =
    '<span class="eyebrow">PAIRED BENCHMARK / SEEDS 1001–1030</span><h2 style="font-size:22px">안전성과 속도, 함께 비교합니다.</h2><table><thead><tr><th>돌풍 배율</th><th>보조</th><th>충돌 없는 실행</th><th>목표 완료율</th><th>평균 충돌</th><th>완료 시간¹</th><th>개입 시간 비율</th></tr></thead><tbody>' +
    rows
      .map(
        (r) =>
          `<tr><td>${r.level.toFixed(1)}×</td><td style="color:${r.on ? "#7af0c3" : "#ffac78"}">${r.on ? "ON" : "OFF"}</td><td>${(r.collisionFree * 100).toFixed(1)}%<div class="bar"><span style="width:${r.collisionFree * 100}%"></span></div></td><td>${(r.successRate * 100).toFixed(1)}%</td><td>${r.collisions.toFixed(2)}</td><td>${r.successfulTime?.toFixed(2) ?? "—"} s</td><td>${(r.intervention * 100).toFixed(1)}%</td></tr>`,
      )
      .join("") +
    '</tbody></table><p class="note">각 조건 30회. ¹완료 시간은 성공한 실행만의 평균이므로 성공률과 함께 해석해야 합니다. 비교에는 실패·시간 초과도 모두 포함됩니다.</p>';
}
async function batch() {
  const b = $("batchBtn");
  b.disabled = true;
  lastRows = [];
  const rows = [];
  let n = 0;
  for (const level of [0.5, 1, 2, 4]) {
    for (let seed = 1001; seed <= 1030; seed++) {
      const world = P.scenario(seed, level);
      for (const enabled of [false, true]) lastRows.push(P.run(world, enabled));
      n += 2;
      if (n % 10 === 0) {
        $("batchStatus").textContent = `${n} / 240 실행 완료`;
        await new Promise(requestAnimationFrame);
      }
    }
    for (const enabled of [false, true]) {
      const rr = lastRows.filter((r) => r.level === level && r.on === enabled),
        ok = rr.filter((r) => r.success),
        mean = (k) => rr.reduce((a, r) => a + r[k], 0) / rr.length;
      rows.push({
        level,
        on: enabled,
        n: rr.length,
        collisionFree: rr.filter((r) => !r.collisions).length / rr.length,
        successRate: ok.length / rr.length,
        collisions: mean("collisions"),
        intervention: mean("intervention"),
        successfulTime: ok.length
          ? ok.reduce((a, r) => a + r.time, 0) / ok.length
          : null,
      });
    }
    summaryTable(rows);
  }
  $("batchStatus").textContent = "240회 완료 · CSV 다운로드 가능";
  b.disabled = false;
  beep(800);
}
function frame(time) {
  const elapsed = Math.min((time - last) / 1000, 0.05);
  last = time;
  if (lab) {
    if (pair) {
      pair.accumulator += elapsed * 2;
      while (pair.accumulator >= P.DT) {
        pair.accumulator -= P.DT;
        for (const mode of ["off", "on"]) {
          const q = pair[mode];
          P.step(q, pair.sc, P.pilot(q, pair.sc), mode === "on");
        }
      }
      for (const [i, mode] of ["off", "on"].entries()) {
        const q = pair[mode];
        if (!q.done) pair.trails[i].push({ x: q.x, y: q.y });
        draw(
          $(mode + "Canvas").getContext("2d"),
          q,
          pair.sc,
          mode === "on",
          pair.trails[i],
        );
        $(mode + "Info").textContent =
          `${q.t.toFixed(1)} s · 충돌 ${q.collisions}회 · 목표 ${Math.min(q.target, 4)}/4 · ${q.done ? (q.success ? "완료" : "실패") : "진행 중"}`;
      }
    }
  } else {
    if (playing && !paused) {
      acc += elapsed;
      while (acc >= P.DT) {
        const old = s.target;
        const cmd = auto
          ? P.pilot(s, sc)
          : {
              x:
                ((keys.d || keys.arrowright ? 1 : 0) -
                  (keys.a || keys.arrowleft ? 1 : 0)) *
                P.MAX_A,
              y:
                ((keys.s || keys.arrowdown ? 1 : 0) -
                  (keys.w || keys.arrowup ? 1 : 0)) *
                P.MAX_A,
            };
        if (keys.shift && !auto) {
          cmd.x = P.clamp(-s.vx * 4, -P.MAX_A, P.MAX_A);
          cmd.y = P.clamp(-s.vy * 4, -P.MAX_A, P.MAX_A);
        }
        const mag = Math.hypot(cmd.x, cmd.y);
        if (mag > P.MAX_A) {
          cmd.x *= P.MAX_A / mag;
          cmd.y *= P.MAX_A / mag;
        }
        P.step(s, sc, cmd, on);
        if (s.target > old) beep(900);
        acc -= P.DT;
        if (s.done) {
          playing = false;
          $("end").classList.remove("hidden");
          $("endTitle").textContent = s.success
            ? "모두 무사히 돌아왔습니다."
            : "기체 회수가 필요합니다.";
          $("endText").textContent =
            `작전 ${s.t.toFixed(1)}초 · 충돌 ${s.collisions}회 · 보조 ${on ? "ON" : "OFF"} · ${auto ? "자동 시연" : "수동 조종"}`;
          break;
        }
      }
      trail.push({ x: s.x, y: s.y });
      if (trail.length > 400) trail.shift();
    }
    draw(ctx, s, sc, on, trail);
    hud();
  }
  requestAnimationFrame(frame);
}
$("startBtn").onclick = () => start();
$("demoBtn").onclick = () => start(true);
$("restartBtn").onclick = () => start(auto);
$("assistBtn").onclick = toggle;
$("playTab").onclick = () => page(false);
$("labTab").onclick = $("endLab").onclick = () => page(true);
$("replayBtn").onclick = replay;
$("batchBtn").onclick = batch;
$("helpBtn").onclick = () => {
  paused = true;
  keys = {};
  $("help").showModal();
};
$("closeHelp").onclick = () => {
  $("help").close();
  paused = false;
};
$("help").addEventListener("cancel", () => (paused = false));
$("csvBtn").onclick = () => {
  if (!lastRows.length) {
    const a = document.createElement("a");
    a.href = "results/trials.csv";
    a.download = "trials.csv";
    a.click();
    return;
  }
  const fields = Object.keys(lastRows[0]).filter((k) => k !== "frames"),
    blob = new Blob(
      [
        fields.join(",") +
          "\n" +
          lastRows.map((r) => fields.map((k) => r[k]).join(",")).join("\n"),
      ],
      { type: "text/csv" },
    ),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "trials.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
window.addEventListener("keydown", (e) => {
  if (["INPUT", "SELECT"].includes(e.target.tagName) || $("help").open) return;
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k))
    e.preventDefault();
  keys[k] = true;
  if (e.repeat) return;
  if (k === "f") toggle();
  if (k === "enter" && !lab) start();
  if (k === "r" && !lab) start(auto);
  if (k === "escape") {
    paused = !paused;
    $("pause").classList.toggle("hidden", !paused);
  }
});
window.addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));
window.addEventListener("blur", () => {
  keys = {};
  if (playing) {
    paused = true;
    $("pause").classList.remove("hidden");
  }
});
summaryTable(window.EXPERIMENT_SUMMARY || []);
requestAnimationFrame(frame);
