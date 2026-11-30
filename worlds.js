/* Battle worlds and fighter styles, with pickers for both.
 * Loaded last: wraps buildBG, drawSmoke, drawEmbers, newRound and startMatch. */
(function () {
"use strict";
var LOOKS = window.LOOKS = { kendo: "לוחם קנדו", ninja: "נינג'ה", samurai: "סמוראי", monk: "נזיר", soldier: "חייל" };
var FOES = ["ninja", "soldier", "monk", "samurai", "kendo"];
/* id, name, icon, color above the picture (camera tilt), color below it */
var LIST = [["city", "עיר בשקיעה", "🌆", "#1c0d18", "#050202"], ["sakura", "מקדש הפריחה", "🌸", "#5b3a6e", "#2a130f"],
  ["forest", "יער בלילה", "🌙", "#061428", "#04100d"], ["snow", "פסגות השלג", "❄️", "#5d7fae", "#b9c9da"],
  ["volcano", "הר הגעש", "🌋", "#120306", "#0a0303"], ["desert", "מדבר הפירמידות", "🏜️", "#2f6f9f", "#7a4a1c"]];
var WD = window.WORLD = { id: "city", choice: "auto" };
try { var saved = localStorage.getItem("ss_world"); if (saved === "auto" || find(saved)) WD.choice = saved; } catch (e) {}
function find(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i][0] === id) return LIST[i]; return null; }
var cityBG = window.buildBG, citySmoke = window.drawSmoke, cityEmbers = window.drawEmbers;

/* ---------- painting helpers (world units 720 x 360, ground at G) ---------- */
function grad(b, y0, y1, stops) { var g = b.createLinearGradient(0, y0, 0, y1); stops.forEach(function (s, i) { g.addColorStop(i / (stops.length - 1), s); }); return g; }
function fill(b, col, x, y, w, h) { b.fillStyle = col; b.fillRect(x, y, w, h); }
function shape(b, col, pts) { b.fillStyle = col; b.beginPath(); b.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) b.lineTo(pts[i][0], pts[i][1]); b.closePath(); b.fill(); }
function dot(b, col, x, y, r) { b.fillStyle = col; b.beginPath(); b.arc(x, y, r, 0, 7); b.fill(); }
function glow(b, x, y, r, rgb, a) { var g = b.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(" + rgb + "," + a + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)"); b.fillStyle = g; b.fillRect(x - r, y - r, r * 2, r * 2); }
function ridge(b, r, col, base, low, high, step) {
  b.fillStyle = col; b.beginPath(); b.moveTo(-20, G + 2); b.lineTo(-20, base - low);
  for (var x = -20; x < Wd + 20; x += step) b.quadraticCurveTo(x + step / 2, base - low - r() * (high - low), x + step, base - low - r() * (high - low) * .4);
  b.lineTo(Wd + 20, G + 2); b.closePath(); b.fill();
}
function pine(b, x, base, h, col, cap) {
  fill(b, col, x - 2, base - h * .2, 4, h * .2);
  for (var i = 0; i < 4; i++) {
    var y = base - h * .15 - i * h * .2, w = h * (.27 - i * .045), tip = y - h * .32;
    shape(b, col, [[x - w, y], [x, tip], [x + w, y]]);
    if (cap) shape(b, cap, [[x - w * .45, tip + h * .145], [x, tip], [x + w * .45, tip + h * .145], [x, tip + h * .11]]);
  }
}
function ground(b, r, top, bottom, edge, speck) {
  fill(b, grad(b, G, Ht, [top, bottom]), 0, G, Wd, Ht - G);
  fill(b, edge, 0, G, Wd, 2);
  for (var i = 0; i < 170; i++) { b.fillStyle = speck; b.beginPath(); b.ellipse(r() * Wd, G + 4 + r() * (Ht - G - 5), 1 + r() * 5, .6 + r() * 1.6, 0, 0, 7); b.fill(); }
}

