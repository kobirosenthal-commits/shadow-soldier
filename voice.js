/* Voice answers: say the answer instead of tapping it. Uses the browser's speech recognition.
 * Works on this device's own question panel (one player and online). Loaded after review.js. */
(function () {
"use strict";
var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
var KEY = "ss_voice";
var on = false;
try { on = localStorage.getItem(KEY) === "1"; } catch (e) {}
var cur = null; /* the question being listened to: { panel, opts, lang, line, rec, timer, tries, done } */
var trouble = ""; /* why voice was switched off, shown on the next question */

/* ---------- matching what was heard to one of the options ---------- */
function clean(s) {
  return String(s).toLowerCase()
    .replace(/[֑-ׇ]/g, "")            /* Hebrew vowel marks */
    .replace(/\([^)]*\)?/g, " ")                /* explanations in brackets */
    .replace(/['’`׳״"]/g, "")
    .replace(/[^a-z0-9א-ת]+/g, " ").trim();
}
/* "מאמן / לאמן" has two accepted answers; a bracket may also be said as part of the answer */
function forms(option) {
  var out = [];
  String(option).split("/").concat([String(option).replace(/[()]/g, " ")]).forEach(function (part) {
    var c = clean(part);
    if (c && out.indexOf(c) < 0) out.push(c);
  });
  return out;
}
/* Hebrew is spelled with or without ו and י, and recognizers pick either one */
function loose(s) { return s.replace(/[וי]/g, "").replace(/ +/g, " ").trim(); }
function distance(a, b) {
  var row = [], i, j;
  for (j = 0; j <= b.length; j++) row[j] = j;
  for (i = 1; i <= a.length; i++) {
    var prev = row[0]; row[0] = i;
    for (j = 1; j <= b.length; j++) {
      var keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}
var SOUNDS = { i: ["eye", "aye"], he: ["hee", "hey"], we: ["wee"], it: ["eat it"], they: ["day"], you: ["u", "yew"], win: ["wynn"], beat: ["beet"] };
function has(text, part) { return (" " + text + " ").indexOf(" " + part + " ") >= 0; }
/* how well the heard text fits one option: 0 = not at all */
function fit(heard, option) {
  var best = 0;
  forms(option).forEach(function (f) {
    var score = 0;
    if (heard === f) score = 100;
    else if (f.length >= 3 && has(heard, f)) score = 60 + Math.min(30, f.length);
    else if (/[א-ת]/.test(f) && loose(f).length > 1 && has(loose(heard), loose(f))) score = 55 + Math.min(30, f.length);
    else if (SOUNDS.hasOwnProperty(f) && SOUNDS[f].indexOf(heard) >= 0) score = 52;
    else if (f.length >= 4) {
      var close = 1 - distance(heard, f) / Math.max(heard.length, f.length);
      if (close >= .74) score = Math.round(close * 50);
    }
    if (score > best) best = score;
  });
  return best;
}
/* index of the single option that fits best, or -1 */
function match(heard, opts, sure) {
  var h = clean(heard), top = 0, at = -1, tie = false;
  if (!h) return -1;
  opts.forEach(function (o, i) {
    var s = fit(h, o);
    if (sure && s < 55) s = 0; /* half a sentence: no near guesses yet */
    if (s > top) { top = s; at = i; tie = false; } else if (s && s === top) tie = true;
  });
  return tie ? -1 : at;
}
/* while the player is still talking, "after" may be the start of "after all": wait for the rest */
function mayGrow(i, opts) {
  var mine = forms(opts[i]);
  return opts.some(function (o, j) {
    return j !== i && forms(o).some(function (f) { return mine.some(function (m) { return f.indexOf(m + " ") === 0; }); });
  });
}

/* ---------- listening ---------- */
function quiet(yes) { try { if (window.duck) duck(yes); } catch (e) {} }
function show(text) { if (cur && cur.line) cur.line.textContent = text; }
function stop() {
  var c = cur; cur = null;
  if (!c) return;
  c.done = true; clearTimeout(c.timer);
  try { if (c.rec) c.rec.abort(); } catch (e) {}
  quiet(false);
}
function fail(message) {
  trouble = message; on = false; save();
  var line = cur && cur.line;
  stop();
  if (line) line.textContent = message;
}
function start() {
  var c = cur;
  if (!c || c.done || !on) return;
  if ($("ov") && !$("ov").hidden) { c.timer = setTimeout(start, 500); return; } /* paused behind a menu */
  if (++c.tries > 20) return show("🎤 לא שמעתי. אפשר ללחוץ על התשובה.");
  var r = c.rec = new Rec();
  r.lang = c.lang; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
  r.onstart = function () { if (c !== cur) return; quiet(true); if (!c.heard) show("🎤 מקשיב… אמרו את התשובה" + (c.lang === "en-US" ? " באנגלית" : "")); };
  r.onresult = function (e) {
    if (c !== cur || c.done || !$("ov").hidden) return;
    for (var n = e.resultIndex || 0; n < e.results.length; n++) {
      var res = e.results[n], found = -1;
      for (var a = 0; a < res.length && found < 0; a++) found = match(res[a].transcript, c.opts, !res.isFinal);
      if (found >= 0 && (res.isFinal || !mayGrow(found, c.opts))) {
        var b = c.buttons[found];
        stop(); b.click();
        return;
      }
      if (res.isFinal && found < 0 && res.length) { c.heard = true; show("🎤 שמעתי: " + String(res[0].transcript).slice(0, 40) + " · נסו שוב"); }
    }
  };
  r.onerror = function (e) {
    if (c !== cur) return;
    if (e.error === "not-allowed" || e.error === "service-not-allowed") fail("🎤 אין הרשאה למיקרופון. אשרו אותה בהגדרות הדפדפן.");
    else if (e.error === "audio-capture") fail("🎤 לא נמצא מיקרופון.");
    else if (e.error === "language-not-supported") fail("🎤 השפה לא נתמכת במכשיר הזה.");
    else if (e.error === "network") show("🎤 זיהוי הדיבור צריך אינטרנט.");
  };
  r.onend = function () { if (c !== cur || c.done) return; c.timer = setTimeout(start, 350); };
  try { r.start(); } catch (e) { c.timer = setTimeout(start, 600); }
}

/* ---------- the question panels ---------- */
function wanted(p) { return !p.hidden && p.classList.contains("solo") && p.querySelector("button.sm.w"); }
function scan() {
  var panel = [$("qp0"), $("qp1")].filter(function (p) { return p && wanted(p); })[0];
  if (cur && (!panel || cur.panel !== panel || !panel.contains(cur.buttons[0]))) stop();
  if (!panel || cur) return;
  if (panel.querySelector(".mic")) return;
  var buttons = [].slice.call(panel.querySelectorAll("button.sm.w"));
  var opts = buttons.map(function (b) { return b.textContent.replace(/^\s*\d\s*\.\s*/, ""); });
  var row = document.createElement("div"); row.className = "mic";
  var key = document.createElement("button"); key.type = "button"; key.className = "mickey";
  var line = document.createElement("span");
  row.appendChild(key); row.appendChild(line); panel.appendChild(row);
  function paint() { key.textContent = on ? "🎤 פועל" : "🎤 לענות בקול"; key.classList.toggle("on", on); }
  paint();
  key.onclick = function () {
    if (!Rec) { line.textContent = "הדפדפן הזה לא מזהה דיבור. נסו בכרום."; return; }
    on = !on; trouble = ""; save();
    stop(); paint(); line.textContent = "";
    if (on) listen();
  };
  function listen() {
    cur = { panel: panel, buttons: buttons, opts: opts, line: line, tries: 0, done: false,
      lang: /[א-ת]/.test(opts.join("")) ? "he-IL" : "en-US" };
    /* an English question is read aloud first; start after it so the microphone does not hear it */
    var waited = 0;
    var c = cur;
    show("🎤 רגע…");
    c.timer = setTimeout(function wait() {
      if (c !== cur) return;
      var talking = false;
      try { talking = speechSynthesis.speaking || speechSynthesis.pending; } catch (e) {}
      if (talking && ++waited < 12) { c.timer = setTimeout(wait, 200); return; }
      start();
    }, 250);
  }
  if (trouble) line.textContent = trouble;
  else if (on && Rec) listen();
}
[$("qp0"), $("qp1")].forEach(function (p) {
  new MutationObserver(scan).observe(p, { childList: true, attributes: true, attributeFilter: ["hidden", "class"] });
});
document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); });

/* ---------- the switch in the menu ---------- */
function save() { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} }
function label() { return !Rec ? "🎤 תשובה בקול: לא נתמך בדפדפן הזה" : "🎤 תשובה בקול: " + (on ? "פועל" : "כבוי"); }
/* ask for the microphone now, from the menu, so the permission box does not pop up mid fight */
function permission() {
  try {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); })
      .catch(function () { on = false; save(); toast("🎤 אין הרשאה למיקרופון", 3500); var b = $("micmenu"); if (b) b.textContent = label(); });
  } catch (e) {}
}
function menuButton() {
  var b = btn(label(), function () {
    if (!Rec) return;
    on = !on; trouble = ""; save(); b.textContent = label();
    if (on) permission();
  });
  b.id = "micmenu";
}

window.VOICE = { match: match, menuButton: menuButton, on: function () { return on; }, listening: function () { return !!cur; } };

var css = document.createElement("style");
css.textContent = ".qp .mic{display:flex;align-items:center;justify-content:center;gap:6px;direction:rtl;font-size:.75rem;line-height:1.2;margin-top:3px}" +
  ".qp .mic .mickey{min-width:0;width:auto;flex:none;margin:0;padding:2px 9px;font-size:.75rem;border-radius:20px;background:#4a4036;color:#efe6d4}" +
  ".qp .mic .mickey.on{background:#2f7d46;color:#fff}";
document.head.appendChild(css);
})();
