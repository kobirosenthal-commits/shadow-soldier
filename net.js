/* Online play for two phones: one invites with a link, the other joins.
 * The inviting device (host) runs the whole game. The guest sends its inputs and draws what the host sends back.
 * Messages go through a public MQTT relay over a secure WebSocket, so it works between any two networks.
 * Loaded after the main script and wraps its global functions. */
(function () {
"use strict";
var LIB = "https://cdnjs.cloudflare.com/ajax/libs/mqtt/4.3.7/mqtt.min.js";
var BROKERS = ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];
var TOPIC = "shadow-soldier-7f3c/v1/", SAVED = "ss_host_room";
var NET = window.NET = { on: false, role: null, client: null, server: 0, out: "", me: "", guest: "", room: null, last: 0, stall: false,
  ctx: null, acc: 0, sparks: [], qid: 0, gq: null, timers: [], spBtn: null, lock: null, started: false };
var orig = {};
["title", "setMode", "buildCtl", "keysOf", "keyTable", "keyMap", "tryAttack", "trySpecial", "jump", "doMove",
 "askSide", "answerSide", "clearPanels", "resolve", "speak", "toast", "sfx", "spark", "newRound", "endRound",
 "hide", "update", "render"].forEach(function (n) { orig[n] = window[n]; });

function isHost() { return NET.on && NET.role === "host"; }
function isGuest() { return NET.on && NET.role === "guest"; }
function connected() { return !!(NET.client && NET.client.connected); }
function send(m) {
  NET.send = send;
  if (!connected()) return;
  if (NET.role === "guest") m.from = NET.me;
  try { NET.client.publish(NET.out, JSON.stringify(m), { qos: 0 }); } catch (e) {}
}
function num(v, d) { return typeof v === "number" && isFinite(v) ? v : (d || 0); }
function text(v, max) { return String(v == null ? "" : v).slice(0, max || 200); }

/* ---------- screens ---------- */
function screen(title, lines) {
  ov("");
  var b = document.createElement("b"); b.textContent = title; $("ov").appendChild(b);
  (lines || []).forEach(function (l) { var d = document.createElement("div"); d.className = "help"; d.textContent = l; $("ov").appendChild(d); });
}
function menuButton() { btn("🏠 תפריט", function () { title(); }, "sm"); }

function loadLib(then) {
  if (window.Peer) return then();
  var s = document.createElement("script"); s.src = LIB;
  s.onload = then;
  s.onerror = function () { screen("אין חיבור", ["לא הצלחתי לטעון את רכיב המשחק אונליין. בדקו את האינטרנט ונסו שוב."]); menuButton(); };
  document.head.appendChild(s);
}
function status(msg) { var el = $("netstatus"); if (el) el.textContent = msg; }
function statusLine(msg) { var d = document.createElement("div"); d.className = "help"; d.id = "netstatus"; d.textContent = msg; $("ov").appendChild(d); }
function randomCode() {
  var abc = "abcdefghjkmnpqrstuvwxyz23456789", a = new Uint8Array(8), out = "";
  crypto.getRandomValues(a);
  for (var i = 0; i < 8; i++) out += abc[a[i] % abc.length];
  return out;
}

/* ---------- connection ---------- */
function every(ms, fn) { NET.timers.push(setInterval(fn, ms)); }
function shutdown() {
  if (!NET.on) return;
  send({ k: "bye" });
  var client = NET.client;
  NET.on = false; NET.role = null; NET.client = null; NET.guest = ""; NET.stall = false; NET.gq = null; NET.ctx = null; NET.started = false;
  NET.timers.forEach(clearInterval); NET.timers = [];
  setTimeout(function () { try { if (client) client.end(true); } catch (e) {} }, 400);
  try { sessionStorage.removeItem(SAVED); } catch (e) {}
  try { if (NET.lock) NET.lock.release(); } catch (e) {}
  NET.lock = null; names = ["שחקן 1", "שחקן 2"];
}
function keepAwake() {
  try { navigator.wakeLock.request("screen").then(function (l) { NET.lock = l; }).catch(function () {}); } catch (e) {}
}
function lost(message) {
  if (!NET.on) return;
  shutdown(); idle(); clearInterval(qt); clearPanels(); ko = null;
  screen("המשחק נותק", [message]); menuButton();
}
function watch() {
  keepAwake();
  every(1000, function () {
    send({ k: "ping" });
    var quiet = Date.now() - NET.last;
    if (quiet > 90000) return lost("לא התקבל כלום מהחבר כבר זמן רב.");
    if (quiet > 4000) toast("ממתין לחבר… שני הטלפונים צריכים להישאר על המשחק", 1500);
    NET.stall = quiet > 4000;
  });
}
/* connect to one relay server and listen on this side's channel; reconnects by itself */
function openRelay(server, listen, onReady) {
  var client = NET.client = mqtt.connect(BROKERS[server], { clientId: "ss-" + randomCode() + randomCode(), clean: true,
    reconnectPeriod: 1500, connectTimeout: 8000, keepalive: 20, queueQoSZero: false });
  NET.server = server;
  client.on("connect", function () {
    if (NET.client !== client) return;
    client.subscribe(TOPIC + NET.room + listen, { qos: 0 }, function (err) { if (!err && NET.client === client) onReady(); });
  });
  client.on("message", function (topic, payload) {
    if (NET.client !== client) return;
    var m = null, raw = String(payload);
    if (raw.length > 20000) return;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== "object") return;
    if (NET.role === "host") fromGuest(m); else fromHost(m);
  });
  client.on("error", function () {});
  return client;
}
function revive() {
  if (NET.on && NET.client && !NET.client.connected) try { NET.client.reconnect(); } catch (e) {}
}
document.addEventListener("visibilitychange", function () { if (!document.hidden && NET.on) { revive(); keepAwake(); } });