var PAINT = {
  sakura: function (b, r) {
    fill(b, grad(b, 0, G, ["#5b3a6e", "#c46a86", "#f6a98e", "#ffe0b0"]), 0, 0, Wd, G + 1);
    glow(b, 390, 205, 200, "255,236,200", .9); dot(b, "#fff3da", 390, 205, 52);
    shape(b, "#9c6288", [[40, G], [205, 112], [232, 118], [250, 110], [430, G]]);
    shape(b, "#fbe6ee", [[170, 152], [205, 112], [232, 118], [250, 110], [292, 155], [262, 146], [240, 162], [215, 142], [195, 158]]);
    ridge(b, r, "#a9607a", G, 25, 70, 130);
    for (var t = 0; t < 4; t++) { var y = G - 40 - t * 42, w = 74 - t * 13; fill(b, "#5a2a44", 590 - w * .5, y - 26, w, 42);
      shape(b, "#42182f", [[590 - w - 8, y - 20], [590 - w * .55, y - 30], [590, y - 42], [590 + w * .55, y - 30], [590 + w + 8, y - 20], [590 + w * .6, y - 23], [590 - w * .6, y - 23]]); }
    fill(b, "#42182f", 588, G - 230, 4, 40);
    [[55, 1], [690, -1]].forEach(function (s) {
      var x = s[0], d = s[1]; b.strokeStyle = "#3a1a26"; b.lineCap = "round";
      b.lineWidth = 15; b.beginPath(); b.moveTo(x, G); b.quadraticCurveTo(x - d * 12, G - 80, x + d * 12, G - 140); b.stroke();
      for (var n = 0; n < 6; n++) { var ex = x + d * (r() * 120 - 20), ey = G - 125 - r() * 110; b.lineWidth = 4; b.beginPath(); b.moveTo(x + d * 6, G - 115); b.quadraticCurveTo(x + d * 30, ey + 30, ex, ey); b.stroke();
        for (var k = 0; k < 46; k++) dot(b, ["#e76f98", "#f7a8c2", "#ffd0dd"][k % 3], ex + (r() - .5) * 62, ey + (r() - .5) * 38, 1.5 + r() * 3.6); }
    });
    ground(b, r, "#7a4230", "#27100c", "#ffc9a0", "rgba(255,190,205,.35)");
    b.strokeStyle = "rgba(30,10,6,.5)"; b.lineWidth = 1.5; for (var px = -60; px < Wd + 60; px += 48) { b.beginPath(); b.moveTo(px, G + 2); b.lineTo(px + (px - 360) * .22, Ht); b.stroke(); }
  },
  forest: function (b, r) {
    fill(b, grad(b, 0, G, ["#061428", "#16445e", "#3d8480", "#a5d5b4"]), 0, 0, Wd, G + 1);
    for (var i = 0; i < 90; i++) dot(b, "rgba(235,250,255," + (.2 + r() * .7) + ")", r() * Wd, r() * 150, .5 + r() * 1.1);
    glow(b, 360, 150, 230, "214,250,225", .75); dot(b, "#f2fbe4", 360, 150, 56); dot(b, "rgba(150,190,165,.35)", 342, 135, 11); dot(b, "rgba(150,190,165,.3)", 380, 170, 15);
    for (var x = 0; x < Wd; x += 24) pine(b, x + r() * 12, G - 18, 55 + r() * 55 + Math.abs(x - 360) * .08, "#3a7478");
    glow(b, 360, G - 25, 300, "190,235,215", .5);
    for (x = -10; x < Wd + 20; x += 38) if (Math.abs(x - 360) > 105) pine(b, x + r() * 18, G - 6, 80 + r() * 70 + Math.abs(x - 360) * .2, "#1a464a");
    [8, 66, 118, 612, 668, 718].forEach(function (px) { pine(b, px, G + 3, 190 + r() * 80, "#08262a"); });
    ground(b, r, "#1d4034", "#030d0a", "#9fd8b0", "rgba(120,200,140,.2)");
    b.strokeStyle = "#0a2a20"; b.lineWidth = 1.6; for (i = 0; i < 160; i++) { var gx = r() * Wd; b.beginPath(); b.moveTo(gx, G + 3); b.lineTo(gx + (r() - .5) * 7, G - 3 - r() * 8); b.stroke(); }
  },
  snow: function (b, r) {
    fill(b, grad(b, 0, G, ["#5d7fae", "#9fc0dd", "#dcecf5", "#fff2e4"]), 0, 0, Wd, G + 1);
    glow(b, 360, 190, 220, "255,245,230", .9); dot(b, "#fffaf0", 360, 190, 34);
    [[110, 90, 210, "#86a4c6"], [560, 70, 240, "#7c9bbf"], [330, 165, 190, "#a2bcd6"]].forEach(function (m) {
      var x = m[0], y = m[1], w = m[2];
      shape(b, m[3], [[x - w, G], [x, y], [x + w, G]]);
      shape(b, "#f7fbff", [[x - w * .3, y + (G - y) * .3], [x, y], [x + w * .3, y + (G - y) * .3], [x + w * .17, y + (G - y) * .25], [x + w * .06, y + (G - y) * .34], [x - w * .08, y + (G - y) * .24], [x - w * .18, y + (G - y) * .34]]);
    });
    ridge(b, r, "#c3d6e8", G, 14, 46, 110);
    [18, 62, 104, 150, 585, 636, 676, 714].forEach(function (px) { pine(b, px, G + 2, 70 + r() * 85, "#32506a", "#f2f8ff"); });
    ground(b, r, "#f4f9ff", "#9fb4ca", "#ffffff", "rgba(120,150,185,.28)");
  },
  volcano: function (b, r) {
    fill(b, grad(b, 0, G, ["#120306", "#40090c", "#9a2410", "#f2701f"]), 0, 0, Wd, G + 1);
    glow(b, 360, 220, 270, "255,170,60", .8);
    for (var i = 0; i < 22; i++) glow(b, 250 + r() * 230 + i * 6, 95 - r() * 90, 28 + r() * 50, "20,6,8", .7);
    glow(b, 345, 112, 90, "255,190,70", .9);
    shape(b, "#6e1d14", [[70, G], [300, 112], [322, 124], [345, 108], [368, 122], [392, 110], [650, G]]);
    b.strokeStyle = "#ffa22e"; b.lineCap = "round";
    [[330, 120, 292, 190, 305, 262], [356, 118, 396, 175, 384, 250], [378, 118, 430, 170, 470, 232]].forEach(function (l) { b.lineWidth = 4; b.beginPath(); b.moveTo(l[0], l[1]); b.quadraticCurveTo(l[2], l[3], l[4], l[5]); b.stroke(); });
    glow(b, 360, 262, 250, "255,176,70", .75);
    ridge(b, r, "#4a120e", G, 6, 30, 74);
    [[-20, 150], [590, 170]].forEach(function (s) { shape(b, "#150406", [[s[0], G], [s[0] + s[1] * .18, G - 90 - r() * 60], [s[0] + s[1] * .4, G - 60], [s[0] + s[1] * .62, G - 130 - r() * 60], [s[0] + s[1], G]]); });
    fill(b, grad(b, G - 14, G, ["#ffd24a", "#e2470e"]), 0, G - 8, Wd, 8);
    ground(b, r, "#2e1210", "#080202", "#ff8a2a", "rgba(255,110,30,.16)");
    b.strokeStyle = "rgba(255,130,30,.65)"; b.lineWidth = 1.4;
    for (i = 0; i < 16; i++) { var x = r() * Wd, y = G + 8 + r() * 38; b.beginPath(); b.moveTo(x, y); b.lineTo(x + 10 + r() * 16, y + (r() - .5) * 9); b.lineTo(x + 30 + r() * 22, y + (r() - .5) * 9); b.stroke(); }
  },
  desert: function (b, r) {
    fill(b, grad(b, 0, G, ["#2f6f9f", "#86b9c2", "#f6dc9c", "#ffbe66"]), 0, 0, Wd, G + 1);
    glow(b, 345, 185, 210, "255,240,190", .95); dot(b, "#fff6cf", 345, 185, 44);
    [[150, 108, 150], [560, 140, 125], [470, 205, 80]].forEach(function (p) {
      var x = p[0], y = p[1], w = p[2];
      shape(b, "#d69a4c", [[x - w, G], [x, y], [x + w * .25, G]]); shape(b, "#9c6229", [[x, y], [x + w, G], [x + w * .25, G]]);
      b.strokeStyle = "rgba(90,50,15,.25)"; b.lineWidth = 1; for (var yy = y + 18; yy < G; yy += 14) { var q = (yy - y) / (G - y); b.beginPath(); b.moveTo(x - w * q, yy); b.lineTo(x + w * q, yy); b.stroke(); }
    });
    ridge(b, r, "#e0a455", G, 12, 44, 190); ridge(b, r, "#bd7c34", G, 2, 24, 140);
    [[40, 92], [682, 118], [640, 58]].forEach(function (k) {
      var x = k[0], h = k[1]; b.strokeStyle = "#38501f"; b.lineCap = "round"; b.lineWidth = 13; b.beginPath(); b.moveTo(x, G); b.lineTo(x, G - h); b.stroke();
      b.lineWidth = 8; b.beginPath(); b.moveTo(x, G - h * .45); b.lineTo(x - 19, G - h * .48); b.lineTo(x - 19, G - h * .74); b.moveTo(x, G - h * .6); b.lineTo(x + 18, G - h * .62); b.lineTo(x + 18, G - h * .86); b.stroke();
    });
    ground(b, r, "#dc9c4c", "#6f4118", "#ffe3a8", "rgba(110,60,20,.28)");
  }
};
window.buildBG = function () {
  if (WD.id === "city") return cityBG();
  var b = bg.getContext("2d");
  b.setTransform(SC, 0, 0, SC, 0, 0);
  PAINT[WD.id](b, rng(31));
};
WD.set = function (id) {
  var w = find(id);
  if (!w || id === WD.id) return;
  WD.id = id; SKYTOP = w[3]; SKYBOT = w[4]; bits.length = 0; buildBG();
};

