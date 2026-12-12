/* All hazardous objects have distinct shape, color and explicit labels. */
window.renderMaze = function (c, s, sc, on, trail = []) {
  const P = DronePhysics,
    t = s.t;
  c.clearRect(0, 0, 1200, 700);
  c.fillStyle = "#0c1b27";
  c.fillRect(0, 0, 1200, 700);
  c.strokeStyle = "#193544";
  c.lineWidth = 1;
  for (let x = 0; x <= 1200; x += 50) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, 700);
    c.stroke();
  }
  for (let y = 0; y <= 700; y += 50) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(1200, y);
    c.stroke();
  }
  for (const w of sc.walls) {
    c.fillStyle = "#465767";
    c.fillRect(w.x, w.y, 50, 50);
    c.fillStyle = "#647788";
    c.fillRect(w.x, w.y, 50, 4);
    c.strokeStyle = "#223442";
    c.strokeRect(w.x + 2, w.y + 2, 46, 46);
  }
  c.font = 'bold 15px "Malgun Gothic"';
  c.fillStyle = "#e1eafa";
  c.fillText(`LEVEL ${sc.level} / ${sc.name}`, 60, 35);
  // Visible gust vectors: cyan chevrons indicate actual direction and length.
  const wind = P.windAt(sc, t),
    strength = Math.hypot(wind.x, wind.y);
  if (strength > 8) {
    const angle = Math.atan2(wind.y, wind.x);
    c.strokeStyle = "#4ddcff";
    c.lineWidth = 2;
    c.globalAlpha = 0.3 + Math.min(0.4, strength / 300);
    for (let x = 90; x < 1150; x += 120)
      for (let y = 90; y < 650; y += 110) {
        if (sc.grid[Math.floor(y / 50)][Math.floor(x / 50)]) continue;
        c.save();
        c.translate(x + Math.sin(t * 3) * 8, y);
        c.rotate(angle);
        c.beginPath();
        c.moveTo(-18, 0);
        c.lineTo(18, 0);
        c.lineTo(9, -6);
        c.moveTo(18, 0);
        c.lineTo(9, 6);
        c.stroke();
        c.restore();
      }
    c.globalAlpha = 1;
  }
  // Dashed navigation trace helps players read the maze without hiding the mission.
  const path = P.route(s, sc);
  c.strokeStyle = "#8cacbd44";
  c.setLineDash([3, 9]);
  c.beginPath();
  c.moveTo(s.x, s.y);
  for (const p of path) c.lineTo(p.x, p.y);
  c.stroke();
  c.setLineDash([]);
  if (trail.length) {
    c.strokeStyle = on ? "#7af0c355" : "#ffac7855";
    c.lineWidth = 2;
    c.beginPath();
    trail.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.stroke();
  }
  sc.targets.forEach((g, i) => {
    const active = s.target === i,
      done = s.target > i;
    c.fillStyle = active ? "#123f33" : "#18303c";
    c.strokeStyle = active ? "#80ffca" : "#68818e";
    c.lineWidth = active ? 3 : 1;
    c.beginPath();
    c.arc(g.x, g.y, 30, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = active ? "#b3ffdc" : "#9cb0bb";
    c.textAlign = "center";
    c.font = 'bold 15px "Malgun Gothic"';
    c.fillText(
      done ? "OK" : i === 2 ? "SOS" : i === 3 ? "H" : String(i + 1),
      g.x,
      g.y + 5,
    );
    c.font = '12px "Malgun Gothic"';
    c.fillText(g.label, g.x, g.y + 46);
    if (active) {
      c.strokeStyle = "#f6ff97";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(
        g.x,
        g.y,
        35,
        -Math.PI / 2,
        -Math.PI / 2 + (Math.PI * 2 * s.dwell) / 0.8,
      );
      c.stroke();
    }
    c.textAlign = "left";
  });
  // Orange moving machinery (circular, striped), distinct from red projectiles.
  for (const o of P.obstaclesAt(sc, t)) {
    c.save();
    c.translate(o.x, o.y);
    // 충돌 판정과 같은 원(반지름 o.r)으로 그린다.
    c.beginPath();
    c.arc(0, 0, o.r, 0, Math.PI * 2);
    c.fillStyle = "#ffb249";
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = "#251b10";
    c.lineWidth = 5;
    for (let k = -2 * o.r; k < 2 * o.r; k += 12) {
      c.beginPath();
      c.moveTo(k, -o.r);
      c.lineTo(k + 15, o.r);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = "#ffe1a5";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, o.r, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#fff1d2";
    c.font = 'bold 12px "Malgun Gothic"';
    c.textAlign = "center";
    c.fillText("이동 장애물", 0, -o.r - 12);
    c.restore();
  }
  for (const o of sc.turrets) {
    c.fillStyle = "#951d42";
    c.fillRect(o.x - 14, o.y - 14, 28, 28);
    c.strokeStyle = "#ff557d";
    c.lineWidth = 3;
    c.strokeRect(o.x - 14, o.y - 14, 28, 28);
  }
  for (const o of P.projectilesAt(sc, t)) {
    if (o.warning) {
      c.strokeStyle = "#ff527dcc";
      c.setLineDash([10, 7]);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(o.x, o.y);
      c.lineTo(o.x, o.vy > 0 ? 640 : 60);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = "#ffb9c9";
      c.font = 'bold 14px "Malgun Gothic"';
      c.fillText(`발사 ${(o.start - t).toFixed(1)}s`, o.x + 18, o.y + 25);
    } else {
      c.strokeStyle = "#ff5b87";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(o.x - o.vx * 0.12, o.y - o.vy * 0.12);
      c.lineTo(o.x, o.y);
      c.stroke();
      c.fillStyle = "#fff1bd";
      c.beginPath();
      c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#ff4676";
      c.lineWidth = 2;
      c.stroke();
    }
  }
  if (on) {
    c.strokeStyle = s.risk ? "#ffe69a" : "#72ffd166";
    c.lineWidth = 1;
    c.beginPath();
    c.arc(s.x, s.y, 35, 0, Math.PI * 2);
    c.stroke();
  }
  c.save();
  c.translate(s.x, s.y);
  // 실제 충돌 반지름 P.R을 얇은 원으로 표시하고, 기체 그림은 그 크기에 가깝게 축소한다.
  c.strokeStyle = "#ffffff99";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, 0, P.R, 0, Math.PI * 2);
  c.stroke();
  c.scale(0.4, 0.4);
  c.fillStyle = "#0007";
  c.beginPath();
  c.ellipse(5, 13, 25, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#eef9ff";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-16, -12);
  c.lineTo(16, 12);
  c.moveTo(-16, 12);
  c.lineTo(16, -12);
  c.stroke();
  for (const x of [-17, 17])
    for (const y of [-13, 13]) {
      c.strokeStyle = "#a7f8ff";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(x, y, 9, 6, t * 35, 0, Math.PI * 2);
      c.stroke();
    }
  c.fillStyle = s.t - s.lastHit < 0.3 ? "#ff496b" : "#ecf8ff";
  c.fillRect(-9, -7, 18, 14);
  c.fillStyle = "#123342";
  c.fillRect(-3, -5, 6, 4);
  c.restore();
  if (s.canInteract && !s.done) {
    c.fillStyle = "#09131fe8";
    c.fillRect(s.x - 80, s.y - 64, 160, 24);
    c.fillStyle = "#eaffad";
    c.textAlign = "center";
    c.font = 'bold 14px "Malgun Gothic"';
    c.fillText("E를 눌러 작업", s.x, s.y - 47);
    c.textAlign = "left";
  }
  if (s.done) {
    c.fillStyle = "#06121ddb";
    c.fillRect(350, 290, 500, 85);
    c.fillStyle = s.success ? "#7af0c3" : "#ff718e";
    c.textAlign = "center";
    c.font = 'bold 26px "Malgun Gothic"';
    c.fillText(s.success ? "임무 완료" : "임무 실패", 600, 342);
    c.textAlign = "left";
  }
};
