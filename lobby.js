/* Home screen: a training hall with a punching bag, a joystick and two round attack buttons.
 * Training needs no questions. Fights start from the menu button.
 * On touch screens the same joystick and buttons are used in fights, and a side button leads back to the hall.
 * Loaded after the main script and net.js; wraps title, ov and render. */
(function () {
"use strict";
var L = window.LOBBY = { on: false, running: false, f: null, bag: { x: 400, a: 0, w: 0 }, dust: [], hits: 0, note: "", noteT: 0,
  vw: 640, s: 1, oy: 0, placed: false, stick: { l: 0, r: 0, u: 0, d: 0 }, keys: { l: 0, r: 0, u: 0, d: 0 } };
var menu = window.title, baseOv = window.ov, baseRender = window.render;

/* ---------- page elements ---------- */
var css = document.createElement("style");
css.textContent = [
  "#lobby{position:fixed;inset:0;z-index:9;background:#24110a;direction:ltr;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}",
  "#lobby[hidden]{display:none}",
  "#lobby canvas{position:absolute;left:0;top:0;width:100%;height:100%;aspect-ratio:auto;border-radius:0}",
  "#lbar{position:absolute;left:0;right:0;top:0;display:flex;justify-content:center;align-items:center;gap:18px;padding:calc(env(safe-area-inset-top,0px) + 5px) 8px 5px;background:linear-gradient(#2b130a,#43200f);border-bottom:2px solid #6d3a17;color:#fff3d8;font:700 15px Georgia,serif}",
  "#lbar span{display:flex;align-items:center;gap:6px;white-space:nowrap}",
  "#lbar .meter{width:64px;height:7px;border-radius:4px;background:#1b0b05;overflow:hidden}",
  "#lbar .meter i{display:block;height:100%;background:linear-gradient(90deg,#ffe9a8,#ff8a1e)}",
  "#lobby button{font:inherit;border:0;cursor:pointer;padding:0;touch-action:none}",
  "#lbar button{flex:none;width:30px;height:30px;border-radius:50%;background:#5a3019;color:#fff3d8;font-size:15px}",
  "#lbar #lshop{background:radial-gradient(circle at 35% 30%,#d7ff9a,#4f9e1d);color:#17330a;font:700 22px/1 sans-serif}",
  "@media (max-width:480px){#lbar{gap:9px;font-size:13px}#lbar .meter{width:34px}}",
  "#lmenu{position:absolute;left:calc(env(safe-area-inset-left,0px) + 26px);top:calc(env(safe-area-inset-top,0px) + 50px);min-width:128px;height:42px;border-radius:3px;background:linear-gradient(#fff0cb,#d9b27c 55%,#a97c4d);color:#2a1408;font:700 21px Georgia,serif!important;box-shadow:0 3px 8px rgba(0,0,0,.45)}",
  "#lmenu::before,#lmenu::after{content:'';position:absolute;top:-4px;bottom:-4px;width:16px;border-radius:5px;background:linear-gradient(90deg,#1c0c05,#6b3b1e,#1c0c05)}",
  "#lmenu::before{left:-14px}#lmenu::after{right:-14px}",
  "#ljoy{position:absolute;left:calc(env(safe-area-inset-left,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:min(160px,42vh);height:min(160px,42vh);border-radius:50%;border:3px solid #120804;background:rgba(70,92,90,.5);touch-action:none}",
  "#ljoy b{position:absolute;left:50%;top:50%;color:#1d2b2a;font:700 13px sans-serif;pointer-events:none}",
  "#lknob{position:absolute;left:50%;top:50%;width:46%;height:46%;margin:-23% 0 0 -23%;border-radius:50%;border:3px solid #2c1608;background:radial-gradient(circle at 40% 35%,#d69a5c,#8a4a22 60%,#5a2c12);box-shadow:0 4px 10px rgba(0,0,0,.5);pointer-events:none}",
  ".lround{position:absolute;width:min(82px,23vh);height:min(82px,23vh);border-radius:50%;border:3px solid #120804!important;background:rgba(92,112,108,.6)}",
  ".lround span{display:block;font-size:min(40px,11vh);line-height:1;filter:brightness(0) opacity(.72);pointer-events:none}",
  ".lround:active{background:rgba(255,196,110,.75)}",
  /* the kick button stays above the hosting badge in the bottom right corner */
  "#lkick{right:calc(env(safe-area-inset-right,0px) + 108px);bottom:calc(env(safe-area-inset-bottom,0px) + 72px)}",
  "#lpunch{right:calc(env(safe-area-inset-right,0px) + 20px);bottom:calc(env(safe-area-inset-bottom,0px) + 72px + min(70px,19vh))}"
].join("\n");
document.head.appendChild(css);

var box = document.createElement("div");
box.id = "lobby"; box.hidden = true;
box.innerHTML = "<canvas></canvas>" +
  "<div id='lbar'><span>⭐ <em id='llevel' style='font-style:normal'></em><span class='meter'><i id='lmeter'></i></span></span><span>🪙 <em id='lcoins' style='font-style:normal'></em></span><span id='lweapon'></span>" +
  "<button id='lshop' aria-label='חנות'>+</button><button id='lsnd' aria-label='צליל'></button><button id='lfull' aria-label='מסך מלא'>⛶</button></div>" +
  "<button id='lmenu'>תפריט</button>" +
  "<div id='ljoy' aria-label='ג׳ויסטיק'><div id='lknob'></div></div>" +
  "<button class='lround' id='lpunch' aria-label='אגרוף'><span>👊</span></button><button class='lround' id='lkick' aria-label='בעיטה'><span>🦶</span></button>";
document.body.appendChild(box);
var cvs = box.querySelector("canvas"), ctx = cvs.getContext("2d"), back = document.createElement("canvas");
var joy = $("ljoy"), knob = $("lknob");
[[0, "▲"], [45, "▲"], [90, "▲"], [135, "▲"], [180, "▲"], [225, "▲"], [270, "▲"], [315, "▲"]].forEach(function (a) {
  var b = document.createElement("b"); b.textContent = a[1];
  var r = a[0] * Math.PI / 180;
  b.style.transform = "translate(-50%,-50%)";
  b.style.left = (50 + Math.sin(r) * 38) + "%"; b.style.top = (50 - Math.cos(r) * 38) + "%";
  b.style.transform += " rotate(" + a[0] + "deg)";
  joy.appendChild(b);
});

/* ---------- the painted hall ---------- */
function paintHall() {
  back.width = cvs.width; back.height = cvs.height;
  var b = back.getContext("2d"), w = L.vw, top = -L.oy - 2, bottom = cvs.height / (L.dpr * L.s) - L.oy + 2, r = rng(23), x, y, i, g;
  b.setTransform(L.dpr * L.s, 0, 0, L.dpr * L.s, 0, L.dpr * L.s * L.oy);
  function rect(px, py, pw, ph, col) { b.fillStyle = col; b.fillRect(px, py, pw, ph); }
  function ramp(y0, y1, stops) { var q = b.createLinearGradient(0, y0, 0, y1); stops.forEach(function (s, n) { q.addColorStop(n / (stops.length - 1), s); }); return q; }
  rect(0, top, w, G - top, ramp(top, G, ["#4a1c0b", "#a9461a", "#f1a540", "#ffd983", "#f2a649"]));
  /* upper lattice */
  for (x = 4; x < w; x += 15) rect(x, 52, 3, 70, "rgba(130,42,12,.62)");
  [46, 120, 164].forEach(function (by) { rect(0, by, w, 7, "#8a3214"); rect(0, by + 7, w, 2, "rgba(40,12,4,.45)"); });
  for (x = 0; x <= w; x += 118) rect(x, top, 7, G - top, "rgba(112,38,12,.7)");
  /* sliding paper screens */
  for (x = 0; x < w; x += 104) {
    rect(x + 3, 176, 98, G - 176, ramp(176, G, ["#e8a23c", "#ffd478", "#d9822c"]));
    b.strokeStyle = "rgba(125,50,14,.72)"; b.lineWidth = 1.6; b.beginPath();
    for (i = 1; i < 4; i++) { b.moveTo(x + 3 + i * 24.5, 176); b.lineTo(x + 3 + i * 24.5, G); }
    for (y = 194; y < G; y += 19) { b.moveTo(x + 3, y); b.lineTo(x + 101, y); }
    b.stroke(); b.lineWidth = 4; b.strokeStyle = "#7b3010"; b.strokeRect(x + 3, 176, 98, G - 176);
  }
  /* the open doorway with a view */
  var dx = L.bag.x - w * .13, dw = Math.min(300, w * .34), dy = 178;
  b.save(); b.beginPath(); b.rect(dx, dy, dw, G - dy); b.clip();
  rect(dx, dy, dw, G - dy, ramp(dy, G, ["#fffdf6", "#ffe9e4", "#f7c3c9"]));
  b.fillStyle = "rgba(255,206,150,.85)"; b.beginPath(); b.arc(dx + dw * .76, dy + 34, 17, 0, 7); b.fill();
  [["#f3bcc6", 62, 38], ["#e597a7", 92, 28], ["#cf778d", 114, 17]].forEach(function (m) {
    b.fillStyle = m[0]; b.beginPath(); b.moveTo(dx, G); b.lineTo(dx, dy + m[1]);
    for (i = 0; i <= 6; i++) b.quadraticCurveTo(dx + dw * (i + .5) / 7, dy + m[1] - m[2] * (r() - .1), dx + dw * (i + 1) / 7, dy + m[1] + (r() - .5) * 14);
    b.lineTo(dx + dw, G); b.fill();
  });
  function blossom(px, py, dir) {
    b.strokeStyle = "#8d4452"; b.lineCap = "round";
    var tips = [];
    for (var n = 0; n < 5; n++) {
      var ex = px + dir * (18 + r() * 66), ey = py - 26 + n * 16 + r() * 12;
      b.lineWidth = 3.4 - n * .4; b.beginPath(); b.moveTo(px, py + 22); b.quadraticCurveTo(px + dir * 26, py + n * 6, ex, ey); b.stroke(); tips.push([ex, ey]);
    }
    tips.forEach(function (t) { for (var k = 0; k < 16; k++) { b.fillStyle = r() < .5 ? "#e76f98" : "#f7a8c2"; b.beginPath(); b.arc(t[0] + (r() - .5) * 26, t[1] + (r() - .5) * 18, 1.4 + r() * 2.2, 0, 7); b.fill(); } });
  }
  blossom(dx - 4, dy + 26, 1); blossom(dx + dw + 4, dy + 58, -1);
  b.restore();
  b.lineWidth = 7; b.strokeStyle = "#6f2a0d"; b.strokeRect(dx, dy, dw, G - dy);
  /* paper lanterns */
  [w * .26, w * .9].forEach(function (lx) {
    b.strokeStyle = "#3a1608"; b.lineWidth = 2; b.beginPath(); b.moveTo(lx, top); b.lineTo(lx, 70); b.stroke();
    g = b.createRadialGradient(lx, 90, 2, lx, 90, 46); g.addColorStop(0, "rgba(255,244,190,.75)"); g.addColorStop(1, "rgba(255,200,90,0)"); b.fillStyle = g; b.fillRect(lx - 46, 44, 92, 92);
    b.fillStyle = "#c9451c"; b.beginPath(); b.ellipse(lx, 90, 17, 22, 0, 0, 7); b.fill();
    rect(lx - 9, 66, 18, 5, "#3a1608"); rect(lx - 9, 109, 18, 5, "#3a1608");
  });
  /* beam that holds the bag */
  rect(L.bag.x - 105, 48, 210, 15, "#2a1208"); rect(L.bag.x - 112, 44, 12, 24, "#2a1208"); rect(L.bag.x + 100, 44, 12, 24, "#2a1208");
  /* a wooden rack by the wall */
  var sx = Math.max(24, w * .13); rect(sx, G - 46, 5, 46, "#4a1d0a"); rect(sx + 44, G - 46, 5, 46, "#4a1d0a"); rect(sx - 4, G - 48, 57, 6, "#4a1d0a"); rect(sx - 2, G - 28, 53, 4, "#4a1d0a");
  /* floor */
  rect(0, G, w, bottom - G, ramp(G, G + 60, ["#3a1a0c", "#1b0a04"]));
  g = b.createRadialGradient(dx + dw / 2, G, 5, dx + dw / 2, G, dw * .75); g.addColorStop(0, "rgba(255,200,130,.5)"); g.addColorStop(1, "rgba(255,200,130,0)");
  b.save(); b.translate(0, G); b.scale(1, .16); b.translate(0, -G); b.fillStyle = g; b.fillRect(dx - dw / 2, G, dw * 2, dw); b.restore();
  rect(0, G, w, 2.5, "rgba(255,190,110,.4)");
}
function resize() {
  var W = box.clientWidth || innerWidth, H = box.clientHeight || innerHeight, portrait = H > W;
  L.dpr = Math.min(window.devicePixelRatio || 1, 2);
  cvs.width = Math.round(W * L.dpr); cvs.height = Math.round(H * L.dpr);
  L.s = Math.min(H / 360, W / (portrait ? 480 : 600));
  var old = L.vw; L.vw = W / L.s;
  L.oy = Math.max(0, (H - (portrait ? Math.min(230, H * .3) : 0)) / L.s - 360);
  L.bag.x = L.vw * .64;
  if (!L.placed) { L.placed = true; L.f.x = L.vw * .36; } else L.f.x = L.f.x / old * L.vw;
  L.f.x = Math.min(L.f.x, L.bag.x - 60);
  paintHall();
}

/* ---------- training ---------- */
function down(k) { return L.stick[k] || L.keys[k]; }
function attack(kind) {
  var f = L.f;
  if (f.act || f.cd > 0) return;
  var type = f.y > 0 ? (kind === "kick" ? "air" : "airp") : down("d") ? (kind === "kick" ? "sweep" : "lowp") : kind;
  if (f.chain >= 2 && !/^air/.test(type)) { f.chain = 0; type = /punch|upper|lowp/.test(type) ? "dpunch" : "dkick"; }
  f.flip = 0; f.pressT = tm;
  f.ad = defFor(f, type); f.act = type; f.t = 0; f.did = false; f.did2 = false; f.cd = f.ad.d * .8;
  if (MOVE[type]) { L.note = MOVE[type]; L.noteT = 1.4; }
  sfx("swing");
}
function jumpNow() {
  var f = L.f, up = { kick: "spin", punch: "upper" };
  /* up right after an attack button turns it into the spinning kick or the uppercut */
  if (f.act && up[f.act] && tm - f.pressT < COMBO) { f.act = up[f.act]; f.ad = defFor(f, f.act); return; }
  /* a second press in the air is the flying spinning kick */
  if (f.y > 2 && !f.act && tm - f.jt > .12) { f.flip = 0; f.ad = defFor(f, "aspin"); f.act = "aspin"; f.t = 0; f.did = false; f.did2 = false; L.note = MOVE.aspin; L.noteT = 1.4; sfx("swing"); return; }
  if (f.act || f.y > 0) return;
  f.vy = 560; f.y = .01; f.jt = tm; f.flip = 0; sfx("jump");
}
function hitBag() {
  var f = L.f, b = L.bag, dist = Math.abs(b.x - f.x);
  if (dist > f.ad.rng + 6 || (b.x - f.x) * f.face < 0) { f.chain = 0; return; }
  var kick = /kick|spin|sweep|knee|air$/.test(f.act);
  b.w += f.face * (kick ? 1.5 : .9) * (f.act === "spin" || f.act === "dkick" ? 1.5 : 1);
  if (!f.did2 && !/^d(punch|kick)$/.test(f.act)) f.chain++;
  L.hits++;
  for (var i = 0; i < 12; i++) L.dust.push({ x: b.x - f.face * 20, y: f.act === "sweep" ? 280 : kick ? 215 : 190, vx: -f.face * Math.random() * 150, vy: (Math.random() - .65) * 170, l: .3 + Math.random() * .3 });
  sfx(kick ? "kick" : "punch");
}
function step(dt) {
  var f = L.f, b = L.bag;
  f.cd -= dt;
  f.face = b.x >= f.x ? 1 : -1;
  var side = (down("r") ? 1 : 0) - (down("l") ? 1 : 0), low = !!(down("d") && side && !down("u"));
  if (low && !f.wasLow && !f.act && f.y <= 0 && f.cd <= 0) { f.ad = defFor(f, "roll"); f.act = "roll"; f.t = 0; f.did = true; f.rdir = side; f.cd = f.ad.cd; L.note = MOVE.roll; L.noteT = .8; sfx("jump"); }
  f.wasLow = low;
  if (side && f.y > 0 && !f.flip && !f.act && tm - f.jt < .2) { f.flip = side; f.flipT = 0; }
  f.vx = f.act ? 0 : side * 160;
  if (f.flip && f.y > 0) f.vx = f.flip * 200;
  f.blk = !!down("d") && !f.act && f.y <= 0;
  f.ph += Math.abs(f.vx) * dt * .06;
  if (f.act) {
    f.t += dt;
    if (!f.did && f.t >= f.ad.at) { f.did = true; hitBag(); }
    if (f.act && f.ad.at2 && !f.did2 && f.t >= f.ad.at2) { f.did2 = true; hitBag(); }
    if (f.t >= f.ad.d) f.act = null;
  }
  if (f.act === "aspin" && f.t < f.ad.at && f.y > 2) f.vy = Math.max(f.vy, 20);
  if (f.y > 0 || f.vy > 0) { f.y += f.vy * dt; f.vy -= 1300 * dt; if (f.y <= 0) { f.y = 0; f.vy = 0; } }
  if (f.flip) { f.flipT += dt; if (f.y <= 0 || f.act) f.flip = 0; }
  if (f.act === "roll") f.x += f.rdir * 290 * dt;
  f.x = Math.max(45, Math.min(b.x - 52, f.x + f.vx * dt));
  b.w += (-16 * b.a - 1.5 * b.w) * dt; b.a += b.w * dt;
  L.noteT -= dt;
}
function drawBag() {
  var b = L.bag;
  c.save(); c.translate(b.x, 62); c.rotate(-b.a * .55);
  c.strokeStyle = "#1c0c05"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 62); c.stroke();
  c.lineWidth = 2.5; c.beginPath(); c.moveTo(-15, 94); c.lineTo(0, 58); c.lineTo(15, 94); c.stroke();
  c.fillStyle = "#28120a"; capsule([0, 108], [0, 205], 42, 42);
  c.fillStyle = "rgba(255,180,100,.18)"; capsule([-10, 112], [-10, 200], 7, 7);
  c.fillStyle = "#4d2413"; c.fillRect(-20.5, 122, 41, 6); c.fillRect(-20.5, 186, 41, 6);
  c.restore();
}
function frame(now) {
  if (!L.on) { L.running = false; return; }
  var dt = Math.min(.05, Math.max(0, (now - L.last) / 1000)); L.last = now;
  step(dt);
  var keep = c;
  c = ctx;
  try {
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(back, 0, 0);
    c.setTransform(L.dpr * L.s, 0, 0, L.dpr * L.s, 0, L.dpr * L.s * L.oy);
    drawBag();
    poseStep(L.f, dt); drawShadow(L.f, dt);
    L.dust = L.dust.filter(function (p) { return p.l > 0; });
    L.dust.forEach(function (p) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt; c.globalAlpha = Math.max(0, Math.min(1, p.l * 3)); c.fillStyle = "#fff0c0"; c.fillRect(p.x, p.y, 3, 3); });
    c.globalAlpha = 1;
    if (L.noteT > 0) { c.globalAlpha = Math.min(1, L.noteT); c.font = "bold 17px sans-serif"; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#2a1006"; c.strokeText(L.note, L.f.x, G - 215); c.fillStyle = "#ffe27a"; c.fillText(L.note, L.f.x, G - 215); c.globalAlpha = 1; }
  } finally { c = keep; }
  requestAnimationFrame(frame);
}

/* ---------- show / hide ---------- */
function refresh() {
  var level = 1 + S.hpL + S.dmgL + S.armL + S.spL + S.own.knife + S.own.rifle;
  $("llevel").textContent = level; $("lmeter").style.width = Math.round((level - 1) / 20 * 100) + "%";
  $("lcoins").textContent = S.coins;
  $("lweapon").textContent = S.eq === "knife" ? "🔪 סכין" : S.eq === "rifle" ? "🔫 רובה" : "👊 ללא נשק";
  $("lsnd").textContent = S.snd ? "🔊" : "🔇";
}
function release() { L.stick = { l: 0, r: 0, u: 0, d: 0 }; L.keys = { l: 0, r: 0, u: 0, d: 0 }; knob.style.transform = ""; }
function show() {
  $("ov").hidden = true; paused = true;
  box.hidden = false; L.on = true; release();
  L.f = L.f || F(0, 1, PAL.olive, "YOU");
  L.f.weapon = S.eq === "fists" ? null : S.eq; L.f.look = S.fighter; L.f.act = null;
  refresh(); resize();
  if (!L.running) { L.running = true; L.last = performance.now(); requestAnimationFrame(frame); }
  sync();
}
function leave() { L.on = false; box.hidden = true; release(); }
var pad = null, exitBtn = null;

window.ov = function (html) { leave(); baseOv(html); sync(); };
window.render = function (dt) { sync(); if (!L.on) baseRender(dt); };
window.title = function () { L.match = false; menu(); show(); };
var baseStart = window.startMatch;
window.startMatch = function (m) { L.match = true; L.matchOnline = !!(window.NET && NET.on); baseStart(m); };

/* ---------- controls ---------- */
function press(el, fn) { el.addEventListener("pointerdown", function (e) { e.preventDefault(); fn(); }); }
press($("lpunch"), function () { attack("punch"); });
press($("lkick"), function () { attack("kick"); });
$("lmenu").onclick = function () {
  menu();
  var first = $("ov").querySelector("button"), home = btn("↩ חזרה לאולם", show, "sm");
  $("ov").insertBefore(home, first);
};
$("lshop").onclick = function () { shop(window.title); };
$("lsnd").onclick = function () { $("tsnd").onclick.call($("tsnd")); refresh(); this.blur(); };
$("lfull").onclick = function () { $("tfull").onclick.call($("tfull")); this.blur(); };
if ($("tfull").hidden) $("lfull").hidden = true;

function bindStick(el, dot, change) {
  var pointer = null, wasUp = 0;
  function move(e) {
    var r = el.getBoundingClientRect(), half = r.width / 2, dx = (e.clientX - r.left - half) / half, dy = (e.clientY - r.top - half) / half;
    var len = Math.sqrt(dx * dx + dy * dy); if (len > 1) { dx /= len; dy /= len; }
    var stick = { l: dx < -.32 ? 1 : 0, r: dx > .32 ? 1 : 0, u: dy < -.45 ? 1 : 0, d: dy > .45 ? 1 : 0 }, jumped = stick.u && !wasUp;
    wasUp = stick.u;
    dot.style.transform = "translate(" + (dx * r.width * .27) + "px," + (dy * r.width * .27) + "px)";
    change(stick, jumped);
  }
  function end(e) { if (e.pointerId !== pointer) return; pointer = null; wasUp = 0; dot.style.transform = ""; change({ l: 0, r: 0, u: 0, d: 0 }, false); }
  el.addEventListener("pointerdown", function (e) { e.preventDefault(); pointer = e.pointerId; wasUp = 0; try { el.setPointerCapture(pointer); } catch (x) {} move(e); });
  el.addEventListener("pointermove", function (e) { if (e.pointerId === pointer) move(e); });
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}
bindStick(joy, knob, function (stick, jumped) { L.stick = stick; if (jumped) jumpNow(); });

var DIR = { arrowleft: "l", a: "l", arrowright: "r", d: "r", arrowup: "u", w: "u", space: "u", arrowdown: "d", s: "d" };
addEventListener("keydown", function (e) {
  if (!L.on || window.INTRO || e.ctrlKey || e.metaKey || e.altKey) return;
  var k = keyName(e), dir = DIR[k];
  if (!dir && !/^(z|f|j|x|g|enter|escape)$/.test(k)) return;
  if ((k === "enter") && document.activeElement && document.activeElement.tagName === "BUTTON") return e.stopImmediatePropagation();
  e.preventDefault(); e.stopImmediatePropagation();
  if (dir) { L.keys[dir] = 1; if (dir === "u" && !e.repeat) jumpNow(); }
  else if (e.repeat) return;
  else if (/^(z|f|j)$/.test(k)) attack("punch");
  else if (/^(x|g)$/.test(k)) attack("kick");
  else $("lmenu").onclick();
}, true);
addEventListener("keyup", function (e) { var dir = DIR[keyName(e)]; if (dir) L.keys[dir] = 0; }, true);
addEventListener("blur", release);
addEventListener("resize", function () { if (L.on) setTimeout(function () { if (L.on) resize(); }, 120); });

/* ---------- fight controls on touch screens ---------- */
L.touch = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
var extra = document.createElement("style");
extra.textContent = [
  "#pad{position:fixed;inset:0;z-index:8;pointer-events:none;direction:ltr;user-select:none;-webkit-user-select:none}",
  "#pad[hidden],#lback[hidden]{display:none}",
  "#pad>*{pointer-events:auto;touch-action:none}",
  "#pad button{padding:0;border-radius:50%}",
  "#pjoy{position:absolute;left:calc(env(safe-area-inset-left,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:min(150px,40vh);height:min(150px,40vh);border-radius:50%;border:3px solid #120804;background:rgba(70,92,90,.42)}",
  "#pjoy b{position:absolute;left:50%;top:50%;color:#e8f0ee;font:700 13px sans-serif;pointer-events:none}",
  "#pknob{position:absolute;left:50%;top:50%;width:46%;height:46%;margin:-23% 0 0 -23%;border-radius:50%;border:3px solid #2c1608;background:radial-gradient(circle at 40% 35%,#d69a5c,#8a4a22 60%,#5a2c12);pointer-events:none}",
  "#ppunch{right:calc(env(safe-area-inset-right,0px) + 20px);bottom:calc(env(safe-area-inset-bottom,0px) + 72px + min(70px,19vh))}",
  "#pkick{right:calc(env(safe-area-inset-right,0px) + 108px);bottom:calc(env(safe-area-inset-bottom,0px) + 72px)}",
  "#pspec{position:absolute;right:calc(env(safe-area-inset-right,0px) + 116px);bottom:calc(env(safe-area-inset-bottom,0px) + 80px + min(82px,23vh));width:min(60px,17vh);height:min(60px,17vh);border:3px solid #120804;background:rgba(92,112,108,.75);color:#fff3c4;font:700 14px sans-serif}",
  "#pspec.rdy{background:#e9c030;color:#222;box-shadow:0 0 14px #ffd54a}",
  "body.padon #ctl,body.padon .hint{display:none}",
  "#lback{position:fixed;z-index:20;left:calc(env(safe-area-inset-left,0px) + 8px);top:calc(env(safe-area-inset-top,0px) + 76px);min-width:52px;height:52px;padding:0 6px;border-radius:26px;border:3px solid #120804;background:rgba(120,70,36,.92);color:#fff3d8;font:700 12px sans-serif;line-height:1.1;direction:rtl;touch-action:none}",
  "#lback i{display:block;font:700 20px/1 sans-serif}",
  "#lback.sure{background:#c0341d;padding:0 14px}",
  "@media (orientation:portrait){#lback{top:calc(50vw + 170px)}}",
  "#lback.over{top:calc(env(safe-area-inset-top,0px) + 8px)}",
  "@media (orientation:landscape) and (max-height:560px){body:not(.padon) #qp0{left:66px}}"
].join("\n");
document.head.appendChild(extra);

var pad = document.createElement("div");
pad.id = "pad"; pad.hidden = true;
pad.innerHTML = "<div id='pjoy' aria-label='ג׳ויסטיק'></div><button class='lround' id='ppunch' aria-label='אגרוף'><span>👊</span></button>" +
  "<button class='lround' id='pkick' aria-label='בעיטה'><span>🦶</span></button><button id='pspec' aria-label='מכה מיוחדת'>⚡0%</button>";
document.body.appendChild(pad);
$("pjoy").innerHTML = joy.innerHTML.replace("lknob", "pknob");
function me() { return window.NET && NET.on && NET.role === "guest" ? 1 : 0; }
/* held[0] is always this device's own input; online it is forwarded to the host */
bindStick($("pjoy"), $("pknob"), function (stick, jumped) {
  held[0].l = stick.l; held[0].r = stick.r; held[0].b = stick.d; held[0].u = stick.u;
  if (jumped) jump(fs[0]);
});
press($("ppunch"), function () { tryAttack(fs[0], "punch"); });
press($("pkick"), function () { tryAttack(fs[0], "kick"); });
press($("pspec"), function () { trySpecial(fs[0]); });

var exitBtn = document.createElement("button");
exitBtn.id = "lback"; exitBtn.hidden = true;
document.body.appendChild(exitBtn);
var sureUntil = 0;
function label(sure) { exitBtn.innerHTML = sure ? "לצאת מהקרב? לחצו שוב" : "<i>↩</i>חזרה"; exitBtn.classList.toggle("sure", sure); }
label(false);
exitBtn.addEventListener("pointerdown", function (e) {
  e.preventDefault(); e.stopPropagation();
  /* an online fight is over as soon as the connection is gone */
  var fighting = (window.NET && NET.on && NET.started) || (L.match && !L.matchOnline);
  /* leaving a fight takes two presses, so a stray touch does not end it */
  if (fighting && Date.now() > sureUntil) { sureUntil = Date.now() + 2500; label(true); return; }
  sureUntil = 0; label(false); window.title();
});

/* keep the controls matching what is on screen; called on every frame and screen change */
function sync() {
  if (!pad || !exitBtn) return;
  var overlay = !$("ov").hidden, inPad = L.touch && !L.on && (mode === 1 || !!(window.NET && NET.on)), show = inPad && !overlay;
  document.body.classList.toggle("padon", inPad);
  if (pad.hidden === show) { pad.hidden = !show; if (!show) { held[0].l = held[0].r = held[0].b = held[0].u = 0; $("pknob").style.transform = ""; } }
  if (exitBtn.hidden !== L.on) exitBtn.hidden = L.on;
  exitBtn.classList.toggle("over", overlay);
  if (sureUntil && Date.now() > sureUntil) { sureUntil = 0; label(false); }
  var f = fs[me()];
  if (show && f) {
    var ready = f.sp2 >= 100, text = ready ? "⚡!" : "⚡" + Math.floor(f.sp2) + "%", b = $("pspec");
    if (b.textContent !== text) b.textContent = text;
    b.classList.toggle("rdy", ready);
  }
}

/* open in the hall, unless an invitation or a waiting online room is already on screen */
if (!(window.NET && NET.on) && !/[?&]room=/.test(location.search)) window.title();
})();