/* ---------- moving air: soft clouds behind the fighters, particles in front ---------- */
var AIR = { sakura: "255,214,224", forest: "190,240,215", snow: "255,255,255", volcano: "30,8,8", desert: "255,226,170" };
window.drawSmoke = function () {
  if (WD.id === "city") return citySmoke();
  var rgb = AIR[WD.id], high = WD.id === "volcano";
  for (var i = 0; i < 5; i++) {
    var x = ((tm * (7 + i * 3) + i * 190) % 1000) - 140, y = high ? 40 + i * 24 : G - 30 + i * 7;
    c.save(); c.translate(x, y); c.scale(1, .2);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, 150); g.addColorStop(0, "rgba(" + rgb + "," + (high ? .55 : .2) + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)");
    c.fillStyle = g; c.fillRect(-150, -150, 300, 300); c.restore();
  }
};
var bits = [];
window.drawEmbers = function (dt) {
  if (WD.id === "city") return cityEmbers(dt);
  var id = WD.id;
  while (bits.length < (id === "snow" ? 90 : id === "forest" ? 26 : 42)) bits.push({ x: Math.random() * Wd, y: Math.random() * Ht, s: .6 + Math.random() * 1.8, v: 10 + Math.random() * 28, d: Math.random() * 6.3 });
  bits.forEach(function (p) {
    if (id === "forest") { p.x += Math.sin(tm * .7 + p.d) * 16 * dt; p.y += Math.cos(tm * .9 + p.d * 2) * 12 * dt; var a = .5 + .5 * Math.sin(tm * 2.4 + p.d * 3); c.fillStyle = "rgba(220,255,120," + a * .25 + ")"; c.beginPath(); c.arc(p.x, p.y, p.s * 4, 0, 7); c.fill(); c.fillStyle = "rgba(244,255,180," + a + ")"; c.fillRect(p.x - 1, p.y - 1, 2, 2); }
    else if (id === "desert") { p.x += (60 + p.v * 5) * dt; p.y += Math.sin(tm * 2 + p.d) * 6 * dt; c.fillStyle = "rgba(255,230,180,.55)"; c.fillRect(p.x, 190 + (p.y % 170), 3 + p.s * 4, 1); }
    else if (id === "volcano") { p.y -= p.v * 1.4 * dt; p.x += Math.sin(tm + p.d) * 12 * dt; c.fillStyle = "rgba(255," + (110 + (p.s * 60 | 0)) + ",40," + (.5 + .4 * Math.sin(tm * 5 + p.d)) + ")"; c.fillRect(p.x, p.y, p.s + .5, p.s + .5); }
    else { var petal = id === "sakura"; p.y += p.v * (petal ? .9 : 1.3) * dt; p.x += (Math.sin(tm * 1.3 + p.d) * 18 - (petal ? 16 : 6)) * dt;
      if (petal) { c.fillStyle = "rgba(255,170,198,.9)"; c.beginPath(); c.ellipse(p.x, p.y, p.s * 2.2, p.s, tm * 2 + p.d, 0, 7); c.fill(); }
      else { c.fillStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.arc(p.x, p.y, p.s, 0, 7); c.fill(); } }
    if (p.y > Ht) p.y = -4; if (p.y < -6) p.y = Ht; if (p.x > Wd + 8) p.x = -6; if (p.x < -8) p.x = Wd + 6;
  });
};

