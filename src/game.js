"use strict";
const P = DronePhysics,
  $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d");
let sc = P.scenario(2001, 1),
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
  sc = P.scenario(2001, Number($("missionLevel").value));
  s = P.initial();
  keys = {};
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
function draw(c, st, world, enabled, path = []) {
  window.renderMaze(c, st, world, enabled, path);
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
function summaryTable(rows, validation = false) {
  $("results").innerHTML =
    `<span class="eyebrow">${validation ? '검증 시드 3001–3100 / 각 조건 100회' : '개발 시드 2001–2010 / 각 조건 10회'}</span><h2 style="font-size:22px">안전성과 속도, 함께 비교합니다.</h2><table><thead><tr><th>맵 레벨</th><th>보조</th><th>무충돌 완료</th><th>목표 완료율</th><th>평균 충돌</th><th>완료 시간¹</th><th>개입 시간 비율</th></tr></thead><tbody>` +
    rows
      .map(
        (r) =>
          `<tr><td>레벨 ${r.level}</td><td style="color:${r.on ? "#7af0c3" : "#ffac78"}">${r.on ? "ON" : "OFF"}</td><td>${(r.collisionFree * 100).toFixed(1)}%<div class="bar"><span style="width:${r.collisionFree * 100}%"></span></div></td><td>${(r.successRate * 100).toFixed(1)}%</td><td>${r.collisions.toFixed(2)}</td><td>${r.successfulTime?.toFixed(2) ?? "—"} s</td><td>${(r.intervention * 100).toFixed(1)}%</td></tr>`,
      )
      .join("") +
    '</tbody></table><p class="note">¹완료 시간은 성공한 실행의 평균입니다. 벽 접촉과 동일 이동 장애물의 0.25초 이내 재접촉을 한 사건으로 묶습니다. 투사체는 각 발당 1회로 셉니다. 성공률 향상이나 인간 대비 우월성을 의미하지 않습니다.</p>';
}
async function batch() {
  const b = $("batchBtn");
  b.disabled = true;
  lastRows = [];
  const rows = [];
  let n = 0;
  for (const level of [1, 2, 3, 4, 5]) {
    for (let seed = 2001; seed <= 2010; seed++) {
      const world = P.scenario(seed, level);
      for (const enabled of [false, true]) lastRows.push(P.run(world, enabled));
      n += 2;
      $("batchStatus").textContent = `${n} / 100 실행 완료`;
      await new Promise(requestAnimationFrame); // 한 쌍마다 화면을 갱신해 멈춤을 줄인다.
    }
    for (const enabled of [false, true]) {
      const rr = lastRows.filter((r) => r.level === level && r.on === enabled),
        ok = rr.filter((r) => r.success),
        mean = (k) => rr.reduce((a, r) => a + r[k], 0) / rr.length;
      rows.push({
        level,
        on: enabled,
        n: rr.length,
        collisionFree:
          rr.filter((r) => r.success && !r.collisions).length / rr.length,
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
  $("batchStatus").textContent = "100회 완료 · CSV 다운로드 가능";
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
        if (!auto) cmd.interact = !!keys.e;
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
    $("interactionHint").textContent = s.canInteract
      ? "E를 0.8초 눌러 작업 · 피격 시 취소"
      : "목표에서 E로 작업 · 가만히 있어도 자동 완료되지 않음";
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
let pausedBeforeHelp = false;
$("helpBtn").onclick = () => {
  pausedBeforeHelp = paused;
  setPaused(playing && !lab);
  keys = {};
  $("help").showModal();
};
$("closeHelp").onclick = () => {
  $("help").close();
  setPaused(pausedBeforeHelp && playing && !lab);
};
$("help").addEventListener("cancel", () => setPaused(pausedBeforeHelp && playing && !lab));
$("csvBtn").onclick = () => {
  if (!lastRows.length) {
    const a = document.createElement("a");
    a.href = "results/v2/trials.csv";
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
// e.key는 한글 입력 상태에서 "ㅈ"·"Process" 등으로 바뀌므로 물리 키 위치(e.code)를 우선 사용한다.
function keyName(e) {
  if (e.code?.startsWith("Key")) return e.code.slice(3).toLowerCase(); // KeyW → w
  if (e.code?.startsWith("Shift")) return "shift";
  return e.key.toLowerCase();
}
function setPaused(value) {
  paused = value;
  $("pause").classList.toggle("hidden", !paused);
}
window.addEventListener("keydown", (e) => {
  if (["INPUT", "SELECT"].includes(e.target.tagName) || $("help").open) return;
  const k = keyName(e);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k))
    e.preventDefault();
  keys[k] = true;
  if (e.repeat) return;
  if (k === "f") toggle();
  if (k === "enter" && !lab) start();
  if (k === "r" && !lab) start(auto);
  if (k === "escape" && playing && !lab) setPaused(!paused);
});
window.addEventListener("keyup", (e) => (keys[keyName(e)] = false));
window.addEventListener("blur", () => {
  keys = {};
  if (playing) {
    paused = true;
    $("pause").classList.remove("hidden");
  }
});
$("missionLevel").onchange = () => {
  $("missionLevel").blur(); // 선택 후 방향키가 레벨 목록을 바꾸지 않도록 초점을 해제한다.
  playing = false;
  paused = false;
  keys = {};
  $("pause").classList.add("hidden");
  sc = P.scenario(2001, Number($("missionLevel").value));
  s = P.initial();
  trail = [];
  $("intro").classList.remove("hidden");
  $("end").classList.add("hidden");
};
$("nextLevel").onclick = () => {
  $("missionLevel").value = String(Math.min(5, sc.level + 1));
  start(auto);
};
$("validationBtn").onclick = () => {
  summaryTable(window.VALIDATION_SUMMARY || [], true);
  $("batchStatus").textContent = "저장된 검증 1,000회 결과 · CSV는 아래 링크";
};
summaryTable(window.VALIDATION_SUMMARY || [], true);
requestAnimationFrame(frame);