/* ---------- host ---------- */
function host(saved) {
  shutdown(); audioInit();
  NET.on = true; NET.role = "host"; NET.room = saved && saved.room || randomCode();
  screen("מכין קישור…"); statusLine("מתחבר לשרת…"); menuButton();
  loadLib(function () {
    if (!isHost()) return;
    var server = saved ? saved.server : 0, ready = false, waited = 0;
    function open() {
      NET.out = TOPIC + NET.room + "/h";
      openRelay(server, "/g", function () {
        if (NET.started) return;
        if (!ready) { ready = true; try { sessionStorage.setItem(SAVED, JSON.stringify({ room: NET.room, server: server })); } catch (e) {} lobby(); }
        status("✅ מוכן. מחכים שהחבר יצטרף…");
      });
    }
    open();
    every(1000, function () {
      if (NET.started) return;
      if (connected()) { waited = 0; return; }
      status("מתחבר מחדש לשרת…");
      /* the first server never answered: try the other one before sharing a link */
      if (!ready && ++waited >= 9) { waited = 0; try { NET.client.end(true); } catch (e) {} server = (server + 1) % BROKERS.length; open(); }
    });
  });
}
function lobby() {
  var link = location.origin + location.pathname + "?room=" + NET.room + "&s=" + NET.server;
  var msg = "בוא לקרב! Shadow Soldier – " + link;
  screen("🌐 הזמינו חבר", ["1. שלחו לחבר את הקישור.", "2. חזרו למסך הזה והשאירו אותו פתוח. הקרב יתחיל כשהחבר יצטרף."]);
  statusLine("");
  btn("📱 שליחה בוואטסאפ", function () { window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener"); });
  var copy = btn("📋 העתקת הקישור", function () {
    navigator.clipboard.writeText(link).then(function () { copy.textContent = "הקישור הועתק ✔"; }).catch(function () { copy.textContent = "סמנו והעתיקו את הקישור למטה"; });
  });
  var box = document.createElement("div"); box.className = "help en"; box.id = "netlink"; box.style.userSelect = "all"; box.style.wordBreak = "break-all"; box.textContent = link; $("ov").appendChild(box);
  menuButton();
}
function cleanHeld(h) { h = h || {}; return { l: h.l ? 1 : 0, r: h.r ? 1 : 0, b: h.b ? 1 : 0, u: h.u ? 1 : 0 }; }
function fromGuest(m) {
  var id = text(m.from, 20);
  if (!id) return;
  if (m.k === "hello") {
    if (NET.guest && NET.guest !== id) return send({ k: "full", to: id });
    NET.last = Date.now();
    send({ k: "welcome", to: id });
    if (!NET.guest) { NET.guest = id; NET.guestLook = text(m.fighter, 12); NET.started = true; names = ["אתה", "החבר"]; watch(); startMatch(2); }
    else if (!$("ov").hidden && paused) send({ k: "screen", s: "round", n: M.rd, rw: M.rw });
    return;
  }
  if (id !== NET.guest) return;
  NET.last = Date.now(); NET.stall = false;
  if (m.k === "bye") return lost("החבר יצא מהמשחק.");
  var f = fs[1];
  if (m.k === "in") held[1] = cleanHeld(m.h);
  else if (m.k === "do") {
    held[1] = cleanHeld(m.h);
    if (m.a === "jump") orig.jump(f);
    else if (m.a === "special") orig.trySpecial(f);
    else if (m.a === "attack" && (m.type === "punch" || m.type === "kick")) orig.tryAttack(f, m.type);
    else if (m.a === "move" && ["spin", "upper", "sweep", "lowp"].indexOf(m.type) >= 0) orig.doMove(f, m.type);
  } else if (m.k === "ans" && f.q && f.q.id === m.id) {
    var o = f.q.q.opts[m.i];
    if (o) answerSide(f, !!o.ok);
  }
}
function packFighter(f) {
  return { x: f.x, y: f.y, vx: f.vx, face: f.face, hp: f.hp, max: f.max, sp2: f.sp2, act: f.act, t: f.t, ad: f.act && f.ad ? [f.ad.d, f.ad.at, f.ad.at2 || 0] : null,
    look: f.look, down: f.down, flip: f.flip, flipT: f.flipT, rdir: f.rdir, blk: f.blk, hit: f.hit, ph: f.ph, dead: f.dead || 0, ct: f.ct, cmt: f.cmt };
}
function sendState() {
  send({ k: "st", wd: window.WORLD && WORLD.id, f: [packFighter(fs[0]), packFighter(fs[1])], ko: ko ? [ko.t, ko.w] : null, shake: shake, sp: NET.sparks.splice(0, 40) });
}

/* ---------- guest ---------- */
function join(code, server) {
  shutdown(); audioInit();
  NET.on = true; NET.role = "guest"; NET.room = code; NET.me = randomCode(); NET.last = Date.now();
  screen("מתחבר לחבר…", ["החבר צריך להשאיר את המשחק פתוח אצלו."]); statusLine("מתחבר לשרת…"); menuButton();
  loadLib(function () {
    if (!isGuest()) return;
    var since = 0;
    function hello() { if (!NET.started && connected()) send({ k: "hello", fighter: S.fighter }); }
    NET.out = TOPIC + code + "/g";
    openRelay(server, "/h", hello);
    every(1500, function () {
      if (NET.started) return;
      if (!connected()) return status("מתחבר לשרת… בדקו שיש אינטרנט.");
      hello(); since += 1.5;
      status(since < 15 ? "מחובר לשרת. מחכה שהחבר יענה…"
        : "החבר לא עונה. בקשו ממנו לפתוח את המשחק ולהישאר במסך ההזמנה, או לשלוח הזמנה חדשה.");
    });
  });
}
var sentInput = "", sentAt = 0;
function sendInput() {
  var now = Date.now(), state = JSON.stringify(held[0]);
  if (state === sentInput && now - sentAt < 300) return;
  sentInput = state; sentAt = now; send({ k: "in", h: held[0] });
}
function freshFighters() {
  ko = null; stop = 0; sparks = []; shells = []; camY = 0;
  fs = [F(180, 1, PAL.olive, names[0]), F(540, -1, PAL.blue, names[1])];
}
function applyFighter(f, s) {
  if (!s) return;
  f.tx = num(s.x, f.x); f.ty = num(s.y);
  if (Math.abs(f.tx - f.x) > 120) f.x = f.tx;
  ["vx", "hp", "sp2", "hit", "ph", "dead", "ct"].forEach(function (k) { f[k] = num(s[k]); });
  if (window.LOOKS && LOOKS.hasOwnProperty(s.look)) f.look = s.look;
  f.max = num(s.max, 100) || 100; f.face = s.face < 0 ? -1 : 1; f.blk = !!s.blk; f.cmt = text(s.cmt, 40);
  f.flip = s.flip > 0 ? 1 : s.flip < 0 ? -1 : 0; f.rdir = s.rdir < 0 ? -1 : 1;
  if (Math.abs(num(s.flipT) - f.flipT) > .08 || !f.flip) f.flipT = num(s.flipT);
  if (Math.abs(num(s.down) - f.down) > .08 || !num(s.down)) f.down = num(s.down);
  var act = typeof s.act === "string" && A.hasOwnProperty(s.act) && Array.isArray(s.ad) ? s.act : null;
  if (act) { f.ad = { d: num(s.ad[0], .5) || .5, at: num(s.ad[1], .2) || .2, at2: num(s.ad[2]) }; if (act !== f.act || Math.abs(num(s.t) - f.t) > .08) f.t = num(s.t); }
  f.act = act;
}
function fromHost(m) {
  if (m.k === "welcome" || m.k === "full") {
    if (m.to !== NET.me) return;
    if (m.k === "full") { if (!NET.started) lost("בחדר הזה כבר משחקים שניים."); return; }
    NET.last = Date.now();
    if (NET.started) return;
    NET.started = true; names = ["החבר", "אתה"]; setMode(2); freshFighters(); watch();
    every(60, sendInput);
    screen("התחברת! 🎉", ["אתה הלוחם הכחול, בצד ימין. מחכים שהחבר ילחץ Fight!"]); menuButton();
    return;
  }
  if (!NET.started) return;
  NET.last = Date.now(); NET.stall = false;
  if (m.k === "bye") return lost("החבר יצא מהמשחק.");
  if (m.k === "st" && Array.isArray(m.f)) {
    if (window.WORLD) WORLD.set(m.wd);
    applyFighter(fs[0], m.f[0]); applyFighter(fs[1], m.f[1]);
    ko = Array.isArray(m.ko) ? { t: num(m.ko[0]), w: m.ko[1] ? 1 : 0 } : null;
    shake = num(m.shake);
    (Array.isArray(m.sp) ? m.sp.slice(0, 40) : []).forEach(function (p) { orig.spark(num(p[0]), num(p[1]), Math.min(60, num(p[2])), text(p[3], 9)); });
  } else if (m.k === "q" && Array.isArray(m.opts)) guestQuestion(m);
  else if (m.k === "qclose") closeGuestQuestion();
  else if (m.k === "result") { if (window.REVIEW) REVIEW.record(0, text(m.w, 60), !!m.ok); }
  else if (m.k === "say") orig.speak(text(m.t), num(m.d));
  else if (m.k === "sfx" && SFX.hasOwnProperty(m.n)) orig.sfx(m.n);
  else if (m.k === "toast") { var t = $("toast"); orig.toast("", 3000); t.textContent = text(m.t, 240); }
  else if (m.k === "screen") {
    var rw = Array.isArray(m.rw) ? [num(m.rw[0]), num(m.rw[1])] : M.rw;
    if (m.s === "round") { if (window.REVIEW) REVIEW.reset(); M.rw = rw; closeGuestQuestion(); freshFighters(); screen("ROUND " + num(m.n, 1), ["אתה הלוחם הכחול, בצד ימין. מחכים שהחבר ילחץ Fight!"]); menuButton(); }
    else if (m.s === "play") { orig.hide(); }
    else if (m.s === "end") {
      M.rw = rw; closeGuestQuestion(); ko = null;
      screen(m.final ? (m.w === 1 ? "🏆 ניצחת במשחק!" : "הפסדת במשחק") : (m.w === 1 ? "ניצחת בסיבוב!" : "הפסדת בסיבוב"),
        ["תוצאה: אתה " + rw[1] + " – " + rw[0] + " החבר", m.final ? "מחכים שהחבר ילחץ על משחק חוזר." : "מחכים שהחבר יתחיל את הסיבוב הבא."]);
      menuButton();
      if (window.REVIEW) REVIEW.show();
    }
  }
}
function guestQuestion(m) {
  var p = $("qp1"); p.innerHTML = ""; p.hidden = false; p.classList.add("solo");
  var head = document.createElement("div"); head.textContent = (m.special ? "⚡ מכה מיוחדת! " : "") + (m.rev ? "איך אומרים באנגלית" : "מה התרגום של"); p.appendChild(head);
  var en = document.createElement("b"); en.className = m.rev ? "he" : "en"; en.textContent = text(m.en, 60); p.appendChild(en);
  var tb = document.createElement("div"); tb.className = "tb2"; tb.innerHTML = "<i></i>"; p.appendChild(tb);
  var q = NET.gq = { id: m.id, tl: 12, bar: tb.firstChild, btns: [] };
  m.opts.slice(0, 3).forEach(function (o, i) {
    var b = document.createElement("button"); b.className = "sm w"; var word = document.createElement("span"); word.className = m.rev ? "en" : ""; word.textContent = text(o, 60); b.textContent = (i + 1) + ". "; b.appendChild(word);
    b.onclick = function () { if (NET.gq !== q) return; send({ k: "ans", id: q.id, i: i }); closeGuestQuestion(); };
    p.appendChild(b); q.btns.push(b);
  });
  if (!m.rev) orig.speak(text(m.en, 60));
}
function closeGuestQuestion() { NET.gq = null; var p = $("qp1"); p.hidden = true; p.innerHTML = ""; }

/* ---------- wrappers around the game ---------- */
window.title = function () {
  shutdown(); orig.title();
  var b = btn("🌐 משחק אונליין עם חבר (שני טלפונים)", function () { host(); });
  $("ov").insertBefore(b, $("ov").querySelectorAll("button")[2]);
};
window.setMode = function (m) {
  orig.setMode(m);
  if (!NET.on) return;
  $("pc2").hidden = true;
  $("hint").textContent = "משחק אונליין. מקלדת: חצים להליכה וקפיצה · Z אגרוף · X בעיטה · C מיוחד · 1 2 3 תשובה.";
};
window.buildCtl = function () {
  orig.buildCtl();
  if (!NET.on) return;
  var d = $("pc1"), me = NET.role === "guest" ? 1 : 0;
  d.className = "pc p" + me; d.querySelector(".lab").textContent = me ? "אתה הלוחם הכחול" : "אתה הלוחם הירוק";
  NET.spBtn = spB[0];
  if (me) { spB[0] = null; spB[1] = null; }
};
window.keysOf = function (i) { if (!NET.on) return orig.keysOf(i); return { l: "←", r: "→", u: "↑", b: "↓", p: "Z", k: "X", sp: "C", q: "1 2 3" }; };
window.keyTable = function () {
  if (!NET.on) return orig.keyTable();
  var m0 = mode; mode = 1; var out = orig.keyTable(); mode = m0; return out;
};
window.keyMap = function (k) {
  var m = orig.keyMap(k);
  if (!NET.on) return m;
  if (m) return [0, m[1]];
  return K3.hasOwnProperty(k) ? [0, K3[k]] : null;
};
/* answer keys 1 2 3 go to this device's own question only */
addEventListener("keydown", function (e) {
  if (!NET.on) return;
  var k = keyName(e), i = ["1", "2", "3", "8", "9", "0"].indexOf(k);
  if (i < 0) return;
  e.stopImmediatePropagation();
  var q = isGuest() ? NET.gq : (fs[0] && fs[0].q);
  if (i < 3 && q && q.btns[i]) q.btns[i].click();
}, true);

window.tryAttack = function (f, type) { if (!isGuest()) return orig.tryAttack(f, type); if (!paused) send({ k: "do", a: "attack", type: type, h: held[0] }); };
window.trySpecial = function (f) { if (!isGuest()) return orig.trySpecial(f); if (!paused) send({ k: "do", a: "special", h: held[0] }); };
window.jump = function (f) { if (!isGuest()) return orig.jump(f); if (!paused) send({ k: "do", a: "jump", h: held[0] }); };
window.doMove = function (f, type) { if (!isGuest()) return orig.doMove(f, type); if (!paused) send({ k: "do", a: "move", type: type, h: held[0] }); };

window.askSide = function (f, type) {
  if (isHost() && f === fs[0]) { orig.askSide(f, type); $("qp0").classList.add("solo"); return; }
  if (!isHost() || f !== fs[1]) return orig.askSide(f, type);
  NET.ctx = 1; orig.askSide(f, type); NET.ctx = null;
  f.q.id = ++NET.qid; $("qp1").hidden = true; $("qp1").innerHTML = "";
  send({ k: "q", id: f.q.id, rev: !!f.q.q.rev, en: f.q.q.rev ? f.q.q.he : f.q.q.en, opts: f.q.q.opts.map(function (o) { return o.t; }), special: type === "special" });
};
window.answerSide = function (f, ok) {
  var open = !!f.q && !paused;
  orig.answerSide(f, ok);
  if (open && isHost() && f === fs[1]) send({ k: "qclose" });
};
window.clearPanels = function () { if (isGuest()) return; orig.clearPanels(); if (isHost()) send({ k: "qclose" }); };
/* sounds, speech and messages about an answer belong to the player who answered */
window.resolve = function (f, type, q, ok) {
  if (!isHost()) return orig.resolve(f, type, q, ok);
  NET.ctx = idxOf(f);
  try { orig.resolve(f, type, q, ok); } finally { NET.ctx = null; }
};
window.speak = function (t, delay) { if (isHost() && NET.ctx === 1) return send({ k: "say", t: t, d: delay || 0 }); orig.speak(t, delay); };
window.toast = function (h, ms) {
  if (isHost() && NET.ctx === 1) {
    var d = document.createElement("div"); d.innerHTML = String(h).replace(/<br>/g, " · ").replace(/<b>.*?<\/b> /, "");
    return send({ k: "toast", t: d.textContent });
  }
  orig.toast(h, ms);
};
window.sfx = function (n) {
  if (!isHost()) return orig.sfx(n);
  if (n === "good" || n === "bad") { if (NET.ctx === 1) return send({ k: "sfx", n: n }); return orig.sfx(n); }
  orig.sfx(n); send({ k: "sfx", n: n });
};
window.spark = function (x, y, n, col) { orig.spark(x, y, n, col); if (isHost()) NET.sparks.push([x, y, n, col]); };
window.newRound = function () { orig.newRound(); if (isHost()) { send({ k: "screen", s: "round", n: M.rd, rw: M.rw }); sendState(); } };
window.hide = function () { orig.hide(); if (isHost()) send({ k: "screen", s: "play" }); };
window.endRound = function (w) {
  orig.endRound(w);
  if (isHost()) { sendState(); send({ k: "screen", s: "end", w: w, rw: M.rw, final: M.rw[w] >= 2 }); }
};
window.update = function (dt) {
  if (isHost() && NET.stall) return;
  if (!isGuest()) return orig.update(dt);
  fs.forEach(function (f) {
    if (f.tx != null) { f.x += (f.tx - f.x) * Math.min(1, dt * 22); f.y += (f.ty - f.y) * Math.min(1, dt * 28); }
    if (f.act) f.t = Math.min(f.ad.d, f.t + dt);
    if (f.flip) f.flipT += dt;
    if (f.down > 0) f.down += dt;
    f.ct -= dt;
  });
  if (ko) ko.t += dt;
  if (shake > 0) shake -= dt * 30;
  var q = NET.gq;
  if (q) { q.tl -= dt; q.bar.style.width = Math.max(0, q.tl / 12 * 100) + "%"; if (q.tl <= 0) closeGuestQuestion(); }
};
window.render = function (dt) {
  orig.render(dt);
  if (isHost() && NET.started && connected()) { NET.acc += dt; if (NET.acc >= .05) { NET.acc = 0; sendState(); } }
  if (isGuest() && NET.spBtn && fs[1]) {
    var ready = fs[1].sp2 >= 100, label = ready ? "⚡!" : "⚡" + Math.floor(fs[1].sp2) + "%", icon = NET.spBtn.firstChild;
    if (icon.textContent !== label) icon.textContent = label;
    NET.spBtn.className = ready ? "rdy" : "";
  }
};
/* ---------- start ---------- */
var invite = /[?&]room=([a-z0-9]{8})(?:&s=([01]))?(?:&|$)/.exec(location.search), saved = null;
try { saved = JSON.parse(sessionStorage.getItem(SAVED) || "null"); } catch (e) {}
if (invite) {
  screen("⚔️ הזמינו אותך לקרב", ["לחצו על הכפתור כדי להצטרף. מומלץ לסובב את הטלפון לרוחב."]);
  btn("הצטרפות לקרב", function () {
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    join(invite[1], +(invite[2] || 0));
  });
  menuButton();
} else if (saved && /^[a-z0-9]{8}$/.test(saved.room) && (saved.server === 0 || saved.server === 1)) {
  host(saved); /* the page was reloaded while waiting: keep the same invitation link alive */
} else title();
})();