/* ---------- pickers ---------- */
var css = document.createElement("style");
css.textContent = ".picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%;max-width:600px;flex-shrink:0}" +
  "#ov .picks button{min-width:0;padding:4px;background:#4a4036;color:#efe6d4;font-size:.85rem}" +
  "#ov .picks button.on{outline:3px solid #ffd54a;background:#6a5030}" +
  ".picks canvas{aspect-ratio:auto;height:auto;border-radius:8px;display:block;width:100%}" +
  "@media (orientation:landscape) and (max-height:560px){.picks{max-width:520px;gap:5px}.picks.worlds{max-width:430px}#ov .picks+button{padding:5px 10px}.picks.looks{grid-template-columns:repeat(5,minmax(0,1fr))}#ov .picks button{padding:2px;font-size:.72rem}}";
document.head.appendChild(css);

function worldThumb(cv, id) {
  var keepBg = bg, keepScale = SC, keepId = WD.id;
  cv.width = 240; cv.height = 120; bg = cv; SC = cv.width / Wd; WD.id = id;
  try { buildBG(); } finally { bg = keepBg; SC = keepScale; WD.id = keepId; }
}
function portrait(cv, look) {
  var keep = c;
  cv.width = 150; cv.height = 210; c = cv.getContext("2d");
  try {
    var g = c.createLinearGradient(0, 0, 0, 210); g.addColorStop(0, "#c9702c"); g.addColorStop(1, "#ffd68a"); c.fillStyle = g; c.fillRect(0, 0, 150, 210);
    c.translate(0, 200 - G);
    var f = F(72, 1, PAL.olive, ""); f.look = look; poseStep(f, 1); drawShadow(f, 0);
  } finally { c = keep; }
}
function picker(heading, kind, items, current, paintItem, choose) {
  ov("<b>" + heading + "</b>");
  var grid = document.createElement("div"); grid.className = "picks " + kind;
  items.forEach(function (it) {
    var b = document.createElement("button"), cv = document.createElement("canvas"), label = document.createElement("div");
    if (it[0] === current) b.className = "on";
    paintItem(cv, it[0]); label.textContent = it[1]; b.appendChild(cv); b.appendChild(label);
    b.onclick = function () { choose(it[0]); }; grid.appendChild(b);
  });
  $("ov").appendChild(grid);
}
window.pickWorld = function (done) {
  function choose(id) { WD.choice = id; try { localStorage.setItem("ss_world", id); } catch (e) {} if (id !== "auto") WD.set(id); done(); }
  picker("🌍 בחרו עולם", "worlds", LIST.map(function (w) { return [w[0], w[2] + " " + w[1]]; }), WD.choice, worldThumb, choose);
  btn("🎲 עולם אחר בכל סיבוב" + (WD.choice === "auto" ? " ✔" : ""), function () { choose("auto"); }, "sm");
  btn("↩ חזרה", title, "sm");
};
window.pickFighter = function (done) {
  picker("🎭 בחרו דמות לחימה", "looks", Object.keys(LOOKS).map(function (k) { return [k, LOOKS[k]]; }), S.fighter, portrait,
    function (k) { S.fighter = k; save(); done(); });
  btn("↩ חזרה", title, "sm");
};
window.worldName = function () { var w = find(WD.choice); return w ? w[1] : "מתחלף"; };

/* ---------- put the choices into each fight ---------- */
var baseRound = window.newRound;
window.newRound = function () {
  var turn = mode === 1 ? lvl : M.rd;
  WD.set(WD.choice === "auto" ? LIST[turn % LIST.length][0] : WD.choice);
  baseRound();
  var mine = LOOKS[S.fighter] ? S.fighter : "kendo", foe;
  if (mode === 1) foe = FOES[lvl % FOES.length];
  else if (window.NET && NET.on && LOOKS[NET.guestLook]) foe = NET.guestLook;
  else foe = mine === "ninja" ? "samurai" : "ninja";
  fs[0].look = mine; fs[1].look = foe;
  var line = document.createElement("div"); line.className = "help";
  line.textContent = find(WD.id)[2] + " " + find(WD.id)[1] + " · " + LOOKS[mine] + " נגד " + LOOKS[foe];
  $("ov").insertBefore(line, $("ov").children[2] || null);
};
var baseStart = window.startMatch;
window.startMatch = function (m) {
  if (window.NET && NET.on) return baseStart(m);
  window.pickWorld(function () { baseStart(m); });
};
})();
