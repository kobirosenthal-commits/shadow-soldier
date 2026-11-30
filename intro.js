/* Opening screen: two fighters crash in, the title drops, a loading bar fills, then "tap to start".
 * Drawn on its own canvas on top of whatever the game is already showing underneath. */
(function () {
"use strict";
var box = document.getElementById("intro");
if (!box) return;
if (window.NET && NET.on) { box.remove(); return; } /* reloaded while waiting for a friend: no intro */
try {
var CLASH = .85, READY = 3.4;
window.INTRO = true;
var css = document.createElement("style");
css.textContent = "#intro{transition:opacity .35s,transform .35s;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer;direction:ltr;overflow:hidden}" +
  "#intro.bye{opacity:0;transform:scale(1.12);pointer-events:none}" +
  "#intro canvas{position:absolute;left:0;top:0;width:100%;height:100%;aspect-ratio:auto;border-radius:0}" +
  "#intro button{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);transform:translateX(-50%);direction:rtl;white-space:nowrap;font:700 clamp(19px,5.5vh,30px) 'Segoe UI',Roboto,Arial,sans-serif;color:#3a1d00;background:linear-gradient(#fff27a,#ffc20e 55%,#f08a00);border:4px solid #1b0a02;border-radius:18px;padding:9px 30px;box-shadow:0 6px 0 #1b0a02;animation:introPulse .9s ease-in-out infinite;cursor:pointer}" +
  "#intro button[hidden]{display:none}" +
  "@keyframes introPulse{50%{transform:translateX(-50%) scale(1.08)}}";
document.head.appendChild(css);
var cvs = document.createElement("canvas"), go = document.createElement("button"), g = cvs.getContext("2d");
go.textContent = "▶ לחצו כדי להתחיל!"; go.hidden = true;
box.appendChild(cvs); box.appendChild(go);

var t = 0, last = performance.now(), done = false, W2 = 0, H2 = 0, dpr = 1, burst = [];
var word = W[Math.floor(Math.random() * W.length)];
var left = F(0, 1, PAL.olive, ""), right = F(0, -1, PAL.grey, "");
left.look = LOOKS[S.fighter] ? S.fighter : "samurai"; right.look = left.look === "ninja" ? "samurai" : "ninja";
if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) t = READY;
for (var i = 0; i < 46; i++) burst.push({ a: Math.random() * 6.283, v: 120 + Math.random() * 520, s: 2 + Math.random() * 5, c: i % 3 ? "#ffd23a" : "#ffffff" });

function out(q) { q = Math.max(0, Math.min(1, q)); var s = 1.7; q -= 1; return q * q * ((s + 1) * q + s) + 1; } /* overshoot */
function clamp(q) { return Math.max(0, Math.min(1, q)); }
function size() {
  var w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight, d = Math.min(window.devicePixelRatio || 1, 2);
  if (w === W2 && h === H2 && d === dpr) return;
  W2 = w; H2 = h; dpr = d; cvs.width = Math.round(w * d); cvs.height = Math.round(h * d);
}
function fighter(f, cx, ground, scale, dt) {
  var hit = t > CLASH - .25 && t < CLASH + .55;
  f.act = hit ? (f === left ? "kick" : "punch") : null;
  if (f.act) { f.ad = defFor(f, f.act); f.t = Math.min(f.ad.at + .02, Math.max(0, t - CLASH + f.ad.at)); }
  poseStep(f, f.pp ? dt : 1);
  var keep = c;
  c = g;
  try { g.save(); g.translate(cx, ground); g.scale(scale, scale); g.translate(0, -G); f.x = 0; drawShadow(f, 0); g.restore(); }
  finally { c = keep; }
}
function words(text, x, y, px, start) {
  g.font = "900 " + px + "px Impact, 'Arial Black', sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round";
  var total = g.measureText(text).width + px * .04 * (text.length - 1), at = x - total / 2;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i], w = g.measureText(ch).width, q = clamp((t - start - i * .045) / .4);
    if (q > 0) {
      var drop = (1 - out(q)) * -H2 * .5, bob = t > READY ? Math.sin(t * 4 + i * .5) * px * .025 : 0;
      g.save(); g.translate(at + w / 2, y + drop + bob); g.rotate((1 - q) * .5 * (i % 2 ? 1 : -1)); g.textAlign = "center";
      g.fillStyle = "#12030a"; g.fillText(ch, 0, px * .12);
      g.lineWidth = px * .22; g.strokeStyle = "#1b0612"; g.strokeText(ch, 0, 0);
      g.lineWidth = px * .09; g.strokeStyle = "#ffffff"; g.strokeText(ch, 0, 0);
      var fill = g.createLinearGradient(0, -px * .5, 0, px * .5); fill.addColorStop(0, "#fff36b"); fill.addColorStop(.55, "#ffb40f"); fill.addColorStop(1, "#f0520c");
      g.fillStyle = fill; g.fillText(ch, 0, 0); g.restore();
    }
    at += w + px * .04;
  }
}
function pill(x, y, w, h, color) { g.fillStyle = color; g.beginPath(); var r = h / 2; g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
function frame(now) {
  if (done) return;
  var dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
  size();
  var portrait = H2 > W2, mx = W2 / 2, i;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  var since = t - CLASH, shakeNow = since > 0 && since < .4 ? (.4 - since) * 30 : 0;
  if (shakeNow) g.translate((Math.random() - .5) * shakeNow, (Math.random() - .5) * shakeNow);
  /* background with a slowly turning sunburst */
  var bgr = g.createRadialGradient(mx, H2 * .55, 10, mx, H2 * .55, Math.max(W2, H2) * .8);
  bgr.addColorStop(0, "#ffb338"); bgr.addColorStop(.4, "#d6431f"); bgr.addColorStop(.75, "#6b1446"); bgr.addColorStop(1, "#1a0b2a");
  g.fillStyle = bgr; g.fillRect(-30, -30, W2 + 60, H2 + 60);
  g.save(); g.translate(mx, H2 * .55); g.rotate(t * .18); g.fillStyle = "rgba(255,225,140,.13)";
  var far = Math.max(W2, H2) * 1.2;
  for (i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(far, -far * .1); g.lineTo(far, far * .1); g.fill(); }
  g.restore();
  for (i = 0; i < 34; i++) { var px0 = (i * 137.5 + t * (8 + i % 5 * 6)) % (W2 + 20) - 10, py0 = H2 - ((i * 71 + t * (20 + i % 7 * 9)) % (H2 + 20)); g.fillStyle = "rgba(255,230,160," + (.25 + .35 * Math.sin(t * 3 + i)) + ")"; g.fillRect(px0, py0, 2 + i % 3, 2 + i % 3); }
  /* floor */
  var ground = H2 - (portrait ? H2 * .24 : Math.max(62, H2 * .2));
  g.fillStyle = "rgba(25,5,20,.55)"; g.beginPath(); g.ellipse(mx, ground + H2 * .3, W2 * .85, H2 * .3, 0, 0, 7); g.fill();
  /* fighters rush in from both sides */
  var scale = portrait ? Math.min(W2 / 330, H2 * .34 / 200) : Math.min(H2 * .56 / 200, W2 / 620);
  var arrive = out((t - .15) / (CLASH - .15)), gap = portrait ? W2 * .27 : Math.min(W2 * .3, 330);
  var settle = clamp((t - CLASH - .55) / .4), near = 78 * scale, offset = near + (gap - near) * settle;
  var from = W2 * .75 + 120;
  fighter(left, mx - (offset + (from - offset) * (1 - arrive)), ground, scale, dt);
  fighter(right, mx + (offset + (from - offset) * (1 - arrive)), ground, scale, dt);
  /* the clash */
  if (since > 0 && since < 1) {
    var cy = ground - 105 * scale;
    g.strokeStyle = "rgba(255,245,200," + (1 - since) + ")"; g.lineWidth = 10 * (1 - since); g.beginPath(); g.arc(mx, cy, 30 + since * Math.max(W2, H2) * .7, 0, 7); g.stroke();
    burst.forEach(function (p) { var d = p.v * since * (1 - since * .4); g.globalAlpha = 1 - since; g.fillStyle = p.c; g.fillRect(mx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d * .7 + since * since * 160, p.s, p.s); });
    g.globalAlpha = 1;
    if (since < .22) { g.fillStyle = "rgba(255,255,255," + (1 - since / .22) * .9 + ")"; g.fillRect(-30, -30, W2 + 60, H2 + 60); }
  }
  /* title */
  var top = CLASH + .05;
  if (portrait) { var big = Math.min(W2 * .19, H2 * .11); words("SHADOW", mx, H2 * .13, big, top); words("SOLDIER", mx, H2 * .13 + big * 1.08, big, top + .22); }
  else words("SHADOW SOLDIER", mx, H2 * .19, Math.min(W2 * .09, H2 * .21), top);
  var sub = out((t - top - .8) / .4);
  if (t > top + .8) {
    var sy = portrait ? H2 * .13 + Math.min(W2 * .19, H2 * .11) * 1.9 : H2 * .35, fs2 = Math.max(13, Math.min(W2 * .045, H2 * .058));
    g.save(); g.translate(mx, sy); g.scale(sub, sub); g.font = "700 " + fs2 + "px 'Segoe UI', Roboto, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl";
    var label = "לומדים אנגלית בקרב!", tw = g.measureText(label).width + fs2 * 1.6;
    pill(-tw / 2, -fs2 * .85, tw, fs2 * 1.7, "#1b0a2e"); g.fillStyle = "#8ff7ff"; g.fillText(label, 0, 1); g.restore();
  }
  /* loading bar and a word to learn while it fills */
  var load = clamp((t - .25) / (READY - .35));
  load = load < .55 ? load * 1.15 : .6325 + (load - .55) * .8167; /* a little uneven, like real loading */
  if (t < READY) {
    var bw = Math.min(W2 * .62, 420), bh = 20, bx = mx - bw / 2, by = H2 - (portrait ? H2 * .09 : 36);
    pill(bx - 4, by - 4, bw + 8, bh + 8, "#1b0612"); pill(bx, by, bw, bh, "#3d1630");
    var fillBar = g.createLinearGradient(0, by, 0, by + bh); fillBar.addColorStop(0, "#c8ff5a"); fillBar.addColorStop(1, "#3fbf1c");
    if (load > .03) pill(bx, by, bw * Math.min(1, load), bh, fillBar);
    g.direction = "ltr"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 13px 'Segoe UI', Roboto, Arial, sans-serif"; g.lineWidth = 4; g.strokeStyle = "#1b0612";
    var pct = Math.round(Math.min(1, load) * 100) + "%"; g.strokeText(pct, mx, by + bh / 2 + 1); g.fillStyle = "#fff"; g.fillText(pct, mx, by + bh / 2 + 1);
    g.font = "700 14px 'Segoe UI', Roboto, Arial, sans-serif"; g.direction = "rtl";
    var tip = "מילה לקרב:  " + word[1] + "  =  ⁦" + word[0] + "⁩"; g.strokeText(tip, mx, by - 18); g.fillStyle = "#fff3c4"; g.fillText(tip, mx, by - 18); g.direction = "ltr";
  } else if (go.hidden) go.hidden = false;
  requestAnimationFrame(frame);
}
function fanfare() {
  try { audioInit(); if (!S.snd || !AC) return; [392, 523, 659, 784].forEach(function (f, i) { tone("triangle", f, f, .28, .22, i * .08); tone("square", f / 2, f / 2, .2, .07, i * .08); }); SFX.boom(); } catch (e) {}
}
function leave() {
  if (done) return;
  done = true; window.INTRO = false; fanfare();
  removeEventListener("keydown", key, true);
  box.classList.add("bye"); setTimeout(function () { box.remove(); }, 420);
}
function press() { if (t < READY) { t = READY; go.hidden = false; } else leave(); }
function key(e) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) press(); }
box.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); if (e.target !== go) press(); });
/* the button acts on release, so the tap does not fall through to the screen underneath */
go.addEventListener("click", function (e) { e.stopPropagation(); leave(); });
addEventListener("keydown", key, true);
requestAnimationFrame(frame);
} catch (err) { window.INTRO = false; box.remove(); try { console.error(err); } catch (e) {} }
})();
