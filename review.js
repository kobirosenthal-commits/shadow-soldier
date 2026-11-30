/* Learning helpers: missed words come back sooner, the question direction can be flipped,
 * and every fight ends with a score, a personal best and the words worth repeating.
 * Loaded after worlds.js; wraps answerSide, newRound, endRound, lossScreen, showFinal and resetSave. */
(function () {
"use strict";
var KEY = "ss_review";
var DIRS = { mix: "מעורב", en: "אנגלית ← עברית", he: "עברית ← אנגלית" };
var data = { missed: {}, best: 0, dir: "mix" };
try {
  var j = JSON.parse(localStorage.getItem(KEY) || "null");
  if (j) {
    if (j.missed && typeof j.missed === "object") W.forEach(function (w) { var n = j.missed[w[0]] | 0; if (n > 0) data.missed[w[0]] = Math.min(n, 4); });
    data.best = Math.max(0, j.best | 0);
    if (DIRS.hasOwnProperty(j.dir)) data.dir = j.dir;
  }
} catch (e) {}
function keep() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
function find(en) { for (var i = 0; i < W.length; i++) if (W[i][0] === en) return W[i]; return null; }
function blank() { return { asked: 0, right: 0, points: 0, streak: 0, missed: [] }; }
var fight = [blank(), blank()], result = null;

var R = window.REVIEW = {
  data: data,
  stats: function (i) { return fight[i || 0]; },
  /* sometimes ask a missed word again; not one of the last few, so it does not repeat back to back */
  pick: function (recent) {
    var pool = [];
    Object.keys(data.missed).forEach(function (en) { if (recent.indexOf(en) < 0) for (var n = 0; n < data.missed[en]; n++) pool.push(en); });
    if (!pool.length || Math.random() >= .45) return null;
    return find(pool[Math.floor(Math.random() * pool.length)]);
  },
  reverse: function () { return data.dir === "he" || (data.dir === "mix" && Math.random() < .5); },
  label: function () { return "🔁 שאלות: " + DIRS[data.dir]; },
  cycle: function () { var keys = Object.keys(DIRS); data.dir = keys[(keys.indexOf(data.dir) + 1) % keys.length]; keep(); },
  record: function (i, en, ok) {
    if (!find(en)) return;
    var s = fight[i ? 1 : 0];
    s.asked++;
    if (ok) {
      s.right++; s.streak++; s.points += 10 + 5 * Math.min(s.streak - 1, 4);
      if (data.missed[en]) { data.missed[en]--; if (data.missed[en] <= 0) delete data.missed[en]; }
    } else {
      s.streak = 0; if (s.missed.indexOf(en) < 0) s.missed.push(en);
      data.missed[en] = Math.min(4, (data.missed[en] || 0) + 2); /* two correct answers clear it */
    }
    keep();
  },
  reset: function () { fight = [blank(), blank()]; result = null; },
  /* put the summary of the fight on the current end screen */
  show: function () {
    var online = !!(window.NET && NET.on), two = mode === 2 && !online;
    var asked = fight[0].asked + (two ? fight[1].asked : 0);
    var old = $("summary"); if (old) old.remove();
    if (!asked) return;
    if (!result) {
      result = { fresh: false };
      if (!two && fight[0].points > data.best) { result.fresh = data.best > 0; data.best = fight[0].points; keep(); }
    }
    var box = document.createElement("div"); box.id = "summary";
    function line(text, cls) { var d = document.createElement("div"); d.textContent = text; if (cls) d.className = cls; box.appendChild(d); }
    (two ? [0, 1] : [0]).forEach(function (i) {
      var s = fight[i], pct = s.asked ? Math.round(s.right / s.asked * 100) : 0;
      line("📊 " + (two ? names[i] + ": " : "") + "תשובות נכונות: " + s.right + " מתוך " + s.asked + " (" + pct + "%) · ⭐ " + s.points + " נקודות", "score");
    });
    if (!two) line(result.fresh ? "🏆 שיא חדש: " + data.best + "!" : "🏅 השיא שלך: " + data.best, result.fresh ? "record new" : "record");
    var missed = fight[0].missed.slice();
    if (two) fight[1].missed.forEach(function (en) { if (missed.indexOf(en) < 0) missed.push(en); });
    if (!missed.length) line("כל הכבוד, בלי טעויות! 🎉", "record");
    else {
      line("מילים שכדאי לחזור עליהן (לחצו כדי לשמוע):", "title");
      var list = document.createElement("div"); list.className = "words";
      missed.slice(0, 8).forEach(function (en) {
        var b = document.createElement("button"), a = document.createElement("span");
        b.className = "chip"; a.className = "en"; a.textContent = en; b.appendChild(a); b.appendChild(document.createTextNode(" = " + find(en)[1]));
        b.onclick = function () { speak(en); }; list.appendChild(b);
      });
      box.appendChild(list);
    }
    var first = $("ov").querySelector("button");
    $("ov").insertBefore(box, first);
  }
};

var css = document.createElement("style");
css.textContent = "#summary{display:flex;flex-direction:column;align-items:center;gap:3px;width:100%;max-width:620px;flex-shrink:0;background:rgba(255,255,255,.07);border-radius:12px;padding:6px 8px;font-size:.9rem}" +
  "#summary .score{font-weight:700}#summary .record.new{color:#ffe14d;font-weight:700;font-size:1.1rem}#summary .title{opacity:.85;font-size:.82rem}" +
  "#summary .words{display:flex;flex-wrap:wrap;justify-content:center;gap:4px}" +
  "#ov #summary button{min-width:0;padding:4px 8px;font-size:.82rem;font-weight:400;background:#5a2f22;color:#ffe9d0}" +
  ".qp b.he{color:#ffd98a}.qp.solo b.he{font-size:1.05rem}.qp.solo>b{flex-basis:100%}" +
  "@media (orientation:landscape) and (max-height:560px){#summary{font-size:.78rem;padding:3px 6px;gap:1px}#ov #summary button{padding:2px 6px;font-size:.72rem}#ov:has(#summary){gap:3px;padding:4px}#ov:has(#summary)>button{padding:4px 10px}}";
document.head.appendChild(css);

var baseAnswer = window.answerSide;
window.answerSide = function (f, ok) {
  var s = f.q;
  if (s && !paused) {
    var i = idxOf(f);
    if (window.NET && NET.on && NET.role === "host" && i === 1) NET.send({ k: "result", w: s.q.en, ok: !!ok }); /* the friend keeps their own record */
    else R.record(i, s.q.en, !!ok);
  }
  baseAnswer(f, ok);
};
var baseRound = window.newRound;
window.newRound = function () { R.reset(); baseRound(); };
var baseEnd = window.endRound;
window.endRound = function (w) { baseEnd(w); R.show(); };
var baseLoss = window.lossScreen;
window.lossScreen = function (tx) { baseLoss(tx); R.show(); };
var baseFinal = window.showFinal;
window.showFinal = function (txt) { baseFinal(txt); R.show(); };
var baseReset = window.resetSave;
window.resetSave = function () { data.missed = {}; data.best = 0; keep(); R.reset(); baseReset(); };
})();
