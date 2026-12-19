/* dilyor.me/gym: training log, plan and progress. Plain JS, no build step. */
(function () {
  'use strict';

  var KEY = 'dgym.v1', SKEY = 'dgym.sync', GFILE = 'dilyor-gym.json';
  var app = document.getElementById('app');
  var restEl = document.getElementById('rest');
  var sheetEl = document.getElementById('sheet');
  var sheetCard = sheetEl.querySelector('.sheet-card');
  var toastEl = document.getElementById('toast');

  /* ---------- utils ---------- */
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var todayISO = function () { return iso(new Date()); };
  var parseISO = function (s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var fmtDateShort = function (s) { var d = parseISO(s); return MON[d.getMonth()] + ' ' + d.getDate(); };
  var fmtDate = function (s) {
    if (s === todayISO()) return 'Today';
    var y = new Date(); y.setDate(y.getDate() - 1);
    if (s === iso(y)) return 'Yesterday';
    return fmtDateShort(s);
  };
  var fmtW = function (w) { return w == null || w === '' ? '' : String(Math.round(w * 100) / 100); };
  var fmtClock = function (sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + pad(sec % 60); };
  var fmtElapsed = function (ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + pad(m) : m) + ':' + pad(s % 60); };
  var fmtDur = function (ms) { var m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + pad(m % 60); };
  var num = function (v) { if (v === '' || v == null) return null; var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  var e1 = function (w, r) { return r > 0 ? w * (1 + r / 30) : 0; };
  var effR = function (s) {
    if (s.r != null) return s.r;
    var a = [s.rL, s.rR].filter(function (x) { return x != null; });
    return a.length ? Math.min.apply(null, a) : null;
  };
  var repsOf = function (s) { return s.r != null ? s.r : (s.rL || 0) + (s.rR || 0); };
  var roundTo = function (w, inc) { return inc ? Math.round(w / inc) * inc : Math.round(w); };
  var range = function (lo, hi) { return lo === hi ? String(lo) : lo + '–' + hi; };
  var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
  var ago = function (ts) {
    var s = (Date.now() - ts) / 1000;
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return fmtDate(iso(new Date(ts)));
  };

  var ic = function (p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; };
  var ICON = {
    back: ic('<path d="M15 18l-6-6 6-6"/>'),
    chev: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    check: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    up: ic('<path d="M6 15l6-6 6 6"/>'),
    down: ic('<path d="M6 9l6 6 6-6"/>'),
    x: ic('<path d="M7 7l10 10M17 7L7 17"/>'),
    swap: ic('<path d="M7 8h12l-3-3M17 16H5l3 3"/>'),
    gear: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>')
  };

  /* ---------- state ---------- */
  function fresh() {
    return { v: 1, program: clone(DEFAULT_PROGRAM), programAt: 0, sessions: clone(BASELINE), bw: {}, tomb: {}, custom: {}, active: null, settings: { sound: true }, at: 0 };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) return Object.assign(fresh(), s);
    } catch (e) { /* ignore */ }
    return fresh();
  }
  var S = load();
  var saveT = 0;
  function persist() {
    clearTimeout(saveT);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save on this device'); }
  }
  function save() { S.at = Date.now(); persist(); queueSync(); }
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(persist, 300); }

  var X = function (id) { return EX[id] || (S.custom && S.custom[id]) || { name: id, sub: '', p: [], s: [], inc: 2.5, rest: 90, cues: [], src: [], why: '' }; };
  var allEx = function () { return Object.assign({}, EX, S.custom); };
  var muscleNames = function (ex) { return ex.p.map(function (m) { return MUSCLES[m]; }).join(', '); };

  function sorted() {
    return S.sessions.slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start || 0) - (b.start || 0);
    });
  }
  function lastEntry(exId, skipId) {
    var ss = sorted();
    for (var i = ss.length - 1; i >= 0; i--) {
      if (ss[i].id === skipId) continue;
      var e = ss[i].entries.find(function (x) { return x.ex === exId && x.sets.some(function (s) { return effR(s) > 0; }); });
      if (e) return { s: ss[i], e: e };
    }
    return null;
  }
  function historyOf(exId) {
    return sorted().map(function (s) {
      var e = s.entries.find(function (x) { return x.ex === exId && x.sets.length; });
      return e ? { s: s, e: e } : null;
    }).filter(Boolean);
  }
  function metric(ex, st) { var r = effR(st) || 0; return ex.bw ? r : e1(st.w || 0, r); }
  function bestSet(ex, e) {
    var b = null;
    e.sets.forEach(function (st) {
      var m = metric(ex, st);
      if (m > 0 && (!b || m > b.m)) b = { m: m, w: st.w || 0, r: effR(st) };
    });
    return b;
  }
  function allPRs() {
    var best = {}, out = [];
    sorted().forEach(function (s) {
      s.entries.forEach(function (e) {
        var ex = X(e.ex), b = bestSet(ex, e);
        if (!b) return;
        if (best[e.ex] != null && b.m > best[e.ex] + 1e-6) out.push({ date: s.date, sid: s.id, ex: e.ex, m: b.m, w: b.w, r: b.r });
        if (best[e.ex] == null || b.m > best[e.ex]) best[e.ex] = b.m;
      });
    });
    return out;
  }
  function prsFor(sess) {
    var out = [];
    sess.entries.forEach(function (e) {
      var ex = X(e.ex), b = bestSet(ex, e), prev = null;
      if (!b) return;
      S.sessions.forEach(function (s) {
        if (s.id === sess.id) return;
        s.entries.forEach(function (x) {
          if (x.ex !== e.ex) return;
          var bb = bestSet(ex, x);
          if (bb && (prev == null || bb.m > prev)) prev = bb.m;
        });
      });
      if (prev != null && b.m > prev + 1e-6) out.push({ ex: e.ex, w: b.w, r: b.r, m: b.m });
    });
    return out;
  }
  function volumeOf(s) {
    return sum(s.entries.map(function (e) { return sum(e.sets.map(function (st) { return (st.w || 0) * repsOf(st); })); }));
  }
  function setsOf(s) { return sum(s.entries.map(function (e) { return e.sets.length; })); }
  function nextDayIdx() {
    var days = S.program.days, ss = sorted();
    for (var i = ss.length - 1; i >= 0; i--) {
      var k = days.findIndex(function (d) { return d.id === ss[i].dayId; });
      if (k >= 0) return (k + 1) % days.length;
    }
    return 0;
  }
  function estMin(day) {
    var sec = sum(day.items.map(function (it) { var ex = X(it.ex); return it.sets * (ex.rest + (ex.uni ? 90 : 45)); }));
    return Math.max(10, Math.round(sec / 300) * 5);
  }
  function muscleSets(sessions) {
    var m = {};
    Object.keys(MUSCLES).forEach(function (k) { m[k] = 0; });
    sessions.forEach(function (s) {
      s.entries.forEach(function (e) {
        var ex = X(e.ex), n = e.sets.filter(function (st) { return effR(st) > 0; }).length;
        ex.p.forEach(function (k) { if (k in m) m[k] += n; });
        (ex.s || []).forEach(function (k) { if (k in m) m[k] += n / 2; });
      });
    });
    return m;
  }
  function plannedSets() {
    var m = {};
    Object.keys(MUSCLES).forEach(function (k) { m[k] = 0; });
    S.program.days.forEach(function (d) {
      d.items.forEach(function (it) {
        var ex = X(it.ex);
        ex.p.forEach(function (k) { if (k in m) m[k] += it.sets; });
        (ex.s || []).forEach(function (k) { if (k in m) m[k] += it.sets / 2; });
      });
    });
    return m;
  }
  var toRows = function (m) { return Object.keys(MUSCLES).map(function (k) { return { label: MUSCLES[k], v: m[k] }; }); };
  function weekDates() {
    var d = new Date(), wd = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - wd);
    var out = [];
    for (var i = 0; i < 7; i++) { var x = new Date(d); x.setDate(d.getDate() + i); out.push(iso(x)); }
    return out;
  }
  function lastNDays(n) {
    var d = new Date(); d.setDate(d.getDate() - (n - 1));
    var from = iso(d);
    return S.sessions.filter(function (s) { return s.date >= from; });
  }

  /* ---------- suggestion: double progression ---------- */
  function suggest(exId, item, skipId) {
    var ex = X(exId), lo = item.lo, hi = item.hi, n = item.sets, mid = Math.round((lo + hi) / 2);
    var inc = ex.inc || 2.5;
    var src = lastEntry(exId, skipId), via = null, f = 1;
    if (!src && ex.alt) {
      var a = lastEntry(ex.alt.id, skipId);
      if (a) { src = a; via = X(ex.alt.id).name; f = ex.alt.f; }
    }
    var fill = function (v) { return Array.from({ length: n }, function () { return v; }); };
    var fmt = function (w) { return fmtW(w) + ' kg' + (ex.perSide ? ' per side' : ''); };
    if (!src) {
      return {
        w: null, reps: fill(ex.bw ? lo : mid), kind: 'new', prev: [],
        note: ex.bw ? 'Aim for ' + range(lo, hi) + ' slow, controlled reps.' : 'First time: pick a weight you can lift about ' + mid + ' times with 1–2 reps left, and keep it for every set.'
      };
    }
    var sets = src.e.sets.filter(function (s) { return effR(s) > 0; }).map(function (s) { return { w: (s.w || 0) * f, r: effR(s) }; });
    var prev = via ? [] : src.e.sets;
    var reps = sets.map(function (s) { return s.r; });
    if (ex.bw) {
      var allTopBw = reps.every(function (r) { return r >= hi; });
      return {
        w: null, prev: prev, kind: allTopBw ? 'up' : 'keep',
        reps: Array.from({ length: n }, function (_, i) { var r = reps[i] != null ? reps[i] : reps[reps.length - 1]; return Math.max(lo, Math.min(hi + 5, r + 1)); }),
        note: allTopBw ? 'Past ' + hi + ' on every set: slow the lowering to 3 s or hold a light dumbbell.' : 'Beat last time: ' + reps.join(' · ') + ' reps.'
      };
    }
    var top = Math.max.apply(null, sets.map(function (s) { return s.w; }));
    var wr = sets.filter(function (s) { return Math.abs(s.w - top) < 1e-6; }).map(function (s) { return s.r; });
    var avg = sum(wr) / wr.length, mx = Math.max.apply(null, wr), mn = Math.min.apply(null, wr);
    var bestE = Math.max.apply(null, sets.map(function (s) { return e1(s.w, s.r); }));
    var base = via ? roundTo(top, inc) : top;
    var w, kind, note, tgt;
    if (wr.every(function (r) { return r >= hi; }) || (avg >= hi && mn >= hi - 2)) {
      if (mx > hi + 4) {
        w = Math.min(roundTo(bestE / (1 + mid / 30), inc), roundTo(top * 1.25, inc));
        w = Math.max(w, base + inc);
        kind = 'jump'; tgt = fill(mid);
        note = mx + ' reps is way past ' + hi + '. Jump to ' + fmt(w) + ' and aim for ' + range(lo, hi) + '.';
      } else {
        w = base + inc; kind = 'up';
        var est = Math.max(lo, Math.min(hi, Math.floor(30 * (bestE / w - 1)) - 1));
        tgt = fill(est);
        note = 'You hit the top of the range. Add weight: ' + fmt(w) + ', aim for ' + est + '+ reps.';
      }
    } else if (wr[0] < lo - 2) {
      w = roundTo(bestE / (1 + mid / 30), inc);
      if (w >= top) w = base - inc;
      w = Math.max(w, inc); kind = 'down'; tgt = fill(mid);
      note = 'Too heavy for ' + range(lo, hi) + ' last time. Use ' + fmt(w) + ' for every set.';
    } else {
      w = base; kind = 'keep';
      tgt = Array.from({ length: n }, function (_, i) { var r = wr[i] != null ? wr[i] : wr[wr.length - 1]; return r >= hi ? r : Math.max(lo, Math.min(hi, r + 1)); });
      note = wr[0] < lo ? 'Stay at ' + fmt(w) + ' and get ' + lo + ' reps on every set.' : 'Stay at ' + fmt(w) + ' and beat last time: ' + wr.join(' · ') + '.';
    }
    if (via) {
      w = Math.max(inc, roundTo(bestE / (1 + mid / 30), inc));
      kind = 'new'; tgt = fill(mid);
      note = 'New exercise. Start around ' + fmt(w) + ' (from your ' + via.toLowerCase() + ') and aim for ' + range(lo, hi) + '.';
    }
    if (ex.uni) note += ' Left arm first; the right stops at the left\'s reps.';
    return { w: w, reps: tgt, kind: kind, note: note, prev: prev };
  }

  /* ---------- UI helpers ---------- */
  var charts = [];
  var ui = { day: null, edit: false, exSel: null, pick: null };
  var prevRoute = '';

  function thumb(ex) {
    return ex.img
      ? '<span class="thumb"><img src="img/' + ex.img + '_0.jpg" alt="" loading="lazy"></span>'
      : '<span class="thumb ph">' + esc((ex.name || '?').charAt(0)) + '</span>';
  }
  function anim(ex) {
    if (!ex.img) return '';
    return '<div class="anim"><img src="img/' + ex.img + '_0.jpg" alt="' + esc(ex.name) + ', start position" loading="lazy"><img src="img/' + ex.img + '_1.jpg" alt="' + esc(ex.name) + ', end position" loading="lazy"></div>';
  }
  function srcLinks(keys) {
    if (!keys || !keys.length) return '';
    return '<p class="src">Research: ' + keys.map(function (k) {
      var s = SOURCES[k];
      return s ? '<a href="' + s.u + '" target="_blank" rel="noopener">' + esc(s.t.split('. ')[0]) + '</a>' : '';
    }).filter(Boolean).join(' · ') + '</p>';
  }
  function tile(label, value, delta) {
    return '<div class="stat"><div class="label">' + label + '</div><div class="value">' + value + '</div>' + (delta ? '<div class="delta">' + delta + '</div>' : '') + '</div>';
  }
  function chartSlot(spec) { charts.push(spec); return '<div class="chart" data-chart="' + (charts.length - 1) + '"></div>'; }
  function backBtn() { return '<button class="btn sm ghost" data-act="back" style="margin-bottom:14px">' + ICON.back + 'Back</button>'; }
  function fmtVol(v) { return Math.round(v).toLocaleString('en-US') + '<small>kg</small>'; }
  function setStr(st, ex) {
    var w = ex && ex.bw && !st.w ? '' : fmtW(st.w || 0) + '×';
    var r = st.r != null ? st.r : (st.rL != null ? st.rL : '–') + '/' + (st.rR != null ? st.rR : '–');
    return w + r;
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { toastEl.hidden = true; }, 2400);
  }
  function openSheet(html) {
    sheetCard.innerHTML = html;
    sheetEl.hidden = false;
    document.body.style.overflow = 'hidden';
    sheetCard.scrollTop = 0;
  }
  function closeSheet() {
    sheetEl.hidden = true;
    document.body.style.overflow = '';
    ui.pick = null;
  }

  /* ---------- views ---------- */
  function vToday() {
    var d = new Date(), hr = d.getHours();
    var greet = hr < 5 ? 'Late one' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    var days = S.program.days, ni = nextDayIdx(), day = days[ni];
    var h = '<div class="head"><div><p class="eyebrow">' + WD[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate() + '</p><h1>' + greet + ', Dilyor</h1></div><a class="icon-btn mobile-only" href="#/settings" aria-label="Settings">' + ICON.gear + '</a></div>';

    var hero;
    if (S.active) {
      var a = S.active, tot = sum(a.entries.map(function (e) { return e.sets.length; })), dn = sum(a.entries.map(function (e) { return e.sets.filter(function (s) { return s.done; }).length; }));
      hero = '<section class="card hero"><p class="eyebrow">In progress</p><div class="title">' + esc(a.name) + '</div><p class="muted">' + dn + ' of ' + tot + ' sets · started ' + ago(a.start) + '</p>' +
        '<div class="wo-progress" style="margin:16px 0 18px"><i style="width:' + (tot ? Math.round(100 * dn / tot) : 0) + '%"></i></div>' +
        '<a class="btn lg accent block" href="#/workout">Resume workout</a></section>';
    } else {
      var planned = sorted().some(function (s) { return days.some(function (x) { return x.id === s.dayId; }); });
      hero = '<section class="card hero"><p class="eyebrow">Next up · day ' + (ni + 1) + ' of ' + days.length + '</p>' +
        '<div class="title">' + esc(day.name) + '</div>' +
        '<p class="muted">' + esc(day.focus) + ' · ' + day.items.length + ' exercises · about ' + estMin(day) + ' min</p>' +
        '<div class="hero-thumbs">' + day.items.map(function (it) { return thumb(X(it.ex)); }).join('') + '</div>' +
        '<ul class="hero-list">' + day.items.map(function (it) {
          var ex = X(it.ex), sg = suggest(it.ex, it);
          return '<li><span>' + esc(ex.name) + '</span><span class="muted">' + it.sets + ' × ' + range(it.lo, it.hi) + (sg.w != null ? ' · ' + fmtW(sg.w) + ' kg' + (ex.perSide ? '/side' : '') : '') + '</span></li>';
        }).join('') + '</ul>' +
        (planned ? '' : '<div class="hint neutral"><span>Weights come from your Dec 17–18 log. Tap ✓ after each set; the rest timer starts on its own.</span></div>') +
        '<div class="row"><button class="btn lg accent" style="flex:1" data-act="start" data-d="' + ni + '">Start workout</button><button class="btn lg ghost" data-act="pickDay">Other</button></div></section>';
    }

    var wk = weekDates(), trained = {};
    S.sessions.forEach(function (s) { trained[s.date] = true; });
    var cnt = wk.filter(function (x) { return trained[x]; }).length;
    var week = '<section class="card"><div class="row between"><h3>This week</h3><span class="muted small">' + cnt + ' of ' + days.length + ' workouts</span></div>' +
      '<div class="week" style="margin-top:14px">' + wk.map(function (x, i) {
        return '<div><div class="d">' + 'MTWTFSS'.charAt(i) + '</div><div class="dot' + (trained[x] ? ' on' : '') + (x === todayISO() ? ' today' : '') + '">' + parseISO(x).getDate() + '</div></div>';
      }).join('') + '</div></section>';

    var wkSessions = S.sessions.filter(function (s) { return s.date >= wk[0] && s.date <= wk[6]; });
    var setsWk = sum(wkSessions.map(setsOf));
    var plannedTotal = sum(S.program.days.map(function (d) { return sum(d.items.map(function (it) { return it.sets; })); }));
    var tiles = '<div class="grid g2m">' +
      '<div class="card">' + tile('Sets this week', setsWk, 'of ' + plannedTotal + ' planned') + '</div>' +
      '<div class="card">' + tile('Workouts logged', S.sessions.length, S.sessions.length ? 'since ' + fmtDateShort(sorted()[0].date) : 'none yet') + '</div></div>';

    var prs = allPRs().slice(-4).reverse();
    var prCard = '<section class="card"><h3>Recent records</h3>' + (prs.length ? '<div style="margin-top:6px">' + prs.map(function (p) {
      var ex = X(p.ex);
      return '<a class="list-row" href="#/ex/' + p.ex + '">' + thumb(ex) + '<div class="grow"><div class="t">' + esc(ex.name) + '</div><div class="s">' + (ex.bw ? p.r + ' reps' : fmtW(p.w) + ' kg' + (ex.perSide ? '/side' : '') + ' × ' + p.r + ' · est. max ' + Math.round(p.m) + ' kg') + '</div></div><span class="tag accent">' + fmtDate(p.date) + '</span></a>';
    }).join('') + '</div>' : '<p class="muted small" style="margin-top:6px">Beat a previous best and it shows up here.</p>') + '</section>';

    var recent = sorted().slice(-3).reverse();
    var recentCard = '<section class="card"><div class="row between"><h3>Recent workouts</h3><a class="small muted" href="#/progress">All</a></div><div style="margin-top:6px">' + (recent.length ? recent.map(sessRow).join('') : '<p class="muted small">Nothing yet.</p>') + '</div></section>';

    var bwList = Object.keys(S.bw).filter(function (k) { return S.bw[k] && S.bw[k].kg != null; }).sort();
    var lastBw = bwList.length ? S.bw[bwList[bwList.length - 1]] : null;
    var bwCard = '<section class="card"><div class="row between"><h3>Bodyweight</h3><span class="muted small">' + (lastBw ? fmtW(lastBw.kg) + ' kg · ' + fmtDate(bwList[bwList.length - 1]) : 'not logged yet') + '</span></div>' +
      '<form class="inline-form" data-form="bw" style="margin-top:12px"><input class="input" name="kg" inputmode="decimal" placeholder="Today, kg" aria-label="Bodyweight in kg"><button class="btn">Log</button></form></section>';

    return h + '<div class="wide-2"><div class="stack">' + hero + week + '</div><div class="stack">' + tiles + prCard + recentCard + bwCard + '</div></div>';
  }

  function sessRow(s) {
    var dur = s.end && s.start ? ' · ' + fmtDur(s.end - s.start) : '';
    return '<a class="list-row" href="#/s/' + encodeURIComponent(s.id) + '"><div class="grow"><div class="t">' + esc(s.name) + '</div><div class="s">' + fmtDate(s.date) + ' · ' + setsOf(s) + ' sets' + dur + '</div></div>' + ICON.chev + '</a>';
  }

  function counts() {
    var a = S.active;
    var tot = sum(a.entries.map(function (e) { return e.sets.length; }));
    var dn = sum(a.entries.map(function (e) { return e.sets.filter(function (s) { return s.done; }).length; }));
    return [dn, tot];
  }
  function vWorkout() {
    var a = S.active, c = counts();
    return '<div class="wo-bar"><a class="icon-btn" href="#/today" aria-label="Back to today">' + ICON.back + '</a><div class="grow"><div class="t">' + esc(a.name) + '</div><div class="s"><span id="elapsed">' + fmtElapsed(Date.now() - a.start) + '</span> · <span id="wo-count">' + c[0] + ' of ' + c[1] + ' sets</span></div></div><button class="btn sm accent" data-act="finish">Finish</button></div>' +
      '<div class="wo-progress"><i id="wo-prog" style="width:' + (c[1] ? Math.round(100 * c[0] / c[1]) : 0) + '%"></i></div>' +
      a.entries.map(wxHTML).join('') +
      '<div class="wx-actions" style="justify-content:center;margin-top:4px"><button class="btn ghost" data-act="addEx">' + ICON.plus + 'Add exercise</button></div>' +
      '<div class="wo-finish"><button class="btn lg block" data-act="finish">Finish workout</button><button class="btn block danger" style="margin-top:10px" data-act="discard">Discard workout</button></div>';
  }
  function weightPh(e, j) {
    for (var k = j - 1; k >= 0; k--) if (e.sets[k].w != null) return e.sets[k].w;
    var sg = e.sug || {};
    if (sg.w != null) return sg.w;
    var pv = (sg.prev || [])[j] || (sg.prev || [])[(sg.prev || []).length - 1];
    return pv ? pv.w : null;
  }
  function repsPh(e, j) {
    var r = (e.sug && e.sug.reps) || [];
    return r[j] != null ? r[j] : r.length ? r[r.length - 1] : e.lo;
  }
  function wxHTML(e, i) {
    var ex = X(e.ex), n = e.sets.length;
    var dn = e.sets.filter(function (s) { return s.done; }).length, all = n > 0 && dn === n;
    var sg = e.sug || {};
    var hot = sg.kind === 'up' || sg.kind === 'jump';
    var arrow = { up: '↑', jump: '↑', down: '↓', keep: '→', 'new': '★' }[sg.kind] || '•';
    return '<section class="wx' + (e.open ? ' open' : '') + (all ? ' done' : '') + '" data-wx="' + i + '">' +
      '<button class="wx-head" data-act="wxToggle" data-i="' + i + '">' + thumb(ex) + '<span class="grow"><span class="name">' + esc(ex.name) + '</span><span class="meta">' + n + ' × ' + range(e.lo, e.hi) + ' reps' + (sg.w != null ? ' · ' + fmtW(sg.w) + ' kg' + (ex.perSide ? '/side' : '') : '') + '</span></span><span class="count">' + (all ? '✓ Done' : dn + '/' + n) + '</span></button>' +
      '<div class="wx-body"><div class="wx-top">' + anim(ex) + '<div>' +
      '<div class="target"><span class="tag">' + range(e.lo, e.hi) + ' reps</span><span class="tag">' + esc(e.rir) + ' reps left in the tank</span><span class="tag">Rest ' + fmtClock(ex.rest) + '</span>' + (ex.perSide ? '<span class="tag">kg per side</span>' : '') + '</div>' +
      (sg.note ? '<div class="hint' + (hot ? '' : ' neutral') + '"><b>' + arrow + '</b><span>' + esc(sg.note) + '</span></div>' : '') +
      (ex.cues && ex.cues.length ? '<details class="cues-d"><summary>Form cues</summary><ol class="cues">' + ex.cues.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol></details>' : '') +
      '</div></div>' +
      '<table class="sets"><thead><tr><th>Set</th><th>Last</th><th>' + (ex.perSide ? 'kg/side' : 'kg') + '</th><th>' + (ex.uni ? 'L · R' : 'Reps') + '</th><th></th></tr></thead><tbody>' +
      e.sets.map(function (s, j) { return setRow(e, i, s, j, ex); }).join('') + '</tbody></table>' +
      '<textarea class="note-in" rows="1" placeholder="Note: seat setting, how it felt" data-note="' + i + '">' + esc(e.note) + '</textarea>' +
      '<div class="wx-actions"><button class="btn sm soft" data-act="addSet" data-i="' + i + '">' + ICON.plus + 'Set</button>' +
      (n > 1 ? '<button class="btn sm soft" data-act="rmSet" data-i="' + i + '">− Set</button>' : '') +
      '<button class="btn sm soft" data-act="swap" data-i="' + i + '">' + ICON.swap + 'Swap</button>' +
      '<button class="btn sm soft" data-act="rmEx" data-i="' + i + '">Remove</button></div>' +
      '</div></section>';
  }
  function setRow(e, i, s, j, ex) {
    var pv = ((e.sug && e.sug.prev) || [])[j];
    var prev = pv ? setStr(pv, ex) : '–';
    var wph = ex.bw ? 'BW' : fmtW(weightPh(e, j));
    var rph = repsPh(e, j);
    var wv = s.w == null || (ex.bw && s.w === 0) ? '' : fmtW(s.w);
    var at = ' data-i="' + i + '" data-j="' + j + '"';
    var v = function (x) { return x == null ? '' : x; };
    var reps = ex.uni
      ? '<div class="lr"><input class="num" inputmode="numeric" data-in="rL"' + at + ' value="' + v(s.rL) + '" placeholder="' + rph + '" aria-label="Left reps"><input class="num" inputmode="numeric" data-in="rR"' + at + ' value="' + v(s.rR) + '" placeholder="' + rph + '" aria-label="Right reps"></div>'
      : '<input class="num" inputmode="numeric" data-in="r"' + at + ' value="' + v(s.r) + '" placeholder="' + rph + '" aria-label="Reps">';
    return '<tr class="' + (s.done ? 'done' : '') + '"><td><span class="set-n">' + (j + 1) + '</span></td><td class="prev">' + prev + '</td>' +
      '<td><input class="num" inputmode="decimal" data-in="w"' + at + ' value="' + wv + '" placeholder="' + wph + '" aria-label="Weight"></td><td>' + reps + '</td>' +
      '<td><button class="tick" data-act="tick"' + at + ' aria-label="Log set ' + (j + 1) + '">' + ICON.check + '</button></td></tr>';
  }

  function vProgram() {
    var days = S.program.days;
    if (ui.day == null || ui.day >= days.length) ui.day = nextDayIdx();
    var di = ui.day, day = days[di];
    var h = '<div class="head"><div><p class="eyebrow">Plan</p><h1>' + esc(S.program.name) + '</h1></div><button class="btn sm' + (ui.edit ? '' : ' ghost') + '" data-act="editToggle">' + (ui.edit ? 'Done' : 'Edit') + '</button></div>' +
      '<p class="muted" style="max-width:62ch">' + days.length + ' workouts on rotation: do them in order, on any ' + days.length + ' days a week. Every muscle is trained twice a week with 10–20 hard sets, and the weight goes up once you hit the top of the rep range on every set.</p>' +
      '<div class="chips day-tabs" style="margin-top:16px">' + days.map(function (d, k) { return '<button class="chip' + (k === di ? ' on' : '') + '" data-act="dayTab" data-d="' + k + '">' + esc(d.name) + '</button>'; }).join('') + '</div>';
    var card = '<section class="card"><div class="row between"><div><h3>' + esc(day.name) + '</h3><div class="muted small">' + esc(day.focus) + ' · about ' + estMin(day) + ' min</div></div>' +
      (S.active ? '' : '<button class="btn sm accent" data-act="start" data-d="' + di + '">Start</button>') + '</div><div class="divider" style="margin-bottom:2px"></div>' +
      day.items.map(function (it, k) { return progRow(it, k); }).join('') +
      (ui.edit ? '<div class="wx-actions" style="margin-top:12px"><button class="btn sm soft" data-act="addItem">' + ICON.plus + 'Add exercise</button><button class="btn sm danger" data-act="resetProgram">Reset to recommended plan</button></div>' : '') +
      '</section>';
    var chart = '<div><h2>Weekly sets per muscle</h2><div class="card">' + chartSlot({ type: 'bars', rows: function () { return toRows(plannedSets()); }, band: [10, 20] }) +
      '<p class="muted small" style="margin:12px 0 0">If you do all ' + days.length + ' workouts in a week. Main muscle counts as 1 set, helper muscles as ½. Shaded: 10–20 sets, where growth is best supported.</p></div></div>';
    return h + '<div class="wide-2"><div>' + card + '</div>' + chart + '</div>';
  }
  function progRow(it, k) {
    var ex = X(it.ex);
    if (!ui.edit) {
      return '<a class="ex-row" href="#/ex/' + it.ex + '">' + thumb(ex) + '<span class="grow"><span class="name">' + esc(ex.name) + '</span><span class="meta">' + it.sets + ' × ' + range(it.lo, it.hi) + ' · ' + esc(it.rir) + ' reps left · rest ' + fmtClock(ex.rest) + '</span></span>' + ICON.chev + '</a>';
    }
    var inp = function (f, label) { return '<label>' + label + '<input class="mini-input" inputmode="numeric" data-pin="' + f + '" data-k="' + k + '" value="' + it[f] + '"></label>'; };
    return '<div class="ex-row">' + thumb(ex) + '<div class="grow"><div class="name">' + esc(ex.name) + '</div><div class="edit-grid">' + inp('sets', 'Sets') + inp('lo', 'Min reps') + inp('hi', 'Max reps') + '</div></div>' +
      '<div class="edit-controls"><button class="icon-btn" data-act="mvItem" data-k="' + k + '" data-d="-1" aria-label="Move up">' + ICON.up + '</button><button class="icon-btn" data-act="mvItem" data-k="' + k + '" data-d="1" aria-label="Move down">' + ICON.down + '</button>' +
      '<button class="icon-btn" data-act="swapItem" data-k="' + k + '" aria-label="Swap exercise">' + ICON.swap + '</button><button class="icon-btn" data-act="rmItem" data-k="' + k + '" aria-label="Remove">' + ICON.x + '</button></div></div>';
  }

  function vEx(id) {
    var ex = X(id), hist = historyOf(id);
    var h = '<div class="head"><div>' + backBtn() + '<p class="eyebrow">' + esc(ex.sub) + (ex.p.length ? ' · ' + muscleNames(ex) : '') + '</p><h1>' + esc(ex.name) + '</h1></div></div>';
    var works = ex.p.map(function (m) { return '<span class="tag accent">' + MUSCLES[m] + '</span>'; }).concat((ex.s || []).map(function (m) { return '<span class="tag">' + MUSCLES[m] + '</span>'; })).join(' ');
    var left = (ex.img ? '<div class="detail-media">' + anim(ex) + '</div>' : '') +
      '<section class="card"><div class="target" style="margin-bottom:12px">' + works + '</div><h3>Why it\'s in your plan</h3><p class="muted" style="margin-top:6px">' + esc(ex.why || '') + '</p>' + srcLinks(ex.src) + '</section>' +
      (ex.cues && ex.cues.length ? '<h2>How to do it</h2><section class="card"><ol class="cues">' + ex.cues.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol></section>' : '');
    var right = '<h2>Your progress</h2><section class="card">';
    if (hist.length) {
      var pts = hist.map(function (x) {
        var b = bestSet(ex, x.e);
        return b ? { x: parseISO(x.s.date).getTime(), y: ex.bw ? b.r : Math.round(b.m * 10) / 10, tip: '<b>' + fmtDateShort(x.s.date) + '</b><br>' + (ex.bw ? b.r + ' reps' : fmtW(b.w) + ' kg × ' + b.r + '<br>est. max ' + Math.round(b.m) + ' kg') } : null;
      }).filter(Boolean);
      var bestV = Math.max.apply(null, pts.map(function (p) { return p.y; }));
      var first = pts[0].y, d = first ? Math.round(100 * (pts[pts.length - 1].y - first) / first) : 0;
      right += tile(ex.bw ? 'Best set, reps' : 'Estimated 1-rep max', ex.bw ? bestV : Math.round(bestV) + '<small>kg</small>', pts.length > 1 ? (d >= 0 ? '+' : '') + d + '% since ' + fmtDateShort(hist[0].s.date) : 'from your best set') +
        '<div style="margin-top:12px">' + chartSlot({ type: 'line', pts: pts, unit: ex.bw ? '' : ' kg' }) + '</div>';
      right += '</section><h2>History</h2><section class="card"><table class="hist-table">' + hist.slice().reverse().map(function (x) {
        return '<tr><td><a href="#/s/' + encodeURIComponent(x.s.id) + '" style="text-decoration:none">' + x.e.sets.map(function (st) { return setStr(st, ex); }).join(' · ') + '</a>' + (x.e.note ? '<div class="muted small">' + esc(x.e.note) + '</div>' : '') + '</td><td>' + fmtDate(x.s.date) + '</td></tr>';
      }).join('') + '</table>';
    } else {
      right += '<div class="chart-empty">No sets logged yet. Your chart starts after the first workout.</div>';
    }
    right += '</section>';
    return h + '<div class="wide-2"><div>' + left + '</div><div>' + right + '</div></div>';
  }

  function vProgress() {
    var ss = sorted(), seen = {}, ids = [];
    for (var i = ss.length - 1; i >= 0; i--) ss[i].entries.forEach(function (e) { if (!seen[e.ex] && e.sets.length) { seen[e.ex] = 1; ids.push(e.ex); } });
    if (!ui.exSel || ids.indexOf(ui.exSel) < 0) ui.exSel = ids[0];
    var h = '<div class="head"><div><p class="eyebrow">Progress</p><h1>How it\'s going</h1></div></div>';
    var exPart = '';
    if (ids.length) {
      var ex = X(ui.exSel), hist = historyOf(ui.exSel);
      var pts = hist.map(function (x) {
        var b = bestSet(ex, x.e);
        return b ? { x: parseISO(x.s.date).getTime(), y: ex.bw ? b.r : Math.round(b.m * 10) / 10, tip: '<b>' + fmtDateShort(x.s.date) + '</b><br>' + (ex.bw ? b.r + ' reps' : fmtW(b.w) + ' kg × ' + b.r + '<br>est. max ' + Math.round(b.m) + ' kg') } : null;
      }).filter(Boolean);
      var last = hist[hist.length - 1];
      var bestV = pts.length ? Math.max.apply(null, pts.map(function (p) { return p.y; })) : 0;
      exPart = '<div class="chips" style="margin-bottom:10px">' + ids.map(function (id) { return '<button class="chip' + (id === ui.exSel ? ' on' : '') + '" data-act="exSel" data-id="' + id + '">' + esc(X(id).name) + '</button>'; }).join('') + '</div>' +
        '<section class="card"><div class="row between" style="align-items:flex-start">' + tile(ex.bw ? 'Best set, reps' : 'Estimated 1-rep max', ex.bw ? bestV : Math.round(bestV) + '<small>kg</small>', 'Last: ' + last.e.sets.map(function (st) { return setStr(st, ex); }).join(' · ') + ' · ' + fmtDate(last.s.date)) +
        '<a class="btn sm ghost" href="#/ex/' + ui.exSel + '">Details</a></div><div style="margin-top:12px">' + chartSlot({ type: 'line', pts: pts }) + '</div>' +
        '<p class="muted small" style="margin:8px 0 0">' + (ex.bw ? 'Most reps in one set, per workout.' : 'Estimated from your best set each workout (weight × reps). Goes up when either goes up.') + '</p></section>';
    } else {
      exPart = '<section class="card"><div class="chart-empty">Log a workout to see progress.</div></section>';
    }
    var musc = '<h2>Sets per muscle, last 7 days</h2><section class="card">' + chartSlot({ type: 'bars', rows: function () { return toRows(muscleSets(lastNDays(7))); }, band: [10, 20] }) +
      '<p class="muted small" style="margin:12px 0 0">Shaded: the 10–20 hard sets a week linked to the most growth. Main muscle 1 set, helpers ½.</p></section>';

    var bwKeys = Object.keys(S.bw).filter(function (k) { return S.bw[k] && S.bw[k].kg != null; }).sort();
    var bwPts = bwKeys.map(function (k) { return { x: parseISO(k).getTime(), y: S.bw[k].kg, tip: '<b>' + fmtDateShort(k) + '</b><br>' + fmtW(S.bw[k].kg) + ' kg' }; });
    var bw = '<h2>Bodyweight</h2><section class="card"><form class="inline-form" data-form="bw"><input class="input" name="kg" inputmode="decimal" placeholder="Today, kg" aria-label="Bodyweight in kg"><button class="btn">Log</button></form>' +
      (bwPts.length ? '<div style="margin-top:14px">' + chartSlot({ type: 'line', pts: bwPts, h: 170 }) + '</div>' : '<p class="muted small" style="margin:12px 0 0">Log it a few mornings a week, same time, to see the trend.</p>') + '</section>';
    var histCard = '<h2>All workouts</h2><section class="card">' + (ss.length ? ss.slice().reverse().map(sessRow).join('') : '<p class="muted">Nothing yet.</p>') + '</section>';
    return h + '<div class="wide-2"><div>' + exPart + bw + '</div><div>' + musc + histCard + '</div></div>';
  }

  function vSession(id) {
    var s = S.sessions.find(function (x) { return x.id === id; });
    if (!s) return '<div class="head"><div>' + backBtn() + '<h1>Workout not found</h1></div></div>';
    var dur = s.end && s.start ? fmtDur(s.end - s.start) : '–';
    var h = '<div class="head"><div>' + backBtn() + '<p class="eyebrow">' + WD[parseISO(s.date).getDay()] + ', ' + fmtDateShort(s.date) + '</p><h1>' + esc(s.name) + '</h1></div></div>';
    var stats = '<div class="summary-big" style="margin-top:0">' + tile('Time', dur) + tile('Sets', setsOf(s)) + tile('Volume', fmtVol(volumeOf(s))) + '</div>';
    var entries = s.entries.map(function (e, ei) {
      var ex = X(e.ex), uni = ex.uni || e.sets.some(function (st) { return st.rL != null || st.rR != null; });
      var at = function (j) { return ' data-sid="' + esc(s.id) + '" data-e="' + ei + '" data-j="' + j + '"'; };
      var v = function (x) { return x == null ? '' : x; };
      return '<section class="card"><a class="row" href="#/ex/' + e.ex + '" style="text-decoration:none">' + thumb(ex) + '<div class="grow"><h3>' + esc(ex.name) + '</h3>' + (e.note ? '<div class="muted small">' + esc(e.note) + '</div>' : '') + '</div>' + ICON.chev + '</a>' +
        '<table class="sets" style="margin-top:8px"><thead><tr><th>Set</th><th>kg</th><th>' + (uni ? 'L · R' : 'Reps') + '</th><th></th></tr></thead><tbody>' +
        e.sets.map(function (st, j) {
          return '<tr><td><span class="set-n">' + (j + 1) + '</span></td><td><input class="num" inputmode="decimal" data-sin="w"' + at(j) + ' value="' + (ex.bw && !st.w ? '' : fmtW(st.w || 0)) + '"' + (ex.bw ? ' placeholder="BW"' : '') + ' aria-label="Weight"></td><td>' +
            (uni ? '<div class="lr"><input class="num" inputmode="numeric" data-sin="rL"' + at(j) + ' value="' + v(st.rL) + '" aria-label="Left reps"><input class="num" inputmode="numeric" data-sin="rR"' + at(j) + ' value="' + v(st.rR) + '" aria-label="Right reps"></div>'
              : '<input class="num" inputmode="numeric" data-sin="r"' + at(j) + ' value="' + v(st.r) + '" aria-label="Reps">') +
            '</td><td><button class="tick" data-act="sDelSet"' + at(j) + ' aria-label="Delete set">' + ICON.x + '</button></td></tr>';
        }).join('') + '</tbody></table></section>';
    }).join('');
    return h + stats + '<p class="muted small">Tap a number to fix it; changes save on their own.</p><div class="grid g2" style="margin-top:12px">' + entries + '</div>' +
      '<div class="row" style="margin-top:22px"><button class="btn sm danger" data-act="delSession" data-id="' + esc(s.id) + '">Delete workout</button></div>';
  }

  function vLearn() {
    return '<div class="head"><div><p class="eyebrow">Science</p><h1>What builds muscle</h1></div></div>' +
      '<p class="muted" style="max-width:62ch">The plan follows what meta-analyses and long training studies keep finding. Each card links to its source.</p>' +
      '<div class="grid g2" style="margin-top:16px">' + PRINCIPLES.map(function (p) {
        return '<section class="card pr-card"><div class="k">' + esc(p.k) + '</div><div class="v">' + esc(p.v) + '</div><p>' + esc(p.p) + '</p>' + srcLinks(p.src) + '</section>';
      }).join('') + '</div>' +
      '<h2>Your routine, analyzed</h2><section class="card">' + ANALYSIS.map(function (a) {
        return '<div class="an-item"><h3>' + esc(a.h) + '</h3><p>' + esc(a.p) + '</p>' + srcLinks(a.src) + '</div>';
      }).join('') + '</section>' +
      '<h2>Sources</h2><section class="card"><ol class="sources">' + Object.keys(SOURCES).map(function (k) {
        var s = SOURCES[k];
        return '<li><a href="' + s.u + '" target="_blank" rel="noopener">' + esc(s.t) + '</a></li>';
      }).join('') + '</ol></section>';
  }

  var syncState = { ok: true, msg: '' };
  function vSettings() {
    var c = syncCfg();
    var sync = c
      ? '<p>Connected to a private GitHub gist. ' + (c.last ? 'Last synced ' + ago(c.last) + '.' : 'Not synced yet.') + '</p>' +
        (!syncState.ok ? '<div class="hint">' + esc(syncState.msg) + '</div>' : '') +
        '<div class="row"><button class="btn sm" data-act="syncNow">Sync now</button><button class="btn sm ghost" data-act="syncOff">Disconnect</button></div>'
      : '<p class="muted">Your log lives in this browser. To have it on your phone and laptop, link a private GitHub gist: create a token with only the <b>gist</b> permission and paste it here once on each device. The token stays on the device.</p>' +
        '<p><a class="btn sm ghost" href="https://github.com/settings/tokens/new?scopes=gist&description=dilyor.me%2Fgym" target="_blank" rel="noopener">Create a token on GitHub</a></p>' +
        '<form class="inline-form" data-form="sync"><input class="input" name="token" type="password" autocomplete="off" placeholder="Paste token" aria-label="GitHub token" required><button class="btn">Connect</button></form>';
    return '<div class="head"><div><p class="eyebrow">Settings</p><h1>Settings</h1></div></div>' +
      '<div class="grid g2" style="align-items:start"><div><h2 style="margin-top:6px">Sync phone and laptop</h2><section class="card">' + sync + '</section>' +
      '<h2>Workout</h2><section class="card"><label class="row between"><span>Beep and vibrate when rest is over</span><input type="checkbox" data-set="sound"' + (S.settings.sound !== false ? ' checked' : '') + '></label></section></div>' +
      '<div><h2 style="margin-top:6px">Your data</h2><section class="card"><p class="muted">' + S.sessions.length + ' workouts saved on this device.</p><div class="row" style="flex-wrap:wrap"><button class="btn sm" data-act="export">Export backup</button><button class="btn sm ghost" data-act="import">Import backup</button><input type="file" id="imp" accept=".json,application/json" hidden></div></section>' +
      '<h2>Start over</h2><section class="card"><p class="muted">Deletes workouts, bodyweight and plan changes on this device and disconnects sync.</p><button class="btn sm danger" data-act="reset">Reset everything</button></section></div></div>' +
      '<p class="footer-note">dilyor.me/gym · exercise photos from <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">free-exercise-db</a> (public domain)</p>';
  }

  /* ---------- router ---------- */
  var VIEWS = { today: vToday, workout: vWorkout, program: vProgram, progress: vProgress, learn: vLearn, settings: vSettings, ex: vEx, s: vSession };
  var TITLES = { today: 'Today', workout: 'Workout', program: 'Plan', progress: 'Progress', learn: 'Science', settings: 'Settings', ex: 'Exercise', s: 'Workout' };
  function render() {
    var h = location.hash.replace(/^#\/?/, '') || 'today';
    var parts = h.split('/'), name = parts[0], arg = decodeURIComponent(parts.slice(1).join('/'));
    if (!VIEWS[name]) { name = 'today'; h = 'today'; }
    if (name === 'workout' && !S.active) { location.replace('#/today'); return; }
    charts = [];
    app.innerHTML = VIEWS[name](arg);
    document.body.classList.toggle('in-workout', name === 'workout');
    var tab = { ex: 'program', s: 'progress', workout: 'today' }[name] || name;
    document.querySelectorAll('.nav a[data-tab]').forEach(function (a) { a.classList.toggle('on', a.dataset.tab === tab); });
    document.title = (name === 'ex' ? X(arg).name : TITLES[name]) + ' · Gym';
    drawCharts();
    if (prevRoute !== h) window.scrollTo(0, 0);
    prevRoute = h;
    buildRest();
    keepAwake(name === 'workout');
  }
  window.addEventListener('hashchange', function () { closeSheet(); render(); });

  /* ---------- workout ---------- */
  function mkEntry(exId, it, open) {
    return {
      ex: exId, lo: it.lo, hi: it.hi, rir: it.rir, sug: suggest(exId, it), note: '', open: !!open,
      sets: Array.from({ length: it.sets }, function () { return { w: null, r: null, rL: null, rR: null, done: false }; })
    };
  }
  function startWorkout(di) {
    closeSheet();
    if (S.active) { location.hash = '#/workout'; return; }
    var day = S.program.days[di];
    if (!day) return;
    S.active = { id: uid(), dayId: day.id, name: day.name, date: todayISO(), start: Date.now(), restEnd: 0, entries: day.items.map(function (it, k) { return mkEntry(it.ex, it, k === 0); }) };
    persist();
    location.hash = '#/workout';
  }
  function rerenderWx(i) {
    var el = app.querySelector('[data-wx="' + i + '"]');
    if (el && S.active) el.outerHTML = wxHTML(S.active.entries[i], i);
    updateWoHead();
  }
  function updateWoHead() {
    if (!S.active) return;
    var c = counts(), a = document.getElementById('wo-count'), p = document.getElementById('wo-prog');
    if (a) a.textContent = c[0] + ' of ' + c[1] + ' sets';
    if (p) p.style.width = (c[1] ? Math.round(100 * c[0] / c[1]) : 0) + '%';
  }
  function refreshWPh(i) {
    var e = S.active.entries[i], ex = X(e.ex);
    if (ex.bw) return;
    app.querySelectorAll('[data-wx="' + i + '"] input[data-in="w"]').forEach(function (inp) { inp.placeholder = fmtW(weightPh(e, +inp.dataset.j)); });
  }
  function scrollToWx(i) {
    var el = app.querySelector('[data-wx="' + i + '"]');
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - 86;
    window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function nextLabel(i) {
    var a = S.active, e = a.entries[i];
    var k = e.sets.findIndex(function (s) { return !s.done; });
    if (k >= 0) return 'Next: ' + X(e.ex).name + ', set ' + (k + 1);
    var n = a.entries.find(function (x, m) { return m > i && x.sets.some(function (s) { return !s.done; }); }) || a.entries.find(function (x) { return x.sets.some(function (s) { return !s.done; }); });
    return n ? 'Next: ' + X(n.ex).name : 'All sets done';
  }
  function tick(i, j) {
    var a = S.active; if (!a) return;
    var e = a.entries[i], st = e && e.sets[j];
    if (!st) return;
    var ex = X(e.ex);
    ensureAudio();
    if (st.done) { st.done = false; persist(); rerenderWx(i); return; }
    var ph = repsPh(e, j);
    if (st.w == null) { var w = weightPh(e, j); st.w = ex.bw ? 0 : w; }
    if (st.w == null) { toast('Enter the weight first'); var inp = app.querySelector('[data-wx="' + i + '"] input[data-in="w"][data-j="' + j + '"]'); if (inp) inp.focus(); return; }
    if (ex.uni) {
      if (st.rL == null) st.rL = st.rR != null ? st.rR : ph;
      if (st.rR == null) st.rR = st.rL;
    } else if (st.r == null) st.r = ph;
    st.done = true;
    var allDone = a.entries.every(function (x) { return x.sets.every(function (s) { return s.done; }); });
    if (allDone) { a.restEnd = 0; buildRest(); toast('Every set logged. Tap Finish when ready.'); }
    else startRest(ex.rest, nextLabel(i));
    if (e.sets.every(function (s) { return s.done; })) {
      e.open = false;
      var nx = a.entries.findIndex(function (x, m) { return m > i && !x.sets.every(function (s) { return s.done; }); });
      persist();
      rerenderWx(i);
      if (nx >= 0) { a.entries[nx].open = true; persist(); rerenderWx(nx); setTimeout(function () { scrollToWx(nx); }, 60); }
    } else {
      persist();
      rerenderWx(i);
    }
  }
  function finishWorkout() {
    var a = S.active; if (!a) return;
    var entries = a.entries.map(function (e) {
      var ex = X(e.ex);
      var sets = e.sets.filter(function (s) { return s.done; }).map(function (s) { return ex.uni ? { w: s.w || 0, rL: s.rL, rR: s.rR } : { w: s.w || 0, r: s.r }; });
      var o = { ex: e.ex, sets: sets };
      if (e.note) o.note = e.note;
      return o;
    }).filter(function (e) { return e.sets.length; });
    if (!entries.length) {
      if (confirm('No sets logged yet. Discard this workout?')) discardWorkout(true);
      return;
    }
    var skipped = sum(a.entries.map(function (e) { return e.sets.filter(function (s) { return !s.done; }).length; }));
    var sess = { id: a.id, dayId: a.dayId, name: a.name, date: a.date, start: a.start, end: Date.now(), at: Date.now(), entries: entries };
    var prs = prsFor(sess);
    S.sessions.push(sess);
    S.active = null;
    save();
    keepAwake(false);
    history.replaceState(null, '', '#/today');
    render();
    var nd = S.program.days[nextDayIdx()];
    openSheet('<h3>Workout saved</h3><p class="muted">' + esc(sess.name) + ' · ' + fmtDate(sess.date) + (skipped ? ' · ' + skipped + ' planned set' + (skipped > 1 ? 's' : '') + ' skipped' : '') + '</p>' +
      '<div class="summary-big">' + tile('Time', fmtDur(sess.end - sess.start).replace(' min', '<small>min</small>')) + tile('Sets', setsOf(sess)) + tile('Volume', fmtVol(volumeOf(sess))) + '</div>' +
      (prs.length ? '<p class="eyebrow">New records</p>' + prs.map(function (p) { var ex = X(p.ex); return '<div class="list-row">' + thumb(ex) + '<div class="grow"><div class="t">' + esc(ex.name) + '</div><div class="s">' + (ex.bw ? p.r + ' reps' : fmtW(p.w) + ' kg' + (ex.perSide ? '/side' : '') + ' × ' + p.r) + '</div></div><span class="tag accent">PR</span></div>'; }).join('') : '<p class="muted small">No records this time. Matching last time still counts: add a rep next time.</p>') +
      (nd ? '<p class="muted" style="margin-top:14px">Next time: <b>' + esc(nd.name) + '</b>. Give the same muscles 48 hours.</p>' : '') +
      '<button class="btn lg block" style="margin-top:16px" data-act="closeSheet">Done</button>');
  }
  function discardWorkout(skipConfirm) {
    if (!S.active) return;
    if (!skipConfirm && !confirm('Discard this workout? Logged sets will be lost.')) return;
    S.active = null;
    persist();
    buildRest();
    keepAwake(false);
    location.hash = '#/today';
  }

  /* ---------- rest timer ---------- */
  var audio = null;
  function ensureAudio() {
    try {
      if (!audio) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = new AC(); }
      if (audio && audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function ding() {
    if (S.settings.sound === false) return;
    if (navigator.vibrate) { try { navigator.vibrate([160, 90, 160]); } catch (e) { /* ignore */ } }
    if (!audio) return;
    var t = audio.currentTime;
    [0, 0.24].forEach(function (d) {
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      o.connect(g); g.connect(audio.destination);
      o.start(t + d); o.stop(t + d + 0.22);
    });
  }
  function startRest(sec, label) {
    var a = S.active;
    a.restEnd = Date.now() + sec * 1000; a.restDur = sec; a.restLabel = label; a.restBeeped = false;
    buildRest();
  }
  function buildRest() {
    var a = S.active;
    if (!a || !a.restEnd) { restEl.hidden = true; restEl.innerHTML = ''; return; }
    if (!restEl.firstChild) {
      restEl.innerHTML = '<div class="bar"></div><div class="grow"><div class="lab"></div><div class="time">0:00</div></div>' +
        '<button data-act="restAdj" data-d="-15" aria-label="15 seconds less">−15</button><button data-act="restAdj" data-d="15" aria-label="15 seconds more">+15</button><button data-act="restSkip">Skip</button>';
    }
    restEl.hidden = false;
    restEl.querySelector('.lab').textContent = a.restLabel || 'Rest';
    updateRest();
  }
  function updateRest() {
    var a = S.active;
    if (!a || !a.restEnd || restEl.hidden) return;
    var left = (a.restEnd - Date.now()) / 1000;
    var t = restEl.querySelector('.time'), b = restEl.querySelector('.bar');
    if (!t) return;
    if (left > 0) {
      t.textContent = fmtClock(Math.ceil(left));
      b.style.width = Math.min(100, 100 * (1 - left / (a.restDur || 1))) + '%';
      restEl.classList.remove('over');
    } else {
      if (!a.restBeeped) { a.restBeeped = true; persist(); ding(); }
      restEl.classList.add('over');
      t.textContent = 'Go';
      b.style.width = '100%';
      if (left < -60) { a.restEnd = 0; persist(); buildRest(); }
    }
  }
  setInterval(function () {
    updateRest();
    var el = document.getElementById('elapsed');
    if (el && S.active) el.textContent = fmtElapsed(Date.now() - S.active.start);
  }, 250);

  var wake = null;
  function keepAwake(on) {
    try {
      if (on && !wake && 'wakeLock' in navigator && document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () { });
      } else if (!on && wake) { wake.release().catch(function () { }); wake = null; }
    } catch (e) { /* ignore */ }
  }

  /* ---------- pickers ---------- */
  function pickSheet(title, focus) {
    var all = allEx(), ids = Object.keys(all);
    var rel = focus && focus.length ? ids.filter(function (id) { return all[id].p.some(function (m) { return focus.indexOf(m) >= 0; }); }) : [];
    var rest = ids.filter(function (id) { return rel.indexOf(id) < 0; });
    var row = function (id) {
      var ex = all[id];
      return '<div class="list-row" data-act="pick" data-id="' + esc(id) + '" role="button" tabindex="0">' + thumb(ex) + '<div class="grow"><div class="t">' + esc(ex.name) + '</div><div class="s">' + esc(ex.sub) + (ex.p.length ? ' · ' + muscleNames(ex) : '') + '</div></div>' + ICON.chev + '</div>';
    };
    openSheet('<h3>' + esc(title) + '</h3>' +
      (rel.length ? '<p class="eyebrow" style="margin-top:14px">Same muscles</p><div class="pick-list">' + rel.map(row).join('') + '</div>' : '') +
      '<p class="eyebrow" style="margin-top:14px">' + (rel.length ? 'Everything else' : 'All exercises') + '</p><div class="pick-list">' + rest.map(row).join('') + '</div>' +
      '<p class="eyebrow" style="margin-top:18px">Something else</p><form class="stack" data-form="custom"><input class="input" name="name" placeholder="Exercise name" required aria-label="Exercise name">' +
      '<div class="inline-form"><select class="input" name="m" aria-label="Main muscle">' + Object.keys(MUSCLES).map(function (k) { return '<option value="' + k + '">' + MUSCLES[k] + '</option>'; }).join('') + '</select>' +
      '<label class="row small" style="gap:6px;white-space:nowrap"><input type="checkbox" name="uni"> One arm/leg</label></div><button class="btn block">Add custom exercise</button></form>');
  }
  function defaultItem(exId, sets) {
    var ex = X(exId), comp = ex.kind === 'compound';
    return { ex: exId, sets: sets || 3, lo: comp ? 8 : 10, hi: comp ? 12 : 15, rir: comp ? '1–2' : '0–1' };
  }
  function handlePick(id) {
    var p = ui.pick; if (!p) return;
    if (p.mode === 'swapW' && S.active) {
      var e = S.active.entries[p.i];
      var it = { sets: e.sets.length, lo: e.lo, hi: e.hi, rir: e.rir };
      var ne = mkEntry(id, it, true);
      ne.sets = e.sets.map(function (s) { return s.done ? s : { w: null, r: null, rL: null, rR: null, done: false }; });
      if (e.sets.some(function (s) { return s.done; })) { ne.sets = Array.from({ length: e.sets.length }, function () { return { w: null, r: null, rL: null, rR: null, done: false }; }); }
      S.active.entries[p.i] = ne;
      persist(); closeSheet(); render(); setTimeout(function () { scrollToWx(p.i); }, 60);
    } else if (p.mode === 'addW' && S.active) {
      S.active.entries.forEach(function (x) { x.open = false; });
      S.active.entries.push(mkEntry(id, defaultItem(id), true));
      persist(); closeSheet(); render(); setTimeout(function () { scrollToWx(S.active.entries.length - 1); }, 60);
    } else if (p.mode === 'addP') {
      S.program.days[ui.day].items.push(defaultItem(id));
      S.programAt = Date.now(); save(); closeSheet(); render();
    } else if (p.mode === 'swapP') {
      var item = S.program.days[ui.day].items[p.k];
      if (item) item.ex = id;
      S.programAt = Date.now(); save(); closeSheet(); render();
    }
  }

  /* ---------- charts ---------- */
  function niceTicks(a, b, n) {
    var span = b - a || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    var step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
    var out = [];
    for (var v = Math.floor(a / step) * step; v <= b + step * 0.5; v += step) out.push(Math.round(v * 1000) / 1000);
    if (out[out.length - 1] < b) out.push(out[out.length - 1] + step);
    return out;
  }
  function drawCharts() {
    app.querySelectorAll('[data-chart]').forEach(function (el) {
      var sp = charts[+el.dataset.chart];
      if (!sp) return;
      if (sp.type === 'line') drawLine(el, sp); else drawBars(el, sp);
    });
  }
  function drawLine(el, sp) {
    var pts = sp.pts || [];
    if (!pts.length) { el.innerHTML = '<div class="chart-empty">Nothing logged yet.</div>'; return; }
    var W = Math.max(240, el.clientWidth), H = sp.h || 190, L = 38, R = 14, T = 12, B = 26;
    var ys = pts.map(function (p) { return p.y; });
    var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    var minSpan = Math.max(2, Math.abs(hi) * 0.12);
    if (hi - lo < minSpan) { var mid = (hi + lo) / 2; lo = mid - minSpan / 2; hi = mid + minSpan / 2; if (lo < 0 && Math.min.apply(null, ys) >= 0) { hi -= lo; lo = 0; } }
    var padY = (hi - lo) * 0.12;
    var ticks = niceTicks(lo - padY, hi + padY, 4);
    var y0 = ticks[0], y1 = ticks[ticks.length - 1];
    var x0 = pts[0].x, x1 = pts[pts.length - 1].x;
    var sx = function (x) { return x1 === x0 ? L + (W - L - R) / 2 : L + (x - x0) / (x1 - x0) * (W - L - R); };
    var sy = function (y) { return T + (1 - (y - y0) / (y1 - y0)) * (H - T - B); };
    var g = '';
    ticks.forEach(function (t) { g += '<line class="c-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(t) + '" y2="' + sy(t) + '"/><text x="' + (L - 8) + '" y="' + (sy(t) + 4) + '" text-anchor="end">' + fmtW(t) + '</text>'; });
    var xl = function (p, anchor) { return '<text x="' + sx(p.x) + '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' + fmtDateShort(iso(new Date(p.x))) + '</text>'; };
    if (pts.length === 1 || x0 === x1) g += xl(pts[0], 'middle');
    else { g += xl(pts[0], 'start') + xl(pts[pts.length - 1], 'end'); if (pts.length > 4 && W > 420) g += xl(pts[Math.floor(pts.length / 2)], 'middle'); }
    var line = pts.map(function (p, k) { return (k ? 'L' : 'M') + sx(p.x).toFixed(1) + ',' + sy(p.y).toFixed(1); }).join('');
    var area = pts.length > 1 ? '<path class="c-area" d="' + line + 'L' + sx(x1).toFixed(1) + ',' + (H - B) + 'L' + sx(x0).toFixed(1) + ',' + (H - B) + 'Z"/>' : '';
    var dots = pts.length <= 30 ? pts.map(function (p) { return '<circle class="c-dot" cx="' + sx(p.x) + '" cy="' + sy(p.y) + '" r="4"/>'; }).join('') : '';
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line chart">' + g + area + '<path class="c-line" d="' + line + '"/>' + dots +
      '<line class="c-cross" y1="' + T + '" y2="' + (H - B) + '" style="opacity:0"/><circle class="c-hl" r="6" style="opacity:0"/></svg><div class="tip"></div>';
    var cross = el.querySelector('.c-cross'), hl = el.querySelector('.c-hl'), tip = el.querySelector('.tip');
    var show = function (ev) {
      var rect = el.getBoundingClientRect(), mx = ev.clientX - rect.left, best = pts[0], bd = Infinity;
      pts.forEach(function (p) { var d = Math.abs(sx(p.x) - mx); if (d < bd) { bd = d; best = p; } });
      var px = sx(best.x), py = sy(best.y);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.style.opacity = 1;
      hl.setAttribute('cx', px); hl.setAttribute('cy', py); hl.style.opacity = 1;
      tip.innerHTML = best.tip || fmtW(best.y);
      tip.style.left = Math.max(60, Math.min(W - 60, px)) + 'px';
      tip.style.top = (py - 12) + 'px';
      tip.classList.add('on');
    };
    var hide = function () { cross.style.opacity = 0; hl.style.opacity = 0; tip.classList.remove('on'); };
    el.onpointermove = show; el.onpointerdown = show; el.onpointerleave = hide;
  }
  function drawBars(el, sp) {
    var rows = typeof sp.rows === 'function' ? sp.rows() : sp.rows;
    var W = Math.max(240, el.clientWidth), LW = 88, R = 30, T = 22, RH = 26, BH = 12;
    var H = T + rows.length * RH + 2;
    var mx = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([sp.band ? sp.band[1] + 2 : 0]));
    mx = Math.ceil(mx / 5) * 5;
    var sx = function (v) { return LW + v / mx * (W - LW - R); };
    var s = '';
    if (sp.band) {
      s += '<rect class="c-band" x="' + sx(sp.band[0]) + '" y="' + (T - 6) + '" width="' + (sx(sp.band[1]) - sx(sp.band[0])) + '" height="' + (H - T + 6) + '" rx="4"/>';
      s += '<text x="' + sx(sp.band[0]) + '" y="12" text-anchor="middle">' + sp.band[0] + '</text><text x="' + sx(sp.band[1]) + '" y="12" text-anchor="middle">' + sp.band[1] + '</text>';
    }
    s += '<line class="c-grid" x1="' + LW + '" x2="' + LW + '" y1="' + (T - 6) + '" y2="' + H + '"/>';
    rows.forEach(function (r, k) {
      var cy = T + k * RH + RH / 2, w = Math.max(0, sx(r.v) - LW);
      var val = Math.round(r.v * 2) / 2;
      s += '<g class="c-row" data-k="' + k + '"><rect x="0" y="' + (cy - RH / 2) + '" width="' + W + '" height="' + RH + '" fill="transparent"/>' +
        '<text class="c-lab" x="0" y="' + (cy + 4) + '">' + esc(r.label) + '</text>' +
        (w > 0 ? '<rect class="c-bar" x="' + LW + '" y="' + (cy - BH / 2) + '" width="' + w + '" height="' + BH + '" rx="3"/>' : '') +
        '<text class="c-val" x="' + (LW + w + 6) + '" y="' + (cy + 4) + '">' + val + '</text></g>';
    });
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sets per muscle">' + s + '</svg><div class="tip"></div>';
    var tip = el.querySelector('.tip');
    el.onpointermove = function (ev) {
      var g = ev.target.closest && ev.target.closest('.c-row');
      if (!g) { tip.classList.remove('on'); return; }
      var r = rows[+g.dataset.k], cy = T + (+g.dataset.k) * RH;
      var val = Math.round(r.v * 2) / 2;
      var note = sp.band ? (val < sp.band[0] ? 'below the 10–20 range' : val > sp.band[1] ? 'above 20' : 'in the 10–20 range') : '';
      tip.innerHTML = '<b>' + esc(r.label) + '</b>: ' + val + ' sets' + (note ? '<br>' + note : '');
      tip.style.left = Math.max(70, Math.min(W - 70, sx(r.v))) + 'px';
      tip.style.top = (cy + 2) + 'px';
      tip.classList.add('on');
    };
    el.onpointerleave = function () { tip.classList.remove('on'); };
  }
  var rsT = 0;
  window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(drawCharts, 150); });

  /* ---------- sync (private GitHub gist) ---------- */
  function syncCfg() { try { return JSON.parse(localStorage.getItem(SKEY)) || null; } catch (e) { return null; } }
  function setSyncCfg(c) { if (c) localStorage.setItem(SKEY, JSON.stringify(c)); else localStorage.removeItem(SKEY); }
  var syncing = false, syncAgain = false, syncT = 0;
  function queueSync() { if (!syncCfg()) return; clearTimeout(syncT); syncT = setTimeout(sync, 2500); }
  function gh(path, opt) {
    opt = opt || {};
    var c = syncCfg();
    var headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.token };
    if (opt.body) headers['Content-Type'] = 'application/json';
    return fetch('https://api.github.com' + path, { method: opt.method || 'GET', headers: headers, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) { var err = new Error('GitHub ' + r.status); err.status = r.status; throw err; }
        return r.status === 204 ? null : r.json();
      });
  }
  function payload() { return { v: 1, program: S.program, programAt: S.programAt, sessions: S.sessions, bw: S.bw, tomb: S.tomb, custom: S.custom }; }
  function merge(R) {
    if (!R || R.v !== 1) return;
    var tomb = Object.assign({}, R.tomb || {});
    Object.keys(S.tomb || {}).forEach(function (k) { tomb[k] = Math.max(tomb[k] || 0, S.tomb[k]); });
    var m = {};
    S.sessions.forEach(function (s) { m[s.id] = s; });
    (R.sessions || []).forEach(function (s) { var l = m[s.id]; if (!l || (s.at || 0) > (l.at || 0)) m[s.id] = s; });
    S.sessions = Object.keys(m).map(function (k) { return m[k]; })
      .filter(function (s) { return !(tomb[s.id] && tomb[s.id] >= (s.at || 0)); })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start || 0) - (b.start || 0) || (a.id < b.id ? -1 : 1); });
    S.tomb = tomb;
    var bw = Object.assign({}, S.bw);
    Object.keys(R.bw || {}).forEach(function (d) { if (!bw[d] || (R.bw[d].at || 0) > (bw[d].at || 0)) bw[d] = R.bw[d]; });
    S.bw = bw;
    if ((R.programAt || 0) > (S.programAt || 0) && R.program) { S.program = R.program; S.programAt = R.programAt; }
    S.custom = Object.assign({}, R.custom || {}, S.custom || {});
  }
  function sync() {
    var c = syncCfg();
    if (!c) return Promise.resolve();
    if (syncing) { syncAgain = true; return Promise.resolve(); }
    syncing = true;
    var before = JSON.stringify(payload());
    var p = c.gist ? Promise.resolve(c.gist) : gh('/gists?per_page=100').then(function (list) {
      var g = (list || []).find(function (x) { return x.files && x.files[GFILE]; });
      if (g) return g.id;
      return gh('/gists', { method: 'POST', body: { description: 'dilyor.me/gym training log', 'public': false, files: (function () { var f = {}; f[GFILE] = { content: before }; return f; })() } }).then(function (n) { return n.id; });
    });
    return p.then(function (id) {
      c.gist = id; setSyncCfg(c);
      return gh('/gists/' + id);
    }).then(function (g) {
      var f = g.files && g.files[GFILE];
      if (!f) return null;
      if (f.truncated) return fetch(f.raw_url).then(function (r) { return r.text(); });
      return f.content;
    }).then(function (txt) {
      if (txt) { try { merge(JSON.parse(txt)); } catch (e) { /* bad remote: overwrite */ } }
      var after = JSON.stringify(payload());
      persist();
      var changedLocal = after !== before;
      var push = txt !== after ? gh('/gists/' + c.gist, { method: 'PATCH', body: { files: (function () { var f = {}; f[GFILE] = { content: after }; return f; })() } }) : Promise.resolve();
      return push.then(function () { return changedLocal; });
    }).then(function (changedLocal) {
      c = syncCfg() || c; c.last = Date.now(); setSyncCfg(c);
      syncState = { ok: true, msg: '' };
      var focused = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if ((changedLocal && !document.body.classList.contains('in-workout') && !focused) || /settings/.test(location.hash)) render();
    }).catch(function (e) {
      syncState = { ok: false, msg: e.status === 401 ? 'GitHub refused the token. Create a new one with the gist permission and connect again.' : e.status === 404 ? 'The sync gist was not found. It will be created again on the next sync.' : 'Could not reach GitHub. It will try again later.' };
      if (e.status === 404) { var cc = syncCfg(); if (cc) { delete cc.gist; setSyncCfg(cc); } }
      if (/settings/.test(location.hash)) render();
    }).then(function () {
      syncing = false;
      if (syncAgain) { syncAgain = false; setTimeout(sync, 400); }
    });
  }

  /* ---------- import / export ---------- */
  function exportData() {
    var blob = new Blob([JSON.stringify(payload(), null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dilyor-gym-' + todayISO() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function importFile(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || d.v !== 1 || !Array.isArray(d.sessions)) throw new Error('bad');
        var n = S.sessions.length;
        merge(d); save(); render();
        toast('Imported. ' + (S.sessions.length - n) + ' new workouts.');
      } catch (e) { toast('That file is not a gym backup'); }
    };
    r.readAsText(file);
  }

  /* ---------- events ---------- */
  var ACT = {
    back: function () { if (history.length > 1) history.back(); else location.hash = '#/today'; },
    closeSheet: closeSheet,
    start: function (t) { startWorkout(+t.dataset.d); },
    pickDay: function () {
      var days = S.program.days, ni = nextDayIdx();
      openSheet('<h3>Pick a workout</h3><p class="muted">The rotation carries on from whichever you pick.</p><div class="pick-list">' + days.map(function (d, k) {
        return '<div class="list-row" data-act="start" data-d="' + k + '" role="button" tabindex="0"><div class="grow"><div class="t">' + esc(d.name) + (k === ni ? ' <span class="tag accent">Next</span>' : '') + '</div><div class="s">' + esc(d.focus) + ' · ' + d.items.length + ' exercises</div></div>' + ICON.chev + '</div>';
      }).join('') + '</div>');
    },
    wxToggle: function (t) { var i = +t.dataset.i, e = S.active.entries[i]; e.open = !e.open; persist(); rerenderWx(i); },
    tick: function (t) { tick(+t.dataset.i, +t.dataset.j); },
    addSet: function (t) {
      var i = +t.dataset.i, e = S.active.entries[i];
      e.sets.push({ w: null, r: null, rL: null, rR: null, done: false });
      persist(); rerenderWx(i);
    },
    rmSet: function (t) {
      var i = +t.dataset.i, e = S.active.entries[i];
      if (e.sets.length > 1) { e.sets.pop(); persist(); rerenderWx(i); }
    },
    rmEx: function (t) {
      var i = +t.dataset.i, e = S.active.entries[i];
      if (e.sets.some(function (s) { return s.done; }) && !confirm('Remove ' + X(e.ex).name + ' and its logged sets?')) return;
      S.active.entries.splice(i, 1); persist(); render();
    },
    swap: function (t) { var i = +t.dataset.i; ui.pick = { mode: 'swapW', i: i }; pickSheet('Swap ' + X(S.active.entries[i].ex).name, X(S.active.entries[i].ex).p); ui.pick = { mode: 'swapW', i: i }; },
    addEx: function () { pickSheet('Add an exercise'); ui.pick = { mode: 'addW' }; },
    pick: function (t) { handlePick(t.dataset.id); },
    finish: finishWorkout,
    discard: function () { discardWorkout(false); },
    restAdj: function (t) { var a = S.active; if (!a || !a.restEnd) return; a.restEnd = Math.max(Date.now() + 1000, a.restEnd + (+t.dataset.d) * 1000); a.restDur = Math.max(a.restDur + (+t.dataset.d), 5); a.restBeeped = false; persist(); updateRest(); },
    restSkip: function () { if (S.active) { S.active.restEnd = 0; persist(); } buildRest(); },
    dayTab: function (t) { ui.day = +t.dataset.d; render(); },
    editToggle: function () { ui.edit = !ui.edit; render(); },
    mvItem: function (t) {
      var items = S.program.days[ui.day].items, k = +t.dataset.k, d = +t.dataset.d, j = k + d;
      if (j < 0 || j >= items.length) return;
      var tmp = items[k]; items[k] = items[j]; items[j] = tmp;
      S.programAt = Date.now(); save(); render();
    },
    rmItem: function (t) {
      var items = S.program.days[ui.day].items;
      items.splice(+t.dataset.k, 1);
      S.programAt = Date.now(); save(); render();
    },
    swapItem: function (t) { var k = +t.dataset.k, it = S.program.days[ui.day].items[k]; pickSheet('Swap ' + X(it.ex).name, X(it.ex).p); ui.pick = { mode: 'swapP', k: k }; },
    addItem: function () { pickSheet('Add to ' + S.program.days[ui.day].name); ui.pick = { mode: 'addP' }; },
    resetProgram: function () {
      if (!confirm('Replace your plan with the recommended Upper / Lower plan?')) return;
      S.program = clone(DEFAULT_PROGRAM); S.programAt = Date.now(); save(); render(); toast('Plan reset');
    },
    exSel: function (t) { ui.exSel = t.dataset.id; render(); },
    sDelSet: function (t) {
      var s = S.sessions.find(function (x) { return x.id === t.dataset.sid; });
      if (!s) return;
      var e = s.entries[+t.dataset.e];
      e.sets.splice(+t.dataset.j, 1);
      if (!e.sets.length) s.entries.splice(+t.dataset.e, 1);
      s.at = Date.now(); save(); render();
    },
    delSession: function (t) {
      if (!confirm('Delete this workout for good?')) return;
      var id = t.dataset.id;
      S.sessions = S.sessions.filter(function (x) { return x.id !== id; });
      S.tomb[id] = Date.now(); save();
      location.hash = '#/progress';
      toast('Workout deleted');
    },
    syncNow: function () { toast('Syncing…'); sync().then(function () { if (syncState.ok) toast('Synced'); }); },
    syncOff: function () { setSyncCfg(null); syncState = { ok: true, msg: '' }; render(); toast('Sync disconnected on this device'); },
    'export': exportData,
    'import': function () { var f = document.getElementById('imp'); if (f) f.click(); },
    reset: function () {
      if (!confirm('Delete everything on this device: workouts, bodyweight and plan changes?')) return;
      localStorage.removeItem(KEY); setSyncCfg(null);
      S = fresh(); persist(); buildRest(); location.hash = '#/today'; render(); toast('Fresh start');
    }
  };

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-act]');
    if (!t || !ACT[t.dataset.act]) return;
    ev.preventDefault();
    ACT[t.dataset.act](t);
  });
  document.addEventListener('keydown', function (ev) {
    var t = ev.target;
    if (ev.key === 'Escape' && !sheetEl.hidden) { closeSheet(); return; }
    if (ev.key === 'Enter' && t && t.dataset) {
      if (t.dataset.in) {
        ev.preventDefault();
        var ins = Array.prototype.slice.call(t.closest('tr').querySelectorAll('input'));
        var k = ins.indexOf(t);
        if (k < ins.length - 1) ins[k + 1].focus();
        else { t.blur(); tick(+t.dataset.i, +t.dataset.j); }
      } else if (t.getAttribute('role') === 'button' && t.dataset.act) { ev.preventDefault(); t.click(); }
    }
  });
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.dataset.in && S.active) {
      var e = S.active.entries[+t.dataset.i], st = e && e.sets[+t.dataset.j];
      if (!st) return;
      st[t.dataset.in] = num(t.value);
      if (t.dataset.in === 'w') refreshWPh(+t.dataset.i);
      saveSoon();
    } else if (t.dataset.note != null && S.active) {
      var en = S.active.entries[+t.dataset.note];
      if (en) { en.note = t.value; saveSoon(); }
    }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.dataset.pin) {
      var it = S.program.days[ui.day].items[+t.dataset.k];
      if (!it) return;
      var v = Math.round(num(t.value) || 0);
      if (t.dataset.pin === 'sets') v = Math.max(1, Math.min(10, v || 1));
      else v = Math.max(1, Math.min(50, v || 1));
      it[t.dataset.pin] = v;
      if (it.lo > it.hi) { if (t.dataset.pin === 'lo') it.hi = it.lo; else it.lo = it.hi; }
      t.value = it[t.dataset.pin];
      S.programAt = Date.now(); save(); drawCharts();
    } else if (t.dataset.sin) {
      var s = S.sessions.find(function (x) { return x.id === t.dataset.sid; });
      if (!s) return;
      var st = s.entries[+t.dataset.e] && s.entries[+t.dataset.e].sets[+t.dataset.j];
      if (!st) return;
      var n = num(t.value);
      st[t.dataset.sin] = t.dataset.sin === 'w' ? (n || 0) : n;
      s.at = Date.now(); save();
    } else if (t.dataset.set) {
      S.settings[t.dataset.set] = t.checked; save();
      if (t.checked) { ensureAudio(); ding(); }
    } else if (t.id === 'imp' && t.files && t.files[0]) {
      importFile(t.files[0]); t.value = '';
    }
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target, k = f.dataset.form;
    if (!k) return;
    ev.preventDefault();
    if (k === 'bw') {
      var kg = num(f.kg.value);
      if (!(kg > 25 && kg < 350)) { toast('Enter your weight in kg'); return; }
      S.bw[todayISO()] = { kg: kg, at: Date.now() }; save(); render(); toast('Logged ' + fmtW(kg) + ' kg');
    } else if (k === 'sync') {
      var tok = f.token.value.trim();
      if (!tok) return;
      setSyncCfg({ token: tok });
      f.token.value = '';
      toast('Connecting…');
      sync().then(function () { render(); toast(syncState.ok ? 'Sync is on' : 'Sync failed'); });
    } else if (k === 'custom') {
      var name = f.name.value.trim();
      if (!name) return;
      var id = 'c_' + uid();
      S.custom[id] = { name: name, sub: 'Custom', p: [f.m.value], s: [], kind: 'isolation', inc: 2.5, rest: 90, uni: f.uni.checked, cues: [], why: 'Your own exercise.', src: [] };
      save(); handlePick(id);
    }
  });
  // Another tab saved: take its state so this tab never writes an older copy back.
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || !e.newValue) return;
    clearTimeout(saveT);
    S = load();
    render();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    updateRest();
    if (document.body.classList.contains('in-workout')) keepAwake(true);
    var c = syncCfg();
    if (c && Date.now() - (c.last || 0) > 20000) sync();
  });

  /* ---------- boot ---------- */
  render();
  if (syncCfg()) sync();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
})();
