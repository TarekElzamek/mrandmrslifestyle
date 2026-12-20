/* Mr & Mrs Lifestyle Tracker — clients log workouts, body weight and progress; coaches manage clients and programmes. */
(function () {
  'use strict';
  // Keep everyone on the latest version: when the app comes back to the screen, check whether a newer
  // version is live and reload into it (never while a form is open, so nothing typed is lost).
  (function () {
    var me = document.currentScript && document.currentScript.src, v = me && (me.match(/[?&]v=(\d+)/) || [])[1];
    if (!v) return;
    var busy = false, check = function () {
      if (busy || document.visibilityState !== 'visible' || document.querySelector('.modal')) return; busy = true;
      fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (h) {
        var live = (h.match(/\/tracker\/app\.js\?v=(\d+)/) || [])[1];
        if (live && +live > +v && !document.querySelector('.modal')) { var u = new URL(location.href); u.searchParams.set('u', live); location.replace(u.toString()); }
      }).catch(function () {}).then(function () { busy = false; });
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', function (e) { if (e.persisted) check(); });
    setTimeout(check, 4000);
    setInterval(check, 5 * 60 * 1000);
  })();
  var SUPA_URL = 'https://iwtkphupsobwiaiqvkok.supabase.co';
  var SUPA_KEY = 'sb_publishable_L1RcJTZ1UTT_XocBLPLSYg_tPpPFWbU';
  /* Brand: one app powers two front doors. /workout-tracker.html = Mr & Mrs Lifestyle (default).
     /pilates-room/app.html sets window.TK_BRAND for The Pilates Room by Chloe (own clients, colours, copy). */
  var BR = (function (b) {
    b = b || {};
    var c = b.colors || {};
    return {
      key: b.key || 'mml', studio: b.studio || null, name: b.name || 'Mr & Mrs Lifestyle',
      app: b.app || 'Mr & Mrs Lifestyle tracker', wa: b.wa || '971507871515', waName: b.waName || 'Tarek',
      coaches: b.coaches || 'Tarek or Chloe', site: b.site || 'https://www.mrandmrslifestyle.com/workout-tracker.html',
      siteShort: b.siteShort || 'mrandmrslifestyle.com/workout-tracker.html', ls: b.ls || 'mm_', videos: b.videos !== false,
      waitingCopy: b.waitingCopy || null, coachName: b.coachName || null, bookUrl: b.bookUrl || null, noProgCopy: b.noProgCopy || null, journey: !!b.journey,
      c: { acc: c.acc || '#C9A84C', acc2: c.acc2 || '#E8D08A', acc3: c.acc3 || '#b8943d', line2: c.line2 || '#8fb7e8', ink: c.ink || '#ffffff', tip: c.tip || '#111', tick: c.tick || '#9a9488', legend: c.legend || '#cfc8bb', grid: c.grid || 'rgba(255,255,255,.05)', bar: c.bar || 'rgba(201,168,76,.45)' }
    };
  })(window.TK_BRAND);
  function scoped(q) { return BR.studio ? q.eq('studio', BR.studio) : q; }
  var sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
  });

  var EX = (window.MM_EXERCISES || []).map(function (e) { return { name: e[0], cat: e[1], m: e[2], type: e[3], how: e[4] }; });
  var EXMAP = {}; EX.forEach(function (e) { EXMAP[e.name] = e; });
  // Free demo videos come from videos.js; the full coach library loads from Supabase for coaches and clients with a programme.
  var VIDS = BR.videos ? JSON.parse(JSON.stringify(window.MM_VIDEOS || {})) : {};
  async function loadVideos() {
    try {
      var r = await sb.from('exercise_videos').select('exercise,youtube_id,label,sort').order('sort');
      if (!r.data || !r.data.length) return;
      r.data.forEach(function (v) { var a = VIDS[v.exercise] = VIDS[v.exercise] || []; if (!a.some(function (x) { return x[0] === v.youtube_id; })) a.push([v.youtube_id, v.label || '']); });
      if (S.me && !document.querySelector('.modal') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) render();
    } catch (e) {}
  }
  // Exercises that are the same movement under two names share their demo videos.
  var VID_ALIAS = { 'Face Pulls': 'Rope Face Pull', 'Rope Face Pull': 'Face Pulls' };
  function vidsFor(name) { return (VIDS[name] || []).concat(VID_ALIAS[name] ? VIDS[VID_ALIAS[name]] || [] : []); }
  function videoBox(name, key) {
    var vs = vidsFor(name); if (!vs.length) return '';
    var h = '<div class="ex-vid" data-vbox="' + key + '"><div class="ex-vid-frame"></div>';
    if (vs.length > 1) h += '<div class="chips ex-vid-tabs" role="group" aria-label="Choose demo video">' + vs.map(function (v, i) { return '<button type="button" aria-pressed="' + (i ? 'false' : 'true') + '" data-vid="' + esc(v[0]) + '">' + esc(v[1]) + '</button>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function playVideo(box, id) {
    var vs = box.querySelectorAll('[data-vid]'); vs.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.vid === id ? 'true' : 'false'); });
    box.querySelector('.ex-vid-frame').innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?rel=0&modestbranding=1&playsinline=1&loop=1&playlist=' + encodeURIComponent(id) + '" title="Exercise demo video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
  }
  function wireVideos(root) {
    root.querySelectorAll('[data-vbox]').forEach(function (box) {
      box.querySelectorAll('[data-vid]').forEach(function (b) { b.onclick = function () { playVideo(box, b.dataset.vid); }; });
    });
  }
  function openHow(el) {
    el.hidden = !el.hidden;
    var box = el.querySelector('[data-vbox]');
    if (box && !el.hidden && !box.querySelector('iframe')) { var first = box.querySelector('[data-vid]'); playVideo(box, first ? first.dataset.vid : vidsFor(box.dataset.vbox.split('|')[1])[0][0]); ev('tracker_video_play'); }
    if (box && el.hidden) box.querySelector('.ex-vid-frame').innerHTML = '';
  }
  var ICON_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor" stroke="none"/></svg>';
  var ICON_MUSCLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="M8 8c1.2-.6 2.5-.9 4-.9s2.8.3 4 .9l1.5 5M8 8l-1.5 5M10 8v6l-1 7M14 8v6l1 7M10 14h4"/></svg>';
  var CATS = []; EX.forEach(function (e) { if (CATS.indexOf(e.cat) < 0) CATS.push(e.cat); });

  var S = { user: null, me: null, target: null, tab: 'today', programs: [], workouts: [], body: [], habits: [], hDay: null, food: [], fDay: null, clients: null, draft: null, cal: null, calDay: null, chart: {}, progEx: null, rest: null };

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { d = d ? new Date(d) : new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function today() { return iso(); }
  function parseDay(s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmtDay(s, opts) { return parseDay(s).toLocaleDateString('en-GB', opts || { weekday: 'short', day: 'numeric', month: 'short' }); }
  // Chart/list dates: add the year (e.g. "13 Dec 25") whenever any date in the set is not from this year, so old scans never look recent.
  function needYear(dates) { var y = today().slice(0, 4); return dates.some(function (d) { return d && String(d).slice(0, 4) !== y; }); }
  function fmtShort(d, withYear) { return fmtDay(d, withYear ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }); }
  function dateLabels(dates) { var y = needYear(dates); return dates.map(function (d) { return fmtShort(d, y); }); }
  function daysAgo(s) { var d = Math.round((parseDay(today()) - parseDay(s)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; }
  function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function dayName(x) { var t = today(), y = iso(new Date(Date.now() - 864e5)); return x === t ? 'Today' : x === y ? 'Yesterday' : fmtDay(x, { weekday: 'short', day: 'numeric' }); }
  function nf(n) { return Math.round(n).toLocaleString('en-US'); }
  function lsGet(k, d) { k = String(k).replace(/^mm_/, BR.ls); try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { k = String(k).replace(/^mm_/, BR.ls); try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ev(name, p) { try { if (window.gtag) gtag('event', name, p || {}); } catch (e) {} }
  function isCoach() { return S.me && S.me.role === 'coach'; }
  // A workout started from a coach's programme can only be restructured by the coach; your own workouts are yours to edit.
  function canEditWorkout(d) { return isCoach() || !(d && d.programId); }
  function viewingOther() { return S.target && S.me && S.target.id !== S.me.id; }
  function weekKey(d) { var x = parseDay(d); var day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return iso(x); }
  function e1rm(w, r) { return w > 0 && r > 0 ? w * (1 + Math.min(r, 15) / 30) : 0; }
  function typeOf(name) { return (EXMAP[name] && EXMAP[name].type) || 'w'; }

  function toast(msg, pr) {
    document.querySelectorAll('.toast').forEach(function (x) { x.remove(); });
    var t = document.createElement('div'); t.className = 'toast' + (pr ? ' pr' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, pr ? 2600 : 2200);
  }
  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var c = document.createElement('div'); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true');
    var cols = [BR.c.acc, BR.c.acc2, BR.c.ink, BR.c.acc3];
    for (var i = 0; i < 40; i++) { var b = document.createElement('i'); b.style.left = Math.random() * 100 + '%'; b.style.background = cols[i % 4]; b.style.animationDelay = Math.random() * 0.4 + 's'; c.appendChild(b); }
    document.body.appendChild(c); setTimeout(function () { c.remove(); }, 2300);
  }
  function beep() {
    try { var A = window.AudioContext || window.webkitAudioContext; var a = new A(); [0, 0.25].forEach(function (t) { var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.2, a.currentTime + t); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.15); }); } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  }

  var ICON = {
    swap: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4 3 8l4 4"/><path d="M3 8h13a4 4 0 0 1 4 4"/><path d="m17 20 4-4-4-4"/><path d="M21 16H8a4 4 0 0 1-4-4"/></svg>',
    link: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
    steps: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 16c-1.5 0-2.5-1.3-2.5-3.5S5.6 7 7.5 7 10 9 9.6 11.5 8.5 16 7 16z"/><path d="M5.5 18.5h3"/><path d="M17 12c1.5 0 2.5-1.3 2.5-3.5S18.4 3 16.5 3 14 5 14.4 7.5 15.5 12 17 12z"/><path d="M15.5 14.5h3"/></svg>',
    water: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
    sleep: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    bolt: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    heart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    smile: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8"/><path d="M9 9.5h.01M15 9.5h.01"/></svg>',
    inbox: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    hub: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    workouts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-7.5z"/></svg>',
    exercises: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="4.5" r="1.8"/><path d="M9 21l2.5-6 3 2.5V22M6.5 11.5l3-3.5 4 1 2.5 3.5 3 .5M11.5 15L10 9"/></svg>',
    addUser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M9 10.5h.01M12 10.5h.01M15 10.5h.01"/></svg>',
    checkin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h5v16h-5M10 8l4 4-4 4M14 12H3"/></svg>',
    food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3v8a2 2 0 0 0 4 0V3M8 11v10M17 3c-2 0-3 2-3 6s1 5 3 5v7"/></svg>',
    money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8l-2 3h-4zM10 7c-5 3-6 8-6 10a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4c0-2-1-7-6-10"/><path d="M12 11v6M10 12.5c0-1 4-1 4 .5s-4 1-4 2.5 4 1.5 4 .5"/></svg>',
    bell: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0M12 10l2-2"/></svg>',
    progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 19h16M6 16l4-5 3 3 5-7"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></svg>',
    clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/></svg>',
    gear: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
    up: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>',
    pen: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>',
    image: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/></svg>',
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    play: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>',
    dumbbell: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M3 12h2M19 12h2M6 8v8M18 8v8M9 10v4M15 10v4M9 12h6"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    moon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    camera: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg>',
    trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
  };

  // ---------- auth ----------
  function showLanding() { $('landing').hidden = false; $('app').hidden = true; }
  async function signInGoogle() {
    ev('tracker_signin_click');
    var r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (r.error) toast('Sign-in failed: ' + r.error.message);
  }
  async function signOut() {
    var btn = $('sOut'); if (btn) { btn.disabled = true; btn.textContent = 'Signing out…'; }
    try { stopLive(); } catch (e) {}
    try { if (N.chan) sb.removeChannel(N.chan); N.chan = null; } catch (e) {}
    // Sign out on this device only, and never wait forever for the server
    try { await Promise.race([sb.auth.signOut({ scope: 'local' }), new Promise(function (ok) { setTimeout(ok, 2500); })]); } catch (e) {}
    try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    lsSet('mm_target', null); ev('tracker_sign_out');
    location.replace(location.pathname);
  }

  // Exercise library pages link here with ?ex=<exercise name>: start (or add to) a workout with it after sign-in.
  function capturePendingEx() {
    var qp = new URLSearchParams(location.search), ex = qp.get('ex');
    if (!ex || !EXMAP[ex]) return;
    lsSet('mm_pending_ex', ex); qp.delete('ex');
    history.replaceState(null, '', location.pathname + (qp.toString() ? '?' + qp : '') + location.hash);
  }
  function applyPendingEx() {
    var ex = lsGet('mm_pending_ex', null); if (!ex) return; lsSet('mm_pending_ex', null);
    if (!EXMAP[ex] || viewingOther()) return;
    if (!S.draft) { startDraft(null); S.draft.exercises.push(newDraftEx(ex, null)); saveDraft(); render(); toast(ex + ' is ready to log. Add more exercises below.'); }
    else if (canEditWorkout(S.draft)) { if (!S.draft.exercises.some(function (e) { return e.name === ex; })) S.draft.exercises.push(newDraftEx(ex, null)); S.overview = false; S.tab = 'today'; saveDraft(); render(); toast(ex + ' added to your workout'); }
    else toast('Finish your current workout first, then add ' + ex);
    ev('tracker_start_from_library', { exercise: ex });
  }
  function pendingBanner() {
    var ex = lsGet('mm_pending_ex', null), land = $('landing'); if (!ex || !land || $('pendBanner')) return;
    var b = document.createElement('div'); b.id = 'pendBanner'; b.className = 'tk-card gold'; b.style.margin = '16px auto 0'; b.style.maxWidth = '640px';
    b.innerHTML = '<b>Sign in free to log ' + esc(ex) + '</b><p class="tk-muted" style="margin-top:4px">Your workout opens with ' + esc(ex) + ' ready, and the tracker remembers your weights for next time.</p>';
    land.insertBefore(b, land.firstChild);
  }

  async function boot() {
    capturePendingEx();
    document.querySelectorAll('[data-google]').forEach(function (b) { b.addEventListener('click', signInGoogle); });
    var res = await sb.auth.getSession();
    var session = res.data && res.data.session;
    sb.auth.onAuthStateChange(function (e, s) { if (e === 'SIGNED_OUT') showLanding(); if (e === 'SIGNED_IN' && !S.user && s) start(s.user); });
    if (session) start(session.user); else { showLanding(); pendingBanner(); }
  }

  async function start(user) {
    S.user = user;
    $('landing').hidden = true; $('app').hidden = false; $('gear').hidden = false;
    $('view').innerHTML = '<div class="tk-empty">Loading your tracker…</div>';
    var me = null;
    for (var i = 0; i < 4 && !me; i++) {
      var r = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      me = r.data; if (!me) await new Promise(function (ok) { setTimeout(ok, 700); });
    }
    if (!me) { $('view').innerHTML = '<div class="tk-empty">We couldn\'t load your profile. Please refresh the page.</div>'; return; }
    S.me = me;
    if (BR.studio && me.role !== 'coach' && !me.studio) { try { var st = await sb.from('profiles').update({ studio: BR.studio }).eq('id', me.id).select('studio').single(); if (st.data) me.studio = st.data.studio; } catch (e) {} }
    if (me.role !== 'coach' && me.access !== 'approved') { renderWaiting(me); return; }
    var saved = lsGet('mm_target', null);
    var qp = new URLSearchParams(location.search), qc = qp.get('client');
    if (qc) { qp.delete('client'); history.replaceState(null, '', location.pathname + (qp.toString() ? '?' + qp : '') + location.hash); if (me.role === 'coach') saved = qc; }
    S.target = me;
    if (isCoach() && saved && saved !== me.id) {
      var t = await sb.from('profiles').select('*').eq('id', saved).maybeSingle();
      if (t.data) S.target = t.data;
    }
    S.tab = isCoach() && !viewingOther() ? 'hub' : 'today';
    ev('tracker_open', { role: me.role });
    if (isCoach()) startNotifs();
    loadVideos();
    await loadTarget();
    applyPendingEx();
  }

  // Signed in but not approved by a coach yet (or declined): no tracker, just the status and a way to reach us.
  function renderWaiting(me) {
    $('gear').hidden = true;
    var nav = document.querySelector('.tk-nav'); if (nav) nav.hidden = true;
    var declined = me.access === 'declined', first = (me.name || '').split(' ')[0];
    var wa = 'https://wa.me/' + BR.wa + '?text=' + encodeURIComponent('Hi ' + BR.waName + ', I signed in to the ' + BR.app + ' as ' + me.email + '. Can you approve my access?');
    $('view').innerHTML = '<div class="tk-card gold" style="margin-top:24px"><span class="tk-tag">' + (declined ? 'Access not approved' : 'Request sent') + '</span>' +
      '<h1 class="tk-h1" style="margin:6px 0 10px">' + (declined ? 'Your access <em>wasn\'t approved</em>' : 'Thanks' + (first ? ', ' + esc(first) : '') + '. <em>Almost there.</em>') + '</h1>' +
      '<p class="tk-muted">' + (declined ? 'The ' + (BR.key === 'tpr' ? 'app' : 'tracker') + ' is for ' + esc(BR.name) + (BR.key === 'tpr' ? '' : ' coaching') + ' clients. If you think this is a mistake, or you\'d like to start coaching with us, message us on WhatsApp.' : (BR.key === 'tpr' ? 'The app is free for ' + esc(BR.name) + ' clients. If you already train with Chloe, she has been notified and will approve your access shortly.' : 'The tracker is free for Mr &amp; Mrs Lifestyle coaching clients. If you already train with us, your coach has been notified and will approve your access shortly.')) + '</p>' +
      '<p class="tk-small" style="margin-top:8px">Signed in as ' + esc(me.email) + '</p>' +
      '<div class="tk-grid2" style="margin-top:16px">' + (declined ? '' : '<button type="button" class="tk-btn ghost" id="wCheck">Check again</button>') + '<a class="tk-btn ghost" href="' + wa + '" target="_blank" rel="noopener">Message us on WhatsApp</a></div>' +
      '<button type="button" class="tk-link" id="sOut" style="margin-top:14px">Sign out</button></div>' +
      // not a client yet: turn the visit into a lead
      (BR.key === 'tpr' ?
      '<div class="tk-card" style="margin-top:14px"><span class="tk-tag">New to the studio?</span><h2 class="tk-h2" style="margin:6px 0 8px">Private Reformer Pilates, just for you</h2>' +
      '<p class="tk-muted">Ladies-only private sessions with Chloe in Meydan, 1:1 or with a friend. Book your first session and Chloe will set up your journey in this app.</p>' +
      '<div class="tk-grid2" style="margin-top:14px"><a class="tk-btn" id="wApply" href="' + (BR.bookUrl || 'https://apps.apple.com/ae/app/the-pilates-room-by-chloe/id6815196864') + '" target="_blank" rel="noopener">Book a session</a><a class="tk-btn ghost" href="https://thepilatesroombychloe.com" target="_blank" rel="noopener">Visit the studio site</a></div></div>' :
      '<div class="tk-card" style="margin-top:14px"><span class="tk-tag">Not a client yet?</span><h2 class="tk-h2" style="margin:6px 0 8px">Get the app with a coach behind it</h2>' +
      '<p class="tk-muted">Book a free 15-minute strategy call with Tarek or Chloe. We\'ll look at your goal, recommend the right plan (1-to-1 in Dubai or online coaching) and set up your programme in this app.</p>' +
      '<div class="tk-grid2" style="margin-top:14px"><a class="tk-btn" id="wApply" href="/apply.html?source=tracker_waiting">Book a free strategy call</a><a class="tk-btn ghost" href="/packages.html?source=tracker_waiting">See packages</a></div></div>');
    if ($('wCheck')) $('wCheck').onclick = function () { location.reload(); };
    $('sOut').onclick = signOut;
    $('wApply').onclick = function () { ev('tracker_waiting_apply', {}); };
    ev('tracker_waiting', { access: me.access });
  }

  async function loadTarget() {
    var id = S.target.id;
    var q = await Promise.all([
      sb.from('programs').select('*').eq('client_id', id).order('updated_at', { ascending: false }),
      sb.from('workouts').select('*').eq('user_id', id).order('date', { ascending: false }).order('created_at', { ascending: false }).limit(1000),
      sb.from('body_logs').select('*').eq('user_id', id).order('date', { ascending: true }).limit(1000),
      sb.from('habit_logs').select('*').eq('user_id', id).order('date', { ascending: true }).limit(400),
      sb.from('food_logs').select('*').eq('user_id', id).gte('date', iso(new Date(Date.now() - 60 * 864e5))).order('created_at', { ascending: true }).limit(2000),
      sb.from('health_daily').select('*').eq('user_id', id).gte('date', iso(new Date(Date.now() - 35 * 864e5))).limit(200),
      sb.rpc('health_my_link', viewingOther() ? { p_user: id } : {})
    ]);
    S.health = q[5].data || []; S.hlink = q[6].data || null; watchRefresh(id);
    S.programs = q[0].data || []; S.workouts = q[1].data || []; S.body = q[2].data || []; S.habits = q[3].data || []; S.hDay = null; S.food = q[4].data || []; S.fDay = null; S.foodFrom = iso(new Date(Date.now() - 60 * 864e5)); S.foodAll = false; S.fhShow = null; if (!viewingOther() && S.me && lsGet('mm_badges_' + S.me.id, null) == null) lsSet('mm_badges_' + S.me.id, Object.keys(badgeDates()));
    S.draft = lsGet('mm_draft_' + id, null); S.overview = true; // always open on the home page; the workout is one tap away (Resume) LIVE.lastRev = (S.draft && S.draft.rev) || 0;
    try { var lv = await sb.from('live_workouts').select('*').eq('user_id', id).maybeSingle(); if (lv && lv.data && (+lv.data.rev || 0) > LIVE.lastRev) { LIVE.lastRev = +lv.data.rev; S.draft = lv.data.data || null; lsSet('mm_draft_' + id, S.draft); } else if (S.draft) pushLive(); } catch (e) {}
    startLive();
    S.progEx = null; S.calDay = null;
    if (S.draft && COACH_TABS.indexOf(S.tab) < 0) S.tab = 'today';
    if (S.openTab) { S.tab = S.openTab; S.openTab = null; }
    render();
    if (!viewingOther() && !isCoach()) setTimeout(maybeOnboardWatch, 700);
    // home-screen shortcut: open "Log cardio" straight away
    if (new URLSearchParams(location.search).get('log') === 'cardio' && !viewingOther()) { history.replaceState(null, '', location.pathname + location.hash); S.tab = 'today'; render(); setTimeout(openQuickCardio, 200); }
    // back from Whoop sign-in
    var wq = new URLSearchParams(location.search).get('whoop');
    if (wq) {
      history.replaceState(null, '', location.pathname + location.hash);
      toast({ connected: 'Whoop connected. Your recovery and sleep will show on Today.', cancelled: 'Whoop connection cancelled', expired: 'That Whoop sign-in expired. Tap Connect Whoop again.' }[wq] || 'Could not connect Whoop. Try again.');
    }
  }

  // ---------- history-derived data ----------
  function lastPerformance(name) {
    for (var i = 0; i < S.workouts.length; i++) {
      var w = S.workouts[i]; var ex = (w.exercises || []).filter(function (e) { return e.name === name; })[0];
      if (ex && ex.sets && ex.sets.length) return { date: w.date, sets: ex.sets, mode: ex.mode };
    }
    return null;
  }
  function bests(name) {
    var b = { e1: 0, w: 0, r: 0, set: null, date: null, wmax: null, wset: null, wdate: null };
    S.workouts.forEach(function (wk) {
      (wk.exercises || []).forEach(function (e) {
        if (e.name !== name) return;
        (e.sets || []).forEach(function (s) {
          var w = num(s.w) || 0, r = num(s.r) || 0, x = e1rm(w, r);
          if (x > b.e1) { b.e1 = x; b.set = s; b.date = wk.date; }
          if (w > b.w) b.w = w; if (r > b.r) b.r = r;
          if (s.r != null && (b.wmax == null || w > b.wmax || (w === b.wmax && r > (num(b.wset && b.wset.r) || 0)))) { b.wmax = w; b.wset = s; b.wdate = wk.date; }
        });
      });
    });
    return b;
  }
  function setLabel(s, type) {
    var w = num(s.w), r = num(s.r);
    if (type === 't') return (r || 0) + 's';
    if (type === 'p') return (w != null && w !== 0 ? w + (w === 1 ? ' spring' : ' springs') + ' × ' : '') + (r || 0) + ' reps';
    if (type === 'c') return (r == null && !w && !(num(s.k) > 0)) ? 'See photo' : (r || 0) + ' min' + (w ? ' · ' + w + ' km' : '') + (num(s.k) > 0 ? ' · ' + num(s.k) + ' kcal' : '');
    if (type === 'b') return (w > 0 ? '+' + w + 'kg × ' : w < 0 ? Math.abs(w) + 'kg assist × ' : '') + (r || 0) + (w ? '' : ' reps');
    return (w || 0) + 'kg × ' + (r || 0);
  }
  function workoutVolume(w) { var v = 0; (w.exercises || []).forEach(function (e) { if ((e.type || typeOf(e.name)) !== 'w') return; (e.sets || []).forEach(function (s) { v += (num(s.w) || 0) * (num(s.r) || 0); }); }); return v; }
  function weekStreak() {
    var weeks = {}; S.workouts.forEach(function (w) { weeks[weekKey(w.date)] = 1; });
    var k = weekKey(today()), n = 0;
    if (!weeks[k]) { var d = parseDay(k); d.setDate(d.getDate() - 7); k = iso(d); }
    while (weeks[k]) { n++; var d2 = parseDay(k); d2.setDate(d2.getDate() - 7); k = iso(d2); }
    return n;
  }
  function thisWeekCount() { var k = weekKey(today()); return S.workouts.filter(function (w) { return weekKey(w.date) === k; }).length; }

  // ---------- rendering shell ----------
  function render() {
    if (S.draft && S.draft.preview && (S.tab !== 'today' || S.overview)) exitPreview(false);
    var who = S.me;
    $('who').innerHTML = '<button type="button" class="tk-who-btn" id="whoBtn" aria-label="Your profile"><span><b>' + esc(who.name || who.email) + '</b>' + (isCoach() ? 'Coach' : esc(BR.name)) + '</span>' + avatarHtml(who, 38) + '</button>'; $('whoBtn').onclick = openProfile;
    var cb = $('coachbar');
    if (viewingOther()) { cb.hidden = false; cb.innerHTML = 'Coaching: ' + esc(S.target.name || S.target.email) + '<button type="button" id="backClients">Back to clients</button>'; $('backClients').onclick = backToClients; }
    else cb.hidden = true;
    var tabs;
    if (isCoach() && !viewingOther()) tabs = COACH_TABS.indexOf(S.tab) > -1 ? [['hub', 'Hub'], ['clients', 'Clients'], ['workouts', 'Workouts'], ['exercises', 'Exercises'], ['menu', 'Menu']] : [['hub', 'Hub'], ['today', 'Today'], ['plan', 'Plan'], ['body', 'Body'], ['progress', 'Progress'], ['history', 'History']];
    else if (NX) tabs = [['today', 'Today', ICON_HOME], ['plan', 'Plan'], ['history', 'Workouts', ICON_DB], ['food', 'Nutrition', ICON_BOWL], ['progress', 'Progress'], ['more', 'More', ICON_DOTS]];
    else tabs = [['today', 'Today'], ['plan', 'Plan'], ['body', 'Body'], ['progress', 'Progress'], ['history', 'History']];
    document.body.classList.toggle('nx', NX);
    var navOn = S.tab === 'body' || S.tab === 'habits' ? 'more' : S.tab;
    $('nav').innerHTML = tabs.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (navOn === t[0] ? ' aria-current="page"' : '') + '>' + (t[2] || ICON[t[0]]) + t[1] + '</button>'; }).join('');
    $('nav').querySelectorAll('button').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.tab; render(); window.scrollTo(0, 0); }; });
    Object.keys(S.chart).forEach(function (k) { try { S.chart[k].destroy(); } catch (e) {} delete S.chart[k]; });
    ({ today: renderToday, plan: renderPlan, body: renderBody, progress: renderProgress, history: renderHistory, clients: renderClients, hub: renderHub, workouts: renderWorkouts, exercises: renderExercises, menu: renderMenu, habits: renderHabits, food: renderFood, more: renderMore, coach: renderCoachAI })[S.tab]();
    if (S.tab === 'today' && BR.journey && $('tdJourney')) journeyCard().then(function (html) { var el = $('tdJourney'); if (el && html) el.innerHTML = html; });
    if (S.tab === 'today' && !isCoach() && !(S.draft && !S.overview)) coachCard().then(function (html) { if (html && S.tab === 'today' && !(S.draft && !S.overview) && !$('view').querySelector('.coach-card')) { $('view').insertAdjacentHTML('beforeend', html); if ($('nxCheckin')) $('nxCheckin').onclick = openCheckin; } });
  }

  async function backToClients() { S.target = S.me; lsSet('mm_target', null); S.tab = 'clients'; await loadTarget(); }


  // ---------- Mr & Mrs app: premium Today (black and gold, with Tarek and Chloe) ----------
  var NX = BR.key === 'mml' || BR.key === 'tpr', TPR = BR.key === 'tpr';
  var ICON_DB = '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="3" y="8" width="4" height="8" rx="1"/><rect x="19" y="8" width="4" height="8" rx="1"/><path d="M7 12h12"/></svg>';
  var ICON_BOWL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 11h18a9 9 0 0 1-18 0zM14 7c1-2 3-3 5-3"/></svg>';
  var ICON_HOME = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/></svg>';
  var ICON_DOTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  var NXI = {
    fork: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 3v7M4 3v5a2 2 0 0 0 4 0V3M6 10v11M17 3c-2.5 0-3.5 3.5-3.5 6.5s1.3 3.5 3.5 3.5v8M17 3v10"/></svg>',
    run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4" r="2"/><path d="M7 21l3.5-6 3 2.5V22M5 12l3.5-4h4.5l2.5 4 3.5 1M10.5 15l2-5.5"/></svg>',
    db: '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 9v6M6 6v12M20 6v12M24 9v6M6 12h14"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.6"/></svg>',
    flex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.5" r="2"/><path d="M4 9l8 2 8-2M12 11v4l-4 6M12 15l4 6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7z"/></svg>',
    arm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 18c0-6 2-10 4-12l3 1-1 3-2 1c0 2 1 4 3 4 2-3 6-3 8 0 1 2 0 4-3 4z"/></svg>',
    wheat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M12 22V6M12 10c-3 0-4-2-4-4 3 0 4 2 4 4zM12 10c3 0 4-2 4-4-3 0-4 2-4 4zM12 15c-3 0-4-2-4-4 3 0 4 2 4 4zM12 15c3 0 4-2 4-4-3 0-4 2-4 4zM12 6V2"/></svg>',
    drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1"/></svg>',
    go: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8l4 4-4 4"/></svg>'
  };
  function isCardioW(w) { var ex = w.exercises || []; return ex.length > 0 && ex.every(function (e) { return (e.type || typeOf(e.name)) === 'c'; }); }
  function weekGoal() {
    var k = weekKey(today()), wk = S.workouts.filter(function (w) { return weekKey(w.date) === k; });
    var cardio = wk.filter(isCardioW).length, lifts = wk.length - cardio;
    var prog = S.programs.filter(function (p) { return p.active; })[0];
    var tW = prog && (prog.days || []).length ? prog.days.length : 3, tC = 3;
    return { lifts: lifts, cardio: cardio, tW: tW, tC: tC, pct: Math.round((Math.min(lifts, tW) + Math.min(cardio, tC)) / (tW + tC) * 100) };
  }
  function nxToday(name, hello) {
    var other = viewingOther(), d = today(), b = burnOn(d), t = fTot(d), eat = Math.round(t.kcal), plan = nutPlan(), goal = plan.missing ? null : plan;
    var h = '<section class="nx-hero">' +
      (TPR ? '' : '<svg class="nx-ring" viewBox="0 0 200 200" aria-hidden="true"><defs>' + (TPR ? '<linearGradient id="nxRing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9A07E"/><stop offset=".2" stop-color="#A97A55"/><stop offset=".42" stop-color="#795033" stop-opacity=".8"/><stop offset=".6" stop-color="#795033" stop-opacity=".3"/><stop offset=".74" stop-color="#795033" stop-opacity="0"/></linearGradient><linearGradient id="nxShine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9CDB4" stop-opacity=".9"/><stop offset=".3" stop-color="#B08A6E" stop-opacity=".4"/><stop offset=".5" stop-color="#B08A6E" stop-opacity="0"/></linearGradient>' : '<linearGradient id="nxRing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF4D2"/><stop offset=".18" stop-color="#F3D68A"/><stop offset=".4" stop-color="#D4A64C" stop-opacity=".85"/><stop offset=".58" stop-color="#A8802F" stop-opacity=".35"/><stop offset=".72" stop-color="#8A6A2A" stop-opacity="0"/></linearGradient><linearGradient id="nxShine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".9"/><stop offset=".3" stop-color="#E2B85C" stop-opacity=".45"/><stop offset=".5" stop-color="#E2B85C" stop-opacity="0"/></linearGradient>') + '<filter id="nxGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs><circle cx="100" cy="100" r="78" fill="none" stroke="url(#nxShine)" stroke-width="5" filter="url(#nxGlow)"/><circle cx="100" cy="100" r="78" fill="none" stroke="url(#nxRing)" stroke-width="1.3"/></svg>') +
      (TPR ? '<img class="nx-couple nx-chloe" src="/pilates-room/app/hero-chloe3.webp" alt="Chloe, The Pilates Room" width="400" height="552">' : '<img class="nx-couple" src="/tracker/img/hero-couple.webp" alt="Tarek and Chloe, Mr &amp; Mrs Lifestyle" width="520" height="399">') +
      '<div class="nx-hello"><div class="nx-date">' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>' +
      '<h1>' + (other ? esc(S.target.name || 'Client') + '\'s<br><em>training</em>' : hello + ',<br><em>' + esc(name || 'there') + '</em>') + '</h1>' +
      '<p class="nx-quote">Stay consistent. Progress takes discipline, not perfection.</p></div></section>';
    if (!other) h += '<div class="nx-voice" id="nxVoice"><button type="button" class="nx-voice-go" id="nxVoiceGo"><span class="nx-mic">' + ICON.mic + '</span><span><b>Tell us what you ate or your cardio</b><small>e.g. "200 g chicken and rice" or "30 minutes on the treadmill"</small></span></button><div id="nxVr" hidden></div><div id="nxVoiceOut">' + (S.vq || '') + '</div></div>';
    if (BR.journey) h += '<div id="tdJourney"></div>';
    h += '<div class="nx-quick"><button type="button" id="logFood">' + NXI.fork + 'Log Food</button><button type="button" id="logCardio">' + NXI.run + 'Log Cardio</button><button type="button" id="trainMuscle">' + NXI.db + 'Train a Muscle</button><button type="button" id="addProgress">' + NXI.cam + 'Add Progress</button></div>' + (other ? '' : '<button type="button" class="aic-entry" id="openAic">' + ICON_SPARK + '<span><b>Ask your AI Coach</b><small>Food, training, sleep, progress</small></span><span class="menu-arrow" aria-hidden="true">›</span></button>');
    // calories in vs out
    var bal = b.total != null ? b.total - eat : null, fb = calFeedback(bal, plan.goal), frac = b.total ? Math.max(0, Math.min(1, eat / b.total)) : 0;
    h += '<div class="nx-card nx-cal"><div class="nx-head"><b>' + (other ? esc((S.target.name || 'Client').split(' ')[0]) + '\'s calories' : 'Calories In vs Out') + ' · Today</b><button type="button" class="nx-link" id="calMore">View Details ›</button></div>' +
      '<div class="nx-cal-row"><button type="button" class="nx-side" id="balBurn">' + NXI.flame + '<b>' + (b.total != null ? nf(b.total) : '–') + ' <small>kcal</small></b><span>Burned (est.)</span></button>' +
      '<div class="nx-gauge"><svg viewBox="0 0 160 92" role="img" aria-label="' + (bal == null ? 'Calories burned not available yet' : nf(Math.abs(bal)) + ' kcal ' + (bal >= 0 ? 'deficit' : 'surplus')) + '"><path d="M10 86 A70 70 0 0 1 150 86" fill="none" style="stroke:var(--nx-track,#262626)" stroke-width="11" stroke-linecap="round"/>' + (frac > 0 ? '<path d="M10 86 A70 70 0 0 1 150 86" fill="none" stroke="' + (fb.warn ? '#E0864F' : 'var(--gold)') + '" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="' + Math.max(1, Math.round(frac * 100)) + ' 100"/>' : '') + '</svg>' +
      '<div class="nx-gauge-mid' + (fb.warn ? ' warn' : '') + '">' + NXI.flame + '<b>' + (bal == null ? '–' : nf(Math.abs(bal))) + ' <small>kcal</small></b><span>' + (bal == null ? 'Add your weight in Body' : (bal >= 0 ? 'Deficit' : 'Surplus') + ' (est.)') + '</span>' + (fb.note ? '<em>' + fb.note + '</em>' : '') + '</div></div>' +
      '<button type="button" class="nx-side" id="balEat">' + NXI.fork + '<b>' + nf(eat) + ' <small>kcal</small></b><span>Eaten</span></button></div></div>';
    // macros
    function mac(icon, label, v, g) {
      var p = g ? Math.min(100, Math.round(v / g * 100)) : 0, over = g && v > g * 1.05 ? Math.round(v - g) : 0;
      return '<div class="nx-mac-i' + (over ? ' over' : '') + '"><div class="nx-mac-top">' + icon + '<div><b>' + label + '</b><span>' + Math.round(v) + ' g' + (g ? ' / ' + Math.round(g) + ' g' : '') + '</span></div></div>' +
        '<div class="nx-bar" role="img" aria-label="' + label + ' ' + Math.round(v) + ' of ' + (g ? Math.round(g) : '?') + ' grams' + (over ? ', ' + over + ' grams over target' : '') + '"><i style="width:' + (over ? Math.round(g / v * 100) : p) + '%"></i>' + (over ? '<i class="ov" style="width:' + (100 - Math.round(g / v * 100)) + '%"></i>' : '') + '</div>' +
        (over ? '<em class="nx-over">+' + over + ' g over target</em>' : '') + '</div>';
    }
    h += '<div class="nx-card nx-mac"><div class="nx-head"><b>Macronutrients</b><span>' + nf(eat) + (goal ? ' / ' + nf(goal.kcal) : '') + ' kcal</span></div><div class="nx-mac-row">' +
      mac(NXI.arm, 'Protein', t.p, goal && goal.protein) + mac(NXI.wheat, 'Carbs', t.c, goal && goal.carbs) + mac(NXI.drop, 'Fats', t.f, goal && goal.fat) + '</div></div>';
    // plan / nutrition / progress tiles
    var TILEI = { 'tile-plan': ICON.plan, 'tile-food': ICON.food, 'tile-progress': ICON.progress };
    function tile(go, img, title, sub) { return '<button type="button" class="nx-tile' + (TPR ? ' nx-tile-i' : '') + '" data-nxgo="' + go + '">' + (TPR ? '<span class="nx-tile-ic">' + TILEI[img] + '</span>' : '<img src="/tracker/img/' + img + '.webp" alt="" loading="lazy">') + '<span class="nx-tile-t"><b>' + title + '</b><small>' + sub + '</small></span>' + NXI.go + '</button>'; }
    h += '<div class="nx-tiles">' + tile('plan', 'tile-plan', 'My Plan', TPR ? 'Today\'s session' : 'Today\'s workout') + tile('food', 'tile-food', 'My Nutrition', 'Today\'s meals') + tile('progress', 'tile-progress', 'My Progress', 'Photos, weight &amp; stats') + '</div>';
    // this week's goal
    var g = weekGoal(), C = 157;
    h += '<div class="nx-card nx-goal"><span class="nx-goal-ic">' + NXI.cal + '</span><div class="nx-goal-t"><b>This Week\'s Goal</b><span>' + Math.min(g.lifts, 99) + ' of ' + g.tW + (TPR ? ' sessions' : ' workouts') + ' <i>|</i> ' + g.cardio + ' of ' + g.tC + ' cardio</span>' +
      '<div class="nx-seg" style="grid-template-columns:repeat(' + (g.tW + g.tC) + ',minmax(0,1fr))">' + Array.apply(null, Array(g.tW + g.tC)).map(function (_, i) { return '<i' + (i < Math.min(g.lifts, g.tW) + Math.min(g.cardio, g.tC) ? ' class="on"' : '') + '></i>'; }).join('') + '</div></div>' +
      '<div class="nx-pct"><svg viewBox="0 0 60 60" role="img" aria-label="' + g.pct + ' percent of this week\'s goal"><circle cx="30" cy="30" r="25" fill="none" style="stroke:var(--nx-track,#262626)" stroke-width="6"/>' + (g.pct ? '<circle cx="30" cy="30" r="25" fill="none" stroke="var(--gold)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + Math.max(1, Math.round(g.pct / 100 * C)) + ' ' + C + '" transform="rotate(-90 30 30)"/>' : '') + '</svg><b>' + g.pct + '%</b></div></div>';
    return h;
  }

  // One voice note on the home page: food, cardio or both are recognised and added straight away (with Undo).
  var NX_MACHINE = { treadmill: 'Treadmill Run', 'incline walk': 'Incline Treadmill Walk', bike: 'Stationary Bike', 'cross trainer': 'Elliptical', rower: 'Rowing Machine', stairs: 'Stairmaster', 'assault bike': 'Assault Bike', 'ski erg': 'Ski Erg', 'outdoor run': 'Outdoor Run', walk: 'Walk' };
  var NXV = { rec: null, undo: null };
  function wireNxVoice() {
    $('nxVoiceGo').onclick = function () {
      S.vq = ''; $('nxVoiceOut').innerHTML = ''; $('nxVoiceGo').hidden = true; $('nxVr').hidden = false;
      NXV.rec = voiceBox($('nxVr'), { hint: 'Say what you ate (with amounts) or your cardio', example: 'e.g. 2 eggs and 1 slice of toast, then 25 minutes on the bike', onSend: nxVoiceSend });
      var go = $('nxVr').querySelector('.vr-mic'); if (go) go.click();
    };
  }
  async function nxVoiceSend(payload) {
    var out = $('nxVoiceOut'); if (!out) return;
    out.innerHTML = '<div class="ai-status" role="status"><span class="ai-spin" aria-hidden="true"></span> ' + (payload.audio ? 'Listening to your message…' : 'Working it out…') + ' this usually takes 5 to 15 seconds.</div>';
    var j;
    try { j = await voiceRead('voice_any', payload, function () { var o = $('nxVoiceOut'); if (o) o.innerHTML = '<div class="ai-status" role="status"><span class="ai-spin" aria-hidden="true"></span> Still working on it… one moment.</div>'; }); }
    catch (e) { out = $('nxVoiceOut'); if (out) out.innerHTML = '<div class="ai-status" role="status">' + (e.status === 413 ? 'That message was too long. Please keep it under a minute.' : 'The reader is busy right now. Please try again in a moment.') + '</div>'; return; }
    var items = j.items || [], c = j.cardio, added = [], undo = { food: [], workout: null }, d = today();
    if (!items.length && !c) { out = $('nxVoiceOut'); if (out) out.innerHTML = heardLine(j.heard) + '<div class="ai-status" role="status">We couldn\'t hear any food or cardio in that. Try again, e.g. "150 grams salmon and rice" or "20 minutes on the bike".</div>'; return; }
    if (items.length) {
      var rows = items.map(function (it) { return { user_id: S.target.id, date: d, meal: mealNow(), source: 'ai', name: it.name.slice(0, 80), amount: (it.grams ? it.grams + ' g' : 'portion') + ' (voice)', kcal: it.kcal, protein: it.protein, carbs: it.carbs, fat: it.fat }; });
      var r = await sb.from('food_logs').insert(rows).select();
      if (r.error) toast('Could not save your food: ' + r.error.message);
      else { S.food = (S.food || []).concat(r.data || []); undo.food = (r.data || []).map(function (x) { return x.id; }); items.forEach(function (it) { added.push(esc(it.name) + ' · ' + nf(it.kcal) + ' kcal'); }); ev('tracker_home_voice_food', { n: rows.length }); }
    }
    if (c) {
      var machine = NX_MACHINE[c.machine] || 'Treadmill Run', label = (QC_MACHINES.filter(function (q) { return q[0] === machine; })[0] || [0, machine])[1];
      var set = { w: c.km > 0 ? c.km : null, r: c.minutes > 0 ? c.minutes : null }; if (c.kcal > 0) set.k = Math.round(c.kcal);
      var info = EXMAP[machine] || {}, row = { user_id: S.target.id, date: d, title: 'Cardio · ' + label, program_id: null, exercises: [{ name: machine, cat: info.cat || 'Cardio', type: 'c', sets: [set] }], duration_min: c.minutes > 0 ? Math.max(1, Math.round(c.minutes)) : null, notes: null };
      var est = kcalEstimate(row); if (est != null) { row.kcal = est; row.kcal_source = 'est'; }
      var w = await sb.from('workouts').insert(row).select().single();
      if (w.error) toast('Could not save your cardio: ' + w.error.message);
      else {
        S.workouts.unshift(w.data); S.workouts.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); undo.workout = w.data.id;
        added.push(esc(label) + [set.r ? set.r + ' min' : '', set.w ? set.w + ' km' : '', set.k ? set.k + ' kcal' : ''].filter(Boolean).map(function (x) { return ' · ' + x; }).join(''));
        notifyCoach('finished', row.title, [set.r ? set.r + ' min' : '', set.w ? set.w + ' km' : '', set.k ? set.k + ' kcal' : ''].filter(Boolean).join(' · ')); ev('tracker_home_voice_cardio');
      }
    }
    if (!added.length) return;
    NXV.undo = undo;
    S.vq = heardLine(j.heard) + '<div class="nx-voice-done"><b>✓ Added to today</b><ul>' + added.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' + (j.note ? '<p class="tk-small">' + esc(j.note) + '</p>' : '') + '<button type="button" class="tk-link" id="nxUndo">Undo</button></div>';
    toast('Added. Great work!', true); render();
  }
  async function nxUndo() {
    var u = NXV.undo; if (!u) return; NXV.undo = null;
    if (u.food.length) { await sb.from('food_logs').delete().in('id', u.food); S.food = (S.food || []).filter(function (x) { return u.food.indexOf(x.id) < 0; }); }
    if (u.workout) { await sb.from('workouts').delete().eq('id', u.workout); S.workouts = S.workouts.filter(function (x) { return x.id !== u.workout; }); }
    S.vq = ''; toast('Removed'); render();
  }


  // Today: only the next session of the programme, or recovery on a rest day.
  function nxNextDay(prog) {
    var n = prog.days.length, last = S.workouts.filter(function (w) { return w.program_id === prog.id && !isCardioW(w); })[0];
    if (!last) return 0;
    var i = prog.days.map(function (d) { return d.name; }).indexOf(last.title);
    return i < 0 ? 0 : (i + 1) % n;
  }
  function nxTrainCard(prog) {
    var d = today(), g = weekGoal();
    var doneToday = S.workouts.filter(function (w) { return w.date === d && !isCardioW(w); })[0];
    var weekDone = g.lifts >= g.tW;
    var hasProg = prog && (prog.days || []).length;
    var start = '';
    if (hasProg) {
      var i = nxNextDay(prog), day = prog.days[i], ex = day.exercises || [];
      start = '<div class="nx-today-w"><span class="nx-kicker">' + (doneToday || weekDone ? 'Next session' : 'Today\'s workout') + ' · ' + esc(prog.name) + '</span><h3>' + esc(day.name || 'Day ' + (i + 1)) + '</h3><p>' + ex.length + (ex.length === 1 ? ' exercise' : ' exercises') + (ex.length ? ' · ' + esc(ex.slice(0, 3).map(function (e) { return e.name; }).join(', ')) + (ex.length > 3 ? '…' : '') : '') + '</p>' +
        '<div class="nx-btns"><button type="button" class="tk-btn" data-startday="' + i + '">' + ICON.play + 'Start ' + esc(day.name || 'workout') + '</button><button type="button" class="tk-btn ghost" id="nxFullPlan">Full programme</button></div></div>';
    } else {
      start = '<div class="nx-today-w"><span class="nx-kicker">Today\'s workout</span><h3>Train on your own</h3><p>' + esc(BR.noProgCopy || 'Your coach will add your programme here. You can start a workout yourself any time.') + '</p><div class="nx-btns"><button type="button" class="tk-btn" id="startEmpty">' + ICON.play + 'Start a workout</button></div></div>';
    }
    if (!doneToday && !weekDone) return '<div class="nx-card nx-train">' + start + '</div>';
    // rest / recovery day: a short checklist that reads the client's own data (nothing extra to type in)
    var t = fTot(d), plan = nutPlan(), pGoal = !plan.missing && plan.protein ? Math.round(plan.protein) : null;
    var lastW8 = (S.body || []).filter(function (x) { return x.weight != null; }).slice(-1)[0], kg = lastW8 ? +lastW8.weight : null;
    var waterL = kg ? Math.round((kg * 0.035 + (doneToday ? 0.5 : 0)) * 10) / 10 : null;
    var cardioToday = S.workouts.some(function (w) { return w.date === d && isCardioW(w); });
    var hr = hRow(d), stepsToday = hr && hr.steps ? hr.steps : null;
    var ticks = lsGet('mm_rec_' + d, {});
    var items = [
      { id: 'protein', icon: NXI.arm, title: 'Protein target', auto: true, done: pGoal ? t.p >= pGoal * 0.95 : false,
        sub: pGoal ? Math.round(t.p) + ' / ' + pGoal + ' g' + (t.p >= pGoal * 0.95 ? ' · Target achieved' : ' · ' + Math.max(0, pGoal - Math.round(t.p)) + ' g to go') : 'Log your meals and we\'ll track it' },
      { id: 'walk', icon: NXI.run, title: 'Active recovery', done: cardioToday || (stepsToday >= 7000) || !!ticks.walk, auto: cardioToday || stepsToday >= 7000,
        sub: cardioToday ? 'Done · cardio logged today' : stepsToday >= 7000 ? 'Done · ' + nf(stepsToday) + ' steps' : '20 to 30 minute easy walk' },
      { id: 'mobility', icon: NXI.flex, title: 'Mobility', done: !!ticks.mobility, sub: '10 minutes of gentle stretching' },
      { id: 'water', icon: NXI.drop, title: 'Hydration', done: !!ticks.water, sub: waterL ? 'Aim for about ' + waterL + ' litres today' : 'Aim for 2 to 3 litres today' },
      { id: 'sleep', icon: NXI.moon, title: 'Sleep', info: true, sub: 'Aim for 7 to 9 hours tonight' }
    ];
    var nDone = items.filter(function (x) { return x.done; }).length;
    return '<div class="nx-card nx-train nx-rest"><span class="nx-kicker">Your recovery plan · ' + nDone + ' of ' + (items.length - 1) + ' done</span><h3>Recovery day</h3><p>' + (doneToday ? 'Session done today: ' + esc(doneToday.title || 'Workout') + '. ' : 'All ' + g.tW + ' workouts done this week. ') + 'Small actions today. Stronger tomorrow.</p>' +
      '<ul class="nx-check">' + items.map(function (x) {
        var tick = x.info ? '' : x.auto ? '<span class="nx-tick on" aria-hidden="true">' + ICON.check + '</span>' : '<button type="button" class="nx-tick' + (x.done ? ' on' : '') + '" data-rec="' + x.id + '" aria-pressed="' + !!x.done + '" aria-label="Mark ' + esc(x.title) + ' as done">' + (x.done ? ICON.check : '') + '</button>';
        return '<li class="' + (x.done ? 'done' : '') + '"><span class="nx-ci">' + x.icon + '</span><span class="nx-ct"><b>' + x.title + '</b><small>' + x.sub + '</small></span>' + tick + '</li>';
      }).join('') + '</ul>' +
      '<div class="nx-btns"><button type="button" class="tk-link" id="nxAnyway">I want to train anyway</button></div>' +
      '<div class="nx-start-hidden">' + start + '</div></div>';
  }


  // What the day's calorie balance means depends on the client's goal (a big deficit is not a win when building muscle).
  function calFeedback(bal, goal) {
    if (bal == null) return {};
    goal = goal || 'maintain';
    if (goal === 'gain') return bal > 300 ? { warn: true, note: 'Eat more to build muscle' } : bal < -600 ? { warn: true, note: 'A bit too much' } : { note: 'On track to build' };
    if (goal === 'lose') return bal < -100 ? { warn: true, note: 'Over your calories' } : bal > 1200 ? { warn: true, note: 'Very low, eat a bit more' } : bal >= 200 ? { note: 'On track to lose' } : {};
    return Math.abs(bal) <= 300 ? { note: 'On track' } : { warn: true, note: bal > 0 ? 'Eat a little more' : 'A little over' };
  }


  // Coach card: photo, a message from the coach, WhatsApp and the weekly check-in.
  function weekCheckin() { var k = weekKey(today()); return (S.body || []).filter(function (x) { return weekKey(x.date) === k && /^Weekly check-in/.test(x.notes || ''); }).slice(-1)[0] || null; }
  function nxCoachCard(c, wa) {
    var first = (c.name || 'your coach').split(' ')[0], done = weekCheckin();
    var msg = c.bio && c.bio.length <= 220 ? c.bio : 'Remember, your results are built through consistency, not just intensity. Make today count.';
    var role = TPR ? 'Your Pilates coach · ' + esc(BR.name) : 'Head coach · Mr &amp; Mrs Lifestyle';
    return '<div class="nx-card coach-card nx-coach"><span class="nx-kicker">Your personal coach</span><div class="nx-coach-top">' + avatarHtml(c, 64) + '<div><b>' + esc(c.name || 'Coach') + '</b><span>' + role + '</span></div></div>' +
      '<p class="nx-coach-msg">\u201c' + esc(msg) + '\u201d</p>' +
      '<div class="nx-btns"><a class="tk-btn ghost" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Hi ' + first + ', ') + '" target="_blank" rel="noopener">' + ICON.chat + 'Message ' + esc(first) + '</a>' +
      '<button type="button" class="tk-btn" id="nxCheckin">' + (done ? ICON.check + 'Check-in sent' : 'Weekly check-in') + '</button></div></div>';
  }
  function openCheckin() {
    var last = (S.body || []).filter(function (x) { return x.weight != null; }).slice(-1)[0], st = { energy: null, sleep: null, training: null };
    function chips(id, opts) { return '<div class="chips" role="group" aria-label="' + id + '">' + opts.map(function (o) { return '<button type="button" data-ci="' + id + '" data-v="' + o + '" aria-pressed="false">' + o + '</button>'; }).join('') + '</div>'; }
    var body = '<p class="tk-muted" style="margin-bottom:6px">Takes 30 seconds. Your coach reviews it and adjusts your plan.</p>' +
      '<div class="tk-field"><label for="ciW">Weight this morning (kg)</label><input class="tk-input" id="ciW" inputmode="decimal" placeholder="' + (last ? last.weight : 'e.g. 72.5') + '"></div>' +
      '<div class="tk-field"><span class="tk-label">Energy this week</span>' + chips('energy', ['Low', 'OK', 'Good', 'Great']) + '</div>' +
      '<div class="tk-field"><span class="tk-label">Sleep this week</span>' + chips('sleep', ['Poor', 'OK', 'Good']) + '</div>' +
      '<div class="tk-field"><span class="tk-label">Training this week</span>' + chips('training', ['Missed most', 'Some', 'All sessions']) + '</div>' +
      '<div class="tk-field"><label for="ciN">Wins, struggles or questions</label><textarea class="tk-input" id="ciN" rows="3" placeholder="e.g. Felt strong on legs, struggled with snacks at night"></textarea></div>' +
      '<div class="tk-field"><label for="ciP">Progress photo (optional)</label><input type="file" id="ciP" accept="image/*" class="tk-input"></div>' +
      '<button type="button" class="tk-btn block" id="ciSave" style="margin-top:12px">Send check-in</button>';
    var m = modal('Weekly check-in', body);
    m.querySelectorAll('[data-ci]').forEach(function (b) { b.onclick = function () { st[b.dataset.ci] = b.dataset.v; m.querySelectorAll('[data-ci="' + b.dataset.ci + '"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; });
    $('ciSave').onclick = async function () {
      var w = num($('ciW').value);
      if (w != null && (w < 30 || w > 300)) { toast('Check your weight: it looks out of range'); return; }
      var note = ['Weekly check-in', st.energy ? 'Energy: ' + st.energy : '', st.sleep ? 'Sleep: ' + st.sleep : '', st.training ? 'Training: ' + st.training : ''].filter(Boolean).join(' · ') + ($('ciN').value.trim() ? '\n' + $('ciN').value.trim() : '');
      var row = { user_id: S.target.id, date: today(), notes: note.slice(0, 1000) }; if (w != null) row.weight = w;
      var file = $('ciP').files[0]; $('ciSave').disabled = true;
      if (file) { try { var blob = await compress(file), path = S.target.id + '/' + row.date + '-' + Date.now() + '.jpg'; var up = await sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; row.photo_path = path; } catch (e) { toast('Photo could not be uploaded, sending the rest'); } }
      var r = await sb.from('body_logs').insert(row).select().single();
      $('ciSave').disabled = false;
      if (r.error) { toast('Could not send: ' + r.error.message); return; }
      S.body.push(r.data); S.body.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      ev('tracker_weekly_checkin'); notifyCoach('finished', 'Weekly check-in', note.split('\n')[0].replace('Weekly check-in · ', ''));
      var c = (COACHES || [])[0], wa = ((c && c.phone) || '').replace(/[^\d]/g, '') || BR.wa;
      m.querySelector('.modal-body').innerHTML = '<div class="nx-ci-done"><span class="nx-tick on" aria-hidden="true">' + ICON.check + '</span><h3>Check-in sent</h3><p class="tk-muted">Your coach can see it in the app. Want to message them too?</p>' +
        '<a class="tk-btn block" href="https://wa.me/' + wa + '?text=' + encodeURIComponent(note + (w != null ? '\nWeight: ' + w + ' kg' : '')) + '" target="_blank" rel="noopener">Send it on WhatsApp too</a><button type="button" class="tk-btn ghost block" data-close style="margin-top:8px">Done</button></div>';
      render();
    };
  }

  function renderMore() {
    var v = $('view');
    function item(id, icon, label, sub) { return '<button type="button" class="menu-item" data-mo="' + id + '">' + icon + '<span><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><span aria-hidden="true" class="menu-arrow">›</span></button>'; }
    var h = '<h1 class="tk-h1">More</h1><div class="menu" style="margin-top:14px">' + (viewingOther() ? '' : item('coach', ICON_SPARK, 'AI Coach', 'Ask about your training, food and progress')) + item('body', ICON.body, 'Body', 'Weight, InBody scans and progress photos') + item('habits', ICON.check, 'Habits', 'Steps, water, sleep, mood') + item('muscle', ICON_MUSCLE, 'Train a muscle', 'Tap the body and get a workout') + item('settings', ICON.gear, 'Settings', 'Rest timer, sign out') + '</div>' +
      '<div class="menu" style="margin-top:14px"><a class="menu-item" href="https://wa.me/' + BR.wa + '" target="_blank" rel="noopener">' + ICON.info + '<span><b>Support</b><small>Something not working? Tell us</small></span><span aria-hidden="true" class="menu-arrow">›</span></a></div>';
    v.innerHTML = h;
    v.querySelectorAll('[data-mo]').forEach(function (b) { b.onclick = function () { var k = b.dataset.mo; if (k === 'settings') return openSettings(); if (k === 'muscle') return openMuscleMap(); go(k); }; });
  }

  // ---------- AI COACH: chat that knows the client's plan, targets and logged progress (free Gemini, /api/coach-chat) ----------
  // History stays on the phone. The AI only SUGGESTS plan changes; the client sends them to their coach on WhatsApp to approve.
  var AIC_MAX = 20; // messages a day per person (free allowance)
  var ICON_SPARK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
  function aicKey(k) { return 'mm_aic_' + k + '_' + (S.me ? S.me.id : ''); }
  function aicHist() { return lsGet(aicKey('h'), []) || []; }
  function aicUsed() { var u = lsGet(aicKey('n'), null); return u && u.d === today() ? u.n : 0; }
  async function aicCoach() {
    if (!COACHES) { var r = await sb.from('profiles').select('id,name,avatar_url,bio,phone,instagram').eq('role', 'coach'); COACHES = r.data || []; }
    var pool = COACHES.filter(function (x) { return x.name || x.bio; });
    var c = (BR.coachName && pool.filter(function (x) { return (x.name || '').toLowerCase().indexOf(BR.coachName.toLowerCase()) > -1; })[0]) || pool[0] || {};
    return { name: (c.name || (TPR ? 'Chloe' : 'Tarek')).split(' ')[0], wa: (c.phone || '').replace(/[^\d]/g, '') || BR.wa };
  }
  // A compact summary of the client's own data for the AI.
  function aicContext(coachName) {
    var L = [], me = S.target || {}, d = today(), p = nutPlan();
    L.push('Client: ' + (me.name || 'client') + '. Head coach: ' + coachName + '. App: ' + (TPR ? 'The Pilates Room (Chloe, reformer Pilates)' : 'Mr & Mrs Lifestyle') + '.');
    if (!p.missing) L.push('Daily targets: ' + p.kcal + ' kcal, protein ' + p.protein + ' g, carbs ' + p.carbs + ' g, fat ' + p.fat + ' g. Goal: ' + p.goal + (p.coach ? ' (set by the coach)' : ' (from their scan)') + '.');
    else L.push('No calorie target yet (needs a ' + p.missing + ').');
    var t = fTot(d), items = (S.food || []).filter(function (x) { return x.date === d; });
    L.push('Eaten today: ' + Math.round(t.kcal) + ' kcal, ' + Math.round(t.p || 0) + ' g protein' + (items.length ? ' — ' + items.map(function (x) { return x.meal + ': ' + x.name + (x.amount ? ' ' + x.amount : '') + ' (' + x.kcal + ' kcal' + (x.protein ? ', ' + Math.round(x.protein) + ' g P' : '') + ')'; }).join('; ') : ' (nothing logged yet)') + '.');
    var days = hLastDays(8).slice(0, 7), fd = days.map(function (x) { var tt = fTot(x); return tt.kcal ? x.slice(5) + ' ' + Math.round(tt.kcal) + 'kcal/' + Math.round(tt.p || 0) + 'gP' : ''; }).filter(Boolean);
    L.push('Food last 7 days: ' + (fd.length ? fd.join(', ') : 'nothing logged') + '.');
    var prog = S.programs.filter(function (x) { return x.active; })[0];
    if (prog) L.push('Programme "' + prog.name + '": ' + (prog.days || []).map(function (dy, i) { return 'Day ' + (i + 1) + ' ' + (dy.name || '') + ' [' + (dy.exercises || []).map(function (e) { return e.name + (e.sets ? ' ' + (Array.isArray(e.sets) ? e.sets.length : e.sets) + 'x' + (e.reps || '') : ''); }).join(', ') + ']'; }).join(' | ').slice(0, 2500) + (prog.notes ? ' Notes: ' + String(prog.notes).slice(0, 300) : ''));
    else L.push('No programme assigned yet.');
    var W = S.workouts.slice(0, 6);
    L.push('Recent workouts: ' + (W.length ? W.map(function (w) { return w.date + ' ' + (w.title || 'Workout') + (w.duration_min ? ' ' + w.duration_min + 'min' : '') + ' [' + (w.exercises || []).slice(0, 6).map(function (e) { var best = (e.sets || []).reduce(function (a, s) { return (+s.w || 0) > (+a.w || 0) ? s : a; }, {}); return e.name + (best.w ? ' ' + best.w + 'kg x' + (best.r || '') : best.r ? ' ' + best.r + (typeOf(e.name) === 'c' ? 'min' : ' reps') : ''); }).join(', ') + ']'; }).join(' | ') : 'none logged') + '. This week: ' + weekGoal().lifts + ' strength, ' + weekGoal().cardio + ' cardio sessions.');
    var B = S.body || [], keys = ['weight', 'body_fat', 'fat_mass', 'muscle_mass', 'inbody_score'];
    var bl = keys.map(function (k) { var a = series(B, k); if (!a.length) return ''; var f = a[0], l = a[a.length - 1]; return k + ' ' + l[k] + ' on ' + l.date + (a.length > 1 ? ' (first ' + f[k] + ' on ' + f.date + ')' : ''); }).filter(Boolean);
    L.push('Body: ' + (bl.length ? bl.join('; ') : 'no weigh-in or scan logged') + '.');
    var hb = hLastDays(7).map(function (x) { var r = hRow(x); return r && (r.sleep || r.steps) ? x.slice(5) + (r.sleep ? ' sleep ' + r.sleep + 'h' : '') + (r.steps ? ' steps ' + r.steps : '') + (r.energy ? ' energy ' + r.energy + '/5' : '') : ''; }).filter(Boolean);
    if (hb.length) L.push('Sleep/steps last 7 days: ' + hb.join(', ') + '.');
    var ci = weekCheckin(); if (ci && ci.notes) L.push('This week\'s check-in: ' + String(ci.notes).slice(0, 400));
    return L.join('\n');
  }
  function aicBubble(m) {
    if (m.role === 'user') return '<div class="aic-m me"><p>' + esc(m.text) + '</p></div>';
    var txt = esc(m.text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    return '<div class="aic-m ai"><span class="aic-av" aria-hidden="true">' + ICON_SPARK + '</span><div><p>' + txt + '</p>' +
      (m.urgent ? '<div class="aic-urg">Please message your coach about this now. For chest pain, fainting or trouble breathing, call <b>998</b>.</div>' : '') +
      (m.suggestion ? '<div class="aic-sug"><span class="tk-tag">Suggested change</span><p>' + esc(m.suggestion) + '</p><button type="button" class="tk-btn sm" data-aicsend="' + esc(m.suggestion) + '">' + ICON.chat + 'Send to my coach to approve</button></div>' : '') + '</div></div>';
  }
  async function renderCoachAI() {
    var v = $('view'), ok = lsGet(aicKey('ok'), false), coach = await aicCoach();
    var h = '<button type="button" class="tk-link hb-back" id="aicBack">← Back</button><h1 class="tk-h1">AI <em>Coach</em></h1>';
    if (!ok) {
      h += '<div class="tk-card gold aic-intro"><span class="aic-big" aria-hidden="true">' + ICON_SPARK + '</span><p>Ask anything about your training, food, sleep or progress, any time. Your AI Coach knows your programme, your targets and what you\'ve logged, and answers the way ' + esc(coach.name) + ' coaches.</p>' +
        '<ul class="aic-list"><li>It\'s an AI assistant, not ' + esc(coach.name) + '. ' + esc(coach.name) + ' still reviews your plan and replies on WhatsApp.</li><li>It never changes your plan. It can suggest a change for ' + esc(coach.name) + ' to approve.</li><li>It doesn\'t give medical advice. For pain, injury or medication, message your coach and see a doctor.</li><li><b>Privacy:</b> to answer, a summary of your app data (targets, food, workouts, scans, sleep) and your messages are sent to Google Gemini. Google may keep this data and use it to improve its services. Your chat stays on this phone.</li></ul>' +
        '<button type="button" class="tk-btn block" id="aicOk">I understand, start</button></div>';
      v.innerHTML = h; $('aicBack').onclick = function () { go('today'); };
      $('aicOk').onclick = function () { lsSet(aicKey('ok'), true); ev('tracker_aicoach_consent'); render(); };
      return;
    }
    var hist = aicHist();
    h += '<p class="tk-sub">Knows your plan, targets and progress. ' + esc(coach.name) + ' approves any changes.</p><div class="aic-chat" id="aicChat">';
    if (!hist.length) h += '<div class="aic-m ai"><span class="aic-av" aria-hidden="true">' + ICON_SPARK + '</span><div><p>Hi ' + esc(((S.target && S.target.name) || '').split(' ')[0] || 'there') + '! What can I help you with today?</p></div></div>';
    h += hist.map(aicBubble).join('') + '<div id="aicTyping" class="aic-m ai" hidden><span class="aic-av" aria-hidden="true">' + ICON_SPARK + '</span><div><p class="aic-dots"><i></i><i></i><i></i></p></div></div></div>';
    h += '<div class="chips aic-chips" role="group" aria-label="Ideas">' + ['What should I eat tonight to hit my protein?', 'I slept badly, should I still train?', 'How am I doing this week?', 'Why isn\'t my weight moving?'].map(function (q) { return '<button type="button" data-aicq="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>';
    h += '<form class="aic-bar" id="aicForm"><label class="sr" for="aicIn">Message your AI Coach</label><textarea id="aicIn" rows="1" maxlength="1000" placeholder="Ask your AI Coach…"></textarea><button type="submit" class="tk-btn" id="aicSend" aria-label="Send">➤</button></form>';
    h += '<p class="tk-small aic-foot">' + Math.max(0, AIC_MAX - aicUsed()) + ' of ' + AIC_MAX + ' messages left today' + (hist.length ? ' · <button type="button" class="tk-link" id="aicClear">Clear chat</button>' : '') + '</p>';
    v.innerHTML = h;
    var chat = $('aicChat'), inp = $('aicIn');
    function down() { setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 30); }
    down();
    $('aicBack').onclick = function () { go('today'); };
    if ($('aicClear')) $('aicClear').onclick = function () { if (confirmBox('Clear this chat from your phone?')) { lsSet(aicKey('h'), []); render(); } };
    function wireSug(root) { root.querySelectorAll('[data-aicsend]').forEach(function (b) { b.onclick = function () { ev('tracker_aicoach_suggestion_sent'); window.open('https://wa.me/' + coach.wa + '?text=' + encodeURIComponent('Hi ' + coach.name + ', my AI Coach suggested this change to my plan. Can you approve it?\n\n' + b.dataset.aicsend), '_blank', 'noopener'); }; }); }
    wireSug(chat);
    inp.oninput = function () { inp.style.height = 'auto'; inp.style.height = Math.min(140, inp.scrollHeight) + 'px'; };
    inp.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); $('aicForm').requestSubmit(); } };
    v.querySelectorAll('[data-aicq]').forEach(function (b) { b.onclick = function () { inp.value = b.dataset.aicq; $('aicForm').requestSubmit(); }; });
    var busy = false;
    $('aicForm').onsubmit = async function (e) {
      e.preventDefault(); var q = inp.value.trim(); if (!q || busy) return;
      if (aicUsed() >= AIC_MAX) { toast('That\'s today\'s ' + AIC_MAX + ' messages. Message ' + coach.name + ' on WhatsApp, or ask again tomorrow.'); return; }
      busy = true; $('aicSend').disabled = true; inp.value = ''; inp.style.height = '';
      var hist2 = aicHist().concat([{ role: 'user', text: q }]); lsSet(aicKey('h'), hist2.slice(-40));
      $('aicTyping').insertAdjacentHTML('beforebegin', aicBubble({ role: 'user', text: q })); $('aicTyping').hidden = false; down();
      var ans;
      try {
        var ses = await sb.auth.getSession(), tok = ses.data && ses.data.session && ses.data.session.access_token;
        var r = await fetch('/api/coach-chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ messages: hist2.slice(-12).map(function (m) { return { role: m.role, text: m.text }; }), context: aicContext(coach.name), today: today() }) });
        var j = await r.json().catch(function () { return {}; });
        if (r.ok && j.reply) { ans = { role: 'ai', text: j.reply, suggestion: j.suggestion || '', urgent: !!j.urgent }; lsSet(aicKey('n'), { d: today(), n: aicUsed() + 1 }); ev('tracker_aicoach_message', { urgent: !!j.urgent, sug: !!j.suggestion }); }
        else ans = { role: 'ai', text: r.status === 429 ? 'I\'m a bit busy right now. Try again in a minute, or message ' + coach.name + ' on WhatsApp.' : 'Sorry, I couldn\'t answer just now. Please try again, or message ' + coach.name + ' on WhatsApp.', err: true };
      } catch (er) { ans = { role: 'ai', text: 'No connection. Check your internet and try again.', err: true }; }
      if (!ans.err) lsSet(aicKey('h'), aicHist().concat([ans]).slice(-40));
      if (S.tab !== 'coach' || !$('aicTyping')) { busy = false; return; }
      $('aicTyping').hidden = true; $('aicTyping').insertAdjacentHTML('beforebegin', aicBubble(ans)); wireSug(chat);
      v.querySelector('.aic-foot').firstChild.textContent = Math.max(0, AIC_MAX - aicUsed()) + ' of ' + AIC_MAX + ' messages left today';
      busy = false; $('aicSend').disabled = false; down();
    };
  }

  // ---------- TODAY ----------
  function renderToday() {
    if (S.draft && !S.overview) return renderWorkout();
    var v = $('view'), name = (S.target.name || '').split(' ')[0];
    var prog = S.programs.filter(function (p) { return p.active; })[0];
    var lastW = S.workouts[0], lastB = S.body[S.body.length - 1];
    var h = '';
    if (S.draft) { var stale = (Date.now() - S.draft.started) > 12 * 3600e3; h += '<div class="tk-card gold resume"><div class="li"><div class="grow"><b>' + (stale ? 'Unfinished workout: ' : 'Workout in progress: ') + esc(S.draft.title || 'Workout') + '</b><span class="tk-small">' + S.draft.exercises.length + (S.draft.exercises.length === 1 ? ' exercise · ' : ' exercises · ') + (stale ? 'started ' + fmtDay(iso(new Date(S.draft.started)), { weekday: 'short', day: 'numeric', month: 'short' }) + '. Finish or discard it.' : 'started ' + elapsedLabel(S.draft.started) + ' ago. Nothing is lost.') + '</span></div><button type="button" class="tk-btn sm" id="resumeW">Resume</button></div>' + (stale ? '<button type="button" class="tk-link" id="discardW" style="margin-top:8px">Discard this workout</button>' : '') + '</div>'; }
    var hr = new Date().getHours(), hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    if (NX) { h += nxToday(name, hello); }
    else {
    h += '<div class="td-date">' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>';
    h += '<h1 class="td-hello">' + (viewingOther() ? esc(S.target.name || 'Client') + '\'s <em>training</em>' : hello + ', <em>' + esc(name || 'there') + '</em>') + '</h1>';
    if (BR.journey) h += '<div id="tdJourney"></div>';
    h += BR.key === 'tpr' ? '<div class="td-quick one"><button type="button" class="td-cardio" id="logFood">' + ICON.food + '<span><b>Log food</b><small>Photo, voice or search</small></span></button></div>' :
      '<div class="td-quick"><button type="button" class="td-cardio" id="logCardio">' + ICON.camera + '<span><b>Log cardio</b><small>Photo or voice</small></span></button>' +
      '<button type="button" class="td-cardio" id="logFood">' + ICON.food + '<span><b>Log food</b><small>Photo, voice or search</small></span></button></div>';
    h += '<button type="button" class="td-cardio td-muscle" id="trainMuscle">' + ICON_MUSCLE + '<span><b>Train a muscle</b><small>Tap the body and get a workout for it</small></span><i aria-hidden="true">›</i></button>';
    h += balanceCard();
    h += todayFoodCard();
    }
    if (NX && !TPR && !viewingOther()) h += nxTrainCard(prog);
    else if (prog && (prog.days || []).length) {
      h += '<div class="tk-card gold"><span class="tk-tag">Your programme</span><h2 class="tk-h2" style="margin:4px 0 6px">' + esc(prog.name) + '</h2>' + (prog.notes ? '<p class="tk-muted">' + esc(prog.notes) + '</p>' : '');
      prog.days.forEach(function (d, i) {
        h += '<div class="li"><div class="grow"><b>' + esc(d.name || 'Day ' + (i + 1)) + '</b><span class="tk-small">' + (d.exercises || []).length + ' exercises · ' + esc((d.exercises || []).slice(0, 3).map(function (e) { return e.name; }).join(', ')) + ((d.exercises || []).length > 3 ? '…' : '') + '</span></div><button type="button" class="tk-btn sm" data-startday="' + i + '">' + ICON.play + 'Start</button></div>';
      });
      h += '</div>';
    } else if (!viewingOther()) {
      h += '<div class="tk-card"><b>No programme yet</b><p class="tk-muted" style="margin-top:4px">' + (BR.noProgCopy || 'Training on your own? Start a workout below and add any of 200+ exercises. Training with Tarek or Chloe? Your coach will add your programme here.') + '</p></div>';
    }
    if (!(NX && !TPR && !viewingOther())) h += '<div class="tk-row" style="margin-top:14px"><button type="button" class="tk-btn ' + (prog && !viewingOther() ? 'ghost ' : '') + 'block" id="startEmpty">' + (isCoach() ? 'Start an empty workout' : 'Start a workout') + '</button></div>';
    // Apple Watch / Whoop connect card hidden for now (too complicated for clients); synced data still counts in Burned
    if (!NX) h += '<div class="tk-grid3 td-stats" style="margin-top:14px"><div class="tk-stat"><b>' + thisWeekCount() + '</b><span>This week</span></div><div class="tk-stat"><b>' + weekStreak() + '</b><span>Week streak</span></div><div class="tk-stat"><b>' + S.workouts.length + '</b><span>Workouts</span></div></div>';
    if (!NX) h += '<div class="td-tiles">' + (lastW ? '<button type="button" class="td-tile" id="lastW" aria-label="See the details of ' + esc(lastW.title || 'Workout') + ', ' + fmtDay(lastW.date) + '"><span class="td-tl">Last workout</span><span class="td-tv">' + esc(lastW.title || 'Workout') + '</span><span class="td-ts">' + fmtDay(lastW.date, { weekday: 'short', day: 'numeric', month: 'short' }) + (lastW.duration_min ? ' · ' + lastW.duration_min + ' min' : '') + (kcalOf(lastW) ? ' · ' + kcalLabel(lastW) : '') + '</span><span class="td-go">View ›</span></button>' : '<div class="td-tile"><span class="td-tl">Last workout</span><span class="td-tv">None yet</span><span class="td-ts">Your first one starts above</span></div>') +
      '<button type="button" class="td-tile" id="goBody"><span class="td-tl">Body weight</span><span class="td-tv td-big">' + (lastB && lastB.weight ? lastB.weight + ' <small>kg</small>' : '–') + '</span><span class="td-ts">' + (lastB ? 'Logged ' + daysAgo(lastB.date) : 'Not logged yet') + '</span><span class="td-go">Log ›</span></button></div>';
    v.innerHTML = h;
    if ($('lastW')) $('lastW').onclick = function () { workoutModal(lastW); };
    v.querySelectorAll('[data-startday]').forEach(function (b) { b.onclick = function () { if (S.draft && !confirmBox('You have a workout in progress (' + (S.draft.title || 'Workout') + '). Discard it and start ' + (prog.days[+b.dataset.startday].name || 'this day') + '?')) return; startDraft(prog, +b.dataset.startday); }; });
    if ($('nxFullPlan')) $('nxFullPlan').onclick = function () { go('plan'); };
    v.querySelectorAll('[data-rec]').forEach(function (b) { b.onclick = function () { var k = 'mm_rec_' + today(), t = lsGet(k, {}); t[b.dataset.rec] = !t[b.dataset.rec]; lsSet(k, t); render(); }; });
    if ($('nxAnyway')) $('nxAnyway').onclick = function () { $('nxAnyway').closest('.nx-train').classList.add('show-start'); };
    if ($('startEmpty')) $('startEmpty').onclick = function () { if (S.draft && !confirmBox('You have a workout in progress. Discard it and start an empty one?')) return; startDraft(null); };
    if ($('logCardio')) $('logCardio').onclick = openQuickCardio;
    if ($('trainMuscle')) $('trainMuscle').onclick = function () { openMuscleMap(); };
    $('logFood').onclick = function () { openAddFood(); };
    if ($('balHow')) $('balHow').onclick = balanceHelp;
    if ($('balBurn')) $('balBurn').onclick = function () { openBurnSheet(today()); };
    if ($('balEat')) $('balEat').onclick = function () { openEatSheet(today()); };
    if ($('resumeW')) $('resumeW').onclick = function () { S.overview = false; render(); window.scrollTo(0, 0); };
    if ($('discardW')) $('discardW').onclick = function () { if (!confirmBox('Discard this unfinished workout?')) return; stopRest(); S.draft = null; saveDraft(); toast('Workout discarded'); render(); };
    if ($('goBody')) $('goBody').onclick = function () { S.tab = 'body'; render(); };
    if ($('openAic')) $('openAic').onclick = function () { go('coach'); };
    if ($('addProgress')) $('addProgress').onclick = function () { go('progress'); setTimeout(function () { var el = $('ppAdd'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); };
    if ($('nxVoiceGo')) wireNxVoice();
    if ($('nxUndo')) $('nxUndo').onclick = nxUndo;
    if ($('calMore')) $('calMore').onclick = function () { go('food'); };
    v.querySelectorAll('[data-nxgo]').forEach(function (b) { b.onclick = function () { go(b.dataset.nxgo); }; });
    if ($('goFood')) $('goFood').onclick = function () { go('food'); }; if ($('addFoodT')) $('addFoodT').onclick = function () { openAddFood(); }; if ($('snapFoodT')) $('snapFoodT').onclick = function () { openAddFood(null, null, 'photo'); };
  }

  // ---------- supersets / tri-sets / giant sets ----------
  // An exercise with link:true is done back to back with the next one. A run of linked exercises is one group:
  // 2 = superset, 3 = tri-set, 4+ = giant set. Rest is taken after the last exercise of the group.
  function linkOf(e) { return !!(e && (e.link || (e.target && e.target.link))); }
  function groupRuns(exs) {
    var runs = [], i = 0, letter = 0;
    while (i < exs.length) { var j = i; while (j < exs.length - 1 && linkOf(exs[j])) j++; var n = j - i + 1; runs.push({ start: i, end: j, size: n, letter: n > 1 ? String.fromCharCode(65 + letter++) : '' }); i = j + 1; }
    return runs;
  }
  function groupName(n) { return n === 2 ? 'Superset' : n === 3 ? 'Tri-set' : 'Giant set'; }
  function groupAt(exs, i) { var r = groupRuns(exs).filter(function (g) { return i >= g.start && i <= g.end; })[0]; return r && r.size > 1 ? { pos: i - r.start, size: r.size, start: r.start, end: r.end, letter: r.letter, name: groupName(r.size) } : null; }
  function groupHead(g, names) { return '<div class="grp-head"><span class="grp-tag">' + ICON.link + g.name + ' ' + g.letter + '</span><span class="tk-small">' + g.size + ' exercises back to back, then rest' + (names ? ': ' + esc(names) : '') + '</span></div>'; }
  // per-set targets: "60/100/140/160" -> ['60','100','140','160']; a single value applies to every set
  function perSet(str, si) { if (str == null || str === '') return ''; var a = String(str).split(/\s*[\/,]\s*/).filter(function (x) { return x !== ''; }); if (!a.length) return ''; return a.length === 1 ? a[0] : (a[si] != null ? a[si] : ''); }
  function targetVal(ex, f, si) {
    if (!ex.target) return '';
    if (f === 'w') return perSet(ex.target.tw, si).replace(/[^\d.\-]/g, '');
    if (f === 'r') { var r = perSet(ex.target.reps, si); return /^\d+(\.\d+)?$/.test(r) ? r : ''; }
    return '';
  }

  function startDraft(prog, dayIdx, preset) {
    var d = { started: Date.now(), date: today(), title: 'Workout', programId: null, exercises: [], notes: '' };
    if (!prog && preset) { d.title = preset.title; preset.names.forEach(function (nm) { d.exercises.push(newDraftEx(nm)); }); }
    if (prog) {
      var day = prog.days[dayIdx]; d.title = day.name || prog.name; d.programId = prog.id; d.dayIdx = dayIdx;
      (day.exercises || []).forEach(function (pe) { d.exercises.push(newDraftEx(pe.name, pe)); });
    }
    S.draft = d; S.overview = false; S.tab = 'today'; saveDraft(); ev('tracker_workout_start', { from_programme: !!prog }); render(); window.scrollTo(0, 0);
    notifyCoach('started', d.title, d.exercises.length ? d.exercises.length + (d.exercises.length === 1 ? ' exercise' : ' exercises') : '');
  }
  // Coach preview: open a programme day exactly as the client sees it. Nothing is saved, synced or sent.
  function startPreview(prog, dayIdx) {
    var day = prog.days[dayIdx], d = { preview: true, started: Date.now(), date: today(), title: day.name || prog.name, programId: prog.id, dayIdx: dayIdx, exercises: [], notes: '' };
    (day.exercises || []).forEach(function (pe) { d.exercises.push(newDraftEx(pe.name, pe)); });
    S.pvSaved = S.draft; S.pvTab = S.tab; S.draft = d; S.overview = false; S.tab = 'today'; render(); window.scrollTo(0, 0);
  }
  function exitPreview(back) {
    if (!S.draft || !S.draft.preview) return;
    stopRest(); S.draft = S.pvSaved === undefined ? null : S.pvSaved; S.pvSaved = undefined; S.overview = false;
    if (back) { S.tab = S.pvTab || 'plan'; render(); window.scrollTo(0, 0); }
  }
  function newDraftEx(name, target) {
    var info = EXMAP[name] || { cat: 'Custom', type: 'w', how: '' };
    var n = target && parseInt(target.sets, 10) > 0 ? parseInt(target.sets, 10) : 3;
    var sets = []; for (var i = 0; i < n; i++) sets.push({ w: '', r: '', done: false });
    var o = { name: name, cat: info.cat, type: info.type, mode: info.type === 'b' ? modeFromHistory(name) : undefined, target: target ? { sets: target.sets, reps: target.reps, rest: target.rest, notes: target.notes, tw: target.tw || '', tempo: target.tempo || '', link: !!target.link } : null, sets: sets };
    if (target && target.link) o.link = true;
    if (info.type === 'b' && target && target.mode) o.mode = target.mode;
    return o;
  }
  // ---------- live shared workout (coach + client see the same open workout) ----------
  var LIVE = { timer: null, chan: null, poll: null, lastRev: 0, uid: null };
  function saveDraft() {
    if (S.draft && S.draft.preview) return; // coach preview: never stored or synced
    if (S.draft) S.draft.rev = Date.now();
    LIVE.lastRev = S.draft ? S.draft.rev : Date.now();
    lsSet('mm_draft_' + S.target.id, S.draft);
    pushLive();
  }
  function pushLive() {
    clearTimeout(LIVE.timer);
    var uid = S.target.id, data = S.draft ? JSON.parse(JSON.stringify(S.draft)) : null, rev = LIVE.lastRev;
    LIVE.timer = setTimeout(function () {
      try { sb.from('live_workouts').upsert({ user_id: uid, data: data, rev: rev, updated_by: S.me.id, updated_at: new Date().toISOString() }).then(function () {}, function () {}); } catch (e) {}
    }, data ? 400 : 0);
  }
  function captureFocus() {
    var a = document.activeElement; if (!a || !a.dataset) return null;
    return { x: a.dataset.x, s: a.dataset.s, f: a.dataset.f, id: a.id, pos: a.selectionStart };
  }
  function restoreFocus(fc) {
    if (!fc) return;
    var el = fc.id ? $(fc.id) : document.querySelector('input[data-x="' + fc.x + '"][data-s="' + fc.s + '"][data-f="' + fc.f + '"]');
    if (el) { el.focus(); try { if (fc.pos != null) el.setSelectionRange(fc.pos, fc.pos); } catch (e) {} }
  }
  async function applyLive(row) {
    if (!row || row.user_id !== S.target.id) return;
    if (S.draft && S.draft.preview) { if (S.pvSaved !== undefined) S.pvSaved = row.data || null; return; }
    var rev = +row.rev || 0;
    if (rev <= LIVE.lastRev) return;
    if (LIVE.timer && row.updated_by !== S.me.id) { /* our own newer edit is about to be sent */ }
    var had = !!S.draft;
    LIVE.lastRev = rev;
    S.draft = row.data || null;
    lsSet('mm_draft_' + S.target.id, S.draft);
    if (had && !S.draft) {
      var w = await sb.from('workouts').select('*').eq('user_id', S.target.id).order('date', { ascending: false }).order('created_at', { ascending: false }).limit(1000);
      if (w.data) S.workouts = w.data;
      stopRest(); S.overview = false;
      toast(row.updated_by === S.me.id ? 'Workout closed' : 'The workout was finished on another device');
    }
    if (S.tab === 'today' || (had && !S.draft)) { var fc = captureFocus(); render(); restoreFocus(fc); }
  }
  function startLive() {
    stopLive(); LIVE.uid = S.target.id;
    try {
      if (sb.channel) LIVE.chan = sb.channel('live-' + LIVE.uid).on('postgres_changes', { event: '*', schema: 'public', table: 'live_workouts', filter: 'user_id=eq.' + LIVE.uid }, function (p) { applyLive(p.new); }).subscribe();
    } catch (e) {}
    LIVE.poll = setInterval(function () { if (document.hidden) return; fetchLive(); }, 8000);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && LIVE.uid) fetchLive(); });
  function stopLive() { try { if (LIVE.chan) sb.removeChannel(LIVE.chan); } catch (e) {} LIVE.chan = null; clearInterval(LIVE.poll); LIVE.poll = null; }
  async function fetchLive() {
    try { var r = await sb.from('live_workouts').select('*').eq('user_id', S.target.id).maybeSingle(); if (r && r.data) await applyLive(r.data); } catch (e) {}
  }

  var MODES = [['bw', 'Bodyweight'], ['add', 'Added weight (+kg)'], ['assist', 'Assisted (machine or band)']];
  function modeOf(ex) {
    if (ex.mode) return ex.mode;
    return ex.sets && ex.sets.some(function (s) { return num(s.w) > 0; }) ? 'add' : 'bw';
  }
  function modeFromHistory(name) {
    var last = lastPerformance(name); if (!last) return 'bw';
    if (last.mode) return last.mode;
    var ws = last.sets.map(function (s) { return num(s.w) || 0; });
    return ws.some(function (w) { return w < 0; }) ? 'assist' : ws.some(function (w) { return w > 0; }) ? 'add' : 'bw';
  }
  function signedW(ex, s) {
    if (ex.type !== 'b') return num(s.w);
    var m = modeOf(ex), w = num(s.w);
    if (m === 'bw' || w == null || w === 0) return null;
    return m === 'assist' ? -Math.abs(w) : Math.abs(w);
  }
  function fieldsFor(type, mode) {
    if (type === 't') return [null, ['r', 'Sec']];
    if (type === 'p') return [['w', 'Springs'], ['r', 'Reps']];
    if (type === 'c') return [['r', 'Min'], ['w', 'Km']];
    if (type === 'b') return mode === 'bw' ? [null, ['r', 'Reps']] : [['w', mode === 'assist' ? 'Assist kg' : '+kg'], ['r', 'Reps']];
    return [['w', 'Kg'], ['r', 'Reps']];
  }

  function renderWorkout() {
    var d = S.draft, v = $('view');
    var mins = Math.max(0, Math.round((Date.now() - d.started) / 60000)), ed = canEditWorkout(d);
    var h = '<button type="button" class="tk-btn sm plain" id="allDays" style="margin-bottom:10px">← All workouts</button>';
    h += '<div class="tk-row"><div class="grow" style="flex:1"><label class="sr" for="wTitle">Workout name</label><input class="tk-input" id="wTitle" value="' + esc(d.title) + '" style="font-weight:700;font-size:1.1rem"></div></div>';
    h += '<div class="tk-row tk-small" style="margin-top:6px"><span>' + fmtDay(d.date) + '</span><span>· ' + elapsedLabel(d.started) + '</span>' + (viewingOther() && !d.preview ? '<span class="pill gold">Logging for ' + esc(S.target.name || 'client') + '</span>' : '') + '</div>';
    if (d.preview) h = '<div class="tk-card gold pv-banner"><b>Preview: what ' + esc((S.target.name || 'your client').split(' ')[0]) + ' sees</b><p class="tk-small" style="margin:4px 0 0">Tap the videos, tick sets and try the rest timer. Nothing here is saved or sent to the client.</p></div>' + h;
    d.exercises.forEach(function (ex, xi) {
      var info = EXMAP[ex.name] || {}, last = lastPerformance(ex.name), mode = ex.type === 'b' ? modeOf(ex) : null, f = fieldsFor(ex.type, mode);
      var gp = groupAt(d.exercises, xi), thumbW = exThumb(ex.name);
      if (gp && gp.pos === 0) h += '<div class="wk-grp"><div class="pw-grp-h"><span>' + gp.name + ' ' + gp.letter + '</span><span class="tk-small">' + gp.size + ' exercises back to back, then rest</span></div>';
      h += '<section class="ex' + (gp ? ' in-grp' : '') + '" aria-label="' + esc(ex.name) + (gp ? ', ' + gp.name + ' ' + gp.letter + ' ' + (gp.pos + 1) + ' of ' + gp.size : '') + '"><div class="ex-head">' +
        (thumbW ? '<button type="button" class="pw-thumb wk-thumb" data-how="' + xi + '" aria-label="Watch demo of ' + esc(ex.name) + '"><img src="' + thumbW + '" alt="" loading="lazy" decoding="async"><span class="pw-play" aria-hidden="true">' + ICON.play + '</span></button>' : '') +
        '<div style="flex:1;min-width:0"><h3>' + esc(ex.name) + (gp ? ' <span class="wk-pos">' + gp.letter + (gp.pos + 1) + '</span>' : '') + '</h3><div class="tk-small">' + (ex.target && ex.target.tempo ? 'Tempo · <b style="color:var(--text)">' + esc(fmtTempo(ex.target.tempo)) + '</b>' : esc(info.m || ex.cat || '')) + (last ? ' · last ' + daysAgo(last.date) : '') + '</div></div><div class="ex-act">' +
        (info.how || vidsFor(ex.name).length ? '<button type="button" class="tk-icon-btn' + (vidsFor(ex.name).length ? ' has-vid' : '') + '" data-how="' + xi + '" aria-label="' + (vidsFor(ex.name).length ? 'Watch demo of ' : 'How to do ') + esc(ex.name) + '">' + (vidsFor(ex.name).length ? ICON_PLAY : ICON.info) + '</button>' : '') +
        (ex.type === 'c' ? '<button type="button" class="tk-icon-btn" data-cphoto="' + xi + '" aria-label="Add a photo of the ' + esc(ex.name) + ' machine screen">' + ICON.camera + '</button>' : '') +
        (ed && xi > 0 ? '<button type="button" class="tk-icon-btn" data-mvex="' + xi + ':-1" aria-label="Move ' + esc(ex.name) + ' up">' + ICON.up + '</button>' : '') +
        (ed && xi < d.exercises.length - 1 ? '<button type="button" class="tk-icon-btn" data-mvex="' + xi + ':1" aria-label="Move ' + esc(ex.name) + ' down">' + ICON.down + '</button>' : '') +
        (ed || ex.added ? '<button type="button" class="tk-icon-btn" data-rmex="' + xi + '" aria-label="Remove ' + esc(ex.name) + '">' + ICON.trash + '</button>' : '') + '</div></div>';
      h += '<div class="ex-how" id="how' + xi + '" hidden>' + videoBox(ex.name, xi + '|' + ex.name) + (info.how ? '<p>' + esc(info.how) + '</p>' : '') + '</div>';

      if (ex.type === 'b' && (ed || ex.added)) h += '<div class="ex-mode"><label for="mode' + xi + '">Load</label><select class="tk-select" id="mode' + xi + '" data-mode="' + xi + '">' + MODES.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === mode ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></div>';
      if (ex.target && ex.target.notes) h += '<div class="ex-target">' + esc(ex.target.notes) + '</div>';
      var restTxt = gp && gp.pos < gp.size - 1 ? '–' : fmtRestS((ex.target && ex.target.rest) || (gp ? (d.exercises[gp.start].target || {}).rest : null));
      h += '<table class="sets"><thead><tr><th scope="col">Set</th>' + (f[0] ? '<th scope="col">' + (f[0][1] === 'Kg' ? 'Weight' : f[0][1]) + '</th>' : (ex.type === 'b' ? '<th scope="col">Bodyweight</th>' : '')) + '<th scope="col">' + f[1][1] + '</th>' + (ex.type !== 'c' ? '<th scope="col">Rest</th>' : '') + '<th scope="col"><span class="sr">Done</span></th></tr></thead><tbody>';
      ex.sets.forEach(function (s, si) {
        var p = last && last.sets[si];
        h += '<tr class="' + (s.done ? 'done' : '') + '"><td>' + (si + 1) + (s.pr ? '<span class="pr-badge">PR</span>' : '') + '</td>' + (!f[0] && ex.type === 'b' ? '<td class="prev"></td>' : '');
        f.forEach(function (fd) {
          if (!fd) return;
          var ph = p ? (num(p[fd[0]]) != null ? (ex.type === 'b' && fd[0] === 'w' ? Math.abs(num(p.w)) : p[fd[0]]) : '') : '';
          var tv = targetVal(ex, fd[0], si); if (tv !== '') ph = tv;
          h += '<td><input inputmode="decimal" aria-label="Set ' + (si + 1) + ' ' + fd[1] + '" data-x="' + xi + '" data-s="' + si + '" data-f="' + fd[0] + '" value="' + esc(s[fd[0]]) + '" placeholder="' + esc(ph) + '"></td>';
        });
        if (ex.type !== 'c') h += '<td class="prev">' + restTxt + '</td>';
        h += '<td><button type="button" class="chk" data-done="' + xi + ',' + si + '" aria-pressed="' + (s.done ? 'true' : 'false') + '" aria-label="Mark set ' + (si + 1) + ' done">' + ICON.check + '</button></td></tr>';
      });
      h += '</tbody></table>';
      if (ex.type === 'c') {
        var withK = ex.sets.map(function (s, si) { return { s: s, si: si }; }).filter(function (o) { return o.s.k != null && o.s.k !== ''; });
        h += '<div class="ex-cardio" id="cst' + xi + '">' + (ex.photo && !withK.length ? '<p class="tk-small qc-att">' + ICON.camera + ' Photo of the screen attached. Type the minutes above and tick the set.</p>' : '') + (withK.length ? withK.map(function (o) { return '<div class="ex-kc"><label for="ck' + xi + '_' + o.si + '">' + (ex.sets.length > 1 ? 'Set ' + (o.si + 1) + ' · ' : '') + 'Calories from the machine</label><span><input id="ck' + xi + '_' + o.si + '" inputmode="numeric" data-x="' + xi + '" data-s="' + o.si + '" data-f="k" value="' + esc(o.s.k) + '"> kcal</span></div>'; }).join('') :
          ex.photo ? '' : '<button type="button" class="ex-cbtn" data-cphoto="' + xi + '">' + ICON.camera + '<span>Finished? Add a photo of the machine screen and we\'ll fill in the minutes, km and calories.</span></button>') + '</div>';
      }
      h += '<div class="ex-foot"><button type="button" class="tk-btn sm plain" data-addset="' + xi + '">+ Add set</button>' + (ex.sets.length > 1 ? '<button type="button" class="tk-btn sm plain" data-rmset="' + xi + '">Remove last set</button>' : '') + '</div></section>';
      if (gp && gp.pos < gp.size - 1) h += '<div class="pw-next wk-next">' + ICON.link + 'No rest, straight into ' + esc(d.exercises[xi + 1].name) + '</div>';
      if (gp && gp.pos === gp.size - 1) h += '</div>';
    });
    h += '<button type="button" class="tk-btn ghost block" id="addEx" style="margin-top:14px">+ Add exercise' + (ed ? '' : ' or cardio') + '</button>';
    h += '<div class="tk-field"><label for="wNotes">Notes (how it felt, energy, anything for your coach)</label><textarea class="tk-textarea" id="wNotes">' + esc(d.notes) + '</textarea></div>';
    var srcProg = d.programId && S.programs.filter(function (x) { return x.id === d.programId; })[0];
    if (srcProg && d.dayIdx != null && srcProg.days[d.dayIdx] && canEditProgram(srcProg) && !d.preview) h += '<button type="button" class="tk-btn ghost block" id="saveToProg" style="margin-top:16px">Save these exercises & order to the programme</button><p class="tk-small" style="margin-top:6px">Updates ' + esc(srcProg.days[d.dayIdx].name || 'this day') + ' in ' + esc(srcProg.name) + ' so next time starts the same way. Weights you logged are not affected.</p>';
    h += d.preview ? '<button type="button" class="tk-btn block" id="pvClose" style="margin-top:16px">Close preview</button>' : '<div class="tk-grid2" style="margin-top:16px"><button type="button" class="tk-btn danger" id="discard">Discard</button><button type="button" class="tk-btn" id="finish">Finish workout</button></div>';
    v.innerHTML = h;
    if (d.preview) { $('pvClose').onclick = function () { exitPreview(true); }; }
    $('wTitle').oninput = function () { d.title = this.value; saveDraft(); };
    $('wNotes').oninput = function () { d.notes = this.value; saveDraft(); };
    v.querySelectorAll('input[data-x]').forEach(function (inp) {
      inp.oninput = function () { d.exercises[+inp.dataset.x].sets[+inp.dataset.s][inp.dataset.f] = inp.value; saveDraft(); };
    });
    v.querySelectorAll('[data-done]').forEach(function (b) { b.onclick = function () { var p = b.dataset.done.split(','); toggleSet(+p[0], +p[1]); }; });
    v.querySelectorAll('[data-how]').forEach(function (b) { b.onclick = function () { openHow($('how' + b.dataset.how)); }; });
    v.querySelectorAll('[data-cphoto]').forEach(function (b) { b.onclick = function () { cardioPhoto(+b.dataset.cphoto); }; });
    wireVideos(v);
    v.querySelectorAll('[data-mode]').forEach(function (sel) { sel.onchange = function () { var ex = d.exercises[+sel.dataset.mode]; ex.mode = sel.value; if (sel.value === 'bw') ex.sets.forEach(function (s) { s.w = ''; }); saveDraft(); render(); }; });
    v.querySelectorAll('[data-mvex]').forEach(function (b) { b.onclick = function () {
      var p = b.dataset.mvex.split(':'), i = +p[0], j = i + (+p[1]); if (j < 0 || j >= d.exercises.length) return;
      var t = d.exercises[i]; d.exercises[i] = d.exercises[j]; d.exercises[j] = t; saveDraft(); render();
      setTimeout(function () { var el = document.querySelectorAll('.ex')[j]; if (el) el.scrollIntoView({ block: 'center' }); var fb = document.querySelector('[data-mvex^="' + j + ':' + p[1] + '"]') || document.querySelector('[data-mvex^="' + j + ':"]'); if (fb) fb.focus(); }, 30);
    }; });
    v.querySelectorAll('[data-rmex]').forEach(function (b) { b.onclick = function () { if (confirmBox('Remove ' + d.exercises[+b.dataset.rmex].name + ' from this workout?')) { d.exercises.splice(+b.dataset.rmex, 1); saveDraft(); render(); } }; });
    v.querySelectorAll('[data-addset]').forEach(function (b) { b.onclick = function () { var ex = d.exercises[+b.dataset.addset], l = ex.sets[ex.sets.length - 1] || {}; ex.sets.push({ w: l.w || '', r: '', done: false }); saveDraft(); render(); }; });
    v.querySelectorAll('[data-rmset]').forEach(function (b) { b.onclick = function () { d.exercises[+b.dataset.rmset].sets.pop(); saveDraft(); render(); }; });
    if ($('addEx')) $('addEx').onclick = function () { openPicker(function (name) { var nx = newDraftEx(name, null); if (!ed) nx.added = true; d.exercises.push(nx); saveDraft(); render(); setTimeout(function () { var all = document.querySelectorAll('.ex'); if (all.length) all[all.length - 1].scrollIntoView({ block: 'center' }); }, 30); }); };
    $('allDays').onclick = function () { if (d.preview) return exitPreview(true); S.overview = true; render(); window.scrollTo(0, 0); };
    if ($('saveToProg')) $('saveToProg').onclick = async function () {
      var btn = this, pr = S.programs.filter(function (x) { return x.id === d.programId; })[0]; if (!pr) return;
      var days = JSON.parse(JSON.stringify(pr.days)), old = days[d.dayIdx].exercises || [];
      days[d.dayIdx].exercises = d.exercises.map(function (ex) {
        var prev = old.filter(function (o) { return o.name === ex.name; })[0] || {};
        var t = ex.target || prev, o = { name: ex.name, sets: ex.sets.length || parseInt(t.sets, 10) || 1, reps: String(t.reps || (ex.type === 't' ? '30-45s' : ex.type === 'c' ? '20 min' : '8-12')), rest: parseInt(t.rest, 10) || null, notes: t.notes || '' };
        if (t.tw) o.tw = t.tw; if (t.tempo) o.tempo = t.tempo; if (ex.link) o.link = true;
        if (ex.type === 'b') o.mode = modeOf(ex);
        return o;
      });
      btn.disabled = true;
      var r = await sb.from('programs').update({ days: days, updated_at: new Date().toISOString() }).eq('id', pr.id).select().single();
      btn.disabled = false;
      if (r.error) return toast('Could not save: ' + r.error.message);
      S.programs = S.programs.map(function (x) { return x.id === pr.id ? r.data : x; });
      toast('Programme updated'); ev('tracker_programme_saved_from_workout');
    };
    if (d.preview) return;
    $('discard').onclick = function () { if (confirmBox('Discard this workout? Nothing will be saved.')) { S.draft = null; saveDraft(); stopRest(); render(); } };
    $('finish').onclick = finishWorkout;
  }

  // simple in-page confirm (no browser dialogs)
  var pendingConfirm = null;
  function confirmBox(msg) {
    if (pendingConfirm === msg) { pendingConfirm = null; return true; }
    pendingConfirm = msg; toast(msg + ' Tap again to confirm.');
    setTimeout(function () { if (pendingConfirm === msg) pendingConfirm = null; }, 4000);
    return false;
  }

  function toggleSet(xi, si) {
    var ex = S.draft.exercises[xi], s = ex.sets[si];
    if (!s.done) {
      var last = lastPerformance(ex.name), p = last && last.sets[si];
      fieldsFor(ex.type, ex.type === 'b' ? modeOf(ex) : null).forEach(function (fd) {
        if (!fd || (s[fd[0]] !== '' && s[fd[0]] != null)) return;
        var tv = targetVal(ex, fd[0], si);
        if (tv !== '') s[fd[0]] = tv;
        else if (p && p[fd[0]] != null && p[fd[0]] !== '') s[fd[0]] = String(ex.type === 'b' && fd[0] === 'w' ? Math.abs(num(p.w)) : p[fd[0]]);
      });
      if (num(s.r) == null || num(s.r) <= 0) { toast('Enter ' + (ex.type === 't' ? 'the seconds' : ex.type === 'c' ? 'the minutes' : 'your reps') + ' first'); return; }
      s.done = true;
      s.pr = false;
      if (ex.type === 'w' || ex.type === 'b') {
        var b = bests(ex.name), w = signedW(ex, s) || 0, r = num(s.r) || 0;
        var prior = lastPerformance(ex.name);
        var isPr = !!prior && ((ex.type === 'w' && b.e1 > 0 && e1rm(w, r) > b.e1 + 0.01) || (ex.type === 'b' && b.wmax != null && (w > b.wmax || (w === b.wmax && r > (num(b.wset && b.wset.r) || 0)))));
        var already = ex.sets.some(function (o, i) { return i !== si && o.pr; });
        if (isPr && !already) { s.pr = true; toast('New personal record! ' + ex.name + ' ' + setLabel({ w: w, r: r }, ex.type), true); confetti(); ev('tracker_pr', { exercise: ex.name }); }
      }
      var rest = (ex.target && parseInt(ex.target.rest, 10)) || lsGet('mm_rest', 90);
      var gq = groupAt(S.draft.exercises, xi);
      if (gq && gq.pos < gq.size - 1) {
        var nxt = S.draft.exercises[xi + 1]; toast(gq.name + ' ' + gq.letter + ': no rest, go straight to ' + nxt.name);
        setTimeout(function () { var el = document.querySelectorAll('.ex')[xi + 1]; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
      } else if (gq) { var gl = S.draft.exercises[gq.start]; if (gl.target && parseInt(gl.target.rest, 10)) rest = parseInt(gl.target.rest, 10); if (ex.type !== 'c') startRest(rest); setTimeout(function () { var el = document.querySelectorAll('.ex')[gq.start]; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); }
      else if (ex.type !== 'c') startRest(rest);
    } else { s.done = false; s.pr = false; }
    saveDraft(); render();
  }

  // rest timer
  function startRest(sec) {
    stopRest(); var total = sec, end = Date.now() + sec * 1000;
    var el = document.createElement('div'); el.className = 'rest'; el.id = 'rest'; el.setAttribute('role', 'timer'); el.setAttribute('aria-label', 'Rest timer');
    el.innerHTML = '<b id="restT"></b><div class="bar"><i id="restBar"></i></div><button type="button" id="rM" aria-label="15 seconds less">−15</button><button type="button" id="rP" aria-label="15 seconds more">+15</button><button type="button" id="rX" aria-label="Skip rest">' + ICON.x + '</button>';
    document.body.appendChild(el);
    function tick() {
      var left = Math.max(0, Math.round((end - Date.now()) / 1000));
      $('restT').textContent = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
      $('restBar').style.width = (total ? left / total * 100 : 0) + '%';
      if (left <= 0) { beep(); stopRest(); toast('Rest done. Next set!'); }
    }
    $('rM').onclick = function () { end -= 15000; tick(); };
    $('rP').onclick = function () { end += 15000; total += 15; tick(); };
    $('rX').onclick = stopRest;
    tick(); S.rest = setInterval(tick, 500);
  }
  function stopRest() { if (S.rest) clearInterval(S.rest); S.rest = null; var el = $('rest'); if (el) el.remove(); }

  // ---------- QUICK CARDIO: log a cardio session with a photo of the machine screen in one simple screen ----------
  // No workout needs to be open. Pick the machine, add the photo (it is read automatically), check the numbers, Save.
  // The photo is always kept with the session, even if it can't be read, so the coach can see it.
  var QC_MACHINES = [['Treadmill Run', 'Treadmill', 'treadmill'], ['Incline Treadmill Walk', 'Incline walk', ''], ['Stationary Bike', 'Bike', 'bike'], ['Elliptical', 'Cross trainer', 'cross trainer'], ['Rowing Machine', 'Rower', 'rower'], ['Stairmaster', 'Stairs', 'stairs'], ['Assault Bike', 'Assault bike', ''], ['Ski Erg', 'Ski erg', ''], ['Outdoor Run', 'Outdoor run', ''], ['Walk', 'Walk', '']];
  function uploadPhoto(file, folder) {
    return compress(file).then(function (blob) {
      var path = S.target.id + '/' + folder + '/' + today() + '-' + Date.now() + '.jpg';
      return sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' }).then(function (up) { if (up.error) throw up.error; return path; });
    });
  }
  function openQuickCardio() {
    var lastC = null; S.workouts.some(function (w) { return (w.exercises || []).some(function (e) { if ((e.type || typeOf(e.name)) === 'c') { lastC = e.name; return true; } }); });
    var st = { machine: QC_MACHINES.some(function (m) { return m[0] === lastC; }) ? lastC : 'Treadmill Run', file: null, upload: null, reading: false, closed: false };
    var body = '<p class="tk-muted" style="margin-bottom:12px">Finished your cardio? Take a photo of the machine screen and we\'ll fill in the numbers for you.</p>' +
      '<button type="button" class="qc-photo" id="qcPhoto">' + ICON.camera + '<span><b>Add photo of the screen</b><small>Take a photo or choose one from your phone</small></span></button>' +
      '<button type="button" class="qc-photo qc-voice" id="qcVoice">' + ICON.mic + '<span><b>Or tell us by voice</b><small>e.g. "20 minutes on the treadmill, 150 calories"</small></span></button><div id="qcVr" hidden></div><div id="qcHeard"></div>' +
      '<div class="qc-prev" id="qcPrev" hidden><img id="qcImg" alt="Your photo of the machine screen"><button type="button" class="tk-link" id="qcChange">Change photo</button></div>' +
      '<div id="qcAi" class="ai-status" role="status" hidden></div>' +
      '<div class="tk-field" style="margin-top:14px"><span class="tk-label" id="qcMl">Machine</span><div class="chips qc-chips" role="group" aria-labelledby="qcMl">' + QC_MACHINES.map(function (m) { return '<button type="button" data-qm="' + esc(m[0]) + '" aria-pressed="' + (m[0] === st.machine) + '">' + esc(m[1]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="tk-grid3 qc-nums"><div class="tk-field"><label for="qcMin">Minutes</label><input class="tk-input" id="qcMin" inputmode="decimal" placeholder="min"></div><div class="tk-field"><label for="qcKm">Km</label><input class="tk-input" id="qcKm" inputmode="decimal" placeholder="optional"></div><div class="tk-field"><label for="qcKcal">Calories</label><input class="tk-input" id="qcKcal" inputmode="numeric" placeholder="optional"></div></div>' +
      '<div class="tk-field"><label for="qcDate">Date</label><input class="tk-input" id="qcDate" type="date" value="' + today() + '" max="' + today() + '"></div>' +
      '<div class="tk-field"><label for="qcNote">Note for your coach (optional)</label><input class="tk-input" id="qcNote" maxlength="200" placeholder="e.g. felt strong, incline 10"></div>' +
      '<button type="button" class="tk-btn block" id="qcSave">Save cardio</button>';
    var qvr = null;
    var m = modal('Log cardio', '<div class="fm">' + body + '</div>', function () { st.closed = true; if (qvr) qvr.stop(); });
    function pickMachine(name) { st.machine = name; m.querySelectorAll('[data-qm]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.qm === name ? 'true' : 'false'); }); }
    m.querySelectorAll('[data-qm]').forEach(function (b) { b.onclick = function () { pickMachine(b.dataset.qm); }; });
    function choose() {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.className = 'sr'; document.body.appendChild(inp);
      inp.onchange = function () { var f = inp.files[0]; inp.remove(); if (f) gotPhoto(f); };
      inp.click();
    }
    $('qcPhoto').onclick = choose; $('qcChange').onclick = choose;
    // Voice: "I did 20 minutes on the treadmill and burned 150 calories" fills in the machine, minutes, km and calories.
    var VOICE_MACHINE = { treadmill: 'Treadmill Run', 'incline walk': 'Incline Treadmill Walk', bike: 'Stationary Bike', 'cross trainer': 'Elliptical', rower: 'Rowing Machine', stairs: 'Stairmaster', 'assault bike': 'Assault Bike', 'ski erg': 'Ski Erg', 'outdoor run': 'Outdoor Run', walk: 'Walk' };
    $('qcVoice').onclick = function () {
      $('qcVoice').hidden = true; $('qcVr').hidden = false;
      qvr = voiceBox($('qcVr'), { hint: 'Say the machine, the minutes and the calories if you know them', example: 'e.g. 20 minutes on the treadmill, 2.5 km, burned 150 calories', onSend: async function (payload) {
        var ai = $('qcAi'); if (!ai || st.closed) return; ai.className = 'ai-status'; ai.hidden = false; $('qcHeard').innerHTML = '';
        ai.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> ' + (payload.audio ? 'Listening to your message…' : 'Working it out…');
        try {
          var j = await voiceRead('voice_cardio', payload);
          if (st.closed) return;
          $('qcHeard').innerHTML = heardLine(j.heard);
          if (!j.is_cardio) { ai.innerHTML = 'We couldn\'t hear a cardio session in that. Try again, e.g. "25 minutes on the bike".'; return; }
          var n = 0;
          [['qcMin', j.minutes], ['qcKm', j.km], ['qcKcal', j.kcal != null ? Math.round(j.kcal) : null]].forEach(function (x) { if (x[1] != null) { $(x[0]).value = x[1]; $(x[0]).classList.add('ai-filled'); n++; } });
          if (VOICE_MACHINE[j.machine]) pickMachine(VOICE_MACHINE[j.machine]);
          if (j.heard && !$('qcNote').value) $('qcNote').value = ('🎤 ' + j.heard).slice(0, 200);
          var est = j.kcal == null && j.minutes != null;
          ai.className = 'ai-status ok'; ai.innerHTML = n ? '✓ Filled in from your message.' + (est ? ' You didn\'t say the calories, so we\'ll work them out from your body weight and time.' : '') + ' Check the numbers, then tap <b>Save cardio</b>.' : 'We couldn\'t catch the minutes. Type them below and tap Save.';
          ev('tracker_cardio_voice', { kcal: j.kcal || 0, typed: !!payload.text });
        } catch (e) { if (!st.closed) ai.innerHTML = 'The reader is busy right now. Type the minutes below and tap Save.'; }
      } });
    };
    async function gotPhoto(file) {
      st.file = file;
      $('qcImg').src = URL.createObjectURL(file); $('qcPrev').hidden = false; $('qcPhoto').hidden = true;
      st.upload = uploadPhoto(file, 'cardio').catch(function () { return null; });
      var ai = $('qcAi'); ai.className = 'ai-status'; ai.hidden = false; ai.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> Reading the screen… you can tap Save at any time, the photo is kept either way.';
      st.reading = true;
      try {
        var data = await photoData(file, 1280, 0.82);
        var ses = await sb.auth.getSession(), tok = ses.data && ses.data.session && ses.data.session.access_token;
        var r = await fetch('/api/read-meal', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ image: data, kind: 'cardio' }) });
        var j = await r.json().catch(function () { return {}; });
        if (st.closed || st.file !== file) return;
        if (!r.ok || !j.is_cardio) { ai.innerHTML = 'We couldn\'t read the numbers from this photo, no problem. Type the minutes below and tap Save. Your photo will still be saved.'; return; }
        var n = 0;
        [['qcMin', j.minutes], ['qcKm', j.km], ['qcKcal', j.kcal != null ? Math.round(j.kcal) : null]].forEach(function (x) { if (x[1] != null && !$(x[0]).value) { $(x[0]).value = x[1]; $(x[0]).classList.add('ai-filled'); n++; } });
        var hit = QC_MACHINES.filter(function (q) { return q[2] && q[2] === j.machine; })[0]; if (hit && !(j.machine === 'treadmill' && st.machine === 'Incline Treadmill Walk')) pickMachine(hit[0]);
        ai.className = 'ai-status ok'; ai.innerHTML = n ? '✓ Numbers filled in from your photo. Check them, then tap <b>Save cardio</b>.' : 'Photo added. Type the minutes below and tap Save.';
        ev('tracker_cardio_photo', { kcal: j.kcal || 0, quick: true });
      } catch (e) { if (!st.closed && st.file === file) ai.innerHTML = 'Couldn\'t read the photo automatically. Type the minutes below and tap Save. Your photo will still be saved.'; }
      finally { st.reading = false; }
    }
    $('qcSave').onclick = async function () {
      var mins = num($('qcMin').value), km = num($('qcKm').value), kc = num($('qcKcal').value);
      if (!(mins > 0) && !st.file) { toast('Add a photo of the screen, tell us by voice, or type the minutes'); $('qcMin').focus(); return; }
      if (mins != null && (mins <= 0 || mins > 300)) { toast('Check the minutes'); return; }
      var btn = this; btn.disabled = true; btn.textContent = 'Saving…';
      var path = st.upload ? await st.upload : null;
      if (st.file && !path) toast('The photo couldn\'t be uploaded, but your cardio will be saved.');
      var set = { w: km > 0 ? km : null, r: mins > 0 ? mins : null }; if (kc > 0 && kc <= 3000) set.k = Math.round(kc);
      var info = EXMAP[st.machine] || {}, ex = { name: st.machine, cat: info.cat || 'Cardio', type: 'c', sets: [set] };
      if (path) ex.photo = path;
      var label = (QC_MACHINES.filter(function (q) { return q[0] === st.machine; })[0] || [0, st.machine])[1];
      var row = { user_id: S.target.id, date: $('qcDate').value || today(), title: 'Cardio · ' + label, program_id: null, exercises: [ex], duration_min: mins > 0 ? Math.max(1, Math.round(mins)) : null, notes: $('qcNote').value.trim() || null };
      var est = kcalEstimate(row); if (est != null) { row.kcal = est; row.kcal_source = 'est'; }
      var r = await sb.from('workouts').insert(row).select().single();
      if (r.error) { btn.disabled = false; btn.textContent = 'Save cardio'; toast('Could not save: ' + r.error.message); return; }
      S.workouts.unshift(r.data); S.workouts.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      ev('tracker_cardio_quick', { photo: !!path, machine: st.machine });
      notifyCoach('finished', row.title, [set.r ? set.r + ' min' : '', set.w ? set.w + ' km' : '', set.k ? set.k + ' kcal' : '', path ? 'photo attached' : ''].filter(Boolean).join(' · '));
      m.close(); toast('Cardio saved. Great work!', true); render();
    };
  }
  // Signed links for the photos attached to a workout's cardio (kept in the private progress-photos bucket).
  async function cardioPhotosInto(el, w) {
    var paths = (w.exercises || []).filter(function (e) { return e.photo; }).map(function (e) { return e.photo; });
    if (!el || !paths.length) return;
    var r = await sb.storage.from('progress-photos').createSignedUrls(paths, 3600);
    if (!r.data) { el.innerHTML = '<p class="tk-small">The photo couldn\'t be loaded.</p>'; return; }
    el.innerHTML = r.data.map(function (x) { return x.signedUrl ? '<a href="' + esc(x.signedUrl) + '" target="_blank" rel="noopener"><img src="' + esc(x.signedUrl) + '" alt="Photo of the cardio machine screen" class="qc-shot" loading="lazy"></a>' : ''; }).join('');
  }

  function cardioMinutes(exs) { var t = 0; (exs || []).forEach(function (e) { if ((e.type || typeOf(e.name)) === 'c') (e.sets || []).forEach(function (st) { t += num(st.r) || 0; }); }); return t; }
  // Photo of the cardio machine's end screen: the free photo reader fills in minutes, km and the machine's calories.
  function cardioPhoto(xi) {
    var d = S.draft, ex = d && d.exercises[xi]; if (!ex) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.className = 'sr'; document.body.appendChild(inp);
    inp.onchange = async function () {
      var file = inp.files[0]; inp.remove(); if (!file) return;
      uploadPhoto(file, 'cardio').then(function (path) { if (path && S.draft === d) { ex.photo = path; saveDraft(); } }, function () {});
      var box = $('cst' + xi); if (box) box.innerHTML = '<div class="ai-status" role="status"><span class="ai-spin" aria-hidden="true"></span> Reading the machine screen… this usually takes 5 to 20 seconds.</div>';
      try {
        var data = await photoData(file, 1280, 0.82);
        var ses = await sb.auth.getSession(), tok = ses.data && ses.data.session && ses.data.session.access_token;
        var r = await fetch('/api/read-meal', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ image: data, kind: 'cardio' }) });
        var j = await r.json().catch(function () { return {}; });
        if (S.draft !== d) return;
        if (r.status === 429) { toast('Photo saved. The reader is busy, so please type the minutes in.'); render(); return; }
        if (!r.ok) throw new Error(j.error || 'failed');
        if (!j.is_cardio) { toast('Photo saved. We couldn\'t read the numbers, so please type the minutes in.'); render(); return; }
        // the first set with nothing typed yet, else a new set
        var si = -1; ex.sets.forEach(function (s, i) { if (si < 0 && num(s.r) == null && num(s.w) == null && !(num(s.k) > 0)) si = i; });
        if (si < 0) { ex.sets.push({ w: '', r: '', done: false }); si = ex.sets.length - 1; }
        var s = ex.sets[si];
        if (j.minutes != null) s.r = String(j.minutes);
        if (j.km != null) s.w = String(j.km);
        if (j.kcal != null) s.k = String(j.kcal);
        s.done = num(s.r) > 0;
        saveDraft(); render();
        ev('tracker_cardio_photo', { kcal: j.kcal || 0 });
        toast('Added from the machine: ' + [j.minutes != null ? j.minutes + ' min' : '', j.km != null ? j.km + ' km' : '', j.kcal != null ? j.kcal + ' kcal' : ''].filter(Boolean).join(' · ') + '. Check the numbers.');
      } catch (e) { if (S.draft === d) { toast('Photo saved. We couldn\'t read the numbers, so please type the minutes in.'); render(); } }
    };
    inp.click();
  }
  async function finishWorkout() {
    var d = S.draft;
    var exs = d.exercises.map(function (e) {
      var o2 = { name: e.name, cat: e.cat, type: e.type, sets: e.sets.filter(function (s) { return s.done || num(s.r) != null; }).map(function (s) { var o = { w: signedW(e, s), r: num(s.r) }; if (s.pr) o.pr = true; if (e.type === 'c' && num(s.k) > 0) o.k = Math.round(num(s.k)); return o; }) };
      if (e.type === 'b') o2.mode = modeOf(e);
      if (e.photo) { o2.photo = e.photo; if (!o2.sets.length) o2.sets = [{ w: null, r: null }]; }
      return o2;
    }).filter(function (e) { return e.sets.length; });
    if (!exs.length) { toast('Log at least one set before finishing'); return; }
    $('finish').disabled = true;
    var prs = 0; exs.forEach(function (e) { e.sets.forEach(function (s) { if (s.pr) prs++; }); });
    var row = { user_id: S.target.id, date: d.date, title: d.title || 'Workout', program_id: d.programId, exercises: exs, duration_min: Math.min(180, Math.max(1, Math.round((Date.now() - d.started) / 60000), Math.round(cardioMinutes(exs)))), notes: d.notes || null };
    var est = kcalEstimate(row); if (est != null) { row.kcal = est; row.kcal_source = 'est'; }
    var r = await sb.from('workouts').insert(row).select().single();
    if (r.error) { $('finish').disabled = false; toast('Could not save: ' + r.error.message); return; }
    stopRest(); S.draft = null; saveDraft(); S.workouts.unshift(r.data);
    ev('tracker_workout_saved', { exercises: exs.length, prs: prs, coach_logged: viewingOther() });
    var nSets = 0; exs.forEach(function (e) { nSets += e.sets.length; });
    notifyCoach('finished', row.title, exs.length + (exs.length === 1 ? ' exercise · ' : ' exercises · ') + nSets + (nSets === 1 ? ' set · ' : ' sets · ') + row.duration_min + ' min' + (row.kcal ? ' · ~' + nf(row.kcal) + ' kcal' : '') + (prs ? ' · ' + prs + ' new PR' + (prs > 1 ? 's' : '') : ''));
    r.data._longOpen = (Date.now() - d.started) / 60000 > 150;
    summaryModal(r.data, prs);
    render();
  }

  // Tap Minutes to change how long the workout took (e.g. Finish was tapped hours late). Calories update with it.
  function wireMinutes(m, w, askNow) {
    var t = m.querySelector('#wMin'); if (!t) return;
    function open(long) {
      if (m.querySelector('#wmEd')) return;
      var cur = w.duration_min || 60, h = Math.floor(cur / 60), mm = cur % 60;
      var ed = document.createElement('div'); ed.id = 'wmEd'; ed.className = 'wm-ed fm';
      ed.innerHTML = (long ? '<p class="wm-warn">This workout was left open for a long time, so the time is probably wrong. How long did you actually train?</p>' : '<p class="tk-label">How long did you train?</p>') +
        '<div class="chips">' + [45, 60, 75, 90, 120].map(function (n) { return '<button type="button" data-wm="' + n + '">' + (n < 60 ? n + ' min' : Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + n % 60 : '')) + '</button>'; }).join('') + '</div>' +
        '<div class="wm-row"><label><input class="tk-input" id="wmH" inputmode="numeric" value="' + h + '" aria-label="Hours"><span>h</span></label><label><input class="tk-input" id="wmM" inputmode="numeric" value="' + mm + '" aria-label="Minutes"><span>min</span></label><button type="button" class="tk-btn" id="wmSave">Save</button></div>';
      t.closest('.tk-grid2').insertAdjacentElement('afterend', ed);
      ed.querySelectorAll('[data-wm]').forEach(function (b) { b.onclick = function () { var n = +b.dataset.wm; $('wmH').value = Math.floor(n / 60); $('wmM').value = n % 60; ed.querySelectorAll('[data-wm]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; });
      $('wmSave').onclick = async function () {
        var mins = (parseInt($('wmH').value, 10) || 0) * 60 + (parseInt($('wmM').value, 10) || 0);
        if (!(mins >= 1 && mins <= 360)) return toast('Enter a time between 1 minute and 6 hours');
        this.disabled = true;
        var u = { duration_min: mins };
        if (w.kcal_source !== 'watch') { var est = kcalEstimate(Object.assign({}, w, u)); if (est != null) { u.kcal = est; u.kcal_source = 'est'; } }
        var r = await sb.from('workouts').update(u).eq('id', w.id);
        if (r.error) { this.disabled = false; return toast('Could not save: ' + r.error.message); }
        Object.assign(w, u); S.workouts.forEach(function (x) { if (x.id === w.id) Object.assign(x, u); });
        t.querySelector('b').textContent = mins; ed.remove();
        var bx = m.querySelector('.kc-box'); if (bx) { bx.outerHTML = kcalBox(w); wireKcal(m, function () { var b2 = m.querySelector('.kc-box'); if (b2) b2.outerHTML = kcalBox(w); wireKcal(m); render(); }); }
        toast('Time updated'); render();
      };
    }
    t.onclick = function () { open(false); };
    if (askNow) open(true);
  }

  // Full details of one saved workout: every exercise with its sets, weights, reps, cardio and calories.
  function workoutModal(w) {
    var sets = 0, prs = 0; (w.exercises || []).forEach(function (e) { (e.sets || []).forEach(function (s) { sets++; if (s.pr) prs++; }); });
    var vol = workoutVolume(w), onlyC = (w.exercises || []).length && (w.exercises || []).every(function (e) { return (e.type || typeOf(e.name)) === 'c'; }), km = 0;
    if (onlyC) (w.exercises || []).forEach(function (e) { (e.sets || []).forEach(function (s) { km += num(s.w) || 0; }); });
    var b = '<p class="tk-muted" style="margin-bottom:12px">' + fmtDay(w.date) + (viewingOther() ? ' · ' + esc(S.target.name || 'Client') : '') + '</p>';
    b += '<div class="tk-grid2">' + '<button type="button" class="tk-stat wm-tile" id="wMin" aria-label="Edit workout time"><b>' + (w.duration_min || '–') + '</b><span>Minutes ' + ICON.pen + '</span></button>' + (onlyC ? '<div class="tk-stat"><b>' + (km ? r1(km) : '–') + '</b><span>Km</span></div>' : '<div class="tk-stat"><b>' + sets + '</b><span>Sets</span></div><div class="tk-stat"><b>' + (vol ? nf(vol) : '–') + '</b><span>Kg lifted</span></div>') + '<div class="tk-stat"><b>' + (kcalOf(w) ? kcalLabel(w).replace(' kcal', '') : '–') + '</b><span>Kcal</span></div></div>';
    (w.exercises || []).forEach(function (e) {
      var t = e.type || typeOf(e.name);
      b += '<div class="wd-ex"><b>' + esc(e.name) + '</b><table class="wd-sets"><thead><tr><th scope="col">Set</th><th scope="col">' + (t === 'c' ? 'Cardio' : t === 't' ? 'Time' : t === 'p' ? 'Springs × reps' : 'Weight × reps') + '</th></tr></thead><tbody>' +
        (e.sets || []).map(function (s, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(setLabel(s, t)) + (s.pr ? ' <span class="pr-badge">PR</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    });
    if (!(w.exercises || []).length) b += '<p class="tk-empty">No exercises recorded.</p>';
    if ((w.exercises || []).some(function (e) { return e.photo; })) b += '<div class="wd-notes"><span class="tk-tag">Photo of the screen</span><div class="qc-shots" id="wdShots"><p class="tk-small">Loading photo…</p></div></div>';
    if (w.notes) b += '<div class="wd-notes"><span class="tk-tag">Notes</span><p>' + esc(w.notes) + '</p></div>';
    b += kcalBox(w) + '<div class="tk-grid2" style="margin-top:16px"><button type="button" class="tk-btn ghost" id="wdHist">All workouts</button><button type="button" class="tk-btn" data-close>Done</button></div>';
    var m = modal(w.title || 'Workout', b);
    cardioPhotosInto(m.querySelector('#wdShots'), w);
    wireKcal(m, function () { var bx = m.querySelector('.kc-box'); if (bx) bx.outerHTML = kcalBox(w); wireKcal(m); render(); });
    wireMinutes(m, w, false);
    $('wdHist').onclick = function () { m.close(); S.tab = 'history'; S.calDay = null; render(); window.scrollTo(0, 0); };
    return m;
  }
  function summaryModal(w, prs) {
    var sets = 0; (w.exercises || []).forEach(function (e) { sets += e.sets.length; });
    var vol = workoutVolume(w);
    var text = function () { return w.title + ' done! ' + (w.exercises || []).length + ' exercises, ' + sets + ' sets' + (vol ? ', ' + nf(vol) + ' kg lifted' : '') + (prs ? ', ' + prs + ' new PR' + (prs > 1 ? 's' : '') : '') + ' in ' + w.duration_min + ' min' + (kcalOf(w) ? ', ' + kcalLabel(w) + ' burnt' : '') + '. Tracked with Mr & Mrs Lifestyle.'; };
    var body = '<div style="text-align:center"><div class="tk-h1">Workout <em>saved</em></div><p class="tk-muted">' + fmtDay(w.date) + '</p></div><div class="tk-grid2" style="margin-top:14px">' + '<button type="button" class="tk-stat wm-tile" id="wMin" aria-label="Edit workout time"><b>' + (w.duration_min || '–') + '</b><span>Minutes ' + ICON.pen + '</span></button>' + '<div class="tk-stat"><b>' + sets + '</b><span>Sets</span></div><div class="tk-stat"><b>' + (vol ? nf(vol) : '–') + '</b><span>Kg lifted</span></div><div class="tk-stat"><b>' + prs + '</b><span>New PRs</span></div></div>' +
      kcalBox(w) + '<div class="tk-grid2" style="margin-top:16px"><button type="button" class="tk-btn ghost" id="shareW">Share</button><button type="button" class="tk-btn" data-close>Done</button></div>';
    var m = modal('Great work', body);
    wireKcal(m, function () { var bx = m.querySelector('.kc-box'); if (bx) bx.outerHTML = kcalBox(w); wireKcal(m); render(); });
    // Left open for hours (forgot to tap Finish)? Ask for the real time straight away.
    wireMinutes(m, w, !!w._longOpen);
    $('shareW').onclick = function () {
      if (navigator.share) navigator.share({ title: 'My workout', text: text(), url: BR.site }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text()).then(function () { toast('Copied. Paste it anywhere to share.'); });
    };
    if (prs) confetti();
    return m;
  }

  // ---------- calories burnt ----------
  // Estimate = MET x body weight (kg) x hours. Weights ~5 METs (a typical gym session with rests), cardio ~8 METs.
  function weightOn(date) {
    var ws = S.body.filter(function (b) { return b.weight != null; }); if (!ws.length) return null;
    var before = ws.filter(function (b) { return b.date <= date; });
    return +(before.length ? before[before.length - 1] : ws[0]).weight;
  }
  function kcalEstimate(w) {
    // Cardio with calories read from the machine counts those exactly; other cardio and the rest of the session are estimated.
    var machine = 0, machineMin = 0, cardio = 0;
    (w.exercises || []).forEach(function (e) { if ((e.type || typeOf(e.name)) === 'c') (e.sets || []).forEach(function (st) { var m = num(st.r) || 0; if (num(st.k) > 0) { machine += num(st.k); machineMin += m; } else cardio += m; }); });
    var kg = weightOn(w.date || today());
    if (!kg || !w.duration_min) return machine > 0 ? Math.round(machine) : null;
    var mins = Math.min(Math.max(w.duration_min, cardio + machineMin), 180);
    cardio = Math.min(cardio, Math.max(0, mins - machineMin));
    var rest = Math.max(0, mins - machineMin - cardio);
    return Math.round(machine + kg * (5 * rest + 8 * cardio) / 60);
  }
  // estimates are worked out again on show, so improvements to the estimate also fix older workouts
  function kcalOf(w) { if (w.kcal != null && w.kcal_source !== 'est') return w.kcal; var e = kcalEstimate(w); return e != null ? e : w.kcal; }
  function kcalLabel(w) { var k = kcalOf(w); return k == null ? '' : (w.kcal_source === 'watch' ? '' : '~') + nf(k) + ' kcal'; }
  async function saveKcal(w, val) {
    var k = parseInt(String(val).replace(/[^\d]/g, ''), 10);
    if (!(k > 0 && k <= 5000)) { toast('Enter the calories from your watch, e.g. 420'); return false; }
    var r = await sb.from('workouts').update({ kcal: k, kcal_source: 'watch' }).eq('id', w.id);
    if (r.error) { toast('Could not save: ' + r.error.message); return false; }
    w.kcal = k; w.kcal_source = 'watch';
    S.workouts.forEach(function (x) { if (x.id === w.id) { x.kcal = k; x.kcal_source = 'watch'; } });
    ev('tracker_kcal_watch'); toast('Saved'); return true;
  }
  function kcalBox(w) {
    var k = kcalOf(w), watch = w.kcal_source === 'watch';
    var h = '<div class="kc-box"><div class="kc-top"><span class="kc-ic" aria-hidden="true">🔥</span><div><b>' + (k == null ? 'Calories burnt' : (watch ? '' : '~') + nf(k) + ' kcal burnt') + '</b><span class="tk-small">' +
      (k == null ? 'Log your body weight in the Body tab and we\'ll estimate it for every workout.' : watch ? 'From your watch.' : 'Estimated from your body weight and workout time. A watch or heart-rate strap is more accurate.') + '</span></div></div>';
    h += '<div class="kc-edit"><label for="kc_' + w.id + '" class="tk-small">' + (watch ? 'Change' : 'Have a watch? Enter its number') + '</label><div class="tk-row"><input class="tk-input" id="kc_' + w.id + '" inputmode="numeric" placeholder="kcal" value="' + (watch ? k : '') + '"><button type="button" class="tk-btn sm ghost" data-kcsave="' + w.id + '">Save</button></div></div></div>';
    return h;
  }
  function wireKcal(root, after) {
    root.querySelectorAll('[data-kcsave]').forEach(function (b) {
      b.onclick = async function () {
        var w = S.workouts.filter(function (x) { return x.id === b.dataset.kcsave; })[0]; if (!w) return;
        b.disabled = true; var ok = await saveKcal(w, $('kc_' + w.id).value); b.disabled = false;
        if (ok && after) after();
      };
    });
  }

  // ---------- modal + exercise picker ----------
  function modal(title, bodyHtml, onClose) {
    var wrap = document.createElement('div'); wrap.className = 'modal'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', title);
    wrap.innerHTML = '<div class="modal-box"><div class="modal-head"><h2>' + esc(title) + '</h2><button type="button" class="tk-icon-btn" data-close aria-label="Close">' + ICON.x + '</button></div><div class="modal-body"></div></div>';
    wrap.querySelector('.modal-body').innerHTML = bodyHtml;
    function close() { wrap.remove(); document.removeEventListener('keydown', key); document.body.style.overflow = ''; if (onClose) onClose(); }
    function key(e) { if (e.key === 'Escape') close(); }
    wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(wrap); document.body.style.overflow = 'hidden';
    var f = wrap.querySelector('input,button'); if (f) f.focus();
    wrap.close = close; return wrap;
  }

  function openPicker(onPick, onClose, title) {
    var cat = 'All', q = '';
    var body = '<label class="sr" for="pkQ">Search exercises</label><input class="tk-input" id="pkQ" type="search" placeholder="Search ' + EX.length + ' exercises" autocomplete="off">' +
      '<div class="chips" role="group" aria-label="Filter by muscle group"><button type="button" aria-pressed="true" data-c="All">All</button>' + CATS.map(function (c) { return '<button type="button" aria-pressed="false" data-c="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div><div id="pkList"></div>';
    var m = modal(title || 'Add exercise', body, onClose);
    function list() {
      var ql = q.toLowerCase().trim();
      var items = EX.filter(function (e) { return (cat === 'All' || e.cat === cat) && (!ql || (e.name + ' ' + e.m + ' ' + e.cat).toLowerCase().indexOf(ql) > -1); });
      var html = items.slice(0, 120).map(function (e) {
        var hv = vidsFor(e.name).length;
        return '<div class="pick-row"><div class="pick-line"><button type="button" class="pick-item" data-n="' + esc(e.name) + '"><div><b>' + esc(e.name) + '</b><span>' + esc(e.cat) + ' · ' + esc(e.m) + '</span></div></button>' +
          (hv ? '<button type="button" class="pill gold vid-pill pick-watch" data-watch="' + esc(e.name) + '" aria-expanded="false" aria-label="Watch the ' + esc(e.name) + ' demo">▶ Video</button>' : '') +
          '<button type="button" class="pick-add" data-n="' + esc(e.name) + '" aria-label="Add ' + esc(e.name) + '">+</button></div>' +
          (hv ? '<div class="pick-vid" hidden>' + videoBox(e.name, 'pk|' + e.name) + '<button type="button" class="tk-btn sm block" data-n="' + esc(e.name) + '" style="margin-top:8px">Add ' + esc(e.name) + '</button></div>' : '') + '</div>';
      }).join('');
      if (ql && !EXMAP[q.trim()]) html += '<button type="button" class="pick-item" data-n="' + esc(q.trim()) + '" data-custom="1"><div><b>Add "' + esc(q.trim()) + '"</b><span>Custom exercise</span></div><span class="plus" aria-hidden="true">+</span></button>';
      if (!html) html = '<div class="tk-empty">No exercises found</div>';
      $('pkList').innerHTML = html;
      $('pkList').querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { m.close(); onPick(b.dataset.n); }; });
      wireVideos($('pkList'));
      $('pkList').querySelectorAll('[data-watch]').forEach(function (b) { b.onclick = function () {
        var pv = b.closest('.pick-row').querySelector('.pick-vid');
        $('pkList').querySelectorAll('.pick-vid').forEach(function (o) { if (o !== pv && !o.hidden) { o.hidden = true; o.querySelector('.ex-vid-frame').innerHTML = ''; var wb = o.closest('.pick-row').querySelector('[data-watch]'); if (wb) wb.setAttribute('aria-expanded', 'false'); } });
        openHow(pv); b.setAttribute('aria-expanded', pv.hidden ? 'false' : 'true');
        if (!pv.hidden) pv.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }; });
    }
    $('pkQ').oninput = function () { q = this.value; list(); };
    m.querySelectorAll('.chips button').forEach(function (b) { b.onclick = function () { m.querySelectorAll('.chips button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true'); cat = b.dataset.c; list(); }; });
    list(); $('pkQ').focus();
  }

  // ---------- COACH NOTIFICATIONS (client started / finished a workout) ----------
  var N = { list: [], chan: null, swReg: null };
  function notifyCoach(kind, workout, detail) {
    if (!S.me || isCoach() || viewingOther()) return;
    try { sb.functions.invoke('notify-coach', { body: { kind: kind, workout: workout || 'Workout', detail: detail || '' } }).catch(function () {}); } catch (e) {}
  }
  // How long a workout has been open: '25 min', '1 h 20 min', or 'since Sun 25 Oct' for one left open for days.
  function elapsedLabel(started) {
    var m = Math.max(0, Math.round((Date.now() - started) / 60000));
    if (m < 60) return m + ' min';
    if (m < 12 * 60) return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
    return 'not finished yet';
  }
  function timeAgo(t) {
    var m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    return new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function drawBell() {
    var b = $('bell'); if (!b) return;
    var n = N.list.filter(function (x) { return !x.read_at; }).length;
    b.hidden = !isCoach();
    b.innerHTML = ICON.bell + (n ? '<span class="tk-badge">' + (n > 9 ? '9+' : n) + '</span>' : '');
    b.setAttribute('aria-label', n ? 'Notifications, ' + n + ' new' : 'Notifications');
  }
  async function startNotifs() {
    var r = await sb.from('coach_notifications').select('*').order('created_at', { ascending: false }).limit(40);
    N.list = r.data || []; drawBell();
    $('bell').onclick = openNotifs;
    if (N.chan) return;
    try {
      N.chan = sb.channel('coach-notifs').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'coach_notifications' }, function (p) {
        var row = p.new; if (!row || N.list.some(function (x) { return x.id === row.id; })) return;
        N.list.unshift(row); drawBell(); toast(row.title + (row.body ? ' · ' + row.body : ''));
      }).subscribe();
    } catch (e) {}
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/tracker-sw.js').then(function (reg) { N.swReg = reg; }).catch(function () {});
  }
  function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  async function currentSub() {
    if (!pushSupported()) return null;
    var reg = N.swReg || await navigator.serviceWorker.getRegistration('/'); if (!reg) return null;
    return reg.pushManager.getSubscription();
  }
  function keyBytes(b64) { var s = b64.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  async function enablePush() {
    if (Notification.permission === 'denied') { toast('Notifications are blocked for this site. Allow them in your browser or phone settings, then try again.'); return false; }
    var perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications were not allowed'); return false; }
    var reg = N.swReg || await navigator.serviceWorker.register('/tracker-sw.js'); N.swReg = reg;
    await navigator.serviceWorker.ready;
    var cfg = await sb.functions.invoke('notify-coach', { body: { kind: 'config' } });
    if (cfg.error || !cfg.data || !cfg.data.publicKey) { toast('Could not set up notifications. Please try again.'); return false; }
    var sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(cfg.data.publicKey) });
    var j = sub.toJSON();
    var r = await sb.from('push_subscriptions').upsert({ user_id: S.me.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
    if (r.error) { toast('Could not save: ' + r.error.message); return false; }
    ev('tracker_push_enabled'); return true;
  }
  async function disablePush() {
    var sub = await currentSub(); if (!sub) return;
    await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe().catch(function () {});
  }
  async function openNotifs() {
    var m = modal('Notifications', '<div id="pushBox"></div><div id="nList"></div>');
    async function drawPush() {
      var box = $('pushBox'); if (!box) return;
      var h = '';
      if (!pushSupported()) {
        h = isIOS() && !isStandalone()
          ? '<div class="tk-card"><b>Get alerts on your iPhone</b><p class="tk-muted" style="margin:6px 0 0">Open this page in Safari, tap <b>Share</b> → <b>Add to Home Screen</b>, then open the tracker from your home screen and come back here to turn notifications on.</p></div>'
          : '<div class="tk-card"><p class="tk-muted" style="margin:0">This browser can\'t show phone notifications. You\'ll still see them here.</p></div>';
      } else {
        var sub = await currentSub();
        if (sub && Notification.permission === 'granted') h = '<div class="tk-card"><div class="tk-row"><div style="flex:1"><b>Phone notifications are on</b><p class="tk-small" style="margin:2px 0 0">On this device. You\'ll get an alert when a client starts or finishes a workout.</p></div></div><div class="tk-grid2" style="margin-top:10px"><button type="button" class="tk-btn plain sm" id="pushOff">Turn off</button><button type="button" class="tk-btn ghost sm" id="pushTest">Send a test</button></div></div>';
        else h = '<div class="tk-card gold"><b>Get an alert on this phone</b><p class="tk-muted" style="margin:6px 0 10px">Be notified when a client starts or finishes a workout, even when the tracker is closed.</p><button type="button" class="tk-btn block" id="pushOn">Turn on notifications</button></div>';
      }
      box.innerHTML = h;
      if ($('pushOn')) $('pushOn').onclick = async function () { this.disabled = true; var ok = await enablePush().catch(function (e) { toast('Could not turn on: ' + (e && e.message || e)); return false; }); if (ok) { toast('Notifications are on'); sb.functions.invoke('notify-coach', { body: { kind: 'test' } }).catch(function () {}); } drawPush(); };
      if ($('pushOff')) $('pushOff').onclick = async function () { await disablePush(); toast('Notifications turned off on this device'); drawPush(); };
      if ($('pushTest')) $('pushTest').onclick = async function () { this.disabled = true; var r = await sb.functions.invoke('notify-coach', { body: { kind: 'test' } }); this.disabled = false; toast(r.error ? 'Could not send the test' : 'Test sent. It should arrive in a few seconds.'); };
    }
    function drawList() {
      var h = '';
      if (!N.list.length) h = '<div class="tk-empty">No notifications yet. When a client starts or finishes a workout it shows here.</div>';
      N.list.forEach(function (x) {
        h += '<button type="button" class="tk-notif' + (x.read_at ? '' : ' new') + '" data-nid="' + x.id + '"><span class="tk-notif-dot" aria-hidden="true"></span><span style="flex:1;text-align:left"><b>' + esc(x.title) + '</b>' + (x.body ? '<span class="tk-small" style="display:block">' + esc(x.body) + '</span>' : '') + '<span class="tk-small" style="display:block;opacity:.8">' + esc(timeAgo(x.created_at)) + '</span></span></button>';
      });
      $('nList').innerHTML = h;
      m.querySelectorAll('[data-nid]').forEach(function (b) { b.onclick = async function () {
        var x = N.list.filter(function (y) { return y.id === b.dataset.nid; })[0]; if (!x || !x.client_id) return;
        if (x.kind === 'access') { m.close(); if (viewingOther()) await backToClients(); go('clients'); return; }
        var r = await sb.from('profiles').select('*').eq('id', x.client_id).maybeSingle(); if (!r.data) return toast('Client not found');
        m.close(); await openClient(r.data); if (x.kind === 'finished') { S.tab = 'history'; render(); }
      }; });
    }
    drawPush(); drawList();
    var unread = N.list.filter(function (x) { return !x.read_at; });
    if (unread.length) {
      var now = new Date().toISOString();
      sb.from('coach_notifications').update({ read_at: now }).in('id', unread.map(function (x) { return x.id; })).then(function () {});
      unread.forEach(function (x) { x.read_at = now; }); drawBell();
    }
  }

  // ---------- PLAN ----------
  function canEditProgram(p) { return isCoach(); }
  // ---------- PLAN: week strip, the day's exercises as picture cards, Start ----------
  var WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], WDN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function dayWeekday(d) { var m = /^\s*(mon|tue|wed|thu|fri|sat|sun)/i.exec((d && d.name) || ''); return m ? WD.indexOf(m[1].toLowerCase()) : -1; }
  // card picture = a frame from your own demo video of the exercise (none: a clean icon)
  // the card picture is a still frame of the coach's own demo video (tap plays the video)
  function exThumb(name) { var v = vidsFor(name)[0]; return v ? 'https://i.ytimg.com/vi/' + encodeURIComponent(v[0]) + '/hqdefault.jpg' : null; }
  function planMinutes(day) { var sec = 0; (day.exercises || []).forEach(function (e) { var n = parseInt(e.sets, 10) || 3, rest = parseInt(e.rest, 10) || 75; sec += typeOf(e.name) === 'c' ? (parseInt(e.reps, 10) || 15) * 60 : n * (40 + rest); }); return Math.max(10, Math.round(sec / 300) * 5); }
  function planCard(e, key) {
    var meta = EXMAP[e.name] || {}, thumb = exThumb(e.name), vids = vidsFor(e.name), t = e.type || typeOf(e.name);
    var last = lastPerformance(e.name), lastW = null;
    if (last && t === 'w') last.sets.forEach(function (st) { var w = num(st.w); if (w != null && (lastW == null || w > lastW)) lastW = w; });
    var target = t === 'c' ? (e.reps ? esc(e.reps) + ' min' : 'Cardio') : (e.sets ? esc(e.sets) + ' sets' : '') + (e.reps ? ' × ' + esc(e.reps) + (t === 't' ? ' sec' : ' reps') : '') + (e.tw ? ' · ' + esc(e.tw) + (t === 'p' ? ' springs' : ' kg') : lastW ? ' · last ' + nf(lastW) + ' kg' : '');
    var media = thumb ? '<span class="pc-anim"><img src="' + thumb + '" alt="" loading="lazy" decoding="async"></span>' : '<span class="pc-none" aria-hidden="true">' + ICON.dumbbell + '</span>';
    var gp = key && key.g;
    return '<article class="pc' + (gp ? ' in-grp' + (gp.pos === gp.size - 1 ? ' grp-last' : '') : '') + '">' + (gp ? '<span class="grp-pos">' + gp.letter + (gp.pos + 1) + '</span>' : '') + '<' + (vids.length ? 'button type="button" data-pvid="' + esc(e.name) + '" aria-label="Play the ' + esc(e.name) + ' demo video"' : 'div') + ' class="pc-media">' + media + (vids.length ? '<span class="pc-play">' + ICON.play + 'Video</span>' : '') + (target ? '<span class="pc-target">' + target + '</span>' : '') + '</' + (vids.length ? 'button' : 'div') + '>' +
      '<div class="pc-info"><b>' + esc(e.name) + '</b>' + (meta.m ? '<span class="pc-m">' + esc(meta.m) + '</span>' : '') + (function () { var bits = []; if (e.tempo) bits.push('Tempo ' + esc(e.tempo)); if (gp && gp.pos < gp.size - 1) bits.push('No rest, straight into the next exercise'); else if (e.rest) bits.push('Rest ' + esc(e.rest) + 's'); if (e.notes) bits.push(esc(e.notes)); return bits.length ? '<span class="pc-n">' + bits.join(' · ') + '</span>' : ''; })() + '</div></article>';
  }
  // ---------- plan day, set-by-set (My PT Hub style) ----------
  function fmtTempo(t) { t = String(t || '').trim(); return /^\d{4}$/.test(t) ? t.split('').join('-') : t; }
  function fmtRestS(r) { r = parseInt(r, 10); if (!r) return '–'; return Math.floor(r / 60) + ':' + ('0' + (r % 60)).slice(-2); }
  function planItem(e, gp) {
    var t = e.type || typeOf(e.name), vids = vidsFor(e.name), thumb = exThumb(e.name), meta = EXMAP[e.name] || {};
    var mode = t === 'b' ? (e.mode || 'bw') : null;
    var cols = t === 'c' ? ['Minutes'] : t === 't' ? ['Seconds', 'Rest'] : t === 'p' ? ['Springs', 'Reps', 'Rest'] : t === 'b' && mode === 'bw' ? ['Bodyweight', 'Reps', 'Rest'] : [t === 'b' ? (mode === 'assist' ? 'Assist kg' : 'Added kg') : 'Weight', 'Reps', 'Rest'];
    var inGrpNotLast = gp && gp.pos < gp.size - 1, n = Math.max(1, parseInt(e.sets, 10) || 1);
    var h = '<div class="pw-ex">';
    h += '<div class="pw-top">' + (vids.length ? '<button type="button" class="pw-thumb" data-pvid="' + esc(e.name) + '" aria-label="Play the ' + esc(e.name) + ' demo video">' : '<div class="pw-thumb">') +
      (thumb ? '<img src="' + thumb + '" alt="" loading="lazy" decoding="async">' : '<span class="pw-noimg" aria-hidden="true">' + ICON.dumbbell + '</span>') + (vids.length ? '<span class="pw-play" aria-hidden="true">' + ICON.play + '</span></button>' : '</div>') +
      '<div class="pw-name"><b>' + esc(e.name) + '</b>' + (gp ? '<span class="pw-pos">' + gp.letter + (gp.pos + 1) + '</span>' : '') +
      (e.tempo ? '<span class="pw-sub">Tempo · <b>' + esc(fmtTempo(e.tempo)) + '</b></span>' : meta.m ? '<span class="pw-sub">' + esc(meta.m) + '</span>' : '') + '</div></div>';
    if (e.notes) h += '<p class="pw-note">' + esc(e.notes) + '</p>';
    h += '<table class="pw-sets"><thead><tr><th scope="col">Set</th>' + cols.map(function (c) { return '<th scope="col">' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var i = 0; i < n; i++) {
      var w = perSet(e.tw, i), r = perSet(e.reps, i) || e.reps || '', rest = inGrpNotLast ? '–' : fmtRestS(e.rest);
      var cells = t === 'c' ? [esc(r || '–')] : t === 't' ? [esc(r || '–'), rest] : t === 'p' ? [w !== '' ? esc(w) : '–', esc(r || '–'), rest] : t === 'b' && mode === 'bw' ? ['', esc(r || '–'), rest] : [w !== '' ? esc(w) + ' kg' : '–', esc(r || '–'), rest];
      h += '<tr><td>' + (i + 1) + '</td>' + cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }
    h += '</tbody></table>';
    if (inGrpNotLast) h += '<div class="pw-next">' + ICON.link + 'No rest, straight into the next exercise</div>';
    return h + '</div>';
  }
  function planDayHtml(exs) {
    var h = '';
    groupRuns(exs).forEach(function (r) {
      var g = r.size > 1;
      h += '<section class="pw-grp' + (g ? ' is-grp' : '') + '">' + (g ? '<div class="pw-grp-h"><span>' + groupName(r.size) + ' ' + r.letter + '</span><span class="tk-small">' + r.size + ' exercises back to back, then rest</span></div>' : '');
      for (var i = r.start; i <= r.end; i++) h += planItem(exs[i], g ? { pos: i - r.start, size: r.size, letter: r.letter } : null);
      h += '</section>';
    });
    return h;
  }

  function renderPlan() {
    var v = $('view');
    var h = '<h1 class="tk-h1">' + (viewingOther() ? esc(S.target.name || 'Client') + '\'s <em>programmes</em>' : 'Your <em>programme</em>') + '</h1>';
    if (isCoach()) h += '<div class="tk-grid2" style="margin-top:14px"><button type="button" class="tk-btn" id="newProg">' + ICON.plus + 'New programme</button><button type="button" class="tk-btn ghost" id="useTpl">Use a template</button></div>';
    var PROGS = isCoach() ? S.programs : S.programs.filter(function (p) { return p.active; }); // unassigned programmes are hidden from clients
    var prog = PROGS.filter(function (p) { return p.active && (p.days || []).length; })[0];
    if (!PROGS.length) h += '<div class="tk-empty">' + (isCoach() ? 'No programme assigned yet. Tap New programme or Use a template to assign one.' : 'No programme yet. Your coach will add one here.') + '</div>';
    var startIdx = null;
    if (prog) {
      var days = prog.days, byWd = days.map(dayWeekday), weekly = byWd.some(function (x) { return x >= 0; });
      var now = new Date(), wdToday = (now.getDay() + 6) % 7, mon = new Date(now); mon.setDate(now.getDate() - wdToday);
      var done = {}; S.workouts.forEach(function (w) { done[w.date] = true; });
      if (S.planSel == null || S.planProg !== prog.id) { S.planProg = prog.id; S.planSel = weekly ? 'w' + wdToday : 'd' + Math.max(0, days.findIndex(function (d, i) { return !S.workouts.some(function (w) { return w.date === today() && w.title === d.name; }); })); }
      h += '<div class="pl-head"><div><span class="tk-tag">Active programme</span><h2 class="tk-h2">' + esc(prog.name) + '</h2></div>' + (canEditProgram(prog) ? '<div class="pl-acts"><button type="button" class="tk-btn sm plain" data-tpl="' + prog.id + '">Save as template</button><button type="button" class="tk-btn sm plain" data-edit="' + prog.id + '">Edit</button><button type="button" class="tk-btn sm danger" data-unassign="' + prog.id + '">Unassign</button></div>' : '') + '</div>';
      if (prog.notes) h += '<details class="pl-notes"><summary>About this plan</summary><p>' + esc(prog.notes) + '</p></details>';
      h += '<div class="pl-strip" role="tablist" aria-label="Choose a day">';
      if (weekly) {
        for (var k = 0; k < 7; k++) {
          var dt = new Date(mon); dt.setDate(mon.getDate() + k); var dIso = iso(dt), di = byWd.indexOf(k), sel = S.planSel === 'w' + k;
          h += '<button type="button" role="tab" aria-selected="' + sel + '" class="pl-day' + (sel ? ' on' : '') + (k === wdToday ? ' today' : '') + '" data-psel="w' + k + '"><span>' + WDN[k] + '</span><b>' + dt.getDate() + '</b><i class="' + (done[dIso] ? 'done' : di >= 0 ? 'has' : '') + '" aria-hidden="true"></i><span class="sr">' + (di >= 0 ? esc(days[di].name) : 'Rest day') + (done[dIso] ? ', trained' : '') + '</span></button>';
        }
      } else days.forEach(function (d, i) { var sel = S.planSel === 'd' + i; h += '<button type="button" role="tab" aria-selected="' + sel + '" class="pl-day' + (sel ? ' on' : '') + '" data-psel="d' + i + '"><span>Day</span><b>' + (i + 1) + '</b><i class="has" aria-hidden="true"></i></button>'; });
      h += '</div>';
      var idx = S.planSel[0] === 'w' ? byWd.indexOf(+S.planSel.slice(1)) : +S.planSel.slice(1);
      var day = days[idx];
      if (!day) {
        h += '<div class="tk-card pl-rest"><div class="pl-rest-ic" aria-hidden="true">' + ICON.moon + '</div><h3>Rest day</h3><p class="tk-muted">Recover well: walk, stretch, sleep. Your next session is ready when you are.</p></div>';
      } else {
        startIdx = idx;
        var exs = day.exercises || [];
        h += '<div class="pl-dayhead"><h3>' + esc(day.name || 'Day ' + (idx + 1)) + '</h3><div class="pl-sum"><span>' + ICON.dumbbell + exs.length + (exs.length === 1 ? ' exercise' : ' exercises') + '</span><span>' + ICON.clock + '~' + planMinutes(day) + ' min</span></div></div>';
        if (day.notes) h += '<p class="pl-daynote">' + esc(day.notes) + '</p>';
        h += planDayHtml(exs);
        if (!exs.length) h += '<p class="tk-empty">No exercises on this day yet.</p>';
      }
      if (startIdx != null && !viewingOther()) h += '<div class="pl-start"><button type="button" class="tk-btn block" data-start="' + prog.id + ':' + startIdx + '">' + ICON.play + 'Start workout</button></div>';
      if (startIdx != null && isCoach()) h += '<div style="margin-top:14px"><button type="button" class="tk-btn block" data-preview="' + prog.id + ':' + startIdx + '">' + ICON.play + 'Preview as client</button></div>';
      if (startIdx != null && viewingOther()) h += '<div style="margin-top:10px"><button type="button" class="tk-btn ghost block" data-start="' + prog.id + ':' + startIdx + '">' + ICON.play + 'Start this workout for ' + esc((S.target.name || 'client').split(' ')[0]) + '</button></div>';
    }
    // other programmes (and an active one with no days) stay as compact cards
    var others = PROGS.filter(function (p) { return p !== prog; });
    if (isCoach() && others.some(function (p) { return !p.active; })) h += '<h3 class="pl-sec">Unassigned programmes <span class="tk-small">(the client can\'t see these)</span></h3>';
    others.sort(function (a, b) { return (b.active ? 1 : 0) - (a.active ? 1 : 0); }).forEach(function (p) {
      h += '<div class="tk-card' + (p.active ? ' gold' : ' pl-off') + '"><div class="tk-row"><div style="flex:1"><span class="tk-tag">' + (p.active ? 'Assigned' : 'Unassigned') + '</span><h2 class="tk-h2" style="margin:2px 0 4px">' + esc(p.name) + '</h2></div>' +
        (canEditProgram(p) ? '<div class="pl-acts">' + (p.active ? '<button type="button" class="tk-btn sm danger" data-unassign="' + p.id + '">Unassign</button>' : '<button type="button" class="tk-btn sm" data-assign="' + p.id + '">Assign</button>') + '<button type="button" class="tk-btn sm plain" data-edit="' + p.id + '">Edit</button></div>' : '') + '</div>' + (p.notes ? '<p class="tk-muted">' + esc(p.notes) + '</p>' : '');
      (p.days || []).forEach(function (d, i) {
        h += '<details class="wk"><summary><div style="flex:1"><b>' + esc(d.name || 'Day ' + (i + 1)) + '</b><span class="tk-small"> · ' + (d.exercises || []).length + ' exercises</span></div><button type="button" class="tk-btn sm" data-start="' + p.id + ':' + i + '">Start</button></summary><div class="wk-body">';
        (d.exercises || []).forEach(function (e) { h += '<p><b>' + esc(e.name) + '</b> · ' + esc(e.sets || '') + ' × ' + esc(e.reps || '') + (e.rest ? ' · rest ' + esc(e.rest) + 's' : '') + (e.notes ? ' · ' + esc(e.notes) : '') + '</p>'; });
        h += '</div></details>';
      });
      h += '</div>';
    });
    v.innerHTML = h;
    if ($('newProg')) $('newProg').onclick = function () { openBuilder(null); };
    if ($('useTpl')) $('useTpl').onclick = openTemplates;
    v.querySelectorAll('[data-psel]').forEach(function (b) { b.onclick = function () { S.planSel = b.dataset.psel; render(); }; });
    var who = esc((S.target.name || 'this client').split(' ')[0]);
    v.querySelectorAll('[data-unassign]').forEach(function (b) { b.onclick = async function () {
      var p = S.programs.filter(function (x) { return x.id === b.dataset.unassign; })[0]; if (!p) return;
      if (!confirmBox('Unassign "' + p.name + '"? ' + (S.target.name || 'The client') + ' won\'t see it any more. It is kept here (not deleted), with their workout history, so you can assign it again later.')) return;
      b.disabled = true; var r = await sb.from('programs').update({ active: false, updated_at: new Date().toISOString() }).eq('id', p.id);
      if (r.error) { b.disabled = false; return toast(r.error.message); }
      p.active = false; S.planSel = null; toast('Unassigned. ' + who + ' no longer sees it'); render();
    }; });
    v.querySelectorAll('[data-assign]').forEach(function (b) { b.onclick = async function () {
      var p = S.programs.filter(function (x) { return x.id === b.dataset.assign; })[0]; if (!p) return;
      var cur = S.programs.filter(function (x) { return x.active && x.id !== p.id; });
      if (cur.length && !confirmBox('Assign "' + p.name + '"? It replaces "' + cur[0].name + '", which becomes unassigned (kept, not deleted).')) return;
      b.disabled = true; var now = new Date().toISOString();
      if (cur.length) { var rc = await sb.from('programs').update({ active: false, updated_at: now }).in('id', cur.map(function (x) { return x.id; })); if (rc.error) { b.disabled = false; return toast(rc.error.message); } cur.forEach(function (x) { x.active = false; }); }
      var r = await sb.from('programs').update({ active: true, updated_at: now }).eq('id', p.id);
      if (r.error) { b.disabled = false; return toast(r.error.message); }
      p.active = true; S.planSel = null; toast('Assigned. ' + who + ' sees it on their Plan now'); render();
    }; });
    v.querySelectorAll('[data-pvid]').forEach(function (b) { b.onclick = function () {
      var name = b.dataset.pvid, m = modal(name, videoBox(name, 'pv') + ((EXMAP[name] || {}).how ? '<p class="tk-muted" style="margin-top:12px">' + esc(EXMAP[name].how) + '</p>' : ''));
      wireVideos(m); var box = m.querySelector('[data-vbox]'), first = vidsFor(name)[0]; if (box && first) playVideo(box, first[0]);
    }; });
    v.querySelectorAll('[data-tpl]').forEach(function (b) { b.onclick = function () { saveAsTemplate(S.programs.filter(function (p) { return p.id === b.dataset.tpl; })[0]); }; });
    v.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { openBuilder(S.programs.filter(function (p) { return p.id === b.dataset.edit; })[0]); }; });
    v.querySelectorAll('[data-preview]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); var p = b.dataset.preview.split(':'); startPreview(S.programs.filter(function (x) { return x.id === p[0]; })[0], +p[1]); }; });
    v.querySelectorAll('[data-start]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); var p = b.dataset.start.split(':'); if (S.draft && !confirmBox('You have a workout in progress. Replace it?')) return; startDraft(S.programs.filter(function (x) { return x.id === p[0]; })[0], +p[1]); }; });
  }

  // ---------- TEMPLATES (coach only) ----------
  function tplCount(t) { return (t.days || []).reduce(function (n, d) { return n + (d.exercises || []).length; }, 0); }
  async function loadTemplates() {
    var r = await sb.from('program_templates').select('*').order('name');
    if (r.error) { toast('Could not load templates: ' + r.error.message); return null; }
    S.templates = r.data || []; return S.templates;
  }
  function saveAsTemplate(p) {
    if (!p || !isCoach()) return;
    var m = modal('Save as template', '<p class="tk-muted">Saves the days, exercises, sets, reps and notes of <b>' + esc(p.name) + '</b> so you can assign it to any client later. Logged weights are not included.</p>' +
      '<div class="tk-field"><label for="tName">Template name</label><input class="tk-input" id="tName" value="' + esc(p.name) + '"></div>' +
      '<div class="tk-grid2" style="margin-top:16px"><button type="button" class="tk-btn plain" data-close>Cancel</button><button type="button" class="tk-btn" id="tSave">Save template</button></div>');
    $('tName').focus(); $('tName').select();
    $('tSave').onclick = async function () {
      var name = $('tName').value.trim(); if (!name) { toast('Give the template a name'); return $('tName').focus(); }
      var btn = this; btn.disabled = true;
      var list = S.templates || await loadTemplates() || [];
      var same = list.filter(function (t) { return t.name.toLowerCase() === name.toLowerCase(); })[0];
      if (same && !confirmBox('A template called "' + same.name + '" already exists. Replace it?')) { btn.disabled = false; return; }
      var row = { name: name, notes: p.notes || null, days: JSON.parse(JSON.stringify(p.days || [])), updated_at: new Date().toISOString() };
      var r = same ? await sb.from('program_templates').update(row).eq('id', same.id).select().single()
        : await sb.from('program_templates').insert(Object.assign(row, { created_by: S.me.id })).select().single();
      btn.disabled = false;
      if (r.error) return toast('Could not save: ' + r.error.message);
      S.templates = list.filter(function (t) { return t.id !== r.data.id; }).concat([r.data]).sort(function (a, b) { return a.name.localeCompare(b.name); });
      ev('tracker_template_saved', {}); m.close(); toast('Template saved');
    };
  }
  async function openTemplates() {
    var m = modal('Programme templates', '<div id="tplList"><p class="tk-muted">Loading…</p></div>');
    var list = await loadTemplates(); if (!list) return m.close();
    var ar = await sb.from('programs').select('client_id,active,template_id').not('template_id', 'is', null);
    var cr = await scoped(sb.from('profiles').select('id,name,email').neq('id', S.me.id).eq('archived', false).eq('access', 'approved'));
    var A = ar.data || [], C = cr.data || [];
    function assignedTo(t) { return A.filter(function (x) { return x.template_id === t.id && x.active; }).map(function (x) { var c = C.filter(function (y) { return y.id === x.client_id; })[0]; return c ? (c.name || c.email) : null; }).filter(Boolean); }
    function draw() {
      var h = '';
      if (!S.templates.length) h = '<div class="tk-empty">No templates yet. Open any programme in the Plan tab and tap <b>Save as template</b>.</div>';
      S.templates.forEach(function (t) {
        var who = assignedTo(t);
        h += '<div class="tk-card"><h2 class="tk-h2" style="margin:0 0 4px">' + esc(t.name) + '</h2><p class="tk-small">' + (t.days || []).length + ' days · ' + tplCount(t) + ' exercises</p>' +
          '<p class="tk-muted" style="margin:6px 0 6px">' + (t.days || []).map(function (d) { return esc(d.name || 'Day'); }).join(' · ') + '</p>' +
          '<p class="tk-small" style="margin:0 0 10px">' + (who.length ? 'Assigned to: <b>' + who.map(esc).join(', ') + '</b>' : 'Not assigned to anyone yet') + '</p>' +
          '<div class="tk-grid2"><button type="button" class="tk-btn danger sm" data-tdel="' + t.id + '">Delete</button><button type="button" class="tk-btn sm" data-tuse="' + t.id + '">Assign to a client</button></div></div>';
      });
      $('tplList').innerHTML = h;
      m.querySelectorAll('[data-tuse]').forEach(function (b) { b.onclick = function () { var t = S.templates.filter(function (x) { return x.id === b.dataset.tuse; })[0]; m.close(); openAssign(t); }; });
      m.querySelectorAll('[data-tdel]').forEach(function (b) { b.onclick = async function () {
        var t = S.templates.filter(function (x) { return x.id === b.dataset.tdel; })[0];
        if (!confirmBox('Delete the template "' + t.name + '"? Programmes already assigned to clients are not affected.')) return;
        var r = await sb.from('program_templates').delete().eq('id', t.id); if (r.error) return toast(r.error.message);
        S.templates = S.templates.filter(function (x) { return x.id !== t.id; }); draw(); toast('Template deleted');
      }; });
    }
    draw();
  }

  // Assign / unassign a template to registered clients. Unassign archives (never deletes) so history stays.
  async function openAssign(t) {
    var m = modal('Assign: ' + t.name, '<div class="tk-field"><label for="aQ" class="sr">Search clients</label><input class="tk-input" id="aQ" type="search" placeholder="Search by name or email"></div><div id="aList"><p class="tk-muted">Loading clients…</p></div>', function () { if (S.tab === 'plan') render(); });
    var q = await Promise.all([
      scoped(sb.from('profiles').select('id,name,email').neq('id', S.me.id).eq('archived', false).eq('access', 'approved').order('name')),
      sb.from('programs').select('id,client_id,name,active,template_id')
    ]);
    if (q[0].error || q[1].error) { $('aList').innerHTML = '<p class="tk-muted">Could not load clients.</p>'; return; }
    var C = q[0].data || [], P = q[1].data || [];
    function mine(c) { return P.filter(function (x) { return x.client_id === c.id && x.template_id === t.id; }); }
    function isOn(c) { return mine(c).some(function (x) { return x.active; }); }
    function draw() {
      var ql = ($('aQ').value || '').toLowerCase();
      var list = C.filter(function (c) { return !ql || ((c.name || '') + ' ' + (c.email || '')).toLowerCase().indexOf(ql) > -1; });
      list.sort(function (a, b) { return (isOn(b) ? 1 : 0) - (isOn(a) ? 1 : 0) || (a.name || a.email || '').localeCompare(b.name || b.email || ''); });
      var h = list.length ? '' : '<div class="tk-empty">No clients found.</div>';
      list.forEach(function (c) {
        var on = isOn(c);
        h += '<div class="tk-row" style="padding:10px 0;border-bottom:1px solid var(--tk-line,rgba(255,255,255,.08))"><div style="flex:1;min-width:0"><b>' + esc(c.name || 'No name') + '</b><div class="tk-small" style="overflow:hidden;text-overflow:ellipsis">' + esc(c.email || '') + (on ? ' · <span style="color:var(--tk-gold,#C9A84C)">Assigned</span>' : '') + '</div></div>' +
          '<button type="button" class="tk-btn sm' + (on ? ' plain' : '') + '" data-as="' + c.id + '">' + (on ? 'Unassign' : 'Assign') + '</button></div>';
      });
      $('aList').innerHTML = h;
      m.querySelectorAll('[data-as]').forEach(function (b) { b.onclick = function () { toggle(C.filter(function (c) { return c.id === b.dataset.as; })[0], b); }; });
    }
    async function toggle(c, btn) {
      var who = c.name || c.email || 'this client';
      btn.disabled = true;
      try {
        if (isOn(c)) {
          if (!confirmBox('Unassign "' + t.name + '" from ' + who + '? Their programme is archived, not deleted, so their workout history stays.')) return;
          var ids = mine(c).filter(function (x) { return x.active; }).map(function (x) { return x.id; });
          var r = await sb.from('programs').update({ active: false, updated_at: new Date().toISOString() }).in('id', ids);
          if (r.error) return toast('Could not unassign: ' + r.error.message);
          P.forEach(function (x) { if (ids.indexOf(x.id) > -1) x.active = false; });
          ev('tracker_template_unassigned', {}); toast('Unassigned from ' + who);
        } else {
          var other = P.filter(function (x) { return x.client_id === c.id && x.active && x.template_id !== t.id; });
          if (other.length && !confirmBox(who + ' already follows "' + other[0].name + '". Make "' + t.name + '" their active programme instead? The old one is archived, not deleted.')) return;
          var prev = mine(c)[0], r2;
          if (prev) r2 = await sb.from('programs').update({ active: true, updated_at: new Date().toISOString() }).eq('id', prev.id).select('id,client_id,name,active,template_id').single();
          else r2 = await sb.from('programs').insert({ client_id: c.id, created_by: S.me.id, template_id: t.id, name: t.name, notes: t.notes || null, days: JSON.parse(JSON.stringify(t.days || [])), active: true }).select('id,client_id,name,active,template_id').single();
          if (r2.error) return toast('Could not assign: ' + r2.error.message);
          if (other.length) { var oid = other.map(function (x) { return x.id; }); await sb.from('programs').update({ active: false }).in('id', oid); P.forEach(function (x) { if (oid.indexOf(x.id) > -1) x.active = false; }); }
          P = P.filter(function (x) { return x.id !== r2.data.id; }).concat([r2.data]);
          ev('tracker_template_assigned', {}); toast('Assigned to ' + who);
        }
        if (S.target && S.target.id === c.id) { var rp = await sb.from('programs').select('*').eq('client_id', c.id).order('updated_at', { ascending: false }); if (!rp.error) S.programs = rp.data || []; }
      } finally { btn.disabled = false; draw(); }
    }
    $('aQ').oninput = draw;
    draw();
  }

  function openBuilder(prog, seed, tplMode) {
    var P = prog ? JSON.parse(JSON.stringify(prog)) : seed ? { name: seed.name, notes: seed.notes || '', days: JSON.parse(JSON.stringify(seed.days || [])), active: true } : { name: '', notes: '', days: [{ name: 'Day 1', exercises: [] }], active: true };
    if (!P.days.length) P.days.push({ name: 'Day 1', exercises: [] });
    P.days.forEach(function (d) { d.exercises = d.exercises || []; });
    var m = modal(tplMode ? (prog ? 'Edit template' : 'New template') : prog ? 'Edit programme' : seed ? 'New programme from template' : 'New programme', '<div id="bld"></div>');
    function draw() {
      var h = '<div class="tk-field"><label for="bName">Programme name</label><input class="tk-input" id="bName" value="' + esc(P.name) + '" placeholder="e.g. 12-week fat loss, 3 days a week"></div>' +
        '<div class="tk-field"><label for="bNotes">Notes for the client</label><textarea class="tk-textarea" id="bNotes" placeholder="Warm-up, cardio after weights, steps target…">' + esc(P.notes || '') + '</textarea></div>' +
        (tplMode ? '' : '<label class="tk-row tk-muted" style="margin-top:10px;min-height:44px"><input type="checkbox" id="bActive"' + (P.active ? ' checked' : '') + ' style="width:20px;height:20px"> Active programme (shows on the client\'s Today screen)</label>');
      P.days.forEach(function (d, di) {
        h += '<div class="bday"><div class="tk-row"><label class="sr" for="dn' + di + '">Day name</label><input class="tk-input" id="dn' + di + '" data-dn="' + di + '" value="' + esc(d.name) + '" style="flex:1;font-weight:700"><button type="button" class="tk-icon-btn" data-rmday="' + di + '" aria-label="Remove day">' + ICON.trash + '</button></div>' +
          '<input class="tk-input bday-note" aria-label="Notes for ' + esc(d.name) + '" placeholder="Notes for this day (warm-up, focus, cardio after…)" data-dnote="' + di + '" value="' + esc(d.notes || '') + '">';
        if (d.exercises.length) h += '<div class="bex-h"><span>Exercise</span><span>Sets</span><span>Reps</span><span>Rest s</span><span></span></div>';
        d.exercises.forEach(function (e, ei) {
          var bg = groupAt(d.exercises, ei);
          if (bg && bg.pos === 0) h += '<div class="bgrp-head">' + ICON.link + bg.name + ' ' + bg.letter + ' · ' + bg.size + ' exercises back to back, rest after the last one</div>';
          h += '<div class="bex' + (bg ? ' in-grp' : '') + '"><div class="nm"><div class="bex-top"><span>' + esc(e.name) + '</span><span class="bex-mv"><button type="button" class="tk-icon-btn sm" data-swx="' + di + ':' + ei + '" aria-label="Replace ' + esc(e.name) + ' with another exercise" title="Replace exercise">' + ICON.swap + '</button>' + (ei > 0 ? '<button type="button" class="tk-icon-btn sm" data-mvx="' + di + ':' + ei + ':-1" aria-label="Move ' + esc(e.name) + ' up">' + ICON.up + '</button>' : '') + (ei < d.exercises.length - 1 ? '<button type="button" class="tk-icon-btn sm" data-mvx="' + di + ':' + ei + ':1" aria-label="Move ' + esc(e.name) + ' down">' + ICON.down + '</button>' : '') + '</span></div>' + (typeOf(e.name) === 'b' ? '<select class="tk-select bex-mode" aria-label="Load for ' + esc(e.name) + '" data-bmode="' + di + ':' + ei + '">' + MODES.map(function (m) { return '<option value="' + m[0] + '"' + ((e.mode || 'bw') === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' : '') + '<input class="tk-input" style="margin-top:4px;text-align:left;font-size:.8rem;min-height:34px" aria-label="Notes for ' + esc(e.name) + '" placeholder="Notes (optional)" data-f="notes" data-d="' + di + '" data-e="' + ei + '" value="' + esc(e.notes || '') + '">' +
            '<div class="bex-extra"><input class="tk-input" aria-label="Weight for each set for ' + esc(e.name) + '" placeholder="Kg per set, e.g. 60/80/100" data-f="tw" data-d="' + di + '" data-e="' + ei + '" value="' + esc(e.tw || '') + '"><input class="tk-input" aria-label="Tempo for ' + esc(e.name) + '" placeholder="Tempo e.g. 3010" data-f="tempo" data-d="' + di + '" data-e="' + ei + '" value="' + esc(e.tempo || '') + '"></div></div>' +
            '<input class="tk-input" inputmode="numeric" aria-label="Sets" data-f="sets" data-d="' + di + '" data-e="' + ei + '" value="' + esc(e.sets) + '">' +
            '<input class="tk-input" aria-label="Reps" data-f="reps" data-d="' + di + '" data-e="' + ei + '" value="' + esc(e.reps) + '">' +
            '<input class="tk-input" inputmode="numeric" aria-label="Rest seconds" data-f="rest" data-d="' + di + '" data-e="' + ei + '" value="' + esc(e.rest) + '">' +
            '<button type="button" class="tk-icon-btn" data-rmx="' + di + ':' + ei + '" aria-label="Remove ' + esc(e.name) + '">' + ICON.x + '</button></div>';
          if (ei < d.exercises.length - 1) h += '<button type="button" class="bex-link' + (e.link ? ' on' : '') + '" data-link="' + di + ':' + ei + '" aria-pressed="' + (e.link ? 'true' : 'false') + '">' + ICON.link + (e.link ? 'Back to back with ' + esc(d.exercises[ei + 1].name) + ' · tap to unlink' : 'Link with ' + esc(d.exercises[ei + 1].name) + ' (superset / giant set)') + '</button>';
        });
        h += '<button type="button" class="tk-btn sm ghost" data-addx="' + di + '" style="margin-top:10px">+ Add exercise</button></div>';
      });
      h += '<button type="button" class="tk-btn plain block" id="bAddDay" style="margin-top:12px">+ Add training day</button>';
      h += '<div class="tk-grid2" style="margin-top:16px">' + (prog ? '<button type="button" class="tk-btn danger" id="bDel">Delete</button>' : '<button type="button" class="tk-btn plain" data-close>Cancel</button>') + '<button type="button" class="tk-btn" id="bSave">' + (tplMode ? 'Save template' : 'Save programme') + '</button></div>';
      $('bld').innerHTML = h;
      $('bName').oninput = function () { P.name = this.value; };
      $('bNotes').oninput = function () { P.notes = this.value; };
      if ($('bActive')) $('bActive').onchange = function () { P.active = this.checked; };
      m.querySelectorAll('[data-dn]').forEach(function (i) { i.oninput = function () { P.days[+i.dataset.dn].name = i.value; }; });
      m.querySelectorAll('[data-dnote]').forEach(function (i) { i.oninput = function () { P.days[+i.dataset.dnote].notes = i.value; }; });
      m.querySelectorAll('[data-link]').forEach(function (b) { b.onclick = function () { var q = b.dataset.link.split(':'), e = P.days[+q[0]].exercises[+q[1]]; e.link = !e.link; draw(); }; });
      m.querySelectorAll('input[data-f]').forEach(function (i) { i.oninput = function () { P.days[+i.dataset.d].exercises[+i.dataset.e][i.dataset.f] = i.value; }; });
      m.querySelectorAll('[data-rmday]').forEach(function (b) { b.onclick = function () { if (P.days.length > 1 || confirmBox('Remove the only day?')) { P.days.splice(+b.dataset.rmday, 1); if (!P.days.length) P.days.push({ name: 'Day 1', exercises: [] }); draw(); } }; });
      m.querySelectorAll('[data-bmode]').forEach(function (sel) { sel.onchange = function () { var q = sel.dataset.bmode.split(':'); P.days[+q[0]].exercises[+q[1]].mode = sel.value; }; });
      m.querySelectorAll('[data-mvx]').forEach(function (b) { b.onclick = function () { var p = b.dataset.mvx.split(':'), ex = P.days[+p[0]].exercises, i = +p[1], j = i + (+p[2]); if (j < 0 || j >= ex.length) return; var t = ex[i]; ex[i] = ex[j]; ex[j] = t; var lo = Math.min(i, j); [lo - 1, lo, lo + 1].forEach(function (k) { if (ex[k]) ex[k].link = false; }); draw(); }; });
      m.querySelectorAll('[data-rmx]').forEach(function (b) { b.onclick = function () { var p = b.dataset.rmx.split(':'); var exl = P.days[+p[0]].exercises, gone = exl.splice(+p[1], 1)[0]; if (gone && !gone.link && exl[+p[1] - 1]) exl[+p[1] - 1].link = false; if (exl.length) exl[exl.length - 1].link = false; draw(); }; });
      m.querySelectorAll('[data-swx]').forEach(function (b) {
        b.onclick = function () {
          var q = b.dataset.swx.split(':'), di = +q[0], ei = +q[1], old = P.days[di].exercises[ei].name; m.style.display = 'none';
          openPicker(function (name) {
            if (name === old) return;
            function swapOne(e) {
              var t0 = typeOf(e.name), t = typeOf(name); e.name = name;
              if (t !== 'b') delete e.mode;
              if (t === 'c' && t0 !== 'c') { e.sets = 1; e.reps = '20 min'; e.rest = ''; e.tw = ''; }
              else if (t !== 'c' && t0 === 'c') { e.sets = 3; e.reps = t === 't' ? '30-45s' : '8-12'; e.rest = 90; }
            }
            swapOne(P.days[di].exercises[ei]);
            var others = []; P.days.forEach(function (d, dj) { d.exercises.forEach(function (x, ej) { if (x.name === old) others.push(x); }); });
            draw();
            if (!others.length) return toast('Replaced with ' + name + '. Tap Save programme to keep it.');
            var nd = {}; P.days.forEach(function (d, dj) { if (d.exercises.some(function (x) { return x.name === old; })) nd[dj] = 1; });
            var cnt = Object.keys(nd).length;
            var pm = modal('Replace on other days too?', '<p class="tk-muted">' + esc(old) + ' is also on ' + cnt + (cnt === 1 ? ' other day' : ' other days') + ' of this programme.</p><div class="tk-grid2" style="margin-top:14px"><button type="button" class="tk-btn plain" id="swOne">Only this day</button><button type="button" class="tk-btn" id="swAll">Replace everywhere</button></div>', function () { document.body.style.overflow = 'hidden'; });
            pm.querySelector('#swOne').onclick = function () { pm.close(); toast('Replaced with ' + name + '. Tap Save programme to keep it.'); };
            pm.querySelector('#swAll').onclick = function () { others.forEach(swapOne); draw(); pm.close(); toast('Replaced on every day. Tap Save programme to keep it.'); };
          }, function () { m.style.display = ''; document.body.style.overflow = 'hidden'; }, 'Replace ' + old);
        };
      });
      m.querySelectorAll('[data-addx]').forEach(function (b) {
        b.onclick = function () {
          var di = +b.dataset.addx; m.style.display = 'none';
          openPicker(function (name) { var t = typeOf(name); P.days[di].exercises.push({ name: name, sets: t === 'c' ? 1 : 3, reps: t === 't' ? '30-45s' : t === 'c' ? '20 min' : '8-12', rest: t === 'c' ? '' : 90, notes: '' }); draw(); },
            function () { m.style.display = ''; document.body.style.overflow = 'hidden'; });
        };
      });
      $('bAddDay').onclick = function () { P.days.push({ name: 'Day ' + (P.days.length + 1), exercises: [] }); draw(); };
      $('bSave').onclick = saveProg;
      if ($('bDel')) $('bDel').onclick = async function () {
        if (tplMode) { if (!confirmBox('Delete this template? Programmes already assigned to clients are not affected.')) return; var rt = await sb.from('program_templates').delete().eq('id', prog.id); if (rt.error) return toast(rt.error.message); S.templates = null; m.close(); render(); return toast('Template deleted'); }
        if (!confirmBox('Delete this programme? Logged workouts are kept.')) return;
        var r = await sb.from('programs').delete().eq('id', prog.id);
        if (r.error) return toast(r.error.message);
        S.programs = S.programs.filter(function (x) { return x.id !== prog.id; }); m.close(); render(); toast('Programme deleted');
      };
    }
    async function saveProg() {
      if (!P.name.trim()) { toast('Give the programme a name'); $('bName').focus(); return; }
      var days = P.days.map(function (d) { var n = d.exercises.length; return { name: d.name || 'Day', notes: (d.notes || '').trim() || undefined, exercises: d.exercises.map(function (e, i) { return { name: e.name, sets: parseInt(e.sets, 10) || 1, reps: String(e.reps || ''), rest: parseInt(e.rest, 10) || null, notes: e.notes || '', mode: e.mode || undefined, tw: (e.tw || '').trim() || undefined, tempo: (e.tempo || '').trim() || undefined, link: (e.link && i < n - 1) || undefined }; }) }; });
      if (tplMode) {
        var trow = { name: P.name.trim(), notes: P.notes || null, days: days, updated_at: new Date().toISOString() };
        var rt = prog ? await sb.from('program_templates').update(trow).eq('id', prog.id).select().single() : await sb.from('program_templates').insert(Object.assign(trow, { created_by: S.me.id })).select().single();
        if (rt.error) return toast('Could not save: ' + rt.error.message);
        S.templates = null; ev('tracker_template_saved', {}); m.close(); render(); return toast('Template saved');
      }
      var row = { name: P.name.trim(), notes: P.notes || null, days: days, active: !!P.active, updated_at: new Date().toISOString() };
      var r;
      if (prog) r = await sb.from('programs').update(row).eq('id', prog.id).select().single();
      else { row.client_id = S.target.id; row.created_by = S.me.id; r = await sb.from('programs').insert(row).select().single(); }
      if (r.error) return toast('Could not save: ' + r.error.message);
      if (row.active) {
        var others = S.programs.filter(function (x) { return x.active && x.id !== r.data.id && canEditProgram(x); }).map(function (x) { return x.id; });
        if (others.length) { await sb.from('programs').update({ active: false }).in('id', others); S.programs.forEach(function (x) { if (others.indexOf(x.id) > -1) x.active = false; }); }
      }
      S.programs = [r.data].concat(S.programs.filter(function (x) { return x.id !== r.data.id; }));
      ev('tracker_programme_saved', { by_coach: isCoach() });
      m.close(); render(); toast('Programme saved');
    }
    draw();
  }

  // ---------- BODY ----------
  // [field, label, unit, group, good direction (+1 up is good, -1 down is good, 0 neutral), min, max]
  var MEAS = [
    ['weight', 'Weight', 'kg', 'scan', 0, 25, 350],
    ['muscle_mass', 'Skeletal muscle mass', 'kg', 'scan', 1, 5, 120],
    ['fat_mass', 'Body fat mass', 'kg', 'scan', -1, 1, 200],
    ['body_fat', 'Body fat', '%', 'scan', -1, 2, 75],
    ['inbody_score', 'InBody score', '/100', 'scan', 1, 0, 120],
    ['visceral_fat', 'Visceral fat level', '', 'scan', -1, 1, 30],
    ['bmr', 'BMR', 'kcal', 'scan', 0, 500, 5000],
    ['waist', 'Waist', 'cm', 'tape', -1, 30, 250],
    ['chest', 'Chest', 'cm', 'tape', 0, 30, 250],
    ['hips', 'Hips', 'cm', 'tape', -1, 30, 250],
    ['arm', 'Arm', 'cm', 'tape', 1, 10, 80],
    ['thigh', 'Thigh', 'cm', 'tape', 0, 20, 120]
  ];
  function mUnit(m, v) { return m[2] === '/100' ? v + '/100' : m[2] === '' ? String(v) : v + ' ' + m[2]; }
  function mLabel(m) { return m[1] + (m[2] === '/100' ? ' (out of 100)' : m[2] ? ' (' + m[2] + ')' : ''); }
  function series(B, k) { return B.filter(function (b) { return b[k] != null; }); }
  function renderBody() {
    var v = $('view'), B = S.body, withW = series(B, 'weight');
    var first = withW[0], last = withW[withW.length - 1];
    var mm = series(B, 'muscle_mass'), fm = series(B, 'fat_mass'), pf = series(B, 'body_fat'), sc = series(B, 'inbody_score');
    var h = '<h1 class="tk-h1">Body <em>progress</em></h1><p class="tk-sub">Log an InBody scan every 4 weeks, same time of day, ideally before training and before eating. Weigh in once or twice a week in between.</p>';
    function stat(arr, k, label, unit) {
      if (!arr.length) return '';
      var a = arr[0][k], n = arr[arr.length - 1][k], d = r1(n - a);
      return '<div class="tk-stat"><b>' + n + (unit || '') + '</b><span>' + label + (arr.length > 1 ? ' · ' + (d > 0 ? '+' : '') + d : '') + '</span></div>';
    }
    if (withW.length || mm.length || pf.length) {
      h += '<div class="tk-grid2" style="margin-top:14px">' + stat(withW, 'weight', 'Weight kg') + stat(mm, 'muscle_mass', 'Muscle kg') + stat(fm, 'fat_mass', 'Fat mass kg') + stat(pf, 'body_fat', 'Body fat', '%') + stat(sc, 'inbody_score', 'InBody score') + '</div>';
    }
    h += nutCard();
    if (mm.length > 1 || fm.length > 1) h += '<div class="tk-card"><span class="tk-tag">Muscle vs fat (kg)</span><div class="chart-box"><canvas id="cChart" role="img" aria-label="Skeletal muscle mass and body fat mass over time"></canvas></div><p class="tk-small">The goal for most clients: the ' + (BR.key === 'tpr' ? 'brown' : 'gold') + ' line (muscle) rising or holding while the ' + (BR.key === 'tpr' ? 'rose' : 'blue') + ' line (fat) drops.</p></div>';
    if (pf.length > 1) h += '<div class="tk-card"><span class="tk-tag">Body fat %</span><div class="chart-box"><canvas id="pChartB" role="img" aria-label="Body fat percentage over time"></canvas></div></div>';
    if (withW.length > 1) h += '<div class="tk-card"><span class="tk-tag">Weight trend</span><div class="chart-box"><canvas id="wChart" role="img" aria-label="Body weight over time"></canvas></div></div>';
    h += '<div class="tk-card"><h2 class="tk-h2" style="margin-top:0">Log a scan or weigh-in</h2><div class="tk-field"><label for="bDate">Date</label><input class="tk-input" type="date" id="bDate" value="' + today() + '" max="' + today() + '"></div>';
    h += '<div class="tk-field"><label for="bPhoto">Photo of your InBody sheet, or a progress photo (optional, private)</label><input class="tk-input" type="file" id="bPhoto" accept="image/*"><p class="tk-small" style="margin-top:6px">Add a photo of the InBody sheet and we\'ll fill in the numbers for you. You can also type or correct them below.</p><div id="bPrev" class="b-prev" hidden></div><div id="bAi" class="ai-status" role="status" hidden></div></div>' +
      '<h3 class="tk-tag" style="display:block;margin-top:16px">InBody scan</h3><p class="tk-small">Fill in only what you have; weight alone is fine for a quick weigh-in.</p><div class="tk-grid2">';
    MEAS.filter(function (m) { return m[3] === 'scan'; }).forEach(function (m) { var ls = series(B, m[0]), pl = ls.length ? ls[ls.length - 1][m[0]] : ''; h += '<div class="tk-field"><label for="m_' + m[0] + '">' + mLabel(m) + '</label><input class="tk-input" inputmode="decimal" id="m_' + m[0] + '" placeholder="' + esc(pl) + '"></div>'; });
    h += '</div><details style="margin-top:14px"><summary class="tk-link" style="cursor:pointer">Tape measurements (optional)</summary><div class="tk-grid2">';
    MEAS.filter(function (m) { return m[3] === 'tape'; }).forEach(function (m) { h += '<div class="tk-field"><label for="m_' + m[0] + '">' + mLabel(m) + '</label><input class="tk-input" inputmode="decimal" id="m_' + m[0] + '"></div>'; });
    h += '</div></details>';
    h += '<div class="tk-field"><label for="bNote">Notes</label><input class="tk-input" id="bNote" placeholder="e.g. scan after 4 weeks, started new plan"></div><button type="button" class="tk-btn block" id="bSaveLog" style="margin-top:14px">Save</button><p class="tk-small" style="margin-top:8px">Only you and your coach can see your measurements and photos.</p></div>';
    var cols = MEAS.filter(function (m) { return series(B, m[0]).length; });
    if (B.length && cols.length) {
      h += '<div class="tk-card"><span class="tk-tag">Start vs now</span>';
      cols.forEach(function (m) {
        var a = series(B, m[0]), s = a[0][m[0]], n = a[a.length - 1][m[0]], d = r1(n - s);
        var cls = d === 0 || m[4] === 0 ? (d === 0 ? '' : ' gold') : (d * m[4] > 0 ? ' ok' : ' warn');
        h += '<div class="li"><div class="grow"><b>' + m[1] + '</b><span class="tk-small">' + esc(mUnit(m, s)) + ' → ' + esc(mUnit(m, n)) + (a.length > 1 ? ' · since ' + fmtDay(a[0].date, { day: 'numeric', month: 'short', year: 'numeric' }) : '') + '</span></div>' + (a.length > 1 ? '<span class="pill' + cls + '">' + (d > 0 ? '+' : '') + d + (m[2] && m[2] !== '/100' ? ' ' + m[2] : '') + '</span>' : '') + '</div>';
      });
      h += '</div>';
    }
    var ph = B.filter(function (b) { return b.photo_path; });
    if (ph.length) h += '<div class="tk-card"><span class="tk-tag">Photos</span><div class="photos" id="photos"></div></div>';
    if (B.length) {
      h += '<div class="tk-card"><span class="tk-tag">History</span>';
      B.slice().reverse().slice(0, 60).forEach(function (b) {
        var bits = MEAS.filter(function (m) { return b[m[0]] != null; }).map(function (m) { return m[1] + ' ' + mUnit(m, b[m[0]]); });
        h += '<div class="li"><div class="grow"><b>' + fmtDay(b.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + '</b><span class="tk-small">' + esc(bits.join(' · ') || (b.photo_path ? 'Photo' : '')) + (b.notes ? ' · ' + esc(b.notes) : '') + '</span></div><button type="button" class="tk-icon-btn" data-delb="' + b.id + '" aria-label="Delete entry from ' + fmtDay(b.date) + '">' + ICON.trash + '</button></div>';
      });
      h += '</div>';
    }
    v.innerHTML = h;
    var lab = function (arr) { return dateLabels(arr.map(function (b) { return b.date; })); };
    if (window.Chart) {
      if (withW.length > 1) S.chart.w = lineChart('wChart', lab(withW), [{ label: 'Weight (kg)', data: withW.map(function (b) { return +b.weight; }) }]);
      if (pf.length > 1) S.chart.pf = lineChart('pChartB', lab(pf), [{ label: 'Body fat (%)', data: pf.map(function (b) { return +b.body_fat; }) }]);
      if (mm.length > 1 || fm.length > 1) {
        var comp = B.filter(function (b) { return b.muscle_mass != null || b.fat_mass != null; });
        S.chart.c = lineChart('cChart', lab(comp), [{ label: 'Muscle (kg)', data: comp.map(function (b) { return b.muscle_mass == null ? null : +b.muscle_mass; }) }, { label: 'Fat (kg)', data: comp.map(function (b) { return b.fat_mass == null ? null : +b.fat_mass; }) }]);
      }
    }
    if (ph.length) loadPhotos(ph);
    wireNut(v);
    $('bSaveLog').onclick = saveBody;
    if ($('bPhoto')) $('bPhoto').onchange = function () {
      var f = this.files[0], pv = $('bPrev'); if (!f) { pv.hidden = true; return; }
      var u = URL.createObjectURL(f);
      pv.innerHTML = '<button type="button" class="ph-btn" aria-label="Open your photo full screen to zoom"><img src="' + u + '" alt="Your photo"></button><span class="tk-small">Tap the photo to zoom while you check the numbers.</span>';
      pv.hidden = false; pv.querySelector('button').onclick = function () { openViewer([{ url: u, cap: 'Your photo' }], 0); };
      readInbody(f);
    };
    v.querySelectorAll('[data-delb]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirmBox('Delete this entry?')) return;
        var row = S.body.filter(function (x) { return x.id === b.dataset.delb; })[0];
        var r = await sb.from('body_logs').delete().eq('id', b.dataset.delb); if (r.error) return toast(r.error.message);
        if (row && row.photo_path) await sb.storage.from('progress-photos').remove([row.photo_path]);
        S.body = S.body.filter(function (x) { return x.id !== b.dataset.delb; }); render();
      };
    });
  }
  async function loadPhotos(rows) {
    var r = await sb.storage.from('progress-photos').createSignedUrls(rows.map(function (b) { return b.photo_path; }), 3600);
    if (r.error || !$('photos')) return;
    var items = [];
    $('photos').innerHTML = rows.map(function (b, i) {
      var u = r.data[i] && r.data[i].signedUrl; if (!u) return '';
      var cap = fmtDay(b.date, { day: 'numeric', month: 'short', year: '2-digit' }) + (b.weight ? ' · ' + b.weight + 'kg' : '');
      items.push({ url: u, cap: cap });
      return '<button type="button" class="ph-btn" data-ph="' + (items.length - 1) + '" aria-label="Open photo from ' + esc(cap) + '"><figure><img src="' + esc(u) + '" alt="Progress photo, ' + fmtDay(b.date) + '" loading="lazy"><figcaption>' + esc(cap) + '</figcaption></figure></button>';
    }).join('');
    $('photos').querySelectorAll('[data-ph]').forEach(function (b) { b.onclick = function () { openViewer(items, +b.dataset.ph); }; });
  }
  function openViewer(items, idx) {
    var w = document.createElement('div'); w.className = 'pv'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Photo viewer');
    w.innerHTML = '<div class="pv-top"><span class="pv-cap"></span><a class="pv-orig" target="_blank" rel="noopener">Open original</a><button type="button" class="pv-x" aria-label="Close photo">' + ICON.x + '<span>Close</span></button></div>' +
      '<div class="pv-stage"><img alt=""></div>' +
      (items.length > 1 ? '<button type="button" class="pv-nav pv-prev" aria-label="Previous photo">‹</button><button type="button" class="pv-nav pv-next" aria-label="Next photo">›</button>' : '') +
      '<div class="pv-bot"><p class="pv-hint">Tap the photo to zoom · swipe down to close</p><button type="button" class="pv-close2">Close</button></div>';
    var stage = w.querySelector('.pv-stage'), img = stage.querySelector('img');
    function show(i) { idx = (i + items.length) % items.length; stage.classList.remove('zoom'); img.src = items[idx].url; img.alt = 'Photo, ' + items[idx].cap; w.querySelector('.pv-cap').textContent = items[idx].cap + (items.length > 1 ? '  ·  ' + (idx + 1) + ' of ' + items.length : ''); w.querySelector('.pv-orig').href = items[idx].url; }
    var closed = false;
    function close(fromBack) {
      if (closed) return; closed = true;
      w.remove(); document.removeEventListener('keydown', key); window.removeEventListener('popstate', onBack); document.body.style.overflow = '';
      if (!fromBack && history.state && history.state.mmViewer) history.back();
    }
    function onBack() { close(true); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(idx + 1); else if (e.key === 'ArrowLeft') show(idx - 1); }
    img.onclick = function (e) {
      var zoomed = stage.classList.toggle('zoom');
      if (zoomed) { var rc = img.getBoundingClientRect(), fx = (e.clientX - rc.left) / rc.width, fy = (e.clientY - rc.top) / rc.height; requestAnimationFrame(function () { stage.scrollLeft = fx * stage.scrollWidth - stage.clientWidth / 2; stage.scrollTop = fy * stage.scrollHeight - stage.clientHeight / 2; }); }
    };
    w.querySelector('.pv-x').onclick = function () { close(); };
    w.querySelector('.pv-close2').onclick = function () { close(); };
    w.addEventListener('click', function (e) { if (e.target === w || e.target === stage || e.target.classList.contains('pv-bot')) close(); });
    if (items.length > 1) { w.querySelector('.pv-prev').onclick = function () { show(idx - 1); }; w.querySelector('.pv-next').onclick = function () { show(idx + 1); }; }
    // Swipe left/right = next/previous photo, swipe down = close (only when not zoomed in).
    var sx = null, sy = null;
    stage.addEventListener('touchstart', function (e) { var ok = e.touches.length === 1 && !stage.classList.contains('zoom'); sx = ok ? e.touches[0].clientX : null; sy = ok ? e.touches[0].clientY : null; }, { passive: true });
    stage.addEventListener('touchmove', function (e) { if (sy == null) return; var dy = e.touches[0].clientY - sy; if (dy > 0) { img.style.transform = 'translateY(' + dy + 'px)'; img.style.opacity = String(Math.max(0.3, 1 - dy / 400)); } }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (sx == null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      img.style.transform = ''; img.style.opacity = '';
      if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
      else if (Math.abs(dx) > 50 && items.length > 1) show(idx + (dx < 0 ? 1 : -1));
      sx = sy = null;
    });
    // The phone's Back button / back gesture closes the photo instead of leaving the page.
    try { history.pushState({ mmViewer: 1 }, ''); window.addEventListener('popstate', onBack); } catch (e2) {}
    document.addEventListener('keydown', key); document.body.appendChild(w); document.body.style.overflow = 'hidden';
    show(idx); w.querySelector('.pv-x').focus();
  }
  // ---------- InBody sheet: read the numbers with AI (server: /api/read-inbody) ----------
  function photoData(file, max, q) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', q)); };
      img.onerror = function () { bad(new Error('Could not read photo')); }; img.src = url;
    });
  }
  // ---------- VOICE NOTES: say what you ate or what cardio you did, the free reader works out the numbers ----------
  // Records up to 60 seconds with the phone's microphone, turns it into a small 16 kHz WAV (every phone's recording
  // format works that way) and sends it to /api/read-meal. Clients who can't talk can type the same sentence instead.
  var VOICE_MAX = 60;
  function voiceOK() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext)); }
  function voiceRender(ctx, len, rate, audio) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new OAC(1, len, rate), src = off.createBufferSource();
    src.buffer = audio; src.connect(off.destination); src.start(0);
    return new Promise(function (ok, bad) { off.oncomplete = function (e) { ok(e.renderedBuffer); }; var p = off.startRendering(); if (p && p.then) p.then(ok, bad); });
  }
  async function voiceWav(blob) {
    var buf = await blob.arrayBuffer(), AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
    var audio = await new Promise(function (ok, bad) { var p = ac.decodeAudioData(buf, ok, bad); if (p && p.then) p.then(ok, bad); });
    try { ac.close(); } catch (e) {}
    var rate = 16000, out;
    try { out = await voiceRender(ac, Math.ceil(audio.duration * rate), rate, audio); }
    catch (e) { rate = 22050; out = await voiceRender(ac, Math.ceil(audio.duration * rate), rate, audio); }
    var d = out.getChannelData(0), n = d.length, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
    function str(o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) { var x = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7FFF, true); }
    var bytes = new Uint8Array(ab), bin = '';
    for (var j = 0; j < bytes.length; j += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(j, j + 0x8000));
    return { b64: btoa(bin), secs: audio.duration };
  }
  // Sends a voice note (audio) or typed words to the reader; tries again if it is busy for a moment.
  async function voiceRead(kind, payload, onWait) {
    var r, j, t0 = Date.now();
    for (var att = 0; att < 3 && (att === 0 || Date.now() - t0 < 40000); att++) {
      if (att) { if (onWait) onWait(); await new Promise(function (ok) { setTimeout(ok, att * 2500); }); }
      try {
        var ses = await sb.auth.getSession(), tok = ses.data && ses.data.session && ses.data.session.access_token;
        r = await fetch('/api/read-meal', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ kind: kind }, payload)) });
        j = await r.json().catch(function () { return {}; });
      } catch (ne) { r = { ok: false, status: 0 }; j = {}; }
      if (r.ok || [400, 401, 403, 413].includes(r.status)) break;
    }
    if (!r.ok) { var e = new Error(j.error || 'failed'); e.status = r.status; throw e; }
    return j;
  }
  // The record button. opts: { hint, example, onSend(payload) } where payload is { audio } or { text }.
  function voiceBox(box, opts) {
    var id = 'v' + Math.random().toString(36).slice(2, 7), can = voiceOK();
    box.innerHTML = (can ? '<button type="button" class="qc-photo vr-mic" id="' + id + 'Go">' + ICON.mic + '<span><b>Tap to record</b><small>' + esc(opts.hint) + '</small></span></button>' : '') +
      '<div class="vr-rec" id="' + id + 'Rec" hidden role="status"><span class="vr-dot" aria-hidden="true"></span><b id="' + id + 'T">0:00</b><span class="tk-small">Listening… speak clearly</span><button type="button" class="tk-btn sm" id="' + id + 'Stop">Stop &amp; send</button></div>' +
      '<details class="vr-type"' + (can ? '' : ' open') + '><summary>' + (can ? 'Prefer to type it?' : 'Type it here') + '</summary><textarea class="tk-input" id="' + id + 'Txt" rows="2" maxlength="600" placeholder="' + esc(opts.example) + '"></textarea><button type="button" class="tk-btn sm block" id="' + id + 'Send" style="margin-top:8px">Work it out</button></details>';
    var rec = null, chunks = [], stream = null, timer = null, started = 0;
    function q(x) { return box.querySelector('#' + id + x); }
    function stopAll() { if (timer) clearInterval(timer); timer = null; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    q('Send').onclick = function () { var t = q('Txt').value.trim(); if (t.length < 3) return toast('Type what you ate or did first'); opts.onSend({ text: t }); };
    if (!can) return { stop: stopAll };
    q('Go').onclick = async function () {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { toast('Microphone blocked. Allow the microphone for this site in your phone settings, or type it instead.'); box.querySelector('.vr-type').open = true; return; }
      chunks = []; try { rec = new MediaRecorder(stream); } catch (e) { stopAll(); toast('Recording isn\'t supported here. Please type it instead.'); box.querySelector('.vr-type').open = true; return; }
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async function () {
        stopAll(); q('Rec').hidden = true; q('Go').hidden = false;
        var blob = new Blob(chunks, { type: rec.mimeType || 'audio/mp4' });
        if ((Date.now() - started) < 1200 || blob.size < 1000) return toast('That was too short. Tap record and say it again.');
        try { var w = await voiceWav(blob); opts.onSend({ audio: w.b64 }); }
        catch (e) { toast('We couldn\'t use that recording. Please try again or type it.'); box.querySelector('.vr-type').open = true; }
      };
      rec.start(); started = Date.now(); q('Go').hidden = true; q('Rec').hidden = false;
      timer = setInterval(function () { var s2 = Math.floor((Date.now() - started) / 1000); q('T').textContent = Math.floor(s2 / 60) + ':' + ('0' + s2 % 60).slice(-2); if (s2 >= VOICE_MAX && rec.state === 'recording') rec.stop(); }, 250);
    };
    q('Stop').onclick = function () { if (rec && rec.state === 'recording') rec.stop(); };
    return { stop: function () { if (rec && rec.state === 'recording') { rec.onstop = null; rec.stop(); } stopAll(); } };
  }
  function heardLine(t) { return t ? '<p class="vr-heard"><span aria-hidden="true">🎤</span> “' + esc(t) + '”</p>' : ''; }
  async function readInbody(file) {
    var st = $('bAi'); if (!st || !file) return;
    st.className = 'ai-status'; st.hidden = false; st.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> Reading the InBody sheet… this can take up to 30 seconds. You can keep typing meanwhile.';
    try {
      var data = await photoData(file, 2000, 0.85);
      var ses = await sb.auth.getSession(), tok = ses.data && ses.data.session && ses.data.session.access_token;
      var r = await fetch('/api/read-inbody', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ image: data }) });
      var j = await r.json().catch(function () { return {}; });
      if (!$('bAi')) return;
      if (r.status === 503) { st.hidden = true; return; }
      if (r.status === 429) { st.innerHTML = 'Automatic reading is busy right now. Please type the numbers below while looking at your photo.'; return; }
      if (!r.ok) throw new Error(j.error || 'failed');
      if (!j.is_inbody) { st.innerHTML = 'No InBody numbers found in this photo. That\'s fine for a progress photo; for a scan, type the numbers below.'; return; }
      var n = 0;
      Object.keys(j.values || {}).forEach(function (k) { var el = $('m_' + k); if (el) { el.value = j.values[k]; el.classList.add('ai-filled'); n++; } });
      if (j.date && $('bDate')) $('bDate').value = j.date;
      st.className = 'ai-status ok';
      st.innerHTML = n ? '✓ ' + n + ' number' + (n === 1 ? '' : 's') + ' filled in from the InBody sheet' + (j.date ? ' (scan date ' + fmtDay(j.date, { day: 'numeric', month: 'short', year: 'numeric' }) + ')' : '') + '. Please check them against the sheet, then tap Save.' : 'We couldn\'t read the numbers clearly. Please type them below, or try a sharper, straight-on photo.';
      ev('tracker_inbody_read', { fields: n });
    } catch (e) {
      if ($('bAi')) { st.className = 'ai-status'; st.innerHTML = 'Couldn\'t read the sheet automatically. Please type the numbers below.'; }
    }
  }
  function compress(file) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(function (b) { b ? ok(b) : bad(new Error('Could not read photo')); }, 'image/jpeg', 0.82); };
      img.onerror = function () { bad(new Error('Could not read photo')); }; img.src = url;
    });
  }
  async function saveBody() {
    var row = { user_id: S.target.id, date: $('bDate').value || today(), notes: $('bNote').value.trim() || null }, any = false;
    var bad = null;
    MEAS.forEach(function (m) { var x = num($('m_' + m[0]).value); if (x != null) { if (x < m[5] || x > m[6]) bad = bad || m; row[m[0]] = m[0] === 'inbody_score' || m[0] === 'visceral_fat' || m[0] === 'bmr' ? Math.round(x) : x; any = true; } });
    var file = $('bPhoto') && $('bPhoto').files[0];
    if (!any && !file) { toast('Enter at least one measurement'); return; }
    if (bad) { toast('Check ' + bad[1] + ': it looks out of range'); $('m_' + bad[0]).focus(); return; }
    $('bSaveLog').disabled = true;
    if (file) {
      try {
        var blob = await compress(file), path = S.target.id + '/' + row.date + '-' + Date.now() + '.jpg';
        var up = await sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error; row.photo_path = path;
      } catch (e) { $('bSaveLog').disabled = false; toast('Photo upload failed: ' + e.message); return; }
    }
    var r = await sb.from('body_logs').insert(row).select().single();
    if (r.error) { $('bSaveLog').disabled = false; toast('Could not save: ' + r.error.message); return; }
    S.body.push(r.data); S.body.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    ev('tracker_body_saved', { photo: !!file }); toast('Saved'); render();
  }

  function lineChart(id, labels, sets, yTitle) {
    var el = $(id); if (!el || !window.Chart) return null;
    var cols = [BR.c.acc, BR.c.line2];
    return new Chart(el, {
      type: 'line',
      data: { labels: labels, datasets: sets.map(function (s, i) { return { label: s.label, data: s.data, borderColor: cols[i], backgroundColor: cols[i], pointRadius: 3, pointHoverRadius: 5, borderWidth: 2, tension: 0.25, spanGaps: true }; }) },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: sets.length > 1, labels: { color: BR.c.legend, boxWidth: 12 } }, tooltip: { backgroundColor: BR.c.tip, borderColor: BR.c.acc, borderWidth: 1 } },
        scales: { x: { ticks: { color: BR.c.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 }, grid: { color: BR.c.grid } }, y: { title: { display: !!yTitle, text: yTitle, color: BR.c.tick }, ticks: { color: BR.c.tick }, grid: { color: BR.c.grid } } } }
    });
  }

  // ---------- HABITS (steps, water, sleep, energy, mood) ----------
  var HG_DEF = { steps: 8000, water: 8, sleep: 7 };
  // Mood scale as simple line icons (no emojis): [icon, label]
  var MOODS = [['<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9.5v.5M15 9.5v.5" stroke-width="2"/><path d="M8 16.5c1.2-2 6.8-2 8 0"/></svg>', 'Awful'], ['<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9.5v.5M15 9.5v.5" stroke-width="2"/><path d="M8.5 15.8c1.2-1 5.8-1 7 0"/></svg>', 'Low'], ['<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9.5v.5M15 9.5v.5" stroke-width="2"/><path d="M8.5 15h7"/></svg>', 'Okay'], ['<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9.5v.5M15 9.5v.5" stroke-width="2"/><path d="M8.5 14.2c1.2 1 5.8 1 7 0"/></svg>', 'Good'], ['<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9.5v.5M15 9.5v.5" stroke-width="2"/><path d="M8 13.5c1.2 2.4 6.8 2.4 8 0"/></svg>', 'Great']];
  var ENERGY = ['Very low', 'Low', 'Okay', 'High', 'Very high'];
  function hGoals() { var g = (S.target && S.target.habit_goals) || {}; return { steps: +g.steps || HG_DEF.steps, water: +g.water || HG_DEF.water, sleep: +g.sleep || HG_DEF.sleep }; }
  function hRow(d) { return (S.habits || []).filter(function (x) { return x.date === d; })[0] || null; }
  function hLogged(x) { return !!x && (x.steps != null || !!x.water || x.sleep != null || !!x.energy || !!x.mood); }
  function hHits(x, g) { if (!x) return 0; var n = 0; if ((x.steps || 0) >= g.steps) n++; if ((x.water || 0) >= g.water) n++; if ((+x.sleep || 0) >= g.sleep) n++; return n; }
  function hStreak() {
    var d = parseDay(today()); if (!hLogged(hRow(today()))) d.setDate(d.getDate() - 1);
    var n = 0; while (hLogged(hRow(iso(d)))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function hLastDays(n) { var out = [], d = parseDay(today()); for (var i = 0; i < n; i++) { out.unshift(iso(d)); d.setDate(d.getDate() - 1); } return out; }
  function hAvg(days, k) { var v = days.map(hRow).filter(function (x) { return x && x[k] != null && x[k] !== 0; }).map(function (x) { return +x[k]; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; }
  var HSAVE = {};
  function hSet(d, k, val) {
    var row = hRow(d);
    if (!row) { row = { user_id: S.target.id, date: d }; S.habits.push(row); S.habits.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }); }
    row[k] = val;
    clearTimeout(HSAVE[d]);
    var uid = S.target.id;
    HSAVE[d] = setTimeout(async function () {
      var p = { user_id: uid, date: d, updated_at: new Date().toISOString() };
      ['steps', 'water', 'sleep', 'energy', 'mood', 'note'].forEach(function (f) { p[f] = row[f] == null || row[f] === '' ? null : row[f]; });
      if ('burned_kcal' in row) p.burned_kcal = row.burned_kcal == null || row.burned_kcal === '' ? null : row.burned_kcal;
      var r = await sb.from('habit_logs').upsert(p, { onConflict: 'user_id,date' });
      if (r.error && /burned_kcal/.test(r.error.message)) toast('Calories burned can\'t be saved yet: the app\'s database needs a quick update from your coach.');
      else if (r.error) toast('Could not save: ' + r.error.message);
      else { ev('tracker_habit_saved', { field: k }); var st = document.querySelector('[data-hsaved="' + d + '"]'); if (st) { st.textContent = 'Saved'; setTimeout(function () { if (st) st.textContent = ''; }, 1500); } }
    }, 600);
  }
  function hBar(val, goal) { var p = Math.max(0, Math.min(100, Math.round((val || 0) / goal * 100))); return '<div class="hb-bar' + (p >= 100 ? ' done' : '') + '"><i style="width:' + p + '%"></i></div>'; }
  // The logging card for one day. full = show the note field too.
  function habitCard(d, full) {
    var x = hRow(d) || {}, g = hGoals(), isToday = d === today();
    var h = '<div class="hb" data-hday="' + d + '">';
    h += '<div class="hb-item"><div class="hb-top"><label for="hSteps">' + ICON.steps + 'Steps</label><span class="tk-small">Goal ' + nf(g.steps) + '</span></div><input class="tk-input" id="hSteps" inputmode="numeric" placeholder="e.g. 8500" value="' + (x.steps != null ? x.steps : '') + '" aria-describedby="hStepsHelp">' + hBar(x.steps, g.steps) + '<span class="sr" id="hStepsHelp">Copy the number from your phone\'s health app</span></div>';
    h += '<div class="hb-item"><div class="hb-top"><span id="hWaterL">' + ICON.water + 'Water</span><span class="tk-small">Goal ' + g.water + ' glasses</span></div><div class="hb-step" role="group" aria-labelledby="hWaterL"><button type="button" class="tk-icon-btn" id="hWaterMinus" aria-label="One glass less">−</button><b id="hWaterN" aria-live="polite">' + (x.water || 0) + ' <small>of ' + g.water + '</small></b><button type="button" class="tk-icon-btn" id="hWaterPlus" aria-label="One more glass">+</button></div>' + hBar(x.water, g.water) + '<span class="tk-small">1 glass = 250 ml</span></div>';
    h += '<div class="hb-item"><div class="hb-top"><label for="hSleep">' + ICON.sleep + 'Sleep ' + (isToday ? 'last night' : '') + '</label><span class="tk-small">Goal ' + g.sleep + ' h</span></div><input class="tk-input" id="hSleep" inputmode="decimal" placeholder="Hours, e.g. 7.5" value="' + (x.sleep != null ? x.sleep : '') + '">' + hBar(x.sleep, g.sleep) + '</div>';
    h += '<div class="hb-item"><span class="hb-lab" id="hEnL">' + ICON.bolt + 'Energy</span><div class="hb-scale" role="group" aria-labelledby="hEnL">' + ENERGY.map(function (t, i) { return '<button type="button" data-hen="' + (i + 1) + '" aria-pressed="' + (x.energy === i + 1) + '" aria-label="Energy ' + (i + 1) + ' of 5, ' + t + '">' + (i + 1) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="hb-item hb-wide"><span class="hb-lab" id="hMoL">' + ICON.smile + 'Mood</span><div class="hb-scale mood" role="group" aria-labelledby="hMoL">' + MOODS.map(function (m, i) { return '<button type="button" data-hmo="' + (i + 1) + '" aria-pressed="' + (x.mood === i + 1) + '" aria-label="Mood: ' + m[1] + '">' + m[0] + '<small aria-hidden="true">' + m[1] + '</small></button>'; }).join('') + '</div></div>';
    if (full) h += '<div class="tk-field"><label for="hNote">Note (optional)</label><input class="tk-input" id="hNote" maxlength="500" placeholder="e.g. late dinner, poor sleep, felt great in training" value="' + esc(x.note || '') + '"></div>';
    h += '<div class="hb-foot"><span class="tk-small" id="hHits">' + hitsText(x, g) + '</span><span class="tk-small hb-saved" data-hsaved="' + d + '" role="status"></span></div></div>';
    return h;
  }
  function hitsText(x, g) { var n = hHits(x, g); return n === 3 ? 'All 3 goals hit. Great day!' : n + ' of 3 goals hit'; }
  function wireHabitCard(root) {
    var box = root.querySelector('[data-hday]'); if (!box) return;
    var d = box.dataset.hday, g = hGoals();
    function repaint() {
      var x = hRow(d) || {}, bars = box.querySelectorAll('.hb-bar');
      [[x.steps, g.steps], [x.water, g.water], [x.sleep, g.sleep]].forEach(function (p, i) { if (bars[i]) bars[i].outerHTML = hBar(p[0], p[1]); });
      $('hWaterN').innerHTML = (x.water || 0) + ' <small>of ' + g.water + '</small>';
      $('hHits').textContent = hitsText(x, g);
      var st = $('hStreakN'); if (st) st.textContent = hStreak();
      clearTimeout(HSAVE.badge); HSAVE.badge = setTimeout(checkBadges, 1200);
    }
    $('hSteps').oninput = function () { var v = parseInt(this.value.replace(/[^\d]/g, ''), 10); if (this.value && (isNaN(v) || v > 100000)) return; hSet(d, 'steps', isNaN(v) ? null : v); repaint(); };
    $('hSleep').oninput = function () { var v = num(this.value); if (this.value && (v == null || v < 0 || v > 24)) return; hSet(d, 'sleep', v == null ? null : r1(v)); repaint(); };
    $('hWaterPlus').onclick = function () { var x = hRow(d) || {}; hSet(d, 'water', Math.min(30, (x.water || 0) + 1)); repaint(); };
    $('hWaterMinus').onclick = function () { var x = hRow(d) || {}; hSet(d, 'water', Math.max(0, (x.water || 0) - 1)); repaint(); };
    box.querySelectorAll('[data-hen]').forEach(function (b) { b.onclick = function () { var x = hRow(d) || {}, v = +b.dataset.hen; v = x.energy === v ? null : v; hSet(d, 'energy', v); box.querySelectorAll('[data-hen]').forEach(function (o) { o.setAttribute('aria-pressed', String(+o.dataset.hen === v)); }); repaint(); }; });
    box.querySelectorAll('[data-hmo]').forEach(function (b) { b.onclick = function () { var x = hRow(d) || {}, v = +b.dataset.hmo; v = x.mood === v ? null : v; hSet(d, 'mood', v); box.querySelectorAll('[data-hmo]').forEach(function (o) { o.setAttribute('aria-pressed', String(+o.dataset.hmo === v)); }); repaint(); }; });
    if ($('hNote')) $('hNote').oninput = function () { hSet(d, 'note', this.value.trim() || null); };
  }
  // ---------- WATCH DATA (Apple Watch through an iPhone Shortcut, Whoop through its official API) ----------
  var WHOOP_SCOPES = 'read:recovery read:cycles read:sleep read:profile offline';
  function hd(d, src) { return (S.health || []).filter(function (x) { return x.date === d && x.source === src; })[0] || null; }
  function agoLabel(ts) {
    if (!ts) return '';
    var m = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
    return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 24 * 60 ? Math.round(m / 60) + ' h ago' : new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  function wStat(label, val, unit, sub) {
    return '<div class="wt-stat"><span>' + label + '</span><b>' + (val == null ? '–' : val) + (val != null && unit ? ' <small>' + unit + '</small>' : '') + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>';
  }
  function watchCard() {
    var L = S.hlink || {}, d = today(), a = hd(d, 'apple'), w = hd(d, 'whoop');
    var other = viewingOther(), first = esc((S.target.name || 'Client').split(' ')[0]);
    var appleOn = !!L.apple_last_at, whoopOn = !!L.whoop_connected;
    var h = '<div class="tk-card wt-card"><div class="hb-head"><span class="tk-tag">' + (other ? first + '\'s watch' : 'Your watch') + ' · today</span>' +
      (other ? '' : '<button type="button" class="tk-btn sm plain" id="wtConnect">' + (appleOn && whoopOn ? 'Settings' : 'Connect') + '</button>') + '</div>';
    if (!appleOn && !whoopOn) {
      h += '<p class="tk-muted" style="margin-top:6px">' + (other ? first + ' hasn\'t connected an Apple Watch or Whoop yet. Ask ' + first + ' to tap Connect on the Today page.' : 'Connect your Apple Watch and Whoop once, and your steps, active calories, heart rate, recovery and sleep fill in here by themselves.') + '</p>';
      if (!other) h += '<div class="tk-grid2" style="margin-top:12px"><button type="button" class="tk-btn" id="wtApple">Connect Apple Watch</button><button type="button" class="tk-btn ghost" id="wtWhoop">Connect Whoop</button></div>';
      return h + '</div>';
    }
    var eaten = fTot(d).kcal;
    h += '<div class="wt-grid">' +
      wStat(ICON.steps + 'Steps', a && a.steps != null ? nf(a.steps) : null, '', 'Goal ' + nf(hGoals().steps)) +
      wStat(ICON.bolt + 'Active calories', a && a.active_kcal != null ? nf(a.active_kcal) : null, 'kcal', eaten ? nf(eaten) + ' kcal eaten' : '') +
      wStat(ICON.heart + 'Avg heart rate', a && a.avg_hr != null ? a.avg_hr : w && w.avg_hr != null ? w.avg_hr : null, 'bpm', w && w.resting_hr != null ? 'Resting ' + w.resting_hr + ' bpm' : '');
    if (whoopOn || w) {
      var rc = w && w.recovery != null ? w.recovery : null;
      h += wStat(ICON.bolt + 'Recovery', rc, '%', rc == null ? '' : rc >= 67 ? '<i class="wt-g">Green · ready to push</i>' : rc >= 34 ? '<i class="wt-y">Yellow · train steady</i>' : '<i class="wt-r">Red · go easy today</i>') +
        wStat(ICON.sleep + 'Sleep', w && w.sleep_hours != null ? r1(+w.sleep_hours) : null, 'h', w && w.sleep_perf != null ? w.sleep_perf + '% sleep performance' : '') +
        wStat(ICON.bolt + 'Strain', w && w.strain != null ? r1(+w.strain) : null, '', w && w.hrv != null ? 'HRV ' + Math.round(+w.hrv) + ' ms' : '');
    }
    h += '</div><p class="tk-small wt-foot">' +
      (appleOn ? 'Apple Watch synced ' + agoLabel(L.apple_last_at) : (other ? 'Apple Watch not connected' : '<button type="button" class="tk-link" id="wtApple">Connect Apple Watch</button>')) + ' · ' +
      (whoopOn ? 'Whoop synced ' + agoLabel(L.whoop_last_at) : (other ? 'Whoop not connected' : '<button type="button" class="tk-link" id="wtWhoop">Connect Whoop</button>')) + '</p>' +
      (L.whoop_error && !other ? '<p class="tk-small wt-err">' + esc(L.whoop_error) + '</p>' : '');
    return h + '</div>';
  }
  function wireWatchCard(root) {
    if ($('wtConnect')) $('wtConnect').onclick = openWatchSetup;
    if ($('wtApple')) $('wtApple').onclick = openAppleSetup;
    if ($('wtWhoop')) $('wtWhoop').onclick = connectWhoop;
  }
  function openWatchSetup() {
    var L = S.hlink || {};
    var m = modal('Connect your watch', '<p class="tk-muted">Connect once. After that, your data fills in by itself and your coach sees it too.</p>' +
      '<div class="li"><div class="grow"><b>Apple Watch</b><span class="tk-small">' + (L.apple_last_at ? 'Connected · last sync ' + agoLabel(L.apple_last_at) : 'Steps, active calories and heart rate') + '</span></div><button type="button" class="tk-btn sm" id="wsApple">' + (L.apple_last_at ? 'Set up again' : 'Connect') + '</button></div>' +
      '<div class="li"><div class="grow"><b>Whoop</b><span class="tk-small">' + (L.whoop_connected ? 'Connected · last sync ' + agoLabel(L.whoop_last_at) : 'Recovery, sleep, strain and heart rate') + '</span></div>' + (L.whoop_connected ? '<button type="button" class="tk-btn sm ghost" id="wsWhoopOff">Disconnect</button>' : '<button type="button" class="tk-btn sm" id="wsWhoop">Connect</button>') + '</div>');
    $('wsApple').onclick = function () { m.close(); openAppleSetup(); };
    if ($('wsWhoop')) $('wsWhoop').onclick = function () { m.close(); connectWhoop(); };
    if ($('wsWhoopOff')) $('wsWhoopOff').onclick = async function () {
      if (!confirmBox('Disconnect Whoop? Your past data stays in the tracker.')) return;
      var r = await sb.rpc('health_whoop', { p_action: 'disconnect' }); if (r.error) return toast(r.error.message);
      m.close(); await watchReload(); toast('Whoop disconnected');
    };
  }
  // ---------- first-open welcome: connect Apple Watch (guided, full screen) ----------
  // Shown to clients on an iPhone until their watch has synced once. "Later" hides it for 3 days.
  function maybeOnboardWatch() {
    var L = S.hlink || {}, key = 'mm_ob_watch_' + (S.me && S.me.id);
    if (!L.shortcut_url || !L.apple_token || viewingOther() || isCoach()) return;
    if (!/iPhone/.test(navigator.userAgent)) return;
    if ((S.health || []).some(function (r) { return r.source === 'apple'; })) return;
    var st = lsGet(key, null); if (st && (st.done || (st.later && Date.now() - st.later < 3 * 864e5))) return;
    if (document.querySelector('.modal') || document.querySelector('.ob')) return;
    onboardWatch();
  }
  function onboardWatch() {
    var L = S.hlink || {}, code = L.apple_token || '', key = 'mm_ob_watch_' + (S.me && S.me.id), step = 0;
    var first = ((S.me && S.me.name) || '').split(' ')[0];
    var el = document.createElement('div'); el.className = 'ob'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Connect your Apple Watch');
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    function close(later) { if (later) lsSet(key, { later: Date.now() }); el.remove(); document.body.style.overflow = ''; }
    var watchIcon = '<svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3.5"/><path d="M9 6l1-3h4l1 3M9 18l1 3h4l1-3M12 10v2l1.5 1.5"/></svg>';
    var dots = function (i) { return '<div class="ob-dots" aria-hidden="true">' + [1, 2, 3].map(function (k) { return '<i class="' + (k === i ? 'on' : k < i ? 'done' : '') + '"></i>'; }).join('') + '</div>'; };
    function paint() {
      var h = '';
      if (step === 0) h = '<div class="ob-hero"><div class="ob-ic">' + watchIcon + '</div><div class="ob-k">Welcome' + (first ? ', ' + esc(first) : '') + '</div><h2>Connect your <em>Apple Watch</em></h2><p>Your daily steps, active calories and heart rate will fill in here by themselves, and your coach will see your progress too.</p>' +
        '<ul class="ob-list"><li>' + ICON.check + 'Steps</li><li>' + ICON.check + 'Active calories</li><li>' + ICON.check + 'Average heart rate</li></ul></div>' +
        '<div class="ob-foot"><button type="button" class="tk-btn block" data-ob="next">Connect now · 2 minutes</button><button type="button" class="tk-link ob-later" data-ob="later">Later</button></div>';
      if (step === 1) h = '<div class="ob-body"><div class="ob-k">Step 1 of 3</div><h2>Install the <em>sync shortcut</em></h2><p>Your personal sync code is below. The gold button copies it and opens the shortcut.</p><ol class="ob-steps"><li>Tap the gold button <b>Copy code &amp; get the shortcut</b> at the bottom.</li><li>The shortcut opens. If Safari shows a page, tap <b>Get Shortcut</b>. Then tap <b>Set Up Shortcut</b> (or <b>Add Shortcut</b>) at the bottom of the screen.</li><li>It asks for your sync code: tap the box, choose <b>Paste</b>, then tap <b>Add Shortcut</b>.</li><li>Come back to this app and tap <b>I added it, next</b>.</li></ol>' +
        '<div class="wt-code"><code>' + esc(code) + '</code></div></div>' +
        '<div class="ob-foot"><a class="tk-btn block" id="obGet" href="' + esc(L.shortcut_url) + '" target="_blank" rel="noopener">Copy code &amp; get the shortcut</a><button type="button" class="tk-btn ghost block" data-ob="next" style="margin-top:10px">I added it, next</button>' + dots(1) + '</div>';
      if (step === 2) h = '<div class="ob-body"><div class="ob-k">Step 2 of 3</div><h2>Allow <em>heart rate</em></h2><p>Heart rate is recorded many times a day, so iPhone needs one switch turned on to send your daily average.</p><ol class="ob-steps"><li>Open iPhone <b>Settings</b>.</li><li>Tap <b>Apps</b> → <b>Shortcuts</b> → <b>Advanced</b>.</li><li>Switch on <b>Allow Sharing Large Amounts of Data</b>.</li></ol></div>' +
        '<div class="ob-foot"><button type="button" class="tk-btn block" data-ob="next">Done, next</button>' + dots(2) + '</div>';
      if (step === 3) h = '<div class="ob-body"><div class="ob-k">Step 3 of 3</div><h2>Run it <em>once</em></h2><p>Open the <b>Shortcuts</b> app and tap <b>M&amp;M Watch Sync</b>. iPhone shows the <b>Health Access</b> screen: tap <b>Turn On All</b>, then <b>Allow</b>.</p>' +
        '<div class="ob-tip"><b>Make it automatic (recommended)</b><span>Shortcuts → <b>Automation</b> → <b>+</b> → <b>App</b> → choose <b>WhatsApp</b> → <b>Is Opened</b> → <b>Run Immediately</b> → choose <b>M&amp;M Watch Sync</b>. Your watch then syncs every time you open WhatsApp.</span></div>' +
        '<div id="obMsg" class="ob-msg" role="status"></div></div>' +
        '<div class="ob-foot"><button type="button" class="tk-btn block" id="obCheck">I ran it, check now</button><button type="button" class="tk-link ob-later" data-ob="later">Finish later</button>' + dots(3) + '</div>';
      if (step === 4) h = '<div class="ob-hero"><div class="ob-ic ok">' + ICON.check + '</div><h2>You\'re <em>connected</em></h2><p>Your Apple Watch data is now in your tracker. It updates every time the shortcut runs.</p></div><div class="ob-foot"><button type="button" class="tk-btn block" data-ob="close">Go to my tracker</button></div>';
      el.innerHTML = '<div class="ob-box">' + (step > 0 && step < 4 ? '<button type="button" class="tk-icon-btn ob-back" data-ob="back" aria-label="Back">‹</button>' : '') + '<button type="button" class="tk-icon-btn ob-x" data-ob="later" aria-label="Close">' + ICON.x + '</button>' + h + '</div>';
      el.querySelectorAll('[data-ob]').forEach(function (b) { b.onclick = function () {
        var a = b.dataset.ob;
        if (a === 'next') { step++; paint(); } else if (a === 'back') { step--; paint(); } else if (a === 'later') close(true); else if (a === 'close') { lsSet(key, { done: true }); close(false); render(); }
      }; });
      if ($('obGet')) $('obGet').onclick = function () { try { navigator.clipboard.writeText(code); } catch (e) {} ev('tracker_ob_watch_get'); };
      if ($('obCheck')) $('obCheck').onclick = async function () {
        var btn = this; btn.disabled = true; $('obMsg').textContent = 'Checking…';
        await watchReload(); btn.disabled = false;
        if ((S.health || []).some(function (r) { return r.source === 'apple'; })) { lsSet(key, { done: true }); ev('tracker_ob_watch_done'); step = 4; paint(); }
        else $('obMsg').textContent = 'Nothing received yet. Run M&M Watch Sync in the Shortcuts app, tap Allow if asked, then check again.';
      };
      var f = el.querySelector('h2'); if (f) { f.setAttribute('tabindex', '-1'); f.focus(); }
    }
    paint();
  }
  function openAppleSetup() {
    var L = S.hlink || {}, code = L.apple_token || '';
    if (L.shortcut_url && code && !viewingOther()) return onboardWatch();
    if (!L.shortcut_url) { modal('Connect Apple Watch', '<p class="tk-muted">Apple Watch syncing is being set up by your coach. Check back soon: the button will work as soon as it\'s ready.</p>'); return; }
    var m = modal('Connect Apple Watch', '<p class="tk-muted">Takes 2 minutes on your iPhone, once. Do it on the iPhone paired with your Apple Watch.</p>' +
      '<ol class="wt-steps">' +
      '<li><b>Copy your sync code</b><div class="wt-code"><code id="wsCode">' + esc(code) + '</code><button type="button" class="tk-btn sm" id="wsCopy">Copy</button></div><span class="tk-small">It\'s personal: it sends your data to your own tracker.</span></li>' +
      '<li><b>Install the shortcut</b><a class="tk-btn block" href="' + esc(L.shortcut_url) + '" target="_blank" rel="noopener" style="margin-top:8px">Get the M&amp;M Watch Sync shortcut</a><span class="tk-small">Tap <b>Add Shortcut</b>. When it asks for your sync code, paste it. Allow access to Health when asked (steps, active energy, heart rate).</span></li>' +
      '<li><b>Allow heart rate</b><span class="tk-small">Open iPhone <b>Settings</b> → <b>Apps</b> → <b>Shortcuts</b> → <b>Advanced</b> → switch on <b>Allow Sharing Large Amounts of Data</b>. Heart rate is recorded many times a day, so iPhone needs this to send your daily average.</span></li>' +
      '<li><b>Make it run by itself</b><span class="tk-small">Open the <b>Shortcuts</b> app → <b>Automation</b> → <b>+</b> → <b>App</b> → choose <b>WhatsApp</b> → tick <b>Is Opened</b> → <b>Run Immediately</b> → <b>Next</b> → choose <b>M&amp;M Watch Sync</b>. Your data then syncs every time you open WhatsApp.</span></li>' +
      '<li><b>Test it</b><span class="tk-small">Run the shortcut once in the Shortcuts app. Your steps appear here within seconds.</span></li></ol>' +
      '<button type="button" class="tk-btn ghost block" id="wsCheck" style="margin-top:12px">I ran it, check now</button>');
    $('wsCopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () { toast('Sync code copied'); }, function () { prompt('Copy your sync code', code); }); };
    $('wsCheck').onclick = async function () { await watchReload(); var a = hd(today(), 'apple'); if (a) { m.close(); toast('Apple Watch connected'); } else toast('Nothing received yet. Run the shortcut on your iPhone, then check again.'); };
  }
  async function connectWhoop() {
    var L = S.hlink || {};
    if (!L.whoop_ready) { modal('Connect Whoop', '<p class="tk-muted">Whoop syncing is being set up by your coach. Check back soon: the button will work as soon as it\'s ready.</p>'); return; }
    var r = await sb.rpc('health_whoop', { p_action: 'start' }); if (r.error || !r.data || !r.data.client_id) return toast('Could not start Whoop sign-in. Try again.');
    ev('tracker_whoop_connect');
    location.href = 'https://api.prod.whoop.com/oauth/oauth2/auth?' + new URLSearchParams({ client_id: r.data.client_id, redirect_uri: location.origin + '/api/whoop/callback', response_type: 'code', scope: WHOOP_SCOPES, state: r.data.state }).toString();
  }
  async function watchReload() {
    var id = S.target.id;
    var q = await Promise.all([
      sb.from('health_daily').select('*').eq('user_id', id).gte('date', iso(new Date(Date.now() - 35 * 864e5))).limit(200),
      sb.rpc('health_my_link', viewingOther() ? { p_user: id } : {}),
      sb.from('habit_logs').select('*').eq('user_id', id).order('date', { ascending: true }).limit(400)
    ]);
    if (id !== S.target.id) return;
    S.health = q[0].data || S.health; S.hlink = q[1].data || S.hlink; if (q[2].data) S.habits = q[2].data;
    if (S.tab === 'today' && !(S.draft && !S.overview) && !document.querySelector('.modal')) {
      var c = document.querySelector('.wt-card'); if (c) { c.outerHTML = watchCard(); wireWatchCard(document); }
    }
  }
  // fresh Whoop data when the page opens (the server skips it if it synced in the last hour)
  async function watchRefresh(id) {
    if (!S.hlink || !S.hlink.whoop_connected) return;
    try {
      var ss = await sb.auth.getSession(), jwt = ss && ss.data && ss.data.session && ss.data.session.access_token; if (!jwt) return;
      var r = await fetch('/api/health?action=sync', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt }, body: JSON.stringify({ user_id: id }) });
      var j = await r.json().catch(function () { return {}; });
      if (j.synced && j.synced.length && id === S.target.id) await watchReload();
    } catch (e) {}
  }
  function todayHabitsCard() {
    var who = viewingOther() ? esc((S.target.name || 'Client').split(' ')[0]) + '\'s' : 'Today\'s';
    return '<div class="tk-card hb-card"><div class="hb-head"><div><span class="tk-tag">' + who + ' habits</span><b class="hb-streak"><span id="hStreakN">' + hStreak() + '</span>-day streak</b></div><button type="button" class="tk-btn sm plain" id="goHabits">Trends</button></div>' + habitCard(today(), false) + '</div>';
  }
  function barChart(id, labels, data, goal, label, color) {
    var el = $(id); if (!el || !window.Chart) return null;
    var sets = [{ type: 'bar', label: label, data: data, backgroundColor: data.map(function (v) { return v != null && goal && v >= goal ? BR.c.acc : color || BR.c.bar; }), borderRadius: 4, maxBarThickness: 18 }];
    if (goal) sets.push({ type: 'line', label: 'Goal', data: labels.map(function () { return goal; }), borderColor: 'rgba(242,237,227,.5)', borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0 });
    return new Chart(el, {
      type: 'bar',
      data: { labels: labels, datasets: sets },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: BR.c.tip, borderColor: BR.c.acc, borderWidth: 1 } },
        scales: { x: { ticks: { color: BR.c.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 }, grid: { display: false } }, y: { beginAtZero: true, ticks: { color: BR.c.tick }, grid: { color: BR.c.grid } } } }
    });
  }
  function renderHabits() {
    var v = $('view'), g = hGoals();
    if (!S.hDay || S.hDay > today()) S.hDay = today();
    var week = hLastDays(7), month = hLastDays(30);
    var h = '<button type="button" class="tk-link hb-back" id="hBack">← Today</button><h1 class="tk-h1">Daily <em>habits</em></h1><p class="tk-sub">Small daily habits drive your results as much as your training. Log them in under a minute: steps from your phone\'s health app, glasses of water, hours of sleep, and how you feel.</p>';
    var a7 = { steps: hAvg(week, 'steps'), water: hAvg(week, 'water'), sleep: hAvg(week, 'sleep') };
    h += '<div class="tk-grid2" style="margin-top:14px"><div class="tk-stat"><b>' + hStreak() + '</b><span>Day streak</span></div><div class="tk-stat"><b>' + (a7.steps != null ? nf(Math.round(a7.steps)) : '–') + '</b><span>Avg steps · 7 days</span></div><div class="tk-stat"><b>' + (a7.sleep != null ? r1(a7.sleep) + ' h' : '–') + '</b><span>Avg sleep · 7 days</span></div><div class="tk-stat"><b>' + (a7.water != null ? r1(a7.water) : '–') + '</b><span>Avg glasses · 7 days</span></div></div>';
    h += '<div class="tk-card"><h2 class="tk-h2" style="margin-top:0">Log a day</h2><div class="chips hb-days" role="group" aria-label="Choose a day">' + week.slice().reverse().map(function (d) { var lg = hLogged(hRow(d)); return '<button type="button" data-hd="' + d + '" aria-pressed="' + (d === S.hDay) + '">' + (d === today() ? 'Today' : fmtDay(d, { weekday: 'short', day: 'numeric' })) + (lg ? ' <span class="hb-dot" aria-label="logged">•</span>' : '') + '</button>'; }).join('') + '</div>' + habitCard(S.hDay, true) + '</div>';
    var withData = month.filter(function (d) { return hLogged(hRow(d)); });
    var lab = month.map(function (d) { return fmtDay(d, { day: 'numeric', month: 'short' }); });
    if (withData.length > 1) {
      h += '<div class="tk-card"><span class="tk-tag">Steps · last 30 days</span><div class="chart-box"><canvas id="hcSteps" role="img" aria-label="Daily steps for the last 30 days with your goal line"></canvas></div><p class="tk-small">Gold bars hit your goal of ' + nf(g.steps) + ' steps.</p></div>';
      h += '<div class="tk-card"><span class="tk-tag">Sleep · last 30 days</span><div class="chart-box"><canvas id="hcSleep" role="img" aria-label="Hours of sleep for the last 30 days with your goal line"></canvas></div></div>';
      h += '<div class="tk-card"><span class="tk-tag">Water · last 30 days</span><div class="chart-box"><canvas id="hcWater" role="img" aria-label="Glasses of water for the last 30 days with your goal line"></canvas></div></div>';
      var fl = hLastDays(14);
      h += '<div class="tk-card"><span class="tk-tag">Mood &amp; energy · last 14 days</span><div class="hb-moodrow">' + fl.map(function (d) { var x = hRow(d) || {}; return '<div class="hb-mday"><span class="hb-memo" aria-label="' + (x.mood ? 'Mood ' + MOODS[x.mood - 1][1] : 'No mood logged') + '">' + (x.mood ? MOODS[x.mood - 1][0] : '·') + '</span><span class="hb-en' + (x.energy ? '' : ' none') + '" style="--e:' + ((x.energy || 0) * 20) + '%" aria-label="' + (x.energy ? 'Energy ' + x.energy + ' of 5' : 'No energy logged') + '"></span><small>' + fmtDay(d, { day: 'numeric' }) + '</small></div>'; }).join('') + '</div><p class="tk-small">Face = mood, bar = energy. Look for patterns with your sleep and training days.</p></div>';
    } else h += '<div class="tk-empty">Log a couple of days and your 30-day charts will appear here.</div>';
    h += reminderCard() + badgeWall();
    var notes = (S.habits || []).filter(function (x) { return x.note; }).slice(-10).reverse();
    if (notes.length) h += '<div class="tk-card"><span class="tk-tag">Recent notes</span>' + notes.map(function (x) { return '<div class="li"><div class="grow"><b>' + fmtDay(x.date) + '</b><span class="tk-small">' + esc(x.note) + '</span></div></div>'; }).join('') + '</div>';
    h += '<div class="tk-card"><h2 class="tk-h2" style="margin-top:0">' + (viewingOther() ? esc((S.target.name || 'Client').split(' ')[0]) + '\'s daily goals' : 'Your daily goals') + '</h2><p class="tk-small">' + (viewingOther() ? 'Set targets that suit this client.' : 'Your coach may adjust these for you.') + '</p><div class="tk-grid3"><div class="tk-field"><label for="hgSteps">Steps</label><input class="tk-input" id="hgSteps" inputmode="numeric" value="' + g.steps + '"></div><div class="tk-field"><label for="hgWater">Glasses</label><input class="tk-input" id="hgWater" inputmode="numeric" value="' + g.water + '"></div><div class="tk-field"><label for="hgSleep">Sleep h</label><input class="tk-input" id="hgSleep" inputmode="decimal" value="' + g.sleep + '"></div></div><button type="button" class="tk-btn ghost block" id="hgSave" style="margin-top:12px">Save goals</button></div>';
    v.innerHTML = h;
    wireHabitCard(v); wireReminder();
    $('hBack').onclick = function () { go('today'); };
    v.querySelectorAll('[data-hd]').forEach(function (b) { b.onclick = function () { S.hDay = b.dataset.hd; render(); }; });
    if (withData.length > 1 && window.Chart) {
      S.chart.hs = barChart('hcSteps', lab, month.map(function (d) { var x = hRow(d); return x && x.steps != null ? x.steps : null; }), g.steps, 'Steps');
      S.chart.hz = barChart('hcSleep', lab, month.map(function (d) { var x = hRow(d); return x && x.sleep != null ? +x.sleep : null; }), g.sleep, 'Sleep (h)', 'rgba(143,183,232,.55)');
      S.chart.hw = barChart('hcWater', lab, month.map(function (d) { var x = hRow(d); return x && x.water ? x.water : null; }), g.water, 'Glasses', 'rgba(143,183,232,.55)');
    }
    $('hgSave').onclick = async function () {
      var ng = { steps: parseInt($('hgSteps').value, 10), water: parseInt($('hgWater').value, 10), sleep: num($('hgSleep').value) };
      if (!(ng.steps >= 1000 && ng.steps <= 50000)) return toast('Steps goal should be between 1,000 and 50,000');
      if (!(ng.water >= 1 && ng.water <= 20)) return toast('Water goal should be between 1 and 20 glasses');
      if (!(ng.sleep >= 4 && ng.sleep <= 12)) return toast('Sleep goal should be between 4 and 12 hours');
      ng.sleep = r1(ng.sleep); this.disabled = true;
      var r = await sb.from('profiles').update({ habit_goals: ng }).eq('id', S.target.id);
      if (r.error) { this.disabled = false; return toast('Could not save: ' + r.error.message); }
      S.target.habit_goals = ng; if (S.target.id === S.me.id) S.me.habit_goals = ng;
      toast('Goals saved'); render();
    };
  }

  // ---------- HABIT BADGES ----------
  // [id, emoji, name, how to earn]
  var BADGES = [
    ['streak3', '🔥', '3-day streak', 'Log your habits 3 days in a row'],
    ['streak7', '🔥', '7-day streak', 'Log your habits 7 days in a row'],
    ['streak30', '🏆', '30-day streak', 'Log your habits 30 days in a row'],
    ['streak100', '👑', '100-day streak', 'Log your habits 100 days in a row'],
    ['perfect1', '⭐', 'Perfect day', 'Hit all 3 goals in one day'],
    ['perfect7', '🌟', 'Perfect week', 'Hit all 3 goals 7 days in a row'],
    ['steps10k', '👟', '10K day', 'Walk 10,000 steps in a day'],
    ['steps10k10', '🚶', '10K club', 'Walk 10,000+ steps on 10 days'],
    ['sleep7', '😴', 'Well rested', 'Hit your sleep goal 7 nights in a row'],
    ['water7', '💧', 'Hydrated', 'Hit your water goal 7 days in a row'],
    ['logs50', '📈', '50 days logged', 'Log your habits on 50 different days']
  ];
  // Returns { id: date earned } from the habit history, in date order.
  function badgeDates() {
    var g = hGoals(), rows = (S.habits || []).filter(hLogged), out = {};
    var run = { log: 0, perf: 0, sleep: 0, water: 0 }, cnt = { log: 0, k10: 0 }, prev = null;
    function hit(id, d) { if (!out[id]) out[id] = d; }
    rows.forEach(function (x) {
      var cont = prev && Math.round((parseDay(x.date) - parseDay(prev)) / 864e5) === 1;
      if (!cont) run = { log: 0, perf: 0, sleep: 0, water: 0 };
      run.log++; cnt.log++;
      run.perf = hHits(x, g) === 3 ? run.perf + 1 : 0;
      run.sleep = (+x.sleep || 0) >= g.sleep ? run.sleep + 1 : 0;
      run.water = (x.water || 0) >= g.water ? run.water + 1 : 0;
      if ((x.steps || 0) >= 10000) { cnt.k10++; hit('steps10k', x.date); }
      if (run.log >= 3) hit('streak3', x.date); if (run.log >= 7) hit('streak7', x.date); if (run.log >= 30) hit('streak30', x.date); if (run.log >= 100) hit('streak100', x.date);
      if (run.perf >= 1) hit('perfect1', x.date); if (run.perf >= 7) hit('perfect7', x.date);
      if (cnt.k10 >= 10) hit('steps10k10', x.date);
      if (run.sleep >= 7) hit('sleep7', x.date); if (run.water >= 7) hit('water7', x.date);
      if (cnt.log >= 50) hit('logs50', x.date);
      prev = x.date;
    });
    return out;
  }
  function badgeWall() {
    var got = badgeDates(), n = Object.keys(got).length;
    var h = '<div class="tk-card"><div class="hb-head"><span class="tk-tag">Badges</span><span class="tk-small">' + n + ' of ' + BADGES.length + ' earned</span></div><ul class="bd-grid">';
    BADGES.forEach(function (b) {
      var d = got[b[0]];
      h += '<li class="bd' + (d ? ' on' : '') + '"><span class="bd-ic" aria-hidden="true">' + b[1] + '</span><b>' + b[2] + '</b><small>' + (d ? 'Earned ' + fmtDay(d, { day: 'numeric', month: 'short' }) : esc(b[3])) + '</small>' + (d ? '' : '<span class="sr">Not earned yet</span>') + '</li>';
    });
    return h + '</ul></div>';
  }
  // Celebrate badges earned since last time (own account only, never when a coach is viewing a client).
  function checkBadges() {
    if (viewingOther() || !S.me) return;
    var key = 'mm_badges_' + S.me.id, seen = lsGet(key, null), got = badgeDates();
    if (!seen) { lsSet(key, Object.keys(got)); return; }
    var fresh = BADGES.filter(function (b) { return got[b[0]] && seen.indexOf(b[0]) < 0; });
    if (!fresh.length) return;
    lsSet(key, seen.concat(fresh.map(function (b) { return b[0]; })));
    ev('tracker_badge', { badge: fresh[0][0] });
    if (document.querySelector('.modal')) return;
    var b = fresh[fresh.length - 1];
    var m = modal('New badge!', '<div class="bd-pop"><div class="bd-burst" aria-hidden="true">' + new Array(14).join('<i></i>') + '</div><span class="bd-big" aria-hidden="true">' + b[1] + '</span><h3>' + b[2] + '</h3><p class="tk-muted">' + esc(b[3]) + '. Keep it going!</p>' + (fresh.length > 1 ? '<p class="tk-small">Plus ' + (fresh.length - 1) + ' more. See them all in Habits.</p>' : '') + '<button type="button" class="tk-btn block" id="bdOk">Nice!</button></div>');
    $('bdOk').onclick = function () { m.close(); };
  }

  // ---------- HABIT REMINDER (daily push) ----------
  function reminderCard() {
    if (viewingOther()) return '';
    var r = S.me.habit_reminder || {}, on = !!r.on, hr = +r.hour || 20;
    var opts = [17, 18, 19, 20, 21, 22].map(function (x) { return '<option value="' + x + '"' + (x === hr ? ' selected' : '') + '>' + (x - 12) + ':00 pm</option>'; }).join('');
    var h = '<div class="tk-card' + (on ? '' : ' gold') + '" id="remCard"><h2 class="tk-h2" style="margin-top:0">Daily reminder</h2>';
    if (!pushSupported()) {
      h += isIOS() && !isStandalone()
        ? '<p class="tk-muted">To get a reminder on your iPhone: open this page in Safari, tap <b>Share</b> → <b>Add to Home Screen</b>, then open the tracker from your home screen and turn the reminder on here.</p>'
        : '<p class="tk-muted">This browser can\'t show reminders. Try Chrome or Safari on your phone.</p>';
      return h + '</div>';
    }
    h += '<p class="tk-muted" style="margin-top:4px">' + (on ? 'On. If you haven\'t hit your goals by then, we\'ll send you a nudge on this phone.' : 'Get one gentle nudge a day if you haven\'t logged or hit your goals yet.') + '</p>';
    h += '<div class="tk-field"><label for="remHour">Remind me at</label><select class="tk-select" id="remHour">' + opts + '</select></div>';
    h += '<button type="button" class="tk-btn ' + (on ? 'plain' : '') + ' block" id="remBtn" style="margin-top:12px">' + (on ? 'Turn off reminder' : 'Turn on reminder') + '</button></div>';
    return h;
  }
  function wireReminder() {
    if (!$('remBtn')) return;
    async function save(r) {
      var x = await sb.from('profiles').update({ habit_reminder: r }).eq('id', S.me.id);
      if (x.error) { toast('Could not save: ' + x.error.message); return false; }
      S.me.habit_reminder = r; if (S.target.id === S.me.id) S.target.habit_reminder = r; return true;
    }
    $('remHour').onchange = async function () { var r = S.me.habit_reminder || {}; if (await save({ on: !!r.on, hour: +this.value })) toast('Reminder time saved'); };
    $('remBtn').onclick = async function () {
      var r = S.me.habit_reminder || {}, hr = +$('remHour').value; this.disabled = true;
      if (r.on) { if (await save({ on: false, hour: hr })) toast('Reminder turned off'); render(); return; }
      var ok = await enablePush().catch(function (e) { toast('Could not turn on: ' + (e && e.message || e)); return false; });
      if (ok && await save({ on: true, hour: hr })) { ev('tracker_reminder_on', { hour: hr }); toast('Reminder on. See you at ' + (hr - 12) + ' pm!'); }
      render();
    };
  }

  // Coach hub: clients whose habits slipped this week (vs the week before), so the coach can check in.
  function habitNudges(P, H) {
    var t0 = parseDay(today()), out = [];
    function dAgo(s) { return Math.round((t0 - parseDay(s)) / 864e5); }
    function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
    P.forEach(function (p) {
      var rows = H.filter(function (x) { return x.user_id === p.id; }); if (!rows.length) return;
      var wk = rows.filter(function (x) { return dAgo(x.date) < 7; }), pw = rows.filter(function (x) { return dAgo(x.date) >= 7; });
      var pick = function (a, k) { return a.filter(function (x) { return x[k] != null && +x[k] > 0; }).map(function (x) { return +x[k]; }); };
      var s1 = avg(pick(wk, 'steps')), s0 = avg(pick(pw, 'steps')), z1 = avg(pick(wk, 'sleep')), z0 = avg(pick(pw, 'sleep'));
      var last = rows.map(function (x) { return x.date; }).sort().pop(), gap = dAgo(last), why = [], score = 0;
      if (gap >= 3) { why.push('No habits logged for ' + gap + ' days'); score += gap; }
      if (s1 != null && s0 != null && s1 < s0 * 0.8) { why.push('Steps down ' + Math.round((1 - s1 / s0) * 100) + '% (' + nf(s1) + ' a day vs ' + nf(s0) + ')'); score += 3; }
      if (z1 != null && (z1 < 6 || (z0 != null && z1 < z0 - 1))) { why.push('Sleeping ' + r1(z1) + ' h a night' + (z0 != null ? ' (was ' + r1(z0) + ' h)' : '')); score += 2; }
      var lowMood = pick(wk, 'mood').filter(function (m) { return m <= 2; }).length;
      if (lowMood >= 3) { why.push('Low mood on ' + lowMood + ' days this week'); score += 2; }
      if (why.length) out.push({ id: p.id, name: p.name || p.email, why: why, score: score });
    });
    return out.sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
  }
  // ---------- DAILY CALORIE TARGET (from the latest body scan + tracked activity) ----------
  var GOALS = [['lose', 'Lose fat'], ['maintain', 'Maintain'], ['gain', 'Build muscle']];
  function nutPlan() {
    var B = S.body, w = null, scan = null;
    for (var i = B.length - 1; i >= 0; i--) { if (!w && B[i].weight != null) w = B[i]; if (!scan && (B[i].bmr != null || B[i].fat_mass != null || B[i].body_fat != null)) scan = B[i]; if (w && scan) break; }
    var n = (S.target && S.target.nutrition) || {}, goal = n.goal || 'maintain';
    if (!w) return { missing: 'weight', goal: goal, n: n };
    var kg = +w.weight, lbm = null;
    if (scan && scan.fat_mass != null) lbm = (scan.weight != null ? +scan.weight : kg) - +scan.fat_mass;
    else if (scan && scan.body_fat != null) lbm = (scan.weight != null ? +scan.weight : kg) * (1 - +scan.body_fat / 100);
    var bmr = scan && scan.bmr != null ? +scan.bmr : lbm ? 370 + 21.6 * lbm : null, bmrFrom = scan && scan.bmr != null ? 'scan' : 'calc';
    if (!bmr) return { missing: 'scan', goal: goal, n: n };
    // Activity from the tracker: average steps over 14 days + workouts per week over 4 weeks.
    var days = hLastDays(14), st = days.map(hRow).filter(function (x) { return x && x.steps; }).map(function (x) { return x.steps; });
    var steps = st.length >= 3 ? st.reduce(function (a, b) { return a + b; }, 0) / st.length : null;
    var since = iso(new Date(Date.now() - 28 * 864e5)), wpw = S.workouts.filter(function (x) { return x.date >= since; }).length / 4;
    var stepB = steps == null ? 0.1 : steps < 5000 ? 0 : steps < 7500 ? 0.1 : steps < 10000 ? 0.175 : 0.25;
    var factor = 1.2 + stepB + Math.min(0.25, wpw * 0.05), tdee = bmr * factor;
    var kcal = goal === 'lose' ? Math.max(bmr, tdee - Math.min(750, tdee * 0.2)) : goal === 'gain' ? tdee + Math.min(400, tdee * 0.1) : tdee;
    kcal = Math.round(kcal / 10) * 10;
    var protein = Math.round((lbm ? 2.2 * lbm : 1.8 * kg) / 5) * 5;
    var coach = n.kcal ? true : false;
    if (n.kcal) kcal = +n.kcal; if (n.protein) protein = +n.protein;
    var fat = Math.round(kcal * 0.27 / 9 / 5) * 5, carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
    return { goal: goal, n: n, kcal: kcal, protein: protein, fat: fat, carbs: carbs, bmr: Math.round(bmr), bmrFrom: bmrFrom, tdee: Math.round(tdee / 10) * 10, factor: factor, steps: steps, wpw: wpw, scanDate: (scan || w).date, coach: coach, lbm: lbm };
  }
  function nutLine() {
    var p = nutPlan(); if (p.missing) return '';
    return '<div class="tk-card nut-mini"><span class="tk-tag">Daily target</span><div class="li"><div class="grow"><b>' + nf(p.kcal) + ' kcal · ' + p.protein + ' g protein</b><span class="tk-small">' + (p.coach ? 'Set by your coach' : GOALS.filter(function (g) { return g[0] === p.goal; })[0][1] + ' · from your scan on ' + fmtDay(p.scanDate, { day: 'numeric', month: 'short' })) + '</span></div><button type="button" class="tk-btn sm plain" id="goNut">Details</button></div></div>';
  }
  function nutCard() {
    var p = nutPlan(), coachView = isCoach(), who = viewingOther() ? esc((S.target.name || 'Client').split(' ')[0]) + '\'s' : 'Your';
    var h = '<div class="tk-card gold nut" id="nutCard"><span class="tk-tag">Nutrition</span><h2 class="tk-h2" style="margin:4px 0 6px">' + who + ' daily calories</h2>';
    h += '<div class="chips" role="group" aria-label="Goal">' + GOALS.map(function (g) { return '<button type="button" data-ngoal="' + g[0] + '" aria-pressed="' + (p.goal === g[0]) + '">' + g[1] + '</button>'; }).join('') + '</div>';
    if (p.missing === 'weight') return h + '<p class="tk-muted">Log your weight below to get your daily calorie target.</p></div>';
    if (p.missing === 'scan') return h + '<p class="tk-muted">Log a body composition scan (InBody or similar) with your BMR or body fat, and we\'ll work out your daily calories from it.</p></div>';
    h += '<div class="nut-big"><b>' + nf(p.kcal) + '</b><span>kcal a day</span></div>';
    h += '<div class="nut-macros"><div><b>' + p.protein + ' g</b><span>Protein</span></div><div><b>' + p.carbs + ' g</b><span>Carbs</span></div><div><b>' + p.fat + ' g</b><span>Fat</span></div></div>';
    if (p.coach) h += '<p class="tk-small nut-set">✓ Set by your coach</p>';
    h += '<details class="nut-how"><summary class="tk-link">How we worked this out</summary><ul class="tk-small">' +
      '<li>Resting burn (BMR): <b>' + nf(p.bmr) + ' kcal</b> ' + (p.bmrFrom === 'scan' ? 'from your scan' : 'calculated from your lean mass') + ' on ' + fmtDay(p.scanDate, { day: 'numeric', month: 'short' }) + '.</li>' +
      '<li>Activity: ' + (p.steps != null ? nf(p.steps) + ' steps a day' : 'steps not logged yet, so we assume light activity') + ' and ' + r1(p.wpw) + ' workouts a week, so you burn about <b>' + nf(p.tdee) + ' kcal</b> a day.</li>' +
      '<li>Goal: ' + (p.goal === 'lose' ? 'a moderate deficit (up to 20%, never below your BMR) to lose fat while keeping muscle.' : p.goal === 'gain' ? 'a small surplus (about 10%) to build muscle with minimal fat.' : 'eat around what you burn to keep your weight steady.') + '</li>' +
      '<li>Protein: ' + (p.lbm ? '2.2 g per kg of lean mass (' + r1(p.lbm) + ' kg)' : '1.8 g per kg of body weight') + ', to protect and build muscle.</li>' +
      '<li>It updates by itself with every new scan and as your steps and training change.</li></ul></details>';
    h += '<p class="tk-small" style="margin-top:8px">Check what your meals cost with our <a href="/dubai-food-calories.html" target="_blank" rel="noopener">Dubai food calories</a> guide. This is general guidance, not medical advice' + (viewingOther() ? '' : '; if you have a medical condition, check with your doctor') + '.</p>';
    if (coachView) {
      h += '<details class="nut-ovr"' + (p.coach ? ' open' : '') + '><summary class="tk-link">Coach: set a custom target</summary><div class="tk-grid2"><div class="tk-field"><label for="nK">Calories</label><input class="tk-input" id="nK" inputmode="numeric" placeholder="' + p.kcal + '" value="' + (p.n.kcal || '') + '"></div><div class="tk-field"><label for="nP">Protein g</label><input class="tk-input" id="nP" inputmode="numeric" placeholder="' + p.protein + '" value="' + (p.n.protein || '') + '"></div></div><div class="tk-grid2" style="margin-top:10px"><button type="button" class="tk-btn sm" id="nSave">Save target</button>' + (p.coach ? '<button type="button" class="tk-btn sm plain" id="nClear">Use automatic</button>' : '') + '</div></details>';
    }
    return h + '</div>';
  }
  function wireNut(root) {
    async function save(n) {
      var r = await sb.from('profiles').update({ nutrition: n }).eq('id', S.target.id);
      if (r.error) { toast('Could not save: ' + r.error.message); return false; }
      S.target.nutrition = n; if (S.target.id === S.me.id) S.me.nutrition = n; return true;
    }
    root.querySelectorAll('[data-ngoal]').forEach(function (b) { b.onclick = async function () { var n = Object.assign({}, S.target.nutrition || {}, { goal: b.dataset.ngoal }); if (await save(n)) { ev('tracker_nut_goal', { goal: n.goal }); render(); } }; });
    if ($('nSave')) $('nSave').onclick = async function () {
      var k = parseInt($('nK').value, 10), pr = parseInt($('nP').value, 10);
      if (!(k >= 1000 && k <= 6000)) return toast('Calories should be between 1,000 and 6,000');
      if ($('nP').value && !(pr >= 40 && pr <= 400)) return toast('Protein should be between 40 and 400 g');
      var n = Object.assign({}, S.target.nutrition || {}, { kcal: k, protein: pr || null, set_by: S.me.id });
      if (await save(n)) { toast('Target saved'); render(); }
    };
    if ($('nClear')) $('nClear').onclick = async function () { var n = Object.assign({}, S.target.nutrition || {}); delete n.kcal; delete n.protein; delete n.set_by; if (await save(n)) { toast('Back to automatic'); render(); } };
  }

  // ---------- FOOD LOG (search the food list, photo AI estimate, or custom) ----------
  // Protein shakes are counted in scoops (1 scoop whey, 30 g) plus what they're mixed with, not weighed.
  var SCOOP = { k: 120, p: 24, c: 3, f: 2 }, MILK = { low: { k: 0.46, p: 0.034, c: 0.049, f: 0.015, nm: 'low-fat milk' }, full: { k: 0.625, p: 0.033, c: 0.05, f: 0.033, nm: 'full-fat milk' } };
  var FOODS = (window.MM_FOODS || []).map(function (r) { return { name: r[0], ar: r[1], portion: r[2], g: r[3], unit: r[4], kcal: r[5], p: r[6], c: r[7], f: r[8], kw: r[9] || '' }; });
  var MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snacks']];
  function mealNow() { var h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 18 ? 'snack' : 'dinner'; }
  function fDay(d) { return (S.food || []).filter(function (x) { return x.date === d; }); }
  // ---------- CALORIES IN vs OUT ----------
  // Burned = resting burn (body scan BMR) + movement. Movement = workouts logged in the app + steps,
  // or the Apple Watch's active calories when they're higher (the watch already includes workouts it recorded).
  // Whoop's total calories (resting + activity) are used as the whole day when there is no Apple data.
  function burnOn(d) {
    var plan = nutPlan(), kg = weightOn(d), rest = plan.bmr || (kg ? Math.round(kg * 22) : null), restFrom = plan.bmr ? (plan.bmrFrom === 'scan' ? 'scan' : 'calc') : 'weight';
    var wk = 0, wn = 0; (S.workouts || []).forEach(function (w) { if (w.date === d) { var k = kcalOf(w); if (k) { wk += k; wn++; } } });
    var a = hd(d, 'apple'), wh = hd(d, 'whoop'), hab = hRow(d);
    var steps = a && a.steps != null ? a.steps : hab && hab.steps != null ? hab.steps : null;
    var stepK = steps && kg ? Math.round(steps * 0.0005 * kg) : 0;
    // no steps that day: allow for everyday movement (standing, walking around, digesting food) like a normal low-activity day
    var daily = steps == null && rest ? Math.round(rest * 0.15) : 0;
    var app = wk + stepK + daily, out = { rest: rest, restFrom: restFrom, workouts: wk, wn: wn, steps: steps, stepK: stepK, daily: daily, watch: null, src: 'app' };
    var man = hab && hab.burned_kcal != null ? +hab.burned_kcal : null; out.manual = man;
    // a number the client entered covers the whole day, so the everyday-movement guess is dropped
    if (man != null) { out.daily = 0; app = wk + stepK; }
    if (man != null && man >= app && !(a && a.active_kcal != null && a.active_kcal >= man)) { out.watch = man; out.move = man; out.src = 'manual'; }
    else if (a && a.active_kcal != null && a.active_kcal > app) { out.watch = a.active_kcal; out.move = a.active_kcal; out.src = 'apple'; }
    else out.move = app;
    if (!a && man == null && wh && wh.total_kcal) { out.total = wh.total_kcal; out.src = 'whoop'; out.move = Math.max(0, wh.total_kcal - (rest || 0)); return out; }
    out.total = rest != null ? rest + out.move : null;
    return out;
  }
  function balanceCard() {
    var d = today(), b = burnOn(d), eat = Math.round(fTot(d).kcal), other = viewingOther(), fn = esc((S.target.name || 'Client').split(' ')[0]);
    var goal = ((S.target && S.target.nutrition) || {}).goal || 'maintain';
    var h = '<div class="tk-card bal-card"><div class="hb-head"><span class="tk-tag">' + (other ? fn + '\'s calories in vs out' : 'Calories in vs out') + ' · today</span><button type="button" class="tk-link" id="balHow">How it works</button></div>';
    if (b.total == null) return h + '<p class="tk-muted" style="margin-top:6px">' + (other ? 'Add ' + fn + '\'s weight or InBody scan in the Body tab to see calories burned.' : 'Add your weight or body scan in the Body tab to see the calories you burn each day.') + '</p></div>';
    var mx = Math.max(b.total, eat, 1), bal = b.total - eat, nAct = burnItems(d, b).length - 1, nFood = (S.food || []).filter(function (x) { return x.date === d; }).length;
    h += '<button type="button" class="bal-row bal-tap" id="balBurn" aria-label="Burned ' + nf(b.total) + ' kcal. See what is included"><span class="bal-top"><span>' + ICON.bolt + 'Burned</span><b>' + nf(b.total) + ' <small>kcal</small><i aria-hidden="true">›</i></b></span><span class="bal-bar burn"><i style="width:' + Math.round(b.total / mx * 100) + '%"></i></span><span class="bal-parts">Resting ' + nf(b.rest || 0) + ' + activity ' + nf(Math.max(0, b.total - (b.rest || 0))) + (nAct > 0 ? ' · ' + nAct + (nAct === 1 ? ' item' : ' items') : '') + '</span></button>';
    h += '<button type="button" class="bal-row bal-tap" id="balEat" aria-label="Eaten ' + nf(eat) + ' kcal. See your food"><span class="bal-top"><span>' + ICON.food + 'Eaten</span><b>' + nf(eat) + ' <small>kcal</small><i aria-hidden="true">›</i></b></span><span class="bal-bar eat"><i style="width:' + Math.round(eat / mx * 100) + '%"></i></span><span class="bal-parts">' + (nFood ? nFood + (nFood === 1 ? ' food logged' : ' foods logged') : (other ? 'No food logged yet today' : 'Nothing logged yet · tap Log food above')) + '</span></button>';
    if (eat) {
      var good = goal === 'gain' ? bal < 0 : goal === 'maintain' ? Math.abs(bal) <= 250 : bal > 0;
      var msg = bal > 0 ? nf(bal) + ' kcal more burned than eaten' : bal < 0 ? nf(-bal) + ' kcal more eaten than burned' : 'Burned and eaten are equal';
      var sub = bal > 0 ? 'Calorie deficit · this is what makes you lose weight' : bal < 0 ? 'Calorie surplus · this leads to weight gain' : 'Weight stays the same';
      if (goal === 'gain' && bal < 0) sub = 'Calorie surplus · this is what builds weight and muscle';
      h += '<div class="bal-res ' + (good ? 'good' : 'warn') + '"><b>' + msg + '</b><span>' + sub + '. The day isn\'t over: keep logging.</span></div>';
    }
    // recent days with food logged: the real progress signal
    var days = hLastDays(8).slice(0, 7), past = days.map(function (x) { var t = fTot(x).kcal, bb = burnOn(x); return t > 0 && bb.total ? { d: x, bal: bb.total - Math.round(t) } : null; }).filter(Boolean);
    if (past.length) {
      var y = past.filter(function (x) { return x.d === days[6]; })[0], av = Math.round(past.reduce(function (a, x) { return a + x.bal; }, 0) / past.length), kgw = r1(av * 7 / 7700);
      h += '<div class="bal-past">' + (y ? '<div><span>Yesterday</span><b class="' + (y.bal >= 0 ? 'dn' : 'up') + '">' + nf(Math.abs(y.bal)) + ' kcal <small>' + (y.bal >= 0 ? 'deficit' : 'surplus') + '</small></b></div>' : '') +
        '<div><span>7-day average</span><b class="' + (av >= 0 ? 'dn' : 'up') + '">' + nf(Math.abs(av)) + ' kcal <small>' + (av >= 0 ? 'deficit' : 'surplus') + ' a day</small></b></div>' +
        '<div><span>Weight pace</span><b class="' + (av >= 0 ? 'dn' : 'up') + '">' + (Math.abs(kgw) < 0.05 ? 'steady' : (av >= 0 ? '−' : '+') + Math.abs(kgw) + ' kg/week') + '</b></div></div>' +
        '<p class="tk-small bal-note">Based on ' + past.length + (past.length === 1 ? ' day' : ' days') + ' with food logged. Weight also moves with water, so look at the trend over a few weeks.</p>';
    }
    return h + '</div>';
  }
  // Manual active calories for a day: for clients without an Apple Watch or Whoop connected
  // (another watch or fitness app). Counted like the watch: never added on top of workouts and steps.
  function openBurnEntry(d0) {
    var d = d0, days = hLastDays(3).slice().reverse();
    function cur() { var x = hRow(d); return x && x.burned_kcal != null ? x.burned_kcal : ''; }
    var m = modal('Add calories burned', '<p class="tk-muted">Type the <b>active calories</b> from your watch or fitness app (Garmin, Samsung, Fitbit, Polar…) for the whole day. Don\'t include resting calories, the app adds those for you.</p>' +
      '<div class="chips" role="group" aria-label="Which day" style="margin:12px 0">' + days.map(function (x, i) { return '<button type="button" data-bd="' + x + '" aria-pressed="' + (x === d) + '">' + (i === 0 ? 'Today' : i === 1 ? 'Yesterday' : fmtDay(x, { weekday: 'short', day: 'numeric' })) + '</button>'; }).join('') + '</div>' +
      '<div class="tk-field"><label for="bkIn">Active calories burned</label><input class="tk-input bk-in" id="bkIn" inputmode="numeric" placeholder="e.g. 650" value="' + cur() + '" aria-describedby="bkHelp"><span class="tk-small" id="bkHelp">Often called Active, Move or Activity calories. To add a single gym session instead, use Log cardio.</span></div>' +
      '<div class="tk-row" style="gap:8px;margin-top:10px"><button type="button" class="tk-btn ghost" id="bkClear"' + (cur() === '' ? ' hidden' : '') + '>Remove</button><button type="button" class="tk-btn" id="bkSave" style="flex:1">Save</button></div>');
    m.querySelectorAll('[data-bd]').forEach(function (b) { b.onclick = function () { d = b.dataset.bd; m.querySelectorAll('[data-bd]').forEach(function (y) { y.setAttribute('aria-pressed', String(y === b)); }); $('bkIn').value = cur(); $('bkClear').hidden = cur() === ''; }; });
    $('bkIn').focus();
    $('bkSave').onclick = function () {
      var v = parseInt(String($('bkIn').value).replace(/[^\d]/g, ''), 10);
      if (!(v >= 1 && v <= 6000)) { toast('Enter the calories between 1 and 6,000'); return; }
      hSet(d, 'burned_kcal', v); ev('tracker_burn_manual', { kcal: v }); m.close(); toast('Saved', true); render();
    };
    $('bkClear').onclick = function () { hSet(d, 'burned_kcal', null); m.close(); toast('Removed'); render(); };
  }
  // Everything that makes up a day's Burned number, in order, for the breakdown sheet.
  function burnItems(d, b) {
    b = b || burnOn(d);
    var out = [{ icon: 'heart', name: 'Resting burn', sub: b.restFrom === 'scan' ? 'From your InBody scan' : b.restFrom === 'calc' ? 'From your body scan' : 'Estimated from your weight', k: b.rest || 0 }];
    if (b.src === 'whoop') { out.push({ icon: 'bolt', name: 'Activity from Whoop', sub: 'Whoop measures your whole day', k: b.move }); return out; }
    var used = b.src === 'app';
    (S.workouts || []).filter(function (w) { return w.date === d; }).forEach(function (w) {
      var k = kcalOf(w); out.push({ icon: (w.exercises || []).every(function (e) { return (e.type || typeOf(e.name)) === 'c'; }) ? 'run' : 'dumbbell', name: w.title || 'Workout', sub: [w.duration_min ? w.duration_min + ' min' : '', (w.exercises || []).some(function (e) { return e.photo; }) ? 'photo' : ''].filter(Boolean).join(' · '), k: k || 0, wid: w.id, off: !used });
    });
    if (b.stepK) out.push({ icon: 'steps', name: nf(b.steps) + ' steps', sub: 'From your watch', k: b.stepK, off: !used });
    if (b.daily) out.push({ icon: 'steps', name: 'Everyday movement', sub: 'Estimate: no steps today', k: b.daily, off: !used });
    if (b.src === 'apple') out.push({ icon: 'bolt', name: 'Apple Watch activity', sub: 'Includes the workouts and steps above', k: b.watch });
    if (b.src === 'manual') out.push({ icon: 'bolt', name: 'Calories you entered', sub: 'Covers your whole day', k: b.watch, manual: true });
    return out;
  }
  function openBurnSheet(d) {
    var b = burnOn(d), items = burnItems(d, b), other = viewingOther(), L = S.hlink || {}, hasWatch = !!(L.apple_last_at || L.whoop_connected);
    var IC = { heart: ICON.heart, bolt: ICON.bolt, steps: ICON.steps, run: ICON.steps, dumbbell: ICON.dumbbell };
    var body = '<div class="bs-total"><span>Burned today</span><b>' + nf(b.total || 0) + ' <small>kcal</small></b></div><div class="bs-list">' +
      items.map(function (x, i) { return '<' + (x.wid ? 'button type="button" data-bw="' + x.wid + '"' : 'div') + ' class="bs-item' + (x.off ? ' off' : '') + '"><span class="bs-ic">' + (IC[x.icon] || ICON.bolt) + '</span><span class="bs-nm"><b>' + esc(x.name) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span><span class="bs-k">' + (x.k ? nf(x.k) : '–') + '<small>kcal</small></span>' + (x.wid ? '<i aria-hidden="true">›</i>' : '') + '</' + (x.wid ? 'button' : 'div') + '>'; }).join('') + '</div>';
    if (items.some(function (x) { return x.off; })) body += '<p class="tk-small bs-note">Faded items are already counted inside ' + (b.src === 'apple' ? 'your Apple Watch number' : b.src === 'manual' ? 'the calories you entered' : 'the total') + ', so they are not added twice.</p>';
    if (!other) {
      body += '<div class="tk-grid2" style="margin-top:14px"><button type="button" class="tk-btn" id="bsCardio">' + ICON.camera + 'Log cardio</button>' +
        (b.src === 'apple' || b.src === 'whoop' ? '<button type="button" class="tk-btn ghost" id="bsHow">How it works</button>' : '<button type="button" class="tk-btn ghost" id="bsAdd">' + (b.manual != null ? 'Edit calories' : 'Add calories burned') + '</button>') + '</div>';
    }
    var m = modal('What you burned', body);
    m.querySelectorAll('[data-bw]').forEach(function (x) { x.onclick = function () { var w = S.workouts.filter(function (y) { return y.id === x.dataset.bw; })[0]; if (w) { m.close(); workoutModal(w); } }; });
    if ($('bsCardio')) $('bsCardio').onclick = function () { m.close(); openQuickCardio(); };
    if ($('bsAdd')) $('bsAdd').onclick = function () { m.close(); openBurnEntry(d); };
    if ($('bsHow')) $('bsHow').onclick = function () { m.close(); balanceHelp(); };
  }
  function openEatSheet(d) {
    var it = (S.food || []).filter(function (x) { return x.date === d; }), t = fTot(d), plan = nutPlan(), goal = plan.missing ? null : plan, other = viewingOther();
    var ML = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snacks']];
    var body = '<div class="bs-total"><span>Eaten today</span><b>' + nf(t.kcal) + ' <small>kcal' + (goal ? ' of ' + nf(goal.kcal) : '') + '</small></b></div>' +
      '<div class="bs-macros"><span><b>' + Math.round(t.p) + ' g</b>Protein' + (goal ? ' / ' + Math.round(goal.protein) : '') + '</span><span><b>' + Math.round(t.c) + ' g</b>Carbs</span><span><b>' + Math.round(t.f) + ' g</b>Fat</span></div>';
    if (!it.length) body += '<p class="tk-muted" style="margin:12px 0">' + (other ? 'Nothing logged yet today.' : 'Nothing logged yet today. Snap a photo of your meal and the app works out the calories for you.') + '</p>';
    ML.forEach(function (ml) {
      var xs = it.filter(function (x) { return (x.meal || 'snack') === ml[0]; }); if (!xs.length) return;
      var mk = xs.reduce(function (a, x) { return a + (+x.kcal || 0); }, 0);
      body += '<div class="bs-meal"><div class="bs-mh"><b>' + ml[1] + '</b><span>' + nf(mk) + ' kcal</span></div>' + xs.map(function (x) {
        return '<div class="bs-item">' + (x.photo_path ? '<button type="button" class="fd-th" data-fphoto="' + esc(x.photo_path) + '" aria-label="See the photo of ' + esc(x.name) + '"><img data-fthumb="' + esc(x.photo_path) + '" alt=""></button>' : '<span class="bs-ic">' + ICON.food + '</span>') + '<span class="bs-nm"><b>' + esc(x.name) + '</b><small>' + esc(x.amount || '') + (x.protein ? (x.amount ? ' · ' : '') + Math.round(x.protein) + ' g protein' : '') + '</small></span><span class="bs-k">' + nf(+x.kcal || 0) + '<small>kcal</small></span></div>';
      }).join('') + '</div>';
    });
    body += '<div class="tk-grid2" style="margin-top:14px">' + (other ? '' : '<button type="button" class="tk-btn" id="esAdd">' + ICON.camera + 'Log food</button>') + '<button type="button" class="tk-btn ghost" id="esLog">' + (other ? 'Food history' : 'Open food log') + '</button></div>';
    var m = modal('What you ate', body);
    fillFoodThumbs(m);
    m.querySelectorAll('[data-fphoto]').forEach(function (x) { x.onclick = function () { showMealPhoto(x.dataset.fphoto); }; });
    if ($('esAdd')) $('esAdd').onclick = function () { m.close(); openAddFood(); };
    $('esLog').onclick = function () { m.close(); go('food'); };
  }
  function balanceHelp() {
    var b = burnOn(today()), plan = nutPlan();
    modal('How calories in vs out works', '<p class="tk-muted">Your body burns calories all day, even at rest. <b>Burned</b> adds up:</p><ul class="bal-help">' +
      '<li><b>Resting burn' + (b.rest ? ' · ' + nf(b.rest) + ' kcal' : '') + '</b> what your body uses just to keep you alive (breathing, heart, brain). ' + (b.restFrom === 'scan' ? 'Taken from your latest InBody scan.' : b.restFrom === 'calc' ? 'Worked out from your body scan\'s muscle and fat.' : 'Estimated from your weight. Add an InBody scan in the Body tab for an accurate number.') + '</li>' +
      '<li><b>Workouts and cardio</b> every session you log in the app, including Log cardio.</li>' +
      '<li><b>Everyday movement</b> a small allowance for walking around and daily life (15% of your resting burn).</li>' +
      '<li><b>Calories you enter</b> wear a watch or use a fitness app? Tap <b>Burned</b>, then <b>Add calories burned</b>, and type your active calories for the day. When it is higher than the app\'s own count it is used instead, never added on top.</li></ul>' +
      '<p class="tk-muted"><b>Eaten</b> is everything in your food log.</p>' +
      '<p class="tk-muted">If <b>burned is more than eaten</b>, you are in a calorie deficit and you lose weight. About 7,700 kcal of deficit is roughly 1 kg of body fat. If <b>eaten is more than burned</b>, you are in a surplus and gain weight' + (plan.goal === 'gain' ? ', which is what you want while building muscle' : '') + '.</p>' +
      '<p class="tk-small">These are good estimates, not lab measurements. Food logged accurately makes the biggest difference.</p>');
  }
  function fTot(d) { var t = { kcal: 0, p: 0, c: 0, f: 0, n: 0 }; fDay(d).forEach(function (x) { t.kcal += x.kcal || 0; t.p += +x.protein || 0; t.c += +x.carbs || 0; t.f += +x.fat || 0; t.n++; }); return t; }
  function normQ(s) { return String(s || '').toLowerCase().replace(/[^\w؀-ۿ\s]/g, ' ').split(/\s+/).filter(Boolean).map(function (w) { return w.length > 3 ? w.replace(/(es|s)$/, '') : w; }); }
  // The per-100 g food a logged name refers to, e.g. "cooked beef" or "ground beef" -> lean beef mince. Every real word
  // in the name has to match, so mixed dishes ("chicken and rice", "beef shawarma") are left alone.
  var GENERIC = { cooked: 1, grilled: 1, baked: 1, boiled: 1, fried: 1, roasted: 1, roast: 1, steamed: 1, plain: 1, raw: 1, fresh: 1, homemade: 1, piece: 1, slice: 1, and: 0, of: 1, the: 1, a: 1, my: 1 };
  var SYN = { ground: 'mince', minced: 'mince', meat: 'beef', yogurt: 'yoghurt' };
  function per100Match(name) {
    var t = normQ(name).filter(function (w) { return !GENERIC[w] && !/^\d/.test(w); }).map(function (w) { return SYN[w] || w; });
    if (t.indexOf('rice') > -1) t = t.filter(function (w) { return w !== 'white'; });
    if (!t.length || t.indexOf('and') > -1 || t.indexOf('with') > -1 || t.length > 4) return null;
    var best = null;
    FOODS.forEach(function (f) {
      if (f.g !== 100 || (f.unit !== 'g' && f.unit !== 'ml')) return;
      var hay = (f.name + ' ' + f.kw).toLowerCase();
      if (!t.every(function (w) { return hay.indexOf(w) > -1; })) return;
      if (!best) best = f;
    });
    return best;
  }
  function searchFoods(q) {
    var t = normQ(q); if (!t.length) return [];
    var res = [];
    FOODS.forEach(function (f) {
      var hay = (f.name + ' ' + f.ar + ' ' + f.kw).toLowerCase(), score = 0, all = true;
      t.forEach(function (w) { if (hay.indexOf(w) > -1) score += f.name.toLowerCase().indexOf(w) === 0 ? 3 : f.name.toLowerCase().indexOf(w) > -1 ? 2 : 1; else all = false; });
      if (all) res.push({ f: f, s: score - (f.unit === 'portion' ? 0.5 : 0) });
    });
    return res.sort(function (a, b) { return b.s - a.s; }).slice(0, 25).map(function (x) { return x.f; });
  }
  function recentFoods() {
    var seen = {}, out = [];
    (S.food || []).slice().reverse().forEach(function (x) { if (out.length < 8 && !seen[x.name]) { seen[x.name] = 1; out.push(x); } });
    return out;
  }
  function macroBar(label, val, goal, unit) {
    var p = goal ? Math.min(100, Math.round(val / goal * 100)) : 0, over = goal && val > goal * 1.05;
    return '<div class="fd-mac"><div class="fd-mac-top"><span>' + label + '</span><b>' + Math.round(val) + (goal ? ' <small>/ ' + Math.round(goal) + ' ' + unit + '</small>' : ' ' + unit) + '</b></div><div class="hb-bar' + (over ? ' over' : p >= 95 ? ' done' : '') + '"><i style="width:' + p + '%"></i></div></div>';
  }
  function foodSummary(d, big) {
    var t = fTot(d), plan = nutPlan(), goal = plan.missing ? null : plan, left = goal ? goal.kcal - Math.round(t.kcal) : null;
    var h = '<div class="fd-sum' + (big ? ' big' : '') + '"><div class="fd-kcal"><b>' + nf(t.kcal) + '</b><span>' + (goal ? 'of ' + nf(goal.kcal) + ' kcal' : 'kcal eaten') + '</span>' +
      (goal ? '<em class="' + (left < 0 ? 'over' : '') + '">' + (left >= 0 ? nf(left) + ' kcal left' : nf(-left) + ' kcal over') + '</em>' : '') + '</div>';
    if (goal) h += '<div class="hb-bar fd-main' + (left < 0 ? ' over' : '') + '"><i style="width:' + Math.min(100, Math.round(t.kcal / goal.kcal * 100)) + '%"></i></div>';
    h += '<div class="fd-macs">' + macroBar('Protein', t.p, goal && goal.protein, 'g') + macroBar('Carbs', t.c, goal && goal.carbs, 'g') + macroBar('Fat', t.f, goal && goal.fat, 'g') + '</div>';
    if (!goal && big) h += '<p class="tk-small" style="margin-top:8px">Log a body scan in the Body tab to see your daily target here.</p>';
    return h + '</div>';
  }
  function todayFoodCard() {
    var who = viewingOther() ? esc((S.target.name || 'Client').split(' ')[0]) + '\'s food today' : 'Food today';
    var t = fTot(today()), plan = nutPlan(), goal = plan.missing ? null : plan;
    var left = goal ? goal.kcal - Math.round(t.kcal) : null, frac = goal ? Math.min(1, t.kcal / goal.kcal) : 0, C = 339.3;
    function mini(label, v, g, cls) { var p = g ? Math.min(100, Math.round(v / g * 100)) : 0; return '<div><div class="fd-mini-top"><span>' + label + '</span><span><b>' + Math.round(v) + '</b>' + (g ? ' / ' + Math.round(g) + ' g' : ' g') + '</span></div><div class="fd-mini ' + cls + (g && v > g * 1.1 ? ' over' : '') + '"><i style="width:' + p + '%"></i></div></div>'; }
    var ring = '<div class="fd-ring"><svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="' + nf(t.kcal) + (goal ? ' of ' + nf(goal.kcal) : '') + ' kcal eaten"><defs><linearGradient id="fdg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F0D78C"></stop><stop offset="1" stop-color="#B8923A"></stop></linearGradient></defs><circle cx="64" cy="64" r="54" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="10"></circle>' +
      (frac > 0 ? '<circle cx="64" cy="64" r="54" fill="none" stroke="' + (left != null && left < 0 ? '#e06c5f' : 'url(#fdg)') + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + Math.max(1, Math.round(frac * C)) + ' ' + C + '" transform="rotate(-90 64 64)"></circle>' : '') + '</svg>' +
      '<div class="fd-ring-mid' + (left != null && left < 0 ? ' over' : '') + '"><b>' + (goal ? nf(Math.abs(left)) : nf(t.kcal)) + '</b><span>' + (goal ? (left >= 0 ? 'kcal left' : 'kcal over') : 'kcal eaten') + '</span></div></div>';
    var side = '<div class="fd-ring-side"><div class="fd-eaten">' + (goal ? nf(t.kcal) + ' eaten · goal ' + nf(goal.kcal) : 'Log a body scan to get your daily target') + '</div>' + mini('Protein', t.p, goal && goal.protein, 'p') + mini('Carbs', t.c, goal && goal.carbs, 'c') + mini('Fat', t.f, goal && goal.fat, 'f') + '</div>';
    return '<div class="tk-card fd-card fd-ring-card"><div class="hb-head"><span class="tk-tag">' + who + '</span><button type="button" class="tk-btn sm plain" id="goFood">' + (viewingOther() ? 'Food history' : 'Food log') + '</button></div><div class="fd-ring-row">' + ring + side + '</div>' +
      '<div class="fd-acts"><button type="button" class="tk-btn" id="addFoodT">' + ICON.plus + 'Add food</button><button type="button" class="tk-btn ghost" id="snapFoodT">' + ICON.camera + 'Snap a meal</button></div></div>';
  }
  function renderFood() {
    var v = $('view'); if (!S.fDay || S.fDay > today()) S.fDay = today();
    var d = S.fDay, days = hLastDays(7), other = viewingOther(), fn = esc((S.target.name || 'Client').split(' ')[0]);
    var h = '<button type="button" class="tk-link hb-back" id="fBack">← Today</button>' + (other ? '<h1 class="tk-h1">' + fn + '\'s <em>food log</em></h1><p class="tk-sub">Everything ' + fn + ' has logged, with photos. Pick a day, or scroll down to the history to see how every day went.</p>' : '<h1 class="tk-h1">Food <em>log</em></h1><p class="tk-sub">Search 200+ foods, snap a photo of your meal, or add your own. Everything adds up against your daily target.</p>');
    if (days.indexOf(d) < 0) h += '<div class="tk-card gold fd-pickday"><div class="li"><div class="grow"><b>' + fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</b><span class="tk-small">Showing an earlier day</span></div><button type="button" class="tk-btn sm ghost" id="fToday">Back to this week</button></div></div>';
    h += '<div class="fd-dayrow"><div class="chips hb-days" role="group" aria-label="Choose a day">' + days.slice().reverse().map(function (x) { var n = fDay(x).length; return '<button type="button" data-fd="' + x + '" aria-pressed="' + (x === d) + '">' + (x === today() ? 'Today' : fmtDay(x, { weekday: 'short', day: 'numeric' })) + (n ? ' <span class="hb-dot" aria-label="logged">•</span>' : '') + '</button>'; }).join('') + '</div><label class="fd-date"><span class="sr">Go to any date</span>' + ICON.history + '<input type="date" id="fDate" value="' + d + '" max="' + today() + '" aria-label="Go to any date"></label></div>';
    h += '<div class="tk-card">' + foodSummary(d, true) + '</div>';
    MEALS.forEach(function (m) {
      var it = fDay(d).filter(function (x) { return x.meal === m[0]; }), k = it.reduce(function (a, x) { return a + (x.kcal || 0); }, 0);
      h += '<div class="tk-card fd-meal"><div class="hb-head"><h2 class="tk-h2" style="margin:0">' + m[1] + '</h2><span class="tk-small">' + (k ? nf(k) + ' kcal' : '') + '</span></div>';
      it.forEach(function (x) { h += '<div class="li">' + (x.photo_path ? '<button type="button" class="fd-th" data-fphoto="' + esc(x.photo_path) + '" aria-label="See the photo of ' + esc(x.name) + '"><img data-fthumb="' + esc(x.photo_path) + '" alt=""></button>' : '') + '<div class="grow"><b>' + esc(x.name) + (!x.photo_path && x.source === 'ai' ? (/\(voice/.test(x.amount || '') ? ' <span class="pill" title="Added by voice">🎤</span>' : ' <span class="pill" title="Estimated from a photo">📷</span>') : '') + '</b><span class="tk-small">' + (x.amount ? esc(x.amount) + ' · ' : '') + nf(x.kcal) + ' kcal' + (x.protein != null ? ' · ' + r1(+x.protein) + ' g protein' : '') + '</span></div><button type="button" class="tk-icon-btn" data-editf="' + x.id + '" aria-label="Edit ' + esc(x.name) + '">' + ICON.pen + '</button></div>'; });
      h += '<button type="button" class="tk-btn sm ghost fd-add" data-addmeal="' + m[0] + '">+ Add to ' + m[1].toLowerCase() + '</button></div>';
    });
    var wk = days.map(function (x) { return fTot(x); }).filter(function (t) { return t.n; });
    h += foodHistoryCard(d);
    if (wk.length > 1) { var av = function (k) { return wk.reduce(function (a, t) { return a + t[k]; }, 0) / wk.length; }; h += '<div class="tk-card"><span class="tk-tag">7-day average (days logged)</span><div class="tk-grid2" style="margin-top:8px"><div class="tk-stat"><b>' + nf(av('kcal')) + '</b><span>Kcal a day</span></div><div class="tk-stat"><b>' + Math.round(av('p')) + ' g</b><span>Protein a day</span></div></div></div>'; }
    h += '<p class="tk-small" style="margin-top:12px">Food values are typical estimates. Photo estimates are a guide: check the portions before adding.</p>';
    v.innerHTML = h;
    $('fBack').onclick = function () { go('today'); };
    v.querySelectorAll('[data-fd]').forEach(function (b) { b.onclick = function () { S.fDay = b.dataset.fd; render(); }; });
    fillFoodThumbs(v);
    if ($('fToday')) $('fToday').onclick = function () { S.fDay = today(); render(); };
    $('fDate').onchange = async function () { var x = this.value; if (!x || x > today()) return; await loadFoodBack(x); S.fDay = x; render(); window.scrollTo(0, 0); };
    v.querySelectorAll('[data-fhday]').forEach(function (b) { b.onclick = function () { S.fDay = b.dataset.fhday; render(); window.scrollTo(0, 0); }; });
    if ($('fhMore')) $('fhMore').onclick = function () { S.fhShow = (S.fhShow || 14) + 30; render(); };
    if ($('fhOlder')) $('fhOlder').onclick = async function () { this.disabled = true; this.textContent = 'Loading…'; var from = parseDay(S.foodFrom); from.setDate(from.getDate() - 90); await loadFoodBack(iso(from)); S.fhShow = 9999; render(); };
    v.querySelectorAll('[data-addmeal]').forEach(function (b) { b.onclick = function () { openAddFood(b.dataset.addmeal, d); }; });
    v.querySelectorAll('[data-fphoto]').forEach(function (b) { b.onclick = function () { showMealPhoto(b.dataset.fphoto); }; });
    v.querySelectorAll('[data-editf]').forEach(function (b) { b.onclick = function () { var x = (S.food || []).filter(function (y) { return y.id === b.dataset.editf; })[0]; if (x) openEditFood(x); }; });
  }
  // Load food logged before what's already in memory (the app loads the last 60 days at first).
  async function loadFoodBack(date) {
    if (S.foodAll || !S.foodFrom || date >= S.foodFrom) return;
    var who = S.target.id, r = await sb.from('food_logs').select('*').eq('user_id', who).gte('date', date).lt('date', S.foodFrom).order('created_at', { ascending: true }).limit(5000);
    if (r.error) { toast('Could not load older food: ' + r.error.message); return; }
    if (S.target.id !== who) return;
    var have = {}; (S.food || []).forEach(function (x) { have[x.id] = 1; });
    S.food = (r.data || []).filter(function (x) { return !have[x.id]; }).concat(S.food || []); S.foodFrom = date;
    var c = await sb.from('food_logs').select('id', { count: 'exact', head: true }).eq('user_id', who).lt('date', date);
    if (!c.error && !c.count) S.foodAll = true;
  }
  // Every logged day, newest first: calories and protein against the target, items, photos. Tap a day to open it.
  function foodHistoryCard(sel) {
    var by = {}; (S.food || []).forEach(function (x) { (by[x.date] = by[x.date] || []).push(x); });
    var dates = Object.keys(by).sort().reverse(), plan = nutPlan(), goal = plan.missing ? null : plan;
    var other = viewingOther(), fn = esc((S.target.name || 'Client').split(' ')[0]);
    var h = '<div class="tk-card fd-hist"><div class="hb-head"><h2 class="tk-h2" style="margin:0">History</h2><span class="tk-small">' + dates.length + (dates.length === 1 ? ' day' : ' days') + ' logged</span></div>';
    if (!dates.length) return h + '<p class="tk-muted" style="margin-top:8px">' + (other ? fn + ' hasn\'t logged any food yet.' : 'Nothing logged yet. Your days will appear here.') + '</p></div>';
    var c30 = iso(new Date(Date.now() - 29 * 864e5)), d30 = dates.filter(function (x) { return x >= c30; });
    if (d30.length) {
      var t30 = d30.map(fTot), avg = function (k) { return t30.reduce(function (a, t) { return a + t[k]; }, 0) / t30.length; };
      var onT = goal ? t30.filter(function (t) { return Math.abs(t.kcal - goal.kcal) <= goal.kcal * 0.1; }).length : null;
      h += '<div class="tk-grid3 fd-h30"><div class="tk-stat"><b>' + d30.length + '<small>/30</small></b><span>Days logged</span></div><div class="tk-stat"><b>' + nf(avg('kcal')) + '</b><span>Avg kcal' + (goal ? ' · goal ' + nf(goal.kcal) : '') + '</span></div><div class="tk-stat"><b>' + Math.round(avg('p')) + ' g</b><span>Avg protein' + (goal ? ' · goal ' + Math.round(goal.protein) : '') + '</span></div></div>';
      if (goal) h += '<p class="tk-small" style="margin:6px 0 2px">Within 10% of the calorie goal on <b>' + onT + '</b> of ' + d30.length + ' logged days (last 30 days).</p>';
    }
    var show = S.fhShow || 14;
    h += '<div class="fd-hlist">' + dates.slice(0, show).map(function (x) {
      var t = fTot(x), it = by[x], ph = it.filter(function (y) { return y.photo_path; }).length, meals = {};
      it.forEach(function (y) { meals[y.meal] = 1; });
      var cls = '', diff = '';
      if (goal && x === today()) { cls = ''; diff = 'so far'; }
      else if (goal) { var dd = Math.round(t.kcal - goal.kcal); cls = Math.abs(dd) <= goal.kcal * 0.1 ? 'ok' : dd > 0 ? 'over' : 'under'; diff = Math.abs(dd) <= goal.kcal * 0.1 ? 'on target' : (dd > 0 ? '+' : '−') + nf(Math.abs(dd)) + ' kcal'; }
      return '<button type="button" class="fd-hrow' + (x === sel ? ' sel' : '') + '" data-fhday="' + x + '"' + (x === sel ? ' aria-current="date"' : '') + '><span class="fd-hd"><b>' + (x === today() ? 'Today' : fmtDay(x, { weekday: 'short', day: 'numeric', month: 'short' })) + '</b><small>' + it.length + (it.length === 1 ? ' item' : ' items') + ' · ' + Object.keys(meals).length + (Object.keys(meals).length === 1 ? ' meal' : ' meals') + (ph ? ' · ' + ph + (ph === 1 ? ' photo' : ' photos') : '') + '</small></span>' +
        '<span class="fd-hk"><b>' + nf(t.kcal) + ' kcal</b><small>' + Math.round(t.p) + ' g protein' + (diff ? ' · <i class="' + cls + '">' + diff + '</i>' : '') + '</small></span><span aria-hidden="true" class="fd-hgo">›</span>' +
        (ph ? '<span class="fd-hph">' + it.filter(function (y) { return y.photo_path; }).slice(0, 4).map(function (y) { return '<img data-fthumb="' + esc(y.photo_path) + '" alt="' + esc(y.name) + '">'; }).join('') + (ph > 4 ? '<em>+' + (ph - 4) + '</em>' : '') + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    if (dates.length > show) h += '<button type="button" class="tk-btn sm ghost block" id="fhMore" style="margin-top:10px">Show more days</button>';
    else if (!S.foodAll) h += '<button type="button" class="tk-btn sm ghost block" id="fhOlder" style="margin-top:10px">Load older days</button>';
    return h + '</div>';
  }
  // Meal photos live in the private bucket: get short-lived links in one batch and keep them for this visit.
  var FTHUMB = {};
  async function fillFoodThumbs(root) {
    var imgs = Array.prototype.slice.call(root.querySelectorAll('img[data-fthumb]')); if (!imgs.length) return;
    var need = imgs.map(function (i) { return i.dataset.fthumb; }).filter(function (x, i, a) { return !FTHUMB[x] && a.indexOf(x) === i; });
    if (need.length) {
      var r = await sb.storage.from('progress-photos').createSignedUrls(need, 3600);
      (r.data || []).forEach(function (x, i) { if (x.signedUrl) FTHUMB[need[i]] = x.signedUrl; });
    }
    imgs.forEach(function (i) { var u = FTHUMB[i.dataset.fthumb]; if (u) i.src = u; });
  }
  async function showMealPhoto(path) {
    var m = modal('Meal photo', '<div class="ai-status" role="status"><span class="ai-spin" aria-hidden="true"></span> Loading the photo…</div>');
    var r = await sb.storage.from('progress-photos').createSignedUrl(path, 3600);
    var body = m.querySelector('.modal-body');
    if (r.error || !r.data) { body.innerHTML = '<p class="tk-muted">This photo isn\'t available any more.</p>'; return; }
    body.innerHTML = '<img src="' + esc(r.data.signedUrl) + '" alt="Photo of the meal" class="fd-photo">';
  }
  // Edit anything about a logged food: name, amount, numbers, meal, day, photo. Or remove it.
  function openEditFood(x) {
    var val = function (v) { return v == null ? '' : esc(String(v)); }, newFile = null;
    var body = '<div class="fm">' +
      '<div class="fd-eph" id="eph">' + (x.photo_path ? '<img id="ephImg" alt="Photo of the meal">' : '') + '<label class="qc-photo" for="eFile">' + ICON.camera + '<span><b>' + (x.photo_path ? 'Change photo' : 'Add a photo') + '</b><small>Take a photo or choose one from your phone</small></span></label><input type="file" id="eFile" accept="image/*" class="sr"></div>' +
      '<div class="tk-field"><label for="eN">Food</label><input class="tk-input" id="eN" maxlength="80" value="' + val(x.name) + '"></div>' +
      '<div class="tk-field"><label for="eA">Amount</label><input class="tk-input" id="eA" maxlength="60" value="' + val(String(x.amount || '').replace(/\s*\((photo estimate|photo)\)/i, '')) + '" placeholder="e.g. 200 (grams) or 1 plate"><small class="tk-small" id="eAh" style="display:block;margin-top:6px">Change the amount and the calories and macros update for you.</small></div>' +
      '<div class="tk-grid2"><div class="tk-field"><label for="eK">Calories</label><input class="tk-input" id="eK" inputmode="numeric" value="' + val(x.kcal) + '"></div><div class="tk-field"><label for="eP">Protein g</label><input class="tk-input" id="eP" inputmode="decimal" value="' + val(x.protein) + '"></div><div class="tk-field"><label for="eC">Carbs g</label><input class="tk-input" id="eC" inputmode="decimal" value="' + val(x.carbs) + '"></div><div class="tk-field"><label for="eF">Fat g</label><input class="tk-input" id="eF" inputmode="decimal" value="' + val(x.fat) + '"></div></div>' +
      '<div class="tk-grid2"><div class="tk-field"><label for="eM">Meal</label><select class="tk-select" id="eM">' + MEALS.map(function (q) { return '<option value="' + q[0] + '"' + (q[0] === x.meal ? ' selected' : '') + '>' + q[1] + '</option>'; }).join('') + '</select></div><div class="tk-field"><label for="eD">Day</label><input class="tk-input" type="date" id="eD" value="' + x.date + '" max="' + today() + '"></div></div>' +
      '<button type="button" class="tk-btn block" id="eSave">Save changes</button><button type="button" class="tk-btn ghost block fd-del" id="eDel">' + ICON.trash + 'Remove this food</button></div>';
    var m = modal('Edit food', body);
    if (x.photo_path) sb.storage.from('progress-photos').createSignedUrl(x.photo_path, 3600).then(function (r) { if (r.data && $('ephImg')) $('ephImg').src = r.data.signedUrl; });
    // Calories follow the weight. If the food is in our per-100 g list (beef, chicken, rice...), the numbers are worked out
    // from the grams. Otherwise, changing the amount scales the numbers from what was there (500 g to 200 g = 40%).
    var FLDS = ['eK', 'eP', 'eC', 'eF'], baseAm = null, baseV = {}, manual = false, undoV = null;
    var parseAm = function (t) { var mm = String(t || '').replace(',', '.').match(/(\d+(?:\.\d+)?)/); if (!mm) return null; return { n: parseFloat(mm[1]), u: String(t).replace(mm[0], '').replace(/\s+/g, '').toLowerCase() }; };
    var grams = function (t) { if (/^\s*\d+(?:[.,]\d+)?\s*$/.test(String(t || ''))) return parseFloat(String(t).replace(',', '.')); var mm = String(t || '').replace(',', '.').toLowerCase().match(/(\d+(?:\.\d+)?)\s*(kg|kilo|g|gr|gm|gms|gram|grams|grammes?|ml)\b/); if (!mm) return null; var n = parseFloat(mm[1]); return /^k/.test(mm[2]) ? n * 1000 : n; };
    var setBase = function () { baseAm = parseAm($('eA').value); FLDS.forEach(function (id) { baseV[id] = num($(id).value); }); };
    var put = function (v) { $('eK').value = String(Math.round(v.k)); $('eP').value = String(r1(v.p)); $('eC').value = String(r1(v.c)); $('eF').value = String(r1(v.f)); };
    var cur = function () { return { k: num($('eK').value) || 0, p: num($('eP').value) || 0, c: num($('eC').value) || 0, f: num($('eF').value) || 0 }; };
    var dbFor = function (name, g) { var f = per100Match(name); if (!f || !(g > 0)) return null; var q = g / 100; return { food: f, v: { k: f.kcal * q, p: f.p * q, c: f.c * q, f: f.f * q } }; };
    var hint = function (msg, undo) { $('eAh').innerHTML = msg + (undo ? ' <button type="button" class="tk-link" id="eUndo">Undo</button>' : ''); if (undo) $('eUndo').onclick = function () { put(undoV); setBase(); manual = true; hint('Back to the numbers you had. Change the amount to recalculate.'); }; };
    var recalc = function () {
      var am = $('eA').value, g = grams(am), d = manual ? null : dbFor($('eN').value, g);
      if (d) { put(d.v); setBase(); hint('Worked out for ' + nf(g) + ' g from <b>' + esc(d.food.name) + '</b> (' + nf(d.food.kcal) + ' kcal per 100 g).'); return; }
      var a = parseAm(am);
      if (!a || !baseAm || !(a.n > 0) || !(baseAm.n > 0) || a.u !== baseAm.u) return;
      var f = a.n / baseAm.n;
      FLDS.forEach(function (id) { var v = baseV[id]; if (v == null) return; $(id).value = id === 'eK' ? String(Math.round(v * f)) : String(r1(v * f)); });
    };
    setBase();
    // On open: if the numbers clearly don't fit the weight (e.g. 1,100 kcal for 200 g of beef), fix them straight away.
    (function () {
      var g = grams($('eA').value), d = dbFor($('eN').value, g), k = num($('eK').value);
      if (!d) return;
      if (k == null || Math.abs(k - d.v.k) > Math.max(40, d.v.k * 0.25)) {
        undoV = cur(); put(d.v); setBase();
        hint('The numbers didn\'t match ' + nf(g) + ' g, so we\'ve updated them from <b>' + esc(d.food.name) + '</b>. Tap Save changes to keep them.', true);
      } else hint('Change the amount and the calories update from <b>' + esc(d.food.name) + '</b> (' + nf(d.food.kcal) + ' kcal per 100 g).');
    })();
    $('eA').oninput = recalc;
    $('eN').addEventListener('change', function () { if (!manual) recalc(); });
    FLDS.forEach(function (id) { $(id).addEventListener('input', function () { manual = true; }); $(id).addEventListener('change', setBase); });
    $('eFile').onchange = function () {
      var f = this.files[0]; if (!f) return; newFile = f;
      var img = $('ephImg'); if (!img) { $('eph').insertAdjacentHTML('afterbegin', '<img id="ephImg" alt="Photo of the meal">'); img = $('ephImg'); }
      img.src = URL.createObjectURL(f); m.querySelector('#eph .qc-photo b').textContent = 'Change photo';
    };
    $('eSave').onclick = async function () {
      var n = $('eN').value.trim(), k = parseInt($('eK').value, 10), d = $('eD').value;
      if (!n) return toast('Enter the food name'); if (!(k >= 0 && k <= 5000)) return toast('Enter the calories');
      if (!d || d > today()) return toast('Choose a day up to today');
      var am = $('eA').value.trim(); if (/^\d+(?:[.,]\d+)?$/.test(am) && per100Match(n)) am += ' g';
      var u = { name: n, amount: am || null, kcal: k, meal: $('eM').value, date: d };
      [['eP', 'protein'], ['eC', 'carbs'], ['eF', 'fat']].forEach(function (q) { var v = num($(q[0]).value); u[q[1]] = v == null ? null : r1(v); });
      this.disabled = true;
      if (newFile) {
        try { var blob = await compress(newFile), path = x.user_id + '/meals/' + d + '-' + Date.now() + '.jpg'; var up = await sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; u.photo_path = path; }
        catch (e) { toast('The photo couldn\'t be saved, the other changes will be.'); }
      }
      var r = await sb.from('food_logs').update(u).eq('id', x.id).select().single();
      if (r.error) { this.disabled = false; return toast('Could not save: ' + r.error.message); }
      S.food = (S.food || []).map(function (y) { return y.id === x.id ? r.data : y; });
      if (d !== x.date) S.fDay = d;
      m.close(); toast('Saved'); render();
    };
    $('eDel').onclick = async function () {
      if (!confirmDel(this)) return;
      var r = await sb.from('food_logs').delete().eq('id', x.id); if (r.error) return toast(r.error.message);
      S.food = S.food.filter(function (y) { return y.id !== x.id; }); m.close(); toast('Removed'); render();
    };
  }
  // Two taps to remove: the first turns the button into "Tap again to remove"
  function confirmDel(b) { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.lastChild.textContent = 'Tap again to remove'; b.classList.add('danger'); setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.lastChild.textContent = 'Remove this food'; b.classList.remove('danger'); } }, 4000); return false; }
  async function addFoodRows(rows) {
    var r = await sb.from('food_logs').insert(rows).select();
    if (r.error) { toast('Could not save: ' + r.error.message); return false; }
    S.food = (S.food || []).concat(r.data || []); ev('tracker_food_added', { n: rows.length, food_source: rows[0].source });
    return true;
  }
  function openAddFood(meal, date, startTab) {
    meal = meal || mealNow(); date = date || today();
    // Same layout as Log cardio: photo card, voice card, then chips (meal, day) and a search for typing it in.
    var body = '<p class="tk-muted" style="margin-bottom:12px">Finished eating? Take a photo of your meal and we\'ll work out the calories for you.</p>' +
      '<button type="button" class="qc-photo" id="fPick">' + ICON.camera + '<span><b>Add photo of your meal</b><small>Take a photo or choose one from your phone</small></span></button><input type="file" id="fGal" accept="image/*" class="sr">' +
      '<button type="button" class="qc-photo qc-voice" id="fVoice">' + ICON.mic + '<span><b>Or tell us by voice</b><small>e.g. "200 grams chicken breast, 100 grams rice"</small></span></button><div id="fVr" hidden></div><div id="fHeard"></div>' +
      '<div class="qc-prev" id="fPrev" hidden><img id="fImg" alt="Your meal"><button type="button" class="tk-link" id="fChange">Change photo</button></div>' +
      '<div id="fAi" class="ai-status" role="status" hidden></div><div id="fItems"></div>' +
      '<div class="tk-field" style="margin-top:14px"><span class="tk-label" id="fMealL">Meal</span><div class="chips qc-chips" role="group" aria-labelledby="fMealL">' + MEALS.map(function (x) { return '<button type="button" data-fmeal="' + x[0] + '" aria-pressed="' + (x[0] === meal) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="tk-field fd-dayf"><span class="tk-label" id="fDayL">Day</span><div class="chips" role="group" aria-labelledby="fDayL" id="fDays"></div></div>' +
      '<div id="fPane"></div>';
    var vrec = null; // the voice recorder, stopped when the sheet closes
    var m = modal('Log food', '<div class="fm">' + body + '</div>', function () { if (vrec) { vrec.stop(); vrec = null; } });
    m.querySelectorAll('[data-fmeal]').forEach(function (b) { b.onclick = function () { meal = b.dataset.fmeal; m.querySelectorAll('[data-fmeal]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; });
    function meal_() { return meal; }
    function base(o) { return { user_id: S.target.id, date: date, meal: meal_(), source: 'db' }; }
    function done() { m.close(); if (date !== today()) { S.fDay = date; toast('Added to ' + dayName(date)); } render(); }
    // Which day this food is for: today, the last two days as quick choices, or any earlier date
    function paintDays() {
      var y1 = iso(new Date(Date.now() - 864e5)), y2 = iso(new Date(Date.now() - 2 * 864e5)), quick = [today(), y1, y2];
      $('fDays').innerHTML = quick.map(function (x) { return '<button type="button" data-fday="' + x + '" aria-pressed="' + (x === date) + '">' + dayName(x) + '</button>'; }).join('') +
        '<label class="fd-dpick' + (quick.indexOf(date) < 0 ? ' on' : '') + '">' + ICON.cal + '<span>' + (quick.indexOf(date) < 0 ? fmtDay(date, { day: 'numeric', month: 'short' }) : 'Earlier') + '</span><input type="date" id="fDayIn" value="' + date + '" max="' + today() + '" aria-label="Choose an earlier day"></label>';
      m.querySelectorAll('[data-fday]').forEach(function (b) { b.onclick = function () { date = b.dataset.fday; paintDays(); }; });
      $('fDayIn').onchange = async function () { var x = this.value; if (!x || x > today()) return; await loadFoodBack(x); date = x; paintDays(); };
    }
    paintDays();
    function paneSearch() {
      var rec = recentFoods();
      $('fPane').innerHTML = '<label for="fQ" class="tk-label fd-slab">Or search for a food</label><div class="tk-field fd-q">' + ICON.search + '<input class="tk-input" id="fQ" type="search" placeholder="Search foods, e.g. shawarma" autocomplete="off"></div><div id="fRes" class="fd-res">' +
        (rec.length ? '<p class="tk-label fd-rec">Recent</p>' + rec.map(function (x, i) { var am = String(x.amount || '').replace(/\s*\((photo estimate|photo|voice)\)/i, ''); return '<button type="button" class="pick-item" data-rec="' + i + '" aria-label="Add ' + esc(x.name) + '"><div class="pi-txt"><b>' + esc(x.name) + '</b><span>' + (am ? esc(am) + ' · ' : '') + nf(x.kcal) + ' kcal</span></div><span class="plus" aria-hidden="true">' + ICON.plus + '</span></button>'; }).join('') : '<p class="tk-small" style="margin-top:10px">Type a food to search. Foods marked per 100 g let you enter the exact weight.</p>') + '</div><button type="button" class="tk-link fd-own" id="fOwn">' + ICON.pen + 'Can\'t find it? Type in my own food</button>';
      rec.forEach(function (x, i) { var b = m.querySelector('[data-rec="' + i + '"]'); if (b) b.onclick = async function () { b.disabled = true; var o = base(); ['name', 'amount', 'kcal', 'protein', 'carbs', 'fat', 'source'].forEach(function (k) { o[k] = x[k]; }); o.meal = meal_(); if (await addFoodRows([o])) { toast('Added ' + x.name); done(); } }; });
      $('fOwn').onclick = paneCustom;
      var q = $('fQ');
      q.oninput = function () {
        var list = searchFoods(q.value);
        $('fRes').innerHTML = list.length ? list.map(function (f, i) { return '<button type="button" class="pick-item" data-fi="' + i + '"><div style="min-width:0"><b>' + esc(f.name) + '</b><span>' + esc(f.portion) + ' · ' + nf(f.kcal) + ' kcal · ' + f.p + ' g protein</span></div><span class="plus" aria-hidden="true">' + ICON.plus + '</span></button>'; }).join('') : (q.value.trim() ? '<p class="tk-small" style="margin-top:10px">Nothing found. Try another word, or tap Type in my own food below.</p>' : '');
        $('fRes').querySelectorAll('[data-fi]').forEach(function (b) { b.onclick = function () { paneAmount(list[+b.dataset.fi]); }; });
      };
    }
    function paneShake(f) {
      var milkDefault = /milk/i.test(f.name) && !/water/i.test(f.name);
      $('fPane').innerHTML = '<div class="fd-pick"><b>' + esc(f.name) + '</b><span class="tk-small">1 scoop (30 g) = ' + SCOOP.k + ' kcal · ' + SCOOP.p + ' g protein</span></div>' +
        '<div class="tk-field"><span class="tk-label" id="scL">How many scoops?</span><div class="chips" role="group" aria-labelledby="scL">' + [1, 1.5, 2, 3].map(function (x) { return '<button type="button" data-sc="' + x + '" aria-pressed="' + (x === 1) + '">' + x + '</button>'; }).join('') + '</div></div>' +
        '<div class="tk-grid2"><div class="tk-field"><label for="shMx">Mixed with</label><select class="tk-select" id="shMx"><option value="water"' + (milkDefault ? '' : ' selected') + '>Water</option><option value="low"' + (milkDefault ? ' selected' : '') + '>Low-fat milk</option><option value="full">Full-fat milk</option></select></div>' +
        '<div class="tk-field" id="shMlW"' + (milkDefault ? '' : ' hidden') + '><label for="shMl">Milk</label><select class="tk-select" id="shMl">' + [150, 200, 250, 300, 350, 400, 500].map(function (n) { return '<option value="' + n + '"' + (n === 300 ? ' selected' : '') + '>' + n + ' ml</option>'; }).join('') + '</select></div></div>' +
        '<div class="fd-calc" id="fCalc" aria-live="polite"></div><div class="tk-grid2" style="margin-top:12px"><button type="button" class="tk-btn ghost" id="fBackS">Back</button><button type="button" class="tk-btn" id="fAdd">Add</button></div>';
      var sc = 1;
      function calc() { var mx = $('shMx').value, ml = mx === 'water' ? 0 : +$('shMl').value || 0, M = MILK[mx] || { k: 0, p: 0, c: 0, f: 0 }; $('shMlW').hidden = mx === 'water';
        return { amount: sc + ' scoop' + (sc === 1 ? '' : 's') + ' with ' + (mx === 'water' ? 'water' : ml + ' ml ' + M.nm), kcal: Math.round(sc * SCOOP.k + ml * M.k), p: r1(sc * SCOOP.p + ml * M.p), c: r1(sc * SCOOP.c + ml * M.c), f: r1(sc * SCOOP.f + ml * M.f) }; }
      function paint() { var c = calc(); $('fCalc').innerHTML = '<b>' + nf(c.kcal) + ' kcal</b><span>' + c.p + ' g protein · ' + c.c + ' g carbs · ' + c.f + ' g fat</span>'; }
      m.querySelectorAll('[data-sc]').forEach(function (b) { b.onclick = function () { sc = +b.dataset.sc; m.querySelectorAll('[data-sc]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); paint(); }; });
      $('shMx').onchange = $('shMl').onchange = paint; paint();
      $('fBackS').onclick = paneSearch;
      $('fAdd').onclick = async function () {
        var c = calc(); this.disabled = true;
        var o = base(); o.name = 'Protein shake'; o.amount = c.amount; o.kcal = c.kcal; o.protein = c.p; o.carbs = c.c; o.fat = c.f;
        if (await addFoodRows([o])) { toast('Added protein shake'); done(); } else this.disabled = false;
      };
    }
    function paneAmount(f) {
      if (/^(whey protein powder|protein shake)/i.test(f.name)) return paneShake(f);
      // eggs are counted, not weighed: a large egg is about 50 g, a large egg white about 33 g
      var egg = /^(whole egg|boiled egg|fried egg|egg)$/i.test(f.name) ? { g: 50, one: 'egg', many: 'eggs' } : /^egg whites?$/i.test(f.name) ? { g: 33, one: 'egg white', many: 'egg whites' } : null;
      if (egg && !f.g) egg = null;
      var byW = !!f.g && !egg, def = egg ? 1 : byW ? (f.unit === 'g' && f.g === 100 ? 100 : f.g) : 1;
      var pickLine = egg ? '1 ' + egg.one + ' = ' + nf(Math.round(f.kcal * egg.g / f.g)) + ' kcal' : esc(f.portion) + ' = ' + nf(f.kcal) + ' kcal';
      $('fPane').innerHTML = '<div class="fd-pick"><b>' + esc(f.name) + '</b><span class="tk-small">' + pickLine + '</span></div>' +
        '<div class="tk-field"><label for="fAmt">' + (egg ? 'How many ' + egg.many + '?' : byW ? 'How much? (' + (f.unit === 'ml' ? 'ml' : 'grams') + ')' : 'How many portions?') + '</label><input class="tk-input" id="fAmt" inputmode="' + (egg ? 'numeric' : 'decimal') + '" value="' + def + '"></div>' +
        (byW ? '' : '<div class="chips" role="group" aria-label="Quick amounts">' + (egg ? [1, 2, 3, 4, 5, 6] : [0.5, 1, 1.5, 2]).map(function (x) { return '<button type="button" data-q="' + x + '">' + x + '</button>'; }).join('') + '</div>') +
        '<div class="fd-calc" id="fCalc" aria-live="polite"></div><div class="tk-grid2" style="margin-top:12px"><button type="button" class="tk-btn ghost" id="fBackS">Back</button><button type="button" class="tk-btn" id="fAdd">Add</button></div>';
      function calc() { var a = num($('fAmt').value) || 0, k = egg ? a * egg.g / f.g : byW ? a / f.g : a; return { a: a, kcal: Math.round(f.kcal * k), p: r1(f.p * k), c: r1(f.c * k), f: r1(f.f * k) }; }
      function paint() { var c = calc(); $('fCalc').innerHTML = '<b>' + nf(c.kcal) + ' kcal</b><span>' + c.p + ' g protein · ' + c.c + ' g carbs · ' + c.f + ' g fat</span>'; }
      $('fAmt').oninput = paint; paint(); $('fAmt').select();
      m.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { $('fAmt').value = b.dataset.q; paint(); }; });
      $('fBackS').onclick = paneSearch;
      $('fAdd').onclick = async function () {
        var c = calc(); if (!(c.a > 0)) return toast('Enter an amount');
        if (byW && c.a > 3000) return toast('That looks like a lot. Check the amount.');
        if (egg && c.a > 20) return toast('That looks like a lot of ' + egg.many + '. Check the number.');
        this.disabled = true;
        var o = base(); o.name = f.name; o.amount = egg ? c.a + ' ' + (c.a === 1 ? egg.one : egg.many) : byW ? c.a + ' ' + (f.unit === 'ml' ? 'ml' : 'g') : (c.a === 1 ? '' : c.a + ' × ') + f.portion.slice(0, 50); o.kcal = c.kcal; o.protein = c.p; o.carbs = c.c; o.fat = c.f;
        if (await addFoodRows([o])) { toast('Added ' + f.name); done(); } else this.disabled = false;
      };
    }
    var mealFile = null; // the meal photo, kept with the food so the coach can see it
    var aiSrc = 'photo'; // where the listed items came from: 'photo' or 'voice'
    var keepPhoto = false; // true when the photo reader failed and the client logs the meal by hand
    async function savePhoto(rows) {
      try {
        var blob = await compress(mealFile), path = S.target.id + '/meals/' + date + '-' + Date.now() + '.jpg';
        var up = await sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        rows.forEach(function (o) { o.photo_path = path; });
      } catch (e) { toast('The photo couldn\'t be saved, but your food will be.'); }
    }
    // Photo: read the meal from the photo card at the top of the sheet.
    function choosePhoto() { $('fGal').value = ''; $('fGal').click(); }
    $('fPick').onclick = choosePhoto; $('fChange').onclick = choosePhoto;
    $('fGal').onchange = function () { var f = this.files[0]; if (f) photoChosen(f); };
    async function photoChosen(file) {
      keepPhoto = false; aiSrc = 'photo'; mealFile = file;
      if (vrec) { vrec.stop(); vrec = null; } $('fVr').hidden = true; $('fVoice').hidden = false; $('fHeard').innerHTML = '';
      $('fImg').src = URL.createObjectURL(file); $('fPrev').hidden = false; $('fPick').hidden = true;
      var st = $('fAi'); st.className = 'ai-status'; st.hidden = false; st.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> Looking at your meal… this usually takes 5 to 20 seconds.'; $('fItems').innerHTML = '';
        try {
          var data = await photoData(file, 1280, 0.82), r, j;
          // The free photo reader is sometimes busy for a few seconds: try up to 3 times before giving up.
          var t0 = Date.now();
          for (var att = 0; att < 3 && (att === 0 || Date.now() - t0 < 40000); att++) {
            if (att) { if (!$('fAi') || mealFile !== file) return; st.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> Still working on it… one moment.'; await new Promise(function (ok) { setTimeout(ok, att * 2500); }); }
            try {
              var ses = await sb.auth.getSession(), tok = ses.data && ses.data.session && ses.data.session.access_token;
              r = await fetch('/api/read-meal', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ image: data }) });
              j = await r.json().catch(function () { return {}; });
            } catch (ne) { r = { ok: false, status: 0 }; j = {}; }
            if (r.ok || [400, 401, 403, 413].includes(r.status)) break;
          }
          if (!$('fAi') || aiSrc !== 'photo' || mealFile !== file) return;
          if (!r.ok) throw new Error(j.error || 'failed');
          if (!j.is_food || !(j.items || []).length) { st.innerHTML = 'We couldn\'t see any food in this photo. Try another photo, or search for the food below.'; return; }
          st.className = 'ai-status ok'; st.innerHTML = '✓ Found ' + j.items.length + ' item' + (j.items.length === 1 ? '' : 's') + '. Check the portions, then add.' + (j.note ? '<br><span class="tk-small">' + esc(j.note) + '</span>' : '');
          ev('tracker_meal_photo', { items: j.items.length });
          showItems(j.items);
        } catch (e) {
          if (!$('fAi') || aiSrc !== 'photo' || mealFile !== file) return;
          st.className = 'ai-status';
          st.innerHTML = 'The photo reader is busy right now, so we couldn\'t work out the calories. You can still log this meal with your photo.<button type="button" class="tk-btn block" id="fManual" style="margin-top:10px">Log it myself, with this photo</button><button type="button" class="tk-btn ghost block" id="fRetry" style="margin-top:8px">Try the photo reader again</button>';
          $('fManual').onclick = function () { keepPhoto = true; paneCustom(); $('fPane').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
          $('fRetry').onclick = function () { photoChosen(file); };
        }
    }
      // Eggs are counted, not weighed: per large egg (about 50 g edible) and per egg white.
      var EGG = { whole: { k: 72, p: 6.3, c: 0.4, f: 4.8, one: 'whole egg', many: 'whole eggs' }, white: { k: 17, p: 3.6, c: 0.2, f: 0.1, one: 'egg white', many: 'egg whites' } };
      function isEgg(it) { return it.count != null || (/\b(eggs?|omel+ett?e?s?|frittatas?)\b/i.test(it.name) && !/eggplant|egg ?noodle|egg ?fried rice|scotch/i.test(it.name)); }
      function isShake(it) { return it.scoops != null || (/\b(protein|whey)\b.*\b(shake|drink)\b|\bwhey\b|\bprotein shake\b/i.test(it.name) && !/smoothie|bar\b|pancake|oat|cookie|yogh?urt|ice cream/i.test(it.name)); }
      function eggOpts(sel) { var o = ''; for (var n = 0; n <= 12; n++) o += '<option value="' + n + '"' + (n === sel ? ' selected' : '') + '>' + n + '</option>'; return o; }
      function showItems(items) {
        var box = $('fItems');
        items.forEach(function (it) {
          if (isShake(it)) { it.shake = true; it.sc = it.scoops || 1; it.mix = it.mixed_with === 'milk' ? 'low' : 'water'; return; }
          if (!isEgg(it)) return;
          it.egg = true; var n0 = it.count || Math.min(12, Math.max(1, Math.round((it.grams || 100) / 50))), wt = it.egg_type === 'white';
          it.eggW = wt ? 0 : n0; it.eggWh = wt ? n0 : 0;
          // Whatever the photo estimate adds on top of the eggs themselves (oil, butter, cheese) is kept, as fat.
          it.extra = Math.max(0, Math.min(200, (it.kcal || 0) - n0 * EGG[wt ? 'white' : 'whole'].k));
        });
        box.innerHTML = items.map(function (it, i) {
          var amt = it.shake
            ? '<label>Scoops <select class="tk-select fd-ai-sel" data-aisc="' + i + '">' + [1, 2, 3, 4].map(function (n) { return '<option value="' + n + '"' + (n === it.sc ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
              '<label>With <select class="tk-select fd-ai-sel" data-aimx="' + i + '"><option value="water"' + (it.mix === 'water' ? ' selected' : '') + '>Water</option><option value="low"' + (it.mix === 'low' ? ' selected' : '') + '>Low-fat milk</option><option value="full">Full-fat milk</option></select></label>' +
              '<label data-aimlw="' + i + '"' + (it.mix === 'water' ? ' hidden' : '') + '>Milk <select class="tk-select fd-ai-sel" data-aiml="' + i + '">' + [150, 200, 250, 300, 350, 400, 500].map(function (n) { return '<option value="' + n + '"' + (n === 300 ? ' selected' : '') + '>' + n + ' ml</option>'; }).join('') + '</select></label>'
            : it.egg
            ? '<label>Whole eggs <select class="tk-select fd-ai-sel" data-aie="' + i + '">' + eggOpts(it.eggW) + '</select></label>' +
              '<label>Egg whites <select class="tk-select fd-ai-sel" data-aiwh="' + i + '">' + eggOpts(it.eggWh) + '</select></label>'
            : '<label>Grams <input class="tk-input" inputmode="numeric" value="' + (it.grams || '') + '" data-aig="' + i + '"></label>';
          return '<div class="fd-ai" data-ai="' + i + '"><label class="fd-ai-chk"><input type="checkbox" checked data-aion="' + i + '"><span class="sr">Include ' + esc(it.name) + '</span></label><div class="fd-ai-main"><input class="tk-input fd-ai-name" value="' + esc(it.name) + '" aria-label="Food name" data-ain="' + i + '"><div class="fd-ai-row">' + amt + '<span class="fd-ai-k" id="aik' + i + '">' + nf(it.kcal) + ' kcal</span></div></div></div>';
        }).join('') + '<div class="fd-calc" id="fAiTot"></div><button type="button" class="tk-btn block" id="fAiAdd" style="margin-top:12px">Add to my log</button>';
        function cur(i) {
          var it = items[i], on = box.querySelector('[data-aion="' + i + '"]').checked, name = box.querySelector('[data-ain="' + i + '"]').value.trim() || it.name;
          if (it.shake) {
            var sc = +box.querySelector('[data-aisc="' + i + '"]').value || 1, mx = box.querySelector('[data-aimx="' + i + '"]').value, ml = mx === 'water' ? 0 : +box.querySelector('[data-aiml="' + i + '"]').value || 0, M = MILK[mx] || { k: 0, p: 0, c: 0, f: 0 };
            box.querySelector('[data-aimlw="' + i + '"]').hidden = mx === 'water';
            return { on: on, name: name, amount: sc + ' scoop' + (sc === 1 ? '' : 's') + ' with ' + (mx === 'water' ? 'water' : ml + ' ml ' + M.nm), kcal: Math.round(sc * SCOOP.k + ml * M.k), p: r1(sc * SCOOP.p + ml * M.p), c: r1(sc * SCOOP.c + ml * M.c), f: r1(sc * SCOOP.f + ml * M.f) };
          }
          if (it.egg) {
            var w = +box.querySelector('[data-aie="' + i + '"]').value || 0, wh = +box.querySelector('[data-aiwh="' + i + '"]').value || 0, A = EGG.whole, B = EGG.white, x = w + wh ? it.extra : 0;
            var amount = [w ? w + ' ' + (w === 1 ? A.one : A.many) : '', wh ? wh + ' ' + (wh === 1 ? B.one : B.many) : ''].filter(Boolean).join(' + ');
            return { on: on && w + wh > 0, name: name, amount: amount, kcal: Math.round(w * A.k + wh * B.k + x), p: r1(w * A.p + wh * B.p), c: r1(w * A.c + wh * B.c), f: r1(w * A.f + wh * B.f + x / 9) };
          }
          var g = num(box.querySelector('[data-aig="' + i + '"]').value), k = it.grams && g ? g / it.grams : 1;
          return { on: on, name: name, g: g, kcal: Math.round(it.kcal * k), p: it.protein != null ? r1(it.protein * k) : null, c: it.carbs != null ? r1(it.carbs * k) : null, f: it.fat != null ? r1(it.fat * k) : null };
        }
        function tot() { var t = { k: 0, p: 0 }; items.forEach(function (it, i) { var c = cur(i); $('aik' + i).textContent = nf(c.kcal) + ' kcal'; if (c.on) { t.k += c.kcal; t.p += c.p || 0; } }); $('fAiTot').innerHTML = '<b>' + nf(t.k) + ' kcal</b><span>' + r1(t.p) + ' g protein in this meal</span>'; }
        box.querySelectorAll('input, select').forEach(function (x) { x.oninput = tot; x.onchange = tot; }); tot();
        $('fAiAdd').onclick = async function () {
          var src = aiSrc;
          var rows = []; items.forEach(function (it, i) { var c = cur(i); if (!c.on) return; var o = base(); o.source = 'ai'; o.name = c.name.slice(0, 80); o.amount = c.amount ? c.amount + ' (' + src + ')' : c.g ? c.g + ' g (' + src + (src === 'photo' ? ' estimate' : '') + ')' : src + ' estimate'; o.kcal = c.kcal; o.protein = c.p; o.carbs = c.c; o.fat = c.f; rows.push(o); });
          if (!rows.length) return toast('Tick at least one item');
          this.disabled = true;
          if (mealFile && src === 'photo') await savePhoto(rows);
          if (await addFoodRows(rows)) { toast('Meal added'); done(); } else this.disabled = false;
        };
      }
    // Voice: "200 grams grilled chicken breast, 100 grams rice and 50 grams mixed vegetables" → items to check, then add.
    $('fVoice').onclick = function () {
      aiSrc = 'voice'; $('fVoice').hidden = true; $('fVr').hidden = false;
      vrec = voiceBox($('fVr'), { hint: 'Say the food and how much, e.g. grams or pieces', example: 'e.g. 200 g grilled chicken breast, 100 g rice, 50 g mixed vegetables', onSend: async function (payload) {
        var st = $('fAi'); if (!st) return; st.className = 'ai-status'; st.hidden = false; $('fHeard').innerHTML = ''; $('fItems').innerHTML = '';
        st.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> ' + (payload.audio ? 'Listening to your message…' : 'Working it out…') + ' this usually takes 5 to 15 seconds.';
        try {
          var j = await voiceRead('voice_food', payload, function () { if ($('fAi')) st.innerHTML = '<span class="ai-spin" aria-hidden="true"></span> Still working on it… one moment.'; });
          if (!$('fAi')) return;
          aiSrc = 'voice'; $('fPrev').hidden = true; $('fPick').hidden = false;
          $('fHeard').innerHTML = heardLine(j.heard);
          if (!j.is_food || !(j.items || []).length) { $('fItems').innerHTML = ''; st.innerHTML = 'We couldn\'t hear any food in that. Try again and say the food and the amount, e.g. "150 grams salmon".'; return; }
          st.className = 'ai-status ok'; st.innerHTML = '✓ Found ' + j.items.length + ' item' + (j.items.length === 1 ? '' : 's') + '. Check the amounts, then add.' + (j.note ? '<br><span class="tk-small">' + esc(j.note) + '</span>' : '');
          ev('tracker_meal_voice', { items: j.items.length, typed: !!payload.text });
          showItems(j.items);
        } catch (e) {
          if (!$('fAi')) return;
          st.innerHTML = e.status === 413 ? 'That message was too long. Please keep it under a minute.' : 'The reader is busy right now. Please try again in a moment, or search for the food below.';
        }
      } });
    }
    function paneCustom() {
      $('fPane').innerHTML = '<div class="tk-field"><label for="cN">Food</label><input class="tk-input" id="cN" maxlength="80" placeholder="e.g. Mum\'s chicken machboos"></div><div class="tk-field"><label for="cA">Amount (optional)</label><input class="tk-input" id="cA" maxlength="60" placeholder="e.g. 200 (grams) or 1 plate"></div>' +
        '<div class="tk-grid2"><div class="tk-field"><label for="cK">Calories</label><input class="tk-input" id="cK" inputmode="numeric"></div><div class="tk-field"><label for="cP">Protein g</label><input class="tk-input" id="cP" inputmode="decimal"></div><div class="tk-field"><label for="cC">Carbs g</label><input class="tk-input" id="cC" inputmode="decimal"></div><div class="tk-field"><label for="cF">Fat g</label><input class="tk-input" id="cF" inputmode="decimal"></div></div><p class="tk-small">Tip: the label on packaged food shows these numbers.</p><button type="button" class="tk-btn block" id="cAdd" style="margin-top:12px">Add</button>';
      if (keepPhoto && mealFile) { var pu = URL.createObjectURL(mealFile); $('fPane').insertAdjacentHTML('afterbegin', '<div class="b-prev" style="margin-top:8px"><img src="' + pu + '" alt="Your meal"></div><p class="tk-small">Your photo will be saved with this meal so your coach can see it. Add a name and your best guess of the calories.</p>'); }
      $('cN').focus();
      $('cAdd').onclick = async function () {
        var n = $('cN').value.trim(), k = parseInt($('cK').value, 10);
        if (!n) return toast('Enter the food name'); if (!(k >= 0 && k <= 5000)) return toast('Enter the calories');
        var o = base(); o.source = 'custom'; o.name = n; o.amount = $('cA').value.trim() || null; o.kcal = k;
        [['cP', 'protein'], ['cC', 'carbs'], ['cF', 'fat']].forEach(function (x) { var v = num($(x[0]).value); o[x[1]] = v == null ? null : r1(v); });
        this.disabled = true; if (keepPhoto && mealFile) await savePhoto([o]); if (await addFoodRows([o])) { toast('Added ' + n); done(); } else this.disabled = false;
      };
    }
    paneSearch();
    if (startTab === 'photo') choosePhoto(); else if (startTab === 'voice') $('fVoice').onclick(); else if (startTab === 'custom') paneCustom();
  }

  // ---------- PROGRESS ----------
  // ---------- PROGRESS PHOTOS: upload with a date and pose; the first and latest photo of each pose become a before & after automatically ----------
  // Saved as body_logs rows (photo only) so the coach sees them too. Path: <user>/progress/<pose>/<date>-<ts>.jpg
  var PP_POSES = [['front', 'Front'], ['side', 'Side'], ['back', 'Back']];
  function ppPose(path) { var m = /\/progress\/(front|side|back)\//.exec(path || ''); return m ? m[1] : null; }
  // Zoom & position for each photo, kept in the row's notes so client and coach see the same: '… · fit 1.30,4.0,-6.5' (zoom, x %, y %)
  function ppFit(row) { var m = /fit (\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec((row && row.notes) || ''); return m ? { z: +m[1], x: +m[2], y: +m[3] } : { z: 1, x: 0, y: 0 }; }
  function ppFitCss(f) { return f.z === 1 && !f.x && !f.y ? '' : ' style="transform:translate(' + f.x + '%,' + f.y + '%) scale(' + f.z + ')"'; }
  function ppNotes(pose, f) { return 'Progress photo · ' + pose + (f && (f.z !== 1 || f.x || f.y) ? ' · fit ' + f.z.toFixed(2) + ',' + f.x.toFixed(1) + ',' + f.y.toFixed(1) : ''); }
  function ppAll() { return (S.body || []).filter(function (b) { return ppPose(b.photo_path); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created_at < b.created_at ? -1 : 1); }); }
  function ppWeight(date) { var w = (S.body || []).filter(function (b) { return b.weight != null && b.date <= date; }); return w.length ? w[w.length - 1].weight : null; }
  function ppGap(a, b) { var d = Math.round((new Date(b) - new Date(a)) / 864e5); return d >= 14 ? Math.round(d / 7) + ' weeks' : d + (d === 1 ? ' day' : ' days'); }
  function progressPhotosHtml() {
    var all = ppAll(), other = viewingOther(), fn = other ? esc(((S.target && (S.target.name || S.target.email)) || 'Client').split(' ')[0]) : '';
    if (!S.ppPose || !all.some(function (b) { return ppPose(b.photo_path) === S.ppPose; })) { var hasP = PP_POSES.filter(function (p) { return all.some(function (b) { return ppPose(b.photo_path) === p[0]; }); })[0]; S.ppPose = hasP ? hasP[0] : (S.ppPose || 'front'); }
    var list = all.filter(function (b) { return ppPose(b.photo_path) === S.ppPose; });
    var h = '<h1 class="tk-h1">' + (other ? fn + '\'s <em>progress</em>' : 'My <em>progress</em>') + '</h1><p class="tk-sub">' + (other ? 'The whole transformation in one place: body scan, photos side by side and strength.' : 'Your whole transformation in one place: body scan, photos side by side and strength.') + '</p>' + ppTiles();
    h += '<div class="tk-card gold pp-ba"><span class="tk-tag">Before &amp; after</span><div class="chips" role="group" aria-label="Choose pose">' + PP_POSES.map(function (p) { var n = all.filter(function (b) { return ppPose(b.photo_path) === p[0]; }).length; return '<button type="button" data-ppose="' + p[0] + '" aria-pressed="' + (p[0] === S.ppPose) + '">' + p[1] + (n ? ' · ' + n : '') + '</button>'; }).join('') + '</div>';
    if (!list.length) h += '<div class="tk-empty">No ' + S.ppPose + ' photos yet. ' + (other ? 'They\'ll appear here once added.' : 'Add your first one below: it becomes your <b>before</b>.') + '</div>';
    else {
      var bi = Math.min(S.ppB != null ? S.ppB : 0, list.length - 1), ai = S.ppA != null && S.ppA < list.length ? S.ppA : list.length - 1;
      if (ai <= bi && list.length > 1) { bi = 0; ai = list.length - 1; }
      var B = list[bi], A = list.length > 1 ? list[ai] : null, slide = A && !S.ppAdj && S.ppView !== 'pair';
      if (A && !S.ppAdj) h += '<div class="pp-seg" role="group" aria-label="How to compare"><button type="button" data-ppview="slider" aria-pressed="' + slide + '">Slider</button><button type="button" data-ppview="pair" aria-pressed="' + !slide + '">Side by side</button></div>';
      function side(row, label) {
        var w = row ? ppWeight(row.date) : null;
        return '<figure class="pp-side">' + (row ? '<button type="button" class="pp-img" data-ppopen="' + esc(row.photo_path) + '" data-ppfr="' + row.id + '" aria-label="Open the ' + label + ' photo full screen"><img data-pp="' + esc(row.photo_path) + '" alt="' + label + ' photo, ' + fmtDay(row.date) + '"' + ppFitCss(ppFit(row)) + '></button>' : '<div class="pp-img pp-wait">' + ICON.camera + '<span>' + (other ? 'Waiting for the next photo' : 'Add your next photo to see your after') + '</span></div>') +
          '<figcaption><b>' + label + '</b>' + (row ? '<span>' + fmtDay(row.date, { day: 'numeric', month: 'short', year: 'numeric' }) + (w ? ' · ' + w + ' kg' : '') + '</span><button type="button" class="tk-link pp-edl" data-ppedit="' + row.id + '">' + ICON.pen + ' Edit date or photo</button>' + (S.ppAdj ? '<label class="pp-zl"><span>Zoom</span><input type="range" min="1" max="3" step="0.01" value="' + ppFit(row).z + '" data-ppz="' + row.id + '" aria-label="Zoom the ' + label + ' photo"></label>' : '') : '') + '</figcaption></figure>';
      }
      if (slide) {
        var pc = S.ppSplit == null ? 50 : S.ppSplit, wB = ppWeight(B.date), wA = ppWeight(A.date);
        h += '<div class="pp-slide" id="ppSlide" style="--p:' + pc + '%"><img data-pp="' + esc(A.photo_path) + '" alt="After photo, ' + fmtDay(A.date) + '"' + ppFitCss(ppFit(A)) + '><div class="pp-sb"><img data-pp="' + esc(B.photo_path) + '" alt="Before photo, ' + fmtDay(B.date) + '"' + ppFitCss(ppFit(B)) + '></div>' +
          '<span class="pp-lb l">Before</span><span class="pp-lb r">After</span><div class="pp-div" aria-hidden="true"><i>‹ ›</i></div>' +
          '<input type="range" class="pp-rng" id="ppRng" min="0" max="100" value="' + pc + '" aria-label="Drag to compare before and after"></div>' +
          '<div class="pp-dates"><span><b>Before</b>' + fmtDay(B.date, { day: 'numeric', month: 'short', year: 'numeric' }) + (wB ? ' · ' + wB + ' kg' : '') + '<button type="button" class="tk-link pp-edl" data-ppedit="' + B.id + '">' + ICON.pen + ' Edit</button></span><span><b>After</b>' + fmtDay(A.date, { day: 'numeric', month: 'short', year: 'numeric' }) + (wA ? ' · ' + wA + ' kg' : '') + '<button type="button" class="tk-link pp-edl" data-ppedit="' + A.id + '">' + ICON.pen + ' Edit</button></span></div>';
      } else h += '<div class="pp-pair">' + side(B, 'Before') + side(A, 'After') + '</div>';
      if (A) {
        var wb = ppWeight(B.date), wa = ppWeight(A.date), dw = wb && wa ? r1(wa - wb) : null;
        h += B.date === A.date ? '<p class="pp-same">Both photos have the same date. Tap <b>Edit date or photo</b> under the before photo and set the day it was really taken.</p>' : '<p class="pp-gap">' + ppGap(B.date, A.date) + ' apart' + (dw ? ' · ' + (dw > 0 ? '+' : '') + dw + ' kg' : '') + '</p>';
        h += S.ppAdj ? '<p class="tk-small pp-adjhint">Drag each photo to move it and use the sliders to zoom, so both look the same size.</p><div class="tk-grid2" style="margin-top:8px"><button type="button" class="tk-btn ghost" id="ppAdjReset">Reset</button><button type="button" class="tk-btn" id="ppAdjSave">Save</button></div>'
          : '<button type="button" class="tk-btn ghost block" id="ppAdj" style="margin-top:12px">' + ICON.pen + 'Zoom &amp; line up photos</button>';
        var opt = function (sel, lim) { return list.map(function (r, i) { return lim(i) ? '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + fmtDay(r.date, { day: 'numeric', month: 'short', year: 'numeric' }) + '</option>' : ''; }).join(''); };
        if (list.length > 2) h += '<div class="tk-grid2 pp-pick"><div class="tk-field"><label for="ppB">Before</label><select class="tk-select" id="ppB">' + opt(bi, function (i) { return i < ai; }) + '</select></div><div class="tk-field"><label for="ppA">After</label><select class="tk-select" id="ppA">' + opt(ai, function (i) { return i > bi; }) + '</select></div></div>';
        if (!S.ppAdj) h += '<button type="button" class="tk-btn ghost block" id="ppShare" style="margin-top:10px">' + ICON.camera + 'Save before &amp; after image</button>';
      }
    }
    h += '</div>';
    h += ppChartsHtml();
    // add a photo
    h += '<div class="tk-card" id="ppAdd"><h2 class="tk-h2" style="margin-top:0">Add a progress photo</h2>' +
      '<div class="tk-field"><span class="tk-label" id="ppPl">Pose</span><div class="chips" role="group" aria-labelledby="ppPl">' + PP_POSES.map(function (p) { return '<button type="button" data-ppnew="' + p[0] + '" aria-pressed="' + (p[0] === (S.ppNew || S.ppPose)) + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="tk-field"><label for="ppDate">Date the photo was taken</label><input class="tk-input" type="date" id="ppDate" value="' + today() + '" max="' + today() + '"></div>' +
      '<button type="button" class="qc-photo" id="ppPick" style="margin-top:12px">' + ICON.camera + '<span><b>Take or choose a photo</b><small>It\'s saved straight away. Only you and your coach can see it.</small></span></button><input type="file" id="ppFile" accept="image/*" class="sr"></div>';
    if (all.length) {
      h += '<div class="tk-card"><span class="tk-tag">All photos</span><div class="photos">' + all.slice().reverse().map(function (b) {
        var cap = fmtDay(b.date, { day: 'numeric', month: 'short', year: '2-digit' }) + ' · ' + ppPose(b.photo_path);
        return '<div class="pp-cell"><button type="button" class="ph-btn" data-ppopen="' + esc(b.photo_path) + '" aria-label="Open ' + esc(cap) + ' photo"><figure><img data-pp="' + esc(b.photo_path) + '" alt="Progress photo, ' + esc(cap) + '" loading="lazy"' + ppFitCss(ppFit(b)) + '><figcaption>' + esc(cap) + '</figcaption></figure></button><button type="button" class="pp-del" data-ppedit="' + b.id + '" aria-label="Edit, replace or delete the ' + esc(cap) + ' photo">' + ICON.pen + '</button></div>';
      }).join('') + '</div></div>';
    }
    return h;
  }
  // Headline body-scan tiles: latest value and change since the first one.
  function ppTiles() {
    var keys = ['body_fat', 'muscle_mass', 'weight', 'fat_mass', 'inbody_score'], out = '';
    keys.forEach(function (k) {
      var m = MEAS.filter(function (x) { return x[0] === k; })[0], a = series(S.body || [], k); if (!a.length) return;
      var f = +a[0][k], n = +a[a.length - 1][k], d = r1(n - f), good = d === 0 || !m[4] ? '' : d * m[4] > 0 ? ' up' : ' down';
      out += '<div class="pp-tile"><span>' + (k === 'muscle_mass' ? 'Muscle' : k === 'fat_mass' ? 'Fat mass' : k === 'body_fat' ? 'Body fat' : m[1]) + '</span><b>' + n + '<small>' + (m[2] === '/100' ? '' : m[2]) + '</small></b>' + (a.length > 1 ? '<em class="' + good + '">' + (d > 0 ? '+' : '') + d + (m[2] === '/100' ? '' : ' ' + m[2]) + '</em>' : '<em>first scan</em>') + '</div>';
    });
    if (!out) return viewingOther() ? '' : '<div class="tk-card pp-noscan"><span>No body scan yet.</span><button type="button" class="tk-link" data-gobody>Log your InBody scan or weight →</button></div>';
    var since = (S.body || []).filter(function (b) { return b.weight != null || b.body_fat != null || b.muscle_mass != null; })[0];
    return '<div class="pp-tiles">' + out + '</div><p class="tk-small pp-since">Change since ' + fmtDay(since.date, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · <button type="button" class="tk-link" data-gobody>Log a scan</button></p>';
  }
  function ppChartsHtml() {
    var B = S.body || [], mm = series(B, 'muscle_mass'), fm = series(B, 'fat_mass'), pf = series(B, 'body_fat'), w = series(B, 'weight'), h = '';
    if (mm.length > 1 || fm.length > 1) h += '<div class="tk-card"><span class="tk-tag">Muscle vs fat (kg)</span><div class="chart-box"><canvas id="dC" role="img" aria-label="Muscle and fat mass over time"></canvas></div></div>';
    if (pf.length > 1) h += '<div class="tk-card"><span class="tk-tag">Body fat %</span><div class="chart-box"><canvas id="dPF" role="img" aria-label="Body fat percentage over time"></canvas></div></div>';
    if (w.length > 1) h += '<div class="tk-card"><span class="tk-tag">Weight</span><div class="chart-box"><canvas id="dW" role="img" aria-label="Body weight over time"></canvas></div></div>';
    return h;
  }
  function ppCharts() {
    if (!window.Chart) return;
    var B = S.body || [], lab = function (arr) { return dateLabels(arr.map(function (b) { return b.date; })); }, pf = series(B, 'body_fat'), w = series(B, 'weight');
    if ($('dC')) { var comp = B.filter(function (b) { return b.muscle_mass != null || b.fat_mass != null; }); S.chart.dc = lineChart('dC', lab(comp), [{ label: 'Muscle (kg)', data: comp.map(function (b) { return b.muscle_mass == null ? null : +b.muscle_mass; }) }, { label: 'Fat (kg)', data: comp.map(function (b) { return b.fat_mass == null ? null : +b.fat_mass; }) }]); }
    if ($('dPF')) S.chart.dpf = lineChart('dPF', lab(pf), [{ label: 'Body fat (%)', data: pf.map(function (b) { return +b.body_fat; }) }]);
    if ($('dW')) S.chart.dw = lineChart('dW', lab(w), [{ label: 'Weight (kg)', data: w.map(function (b) { return +b.weight; }) }]);
  }
  async function ppUrls(paths) {
    S.ppUrl = S.ppUrl || {}; var now = Date.now();
    var need = paths.filter(function (p) { var c = S.ppUrl[p]; return !c || c.t < now - 50 * 60e3; });
    if (need.length) { var r = await sb.storage.from('progress-photos').createSignedUrls(need, 3600); (r.data || []).forEach(function (x, i) { if (x.signedUrl) S.ppUrl[need[i]] = { u: x.signedUrl, t: now }; }); }
    return S.ppUrl;
  }
  function wireProgressPhotos() {
    var v = $('view'), all = ppAll();
    v.querySelectorAll('[data-ppose]').forEach(function (b) { b.onclick = function () { S.ppPose = b.dataset.ppose; S.ppNew = S.ppPose; S.ppB = S.ppA = null; S.ppAdj = null; render(); }; });
    v.querySelectorAll('[data-ppnew]').forEach(function (b) { b.onclick = function () { S.ppNew = b.dataset.ppnew; v.querySelectorAll('[data-ppnew]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
    if ($('ppB')) $('ppB').onchange = function () { S.ppB = +this.value; render(); };
    if ($('ppA')) $('ppA').onchange = function () { S.ppA = +this.value; render(); };
    $('ppPick').onclick = function () { $('ppFile').value = ''; $('ppFile').click(); };
    $('ppFile').onchange = function () { var f = this.files[0]; if (f) ppSave(f); };
    var imgs = v.querySelectorAll('img[data-pp]'), paths = [];
    imgs.forEach(function (i) { if (paths.indexOf(i.dataset.pp) < 0) paths.push(i.dataset.pp); });
    if (paths.length) ppUrls(paths).then(function (m) { imgs.forEach(function (i) { var c = m[i.dataset.pp]; if (c) i.src = c.u; }); });
    v.querySelectorAll('[data-ppopen]').forEach(function (b) { b.onclick = async function () {
      var list = all.filter(function (x) { return ppPose(x.photo_path) === ppPose(b.dataset.ppopen); }), m = await ppUrls(list.map(function (x) { return x.photo_path; }));
      var items = list.map(function (x) { return { url: (m[x.photo_path] || {}).u, cap: fmtDay(x.date, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + ppPose(x.photo_path) }; }).filter(function (x) { return x.url; });
      var idx = list.map(function (x) { return x.photo_path; }).indexOf(b.dataset.ppopen); if (items.length) openViewer(items, Math.max(0, idx));
    }; });
    v.querySelectorAll('[data-ppedit]').forEach(function (b) { b.onclick = function () { ppEdit(b.dataset.ppedit); }; });
    if ($('ppShare')) $('ppShare').onclick = ppShareImage;
    if ($('ppAdj')) $('ppAdj').onclick = function () { S.ppAdj = {}; render(); };
    if (S.ppAdj) ppWireAdjust(v);
    v.querySelectorAll('[data-ppview]').forEach(function (b) { b.onclick = function () { S.ppView = b.dataset.ppview; render(); }; });
    v.querySelectorAll('[data-gobody]').forEach(function (b) { b.onclick = function () { go('body'); }; });
    var sl = $('ppSlide');
    if (sl) {
      var set = function (pc) { pc = Math.max(0, Math.min(100, pc)); S.ppSplit = pc; sl.style.setProperty('--p', pc + '%'); $('ppRng').value = pc; };
      var drag = false, at = function (e) { var r = sl.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
      sl.addEventListener('pointerdown', function (e) { drag = true; sl.setPointerCapture(e.pointerId); at(e); });
      sl.addEventListener('pointermove', function (e) { if (drag) at(e); });
      ['pointerup', 'pointercancel'].forEach(function (t) { sl.addEventListener(t, function () { drag = false; }); });
      $('ppRng').oninput = function () { set(+this.value); };
    }
    ppCharts();
  }
  // Line-up mode: drag a photo to move it, slider to zoom. Saved to both rows on Save.
  function ppWireAdjust(v) {
    var fits = S.ppAdj;
    function rowOf(id) { return S.body.filter(function (x) { return x.id === id; })[0]; }
    function cur(id) { return fits[id] || (fits[id] = ppFit(rowOf(id))); }
    function clamp(f) { var lim = (f.z - 1) * 50 + 12; f.x = Math.max(-lim, Math.min(lim, f.x)); f.y = Math.max(-lim, Math.min(lim, f.y)); }
    function paint(id) { var f = cur(id), img = v.querySelector('[data-ppfr="' + id + '"] img'); if (img) img.style.transform = 'translate(' + f.x + '%,' + f.y + '%) scale(' + f.z + ')'; }
    v.querySelectorAll('[data-ppfr]').forEach(function (fr) {
      var id = fr.dataset.ppfr, start = null; fr.classList.add('adj'); fr.onclick = function (e) { e.preventDefault(); };
      fr.addEventListener('pointerdown', function (e) { var f = cur(id); start = { px: e.clientX, py: e.clientY, x: f.x, y: f.y, w: fr.clientWidth, h: fr.clientHeight }; fr.setPointerCapture(e.pointerId); });
      fr.addEventListener('pointermove', function (e) { if (!start) return; var f = cur(id); f.x = start.x + (e.clientX - start.px) / start.w * 100; f.y = start.y + (e.clientY - start.py) / start.h * 100; clamp(f); paint(id); });
      ['pointerup', 'pointercancel'].forEach(function (t) { fr.addEventListener(t, function () { start = null; }); });
    });
    v.querySelectorAll('[data-ppz]').forEach(function (r) { r.oninput = function () { var f = cur(r.dataset.ppz); f.z = +r.value; clamp(f); paint(r.dataset.ppz); }; });
    $('ppAdjReset').onclick = function () { Object.keys(fits).forEach(function (id) { fits[id] = { z: 1, x: 0, y: 0 }; paint(id); }); v.querySelectorAll('[data-ppz]').forEach(function (r) { r.value = 1; fits[r.dataset.ppz] = { z: 1, x: 0, y: 0 }; paint(r.dataset.ppz); }); };
    $('ppAdjSave').onclick = async function () {
      var btn = this; btn.disabled = true;
      try {
        for (var id in fits) { var row = rowOf(id); if (!row) continue; var notes = ppNotes(ppPose(row.photo_path), fits[id]);
          if (notes === row.notes) continue; var r = await sb.from('body_logs').update({ notes: notes }).eq('id', id); if (r.error) throw r.error; row.notes = notes; }
        S.ppAdj = null; ev('tracker_progress_lineup', {}); toast('Saved'); render();
      } catch (e) { btn.disabled = false; toast('Could not save: ' + (e.message || e)); }
    };
  }
  // Edit a progress photo: replace the picture, change the pose or date, or delete it.
  async function ppEdit(id) {
    var row = S.body.filter(function (x) { return x.id === id; })[0]; if (!row) return;
    var pose = ppPose(row.photo_path), newFile = null;
    var body = '<div class="fm"><div class="pp-epv"><img id="ppEImg" alt="The progress photo"></div>' +
      '<label class="qc-photo" for="ppEFile">' + ICON.camera + '<span><b>Replace photo</b><small>Take a new one or choose one from your phone</small></span></label><input type="file" id="ppEFile" accept="image/*" class="sr">' +
      '<div class="tk-field"><span class="tk-label" id="ppEPl">Pose</span><div class="chips" role="group" aria-labelledby="ppEPl">' + PP_POSES.map(function (p) { return '<button type="button" data-ppep="' + p[0] + '" aria-pressed="' + (p[0] === pose) + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="tk-field"><label for="ppEDate">Date the photo was taken</label><input class="tk-input" type="date" id="ppEDate" value="' + esc(row.date) + '" max="' + today() + '"></div>' +
      '<button type="button" class="tk-btn block" id="ppESave">Save changes</button><button type="button" class="tk-btn ghost block fd-del" id="ppEDel">' + ICON.trash + 'Delete this photo</button></div>';
    var m = modal('Edit progress photo', body), q = function (s) { return m.querySelector(s); };
    ppUrls([row.photo_path]).then(function (u) { if (u[row.photo_path] && !newFile && q('#ppEImg')) q('#ppEImg').src = u[row.photo_path].u; });
    m.querySelectorAll('[data-ppep]').forEach(function (b) { b.onclick = function () { pose = b.dataset.ppep; m.querySelectorAll('[data-ppep]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
    q('#ppEFile').onchange = function () { var f = this.files[0]; if (!f) return; newFile = f; q('#ppEImg').src = URL.createObjectURL(f); q('.qc-photo b').textContent = 'New photo chosen · tap to change'; };
    q('#ppESave').onclick = async function () {
      var btn = this, date = q('#ppEDate').value || row.date, oldPath = row.photo_path, path = oldPath;
      if (date > today()) { toast('The date can\'t be in the future'); return; }
      if (!newFile && date === row.date && pose === ppPose(oldPath)) { m.close(); return; }
      btn.disabled = true; btn.textContent = 'Saving…';
      try {
        if (newFile || pose !== ppPose(oldPath)) {
          var blob = newFile ? await compress(newFile) : await fetch((await ppUrls([oldPath]))[oldPath].u).then(function (r) { if (!r.ok) throw new Error('could not copy the photo'); return r.blob(); });
          path = S.target.id + '/progress/' + pose + '/' + date + '-' + Date.now() + '.jpg';
          var up = await sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
        }
        var r = await sb.from('body_logs').update({ date: date, photo_path: path, notes: ppNotes(pose, newFile ? null : ppFit(row)) }).eq('id', row.id).select().single();
        if (r.error) { if (path !== oldPath) await sb.storage.from('progress-photos').remove([path]); throw r.error; }
        if (path !== oldPath) { sb.storage.from('progress-photos').remove([oldPath]); if (S.ppUrl) delete S.ppUrl[oldPath]; }
        Object.assign(row, r.data); S.body.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        S.ppPose = pose; S.ppB = S.ppA = null; ev('tracker_progress_photo_edit', { replaced: !!newFile });
        m.close(); toast('Photo updated'); render();
      } catch (e) { btn.disabled = false; btn.textContent = 'Save changes'; toast('Could not save: ' + (e.message || e)); }
    };
    q('#ppEDel').onclick = async function () {
      if (!confirmBox('Delete this progress photo? This can\'t be undone.')) return;
      var r = await sb.from('body_logs').delete().eq('id', row.id); if (r.error) { toast('Could not delete: ' + r.error.message); return; }
      sb.storage.from('progress-photos').remove([row.photo_path]);
      S.body = S.body.filter(function (x) { return x.id !== row.id; }); S.ppB = S.ppA = null; m.close(); toast('Photo deleted'); render();
    };
  }
  async function ppSave(file) {
    var pose = S.ppNew || S.ppPose || 'front', date = ($('ppDate') && $('ppDate').value) || today(), btn = $('ppPick');
    if (date > today()) date = today();
    btn.disabled = true; btn.querySelector('b').textContent = 'Saving your photo…';
    try {
      var blob = await compress(file), path = S.target.id + '/progress/' + pose + '/' + date + '-' + Date.now() + '.jpg';
      var up = await sb.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      var r = await sb.from('body_logs').insert({ user_id: S.target.id, date: date, photo_path: path, notes: 'Progress photo · ' + pose }).select().single();
      if (r.error) { await sb.storage.from('progress-photos').remove([path]); throw r.error; }
      S.body.push(r.data); S.body.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      S.ppPose = pose; S.ppB = S.ppA = null;
      var n = ppAll().filter(function (b) { return ppPose(b.photo_path) === pose; }).length;
      ev('tracker_progress_photo', { pose: pose, n: n });
      toast(n > 1 ? 'Saved. Your before & after is updated' : 'Saved. This is your before photo'); render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { btn.disabled = false; btn.querySelector('b').textContent = 'Take or choose a photo'; toast('Photo could not be saved: ' + (e.message || e)); }
  }
  // One shareable picture: before | after side by side, with the dates, in the brand colours.
  async function ppShareImage() {
    var bS = $('view').querySelectorAll('.pp-pair img'), sl = $('ppSlide'); if (sl) { var si = sl.querySelectorAll('img'); bS = [si[1], si[0]]; }
    if (bS.length < 2) return;
    var btn = $('ppShare'); btn.disabled = true;
    try {
      var load = function (src) { return fetch(src).then(function (r) { return r.blob(); }).then(function (bl) { return new Promise(function (ok, bad) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = bad; i.src = URL.createObjectURL(bl); }); }); };
      var im = await Promise.all([load(bS[0].src), load(bS[1].src)]);
      var W = 1080, H = 1350, pad = 40, top = 150, bot = 130, cw = (W - pad * 3) / 2, ch = H - top - bot;
      var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
      var gold = BR.key === 'tpr' ? getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#C9A84C' : '#C9A84C';
      x.fillStyle = getComputedStyle(document.body).backgroundColor || '#0a0a0a'; x.fillRect(0, 0, W, H);
      x.fillStyle = gold; x.font = '600 30px Inter, system-ui, sans-serif'; x.textAlign = 'center';
      x.fillText(BR.key === 'tpr' ? 'THE PILATES ROOM' : 'MR & MRS LIFESTYLE', W / 2, 62);
      x.fillStyle = '#f2ede3'; x.font = '400 56px "DM Serif Display", Georgia, serif'; x.fillText('Before & After', W / 2, 124);
      [0, 1].forEach(function (k) {
        var img = im[k], dx = pad + k * (cw + pad), row = S.body.filter(function (r) { return r.photo_path === bS[k].dataset.pp; })[0], f = ppFit(row), wt = row ? ppWeight(row.date) : null, s = Math.max(cw / img.width, ch / img.height) * f.z, iw = img.width * s, ih = img.height * s, cx = dx + cw / 2 + f.x / 100 * cw, cy = top + ch / 2 + f.y / 100 * ch;
        x.save(); x.beginPath(); if (x.roundRect) x.roundRect(dx, top, cw, ch, 22); else x.rect(dx, top, cw, ch); x.clip();
        x.drawImage(img, cx - iw / 2, cy - ih / 2, iw, ih); x.restore();
        x.fillStyle = gold; x.font = '700 30px Inter, system-ui, sans-serif'; x.fillText(k ? 'AFTER' : 'BEFORE', dx + cw / 2, top + ch + 52);
        x.fillStyle = 'rgba(242,237,227,.75)'; x.font = '400 26px Inter, system-ui, sans-serif'; x.fillText(row ? fmtDay(row.date, { day: 'numeric', month: 'short', year: 'numeric' }) + (wt ? ' · ' + wt + ' kg' : '') : '', dx + cw / 2, top + ch + 92);
      });
      var blob = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.9); });
      var f = new File([blob], 'before-and-after.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Before & after' }); } catch (e) {} }
      else { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'before-and-after.jpg'; document.body.appendChild(a); a.click(); a.remove(); toast('Image saved'); }
      ev('tracker_progress_share', {});
    } catch (e) { toast('Could not make the image. Try again in a moment.'); }
    btn.disabled = false;
  }

  function renderProgress() {
    var v = $('view'), W = S.workouts;
    var month = today().slice(0, 7), vol = 0; W.forEach(function (w) { vol += workoutVolume(w); });
    var h = progressPhotosHtml() + '<h2 class="tk-h2">Strength <em>progress</em></h2>';
    h += '<div class="tk-grid2" style="margin-top:14px"><div class="tk-stat"><b>' + W.length + '</b><span>Workouts</span></div><div class="tk-stat"><b>' + W.filter(function (w) { return w.date.slice(0, 7) === month; }).length + '</b><span>This month</span></div><div class="tk-stat"><b>' + weekStreak() + '</b><span>Week streak</span></div><div class="tk-stat"><b>' + (vol >= 1e6 ? r1(vol / 1e6) + 'M' : vol >= 1e4 ? Math.round(vol / 1e3) + 'k' : nf(vol)) + '</b><span>Kg lifted</span></div></div>';
    var wk = weekKey(today()), kW = 0, kM = 0, anyK = false;
    W.forEach(function (w) { var k = kcalOf(w); if (k == null) return; anyK = true; if (weekKey(w.date) === wk) kW += k; if (w.date.slice(0, 7) === month) kM += k; });
    h += anyK ? '<div class="tk-grid2" style="margin-top:12px"><div class="tk-stat"><b>' + nf(kW) + '</b><span>🔥 Kcal burnt this week</span></div><div class="tk-stat"><b>' + nf(kM) + '</b><span>🔥 Kcal burnt this month</span></div></div>' : (W.length ? '<p class="tk-small" style="margin-top:10px">🔥 Log your body weight in the Body tab to see calories burnt in your workouts.</p>' : '');
    var freq = {}; W.forEach(function (w) { (w.exercises || []).forEach(function (e) { var t = e.type || typeOf(e.name); if (t === 'w' || t === 'b') freq[e.name] = (freq[e.name] || 0) + 1; }); });
    var names = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; });
    if (!names.length) { h += '<div class="tk-empty">Log a few workouts and your strength charts and personal records will appear here.</div>'; v.innerHTML = h; wireProgressPhotos(); return; }
    if (!S.progEx || names.indexOf(S.progEx) < 0) S.progEx = names[0];
    h += '<div class="tk-card"><div class="tk-field" style="margin-top:0"><label for="pEx">Exercise</label><select class="tk-select" id="pEx">' + names.map(function (n) { return '<option' + (n === S.progEx ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></div>';
    var pts = [];
    W.slice().reverse().forEach(function (w) {
      var best = 0, top = 0, reps = 0, sm = null;
      (w.exercises || []).forEach(function (e) { if (e.name !== S.progEx) return; (e.sets || []).forEach(function (s) { var a = num(s.w) || 0, r = num(s.r) || 0; best = Math.max(best, e1rm(a, r)); top = Math.max(top, a); reps = Math.max(reps, r); sm = sm == null ? a : Math.max(sm, a); }); });
      if (best || top || reps) pts.push({ d: w.date, e1: r1(best), top: top, reps: reps, sm: sm || 0 });
    });
    var t = typeOf(S.progEx), assistMode = t === 'b' && pts.some(function (p) { return p.sm < 0; }) && !pts.some(function (p) { return p.top > 0; }), useReps = t === 'b' && !assistMode && !pts.some(function (p) { return p.top > 0; });
    var b = bests(S.progEx);
    if (assistMode) h += '<div class="tk-grid2" style="margin-top:10px"><div class="tk-stat"><b>' + Math.abs(b.wmax || 0) + '</b><span>Least assistance (kg)</span></div><div class="tk-stat"><b>' + b.r + '</b><span>Best reps</span></div></div>';
    else h += '<div class="tk-grid2" style="margin-top:10px"><div class="tk-stat"><b>' + (useReps ? b.r : b.w) + '</b><span>' + (useReps ? 'Best reps' : 'Heaviest (kg)') + '</span></div><div class="tk-stat"><b>' + (useReps ? pts.length : r1(b.e1) || '–') + '</b><span>' + (useReps ? 'Sessions' : 'Est. 1-rep max') + '</span></div></div>';
    h += '<div class="chart-box"><canvas id="pChart" role="img" aria-label="' + esc(S.progEx) + ' progress over time"></canvas></div><p class="tk-small">' + (assistMode ? 'Assistance used on the best set each session. Lower means stronger: the goal is zero.' : useReps ? 'Most reps in a set per session.' : 'Est. 1-rep max uses your best set each session (weight × reps), so you can compare sessions with different rep ranges.') + '</p></div>';
    h += '<div class="tk-card"><span class="tk-tag">Personal records</span>';
    names.slice(0, 25).forEach(function (n) {
      var bb = bests(n), tt = typeOf(n);
      if (!bb.set && !bb.r) return;
      if (tt === 'b' && bb.wset) { bb.set = bb.wset; bb.date = bb.wdate; }
      h += '<div class="li"><div class="grow"><b>' + esc(n) + '</b><span class="tk-small">' + (bb.set ? esc(setLabel(bb.set, tt)) + (tt === 'w' ? ' · est. 1RM ' + r1(bb.e1) + 'kg' : '') : bb.r + ' reps') + (bb.date ? ' · ' + fmtDay(bb.date, { day: 'numeric', month: 'short' }) : '') + '</span></div></div>';
    });
    h += '</div>';
    v.innerHTML = h; wireProgressPhotos();
    $('pEx').onchange = function () { S.progEx = this.value; render(); };
    if (pts.length && window.Chart) {
      var labels = dateLabels(pts.map(function (p) { return p.d; }));
      S.chart.p = assistMode ? lineChart('pChart', labels, [{ label: 'Assistance (kg)', data: pts.map(function (p) { return Math.abs(p.sm); }) }, { label: 'Reps', data: pts.map(function (p) { return p.reps; }) }]) : useReps ? lineChart('pChart', labels, [{ label: 'Reps', data: pts.map(function (p) { return p.reps; }) }]) : lineChart('pChart', labels, [{ label: 'Est. 1RM (kg)', data: pts.map(function (p) { return p.e1; }) }, { label: 'Top weight (kg)', data: pts.map(function (p) { return p.top; }) }]);
    }
  }

  // ---------- HISTORY ----------
  function renderHistory() {
    var v = $('view'); if (!S.cal) S.cal = today().slice(0, 7);
    var y = +S.cal.slice(0, 4), mo = +S.cal.slice(5, 7) - 1, first = new Date(y, mo, 1), daysIn = new Date(y, mo + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
    var byDay = {}; S.workouts.forEach(function (w) { (byDay[w.date] = byDay[w.date] || []).push(w); });
    var monthCount = S.workouts.filter(function (w) { return w.date.slice(0, 7) === S.cal; }).length;
    var h = '<h1 class="tk-h1">Training <em>history</em></h1>';
    h += '<div class="tk-card"><div class="tk-row"><button type="button" class="tk-icon-btn" id="cPrev" aria-label="Previous month">‹</button><div style="flex:1;text-align:center"><b>' + first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '</b><div class="tk-small">' + monthCount + ' workout' + (monthCount === 1 ? '' : 's') + ' · ' + weekStreak() + ' week streak</div></div><button type="button" class="tk-icon-btn" id="cNext" aria-label="Next month">›</button></div><div class="cal">';
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (d) { h += '<div class="dow" aria-hidden="true">' + d + '</div>'; });
    for (var i = 0; i < pad; i++) h += '<button type="button" class="pad" tabindex="-1" aria-hidden="true"></button>';
    for (var dd = 1; dd <= daysIn; dd++) {
      var ds = S.cal + '-' + ('0' + dd).slice(-2), has = byDay[ds];
      h += '<button type="button" class="' + (has ? 'has' : '') + (ds === today() ? ' today' : '') + '" data-day="' + ds + '"' + (S.calDay === ds ? ' aria-pressed="true"' : '') + ' aria-label="' + fmtDay(ds) + (has ? ', ' + has.length + ' workout' : '') + '">' + dd + (has ? '<i></i>' : '') + '</button>';
    }
    h += '</div>' + (S.calDay ? '<button type="button" class="tk-link" id="cAll">Show all workouts</button>' : '') + '</div>';
    var list = S.calDay ? (byDay[S.calDay] || []) : S.workouts.slice(0, 50);
    h += '<div class="tk-card"><span class="tk-tag">' + (S.calDay ? fmtDay(S.calDay) : 'Recent workouts') + '</span>';
    if (!list.length) h += '<div class="tk-empty">' + (S.calDay ? 'No workout on this day.' : 'No workouts yet. Your first one starts on the Today tab.') + '</div>';
    list.forEach(function (w) {
      var sets = 0; (w.exercises || []).forEach(function (e) { sets += (e.sets || []).length; });
      var prs = 0; (w.exercises || []).forEach(function (e) { (e.sets || []).forEach(function (s) { if (s.pr) prs++; }); });
      h += '<details class="wk"><summary><div style="flex:1;min-width:0"><b>' + esc(w.title || 'Workout') + '</b><span class="tk-small" style="display:block">' + fmtDay(w.date) + ' · ' + (w.exercises || []).length + ' exercises · ' + sets + ' sets' + (w.duration_min ? ' · ' + w.duration_min + ' min' : '') + (kcalOf(w) ? ' · ' + kcalLabel(w) : '') + '</span></div>' + (prs ? '<span class="pill gold">' + prs + ' PR</span>' : '') + '</summary><div class="wk-body">';
      (w.exercises || []).forEach(function (e) { var t = e.type || typeOf(e.name); h += '<p><b>' + esc(e.name) + '</b>: ' + (e.sets || []).map(function (s) { return esc(setLabel(s, t)) + (s.pr ? ' ★' : ''); }).join(', ') + '</p>'; });
      if (w.notes) h += '<p><b>Notes:</b> ' + esc(w.notes) + '</p>';
      h += kcalBox(w);
      h += '<button type="button" class="tk-btn sm danger" data-delw="' + w.id + '" style="margin-top:8px">Delete workout</button></div></details>';
    });
    h += '</div>';
    v.innerHTML = h;
    wireKcal(v, render);
    $('cPrev').onclick = function () { var d = new Date(y, mo - 1, 1); S.cal = iso(d).slice(0, 7); S.calDay = null; render(); };
    $('cNext').onclick = function () { var d = new Date(y, mo + 1, 1); S.cal = iso(d).slice(0, 7); S.calDay = null; render(); };
    if ($('cAll')) $('cAll').onclick = function () { S.calDay = null; render(); };
    v.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { S.calDay = S.calDay === b.dataset.day ? null : b.dataset.day; render(); }; });
    v.querySelectorAll('[data-delw]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirmBox('Delete this workout permanently?')) return;
        var r = await sb.from('workouts').delete().eq('id', b.dataset.delw); if (r.error) return toast(r.error.message);
        S.workouts = S.workouts.filter(function (w) { return w.id !== b.dataset.delw; }); toast('Workout deleted'); render();
      };
    });
  }

  // ---------- COACH: CLIENTS ----------
  async function renderClients() {
    var v = $('view');
    v.innerHTML = '<h1 class="tk-h1">Your <em>clients</em></h1><p class="tk-sub">Everyone who signed in to the tracker. Tap a client to see their workouts, weight and programme, or to log today\'s session for them.</p><div class="tk-empty">Loading clients…</div>';
    var since = new Date(); since.setDate(since.getDate() - 120);
    var q = await Promise.all([
      scoped(sb.from('profiles').select('*').neq('id', S.me.id).order('created_at', { ascending: false })),
      sb.from('workouts').select('user_id,date').gte('date', iso(since)).order('date', { ascending: false }).limit(5000),
      sb.from('body_logs').select('user_id,date,weight').not('weight', 'is', null).order('date', { ascending: true }).limit(5000),
      sb.from('programs').select('client_id,active'),
      sb.from('food_logs').select('user_id,date').gte('date', iso(since)).order('date', { ascending: false }).limit(10000)
    ]);
    if (S.tab !== 'clients') return;
    var FD = q[4].data || [];
    var REQ = (q[0].data || []).filter(function (p) { return p.access === 'pending'; }), NO = (q[0].data || []).filter(function (p) { return p.access === 'declined'; });
    var ALL = (q[0].data || []).filter(function (p) { return p.access === 'approved' || p.role === 'coach'; }), P = ALL.filter(function (p) { return !p.archived; }), GONE = ALL.filter(function (p) { return p.archived; }), W = q[1].data || [], B = q[2].data || [], PR = q[3].data || [], edit = false;
    var m30 = new Date(); m30.setDate(m30.getDate() - 30); var c30 = iso(m30);
    var rows = P.map(function (p) {
      var w = W.filter(function (x) { return x.user_id === p.id; }), b = B.filter(function (x) { return x.user_id === p.id; });
      return { p: p, last: w[0] ? w[0].date : null, n30: w.filter(function (x) { return x.date >= c30; }).length, w0: b[0], w1: b[b.length - 1], prog: PR.some(function (x) { return x.client_id === p.id && x.active; }), food: (FD.filter(function (x) { return x.user_id === p.id; })[0] || {}).date || null };
    });
    var h = '<h1 class="tk-h1">Your <em>clients</em></h1><p class="tk-sub">Everyone who signed in to the tracker. Tap a client to see their workouts, weight and programme, or to log today\'s session for them.</p>';
    h += '<div class="tk-grid3" style="margin-top:14px"><div class="tk-stat"><b>' + P.length + '</b><span>Clients</span></div><div class="tk-stat"><b>' + rows.filter(function (r) { return r.last && r.last >= iso(new Date(Date.now() - 7 * 864e5)); }).length + '</b><span>Trained 7 days</span></div><div class="tk-stat"><b>' + rows.filter(function (r) { return !r.prog; }).length + '</b><span>Need a plan</span></div></div>';
    if (REQ.length) h += '<div class="tk-card gold" style="margin-top:14px"><span class="tk-tag">Access requests (' + REQ.length + ')</span><p class="tk-small" style="margin:4px 0 6px">Signed in and waiting for you. Approve your clients; decline anyone else.</p>' + REQ.map(function (p) { return '<div class="pick-item" style="cursor:default;flex-wrap:wrap">' + avatarHtml(p, 36) + '<div style="min-width:0;margin-left:10px;flex:1"><b>' + esc(p.name || p.email) + '</b><span>' + esc(p.email) + ' · ' + esc(timeAgo(p.created_at)) + '</span></div><div class="tk-row" style="gap:6px;margin-left:auto"><button type="button" class="tk-btn sm ghost" data-acc="declined:' + p.id + '">Decline</button><button type="button" class="tk-btn sm" data-acc="approved:' + p.id + '">Approve</button></div></div>'; }).join('') + '</div>';
    h += '<button type="button" class="tk-btn block" id="cAdd" style="margin-top:12px">+ Add client</button>';
    h += '<div class="tk-field"><label for="cQ" class="sr">Search clients</label><input class="tk-input" id="cQ" type="search" placeholder="Search by name or email"></div><div class="tk-row" style="justify-content:flex-end;margin:4px 0 8px"><button type="button" class="tk-btn sm ghost" id="cEdit">Edit list</button></div><div class="tk-card" id="cList"></div><div id="cGone"></div>';
    if (NO.length) h += '<details style="margin-top:16px"><summary class="tk-small" style="cursor:pointer">Declined sign-ins (' + NO.length + ')</summary><div class="tk-card" style="margin-top:8px">' + NO.map(function (p) { return '<div class="pick-item" style="cursor:default">' + avatarHtml(p, 32) + '<div style="min-width:0;margin-left:10px"><b>' + esc(p.name || p.email) + '</b><span>' + esc(p.email) + '</span></div><button type="button" class="tk-btn sm" data-acc="approved:' + p.id + '" style="margin-left:auto">Approve</button></div>'; }).join('') + '</div></details>';
    v.innerHTML = h;
    v.querySelectorAll('[data-acc]').forEach(function (b) { b.onclick = async function () {
      var a = b.dataset.acc.split(':'), c = (q[0].data || []).filter(function (p) { return p.id === a[1]; })[0]; if (!c) return;
      if (a[0] === 'declined' && !confirmBox('Decline ' + (c.name || c.email) + '? They won\'t be able to use the tracker. You can approve them later.')) return;
      b.disabled = true; var r = await sb.from('profiles').update({ access: a[0] }).eq('id', c.id).select('access').single();
      if (r.error || !r.data || r.data.access !== a[0]) { b.disabled = false; return toast(r.error ? r.error.message : 'Could not update'); }
      toast((c.name || c.email) + (a[0] === 'approved' ? ' approved. They can use the tracker now.' : ' declined')); ev('tracker_access_' + a[0]); renderClients();
    }; });
    function draw(ql) {
      var html = rows.filter(function (r) { return !ql || ((r.p.name || '') + ' ' + r.p.email).toLowerCase().indexOf(ql) > -1; }).map(function (r) {
        var age = r.last ? Math.round((parseDay(today()) - parseDay(r.last)) / 864e5) : null;
        var pill = r.last == null ? '<span class="pill">No workouts</span>' : '<span class="pill ' + (age <= 7 ? 'ok' : age <= 14 ? 'gold' : 'warn') + '">' + daysAgo(r.last) + '</span>';
        var wt = r.w1 ? r.w1.weight + 'kg' + (r.w0 && r.w0 !== r.w1 ? ' (' + (r1(r.w1.weight - r.w0.weight) > 0 ? '+' : '') + r1(r.w1.weight - r.w0.weight) + ')' : '') : 'no weight yet';
        if (edit) return '<div class="pick-item" style="cursor:default">' + avatarHtml(r.p, 36) + '<div style="min-width:0;margin-left:10px"><b>' + esc(r.p.name || r.p.email) + '</b><span>' + esc(r.p.email) + '</span></div><button type="button" class="tk-btn sm ghost" data-remove="' + r.p.id + '" style="margin-left:auto">Remove</button></div>';
        return '<div class="cl-row"><button type="button" class="pick-item" data-client="' + r.p.id + '">' + avatarHtml(r.p, 36) + '<div style="min-width:0;margin-left:10px"><b>' + esc(r.p.name || r.p.email) + (r.p.role === 'coach' ? ' <span class="pill gold">Coach</span>' : '') + '</b><span>' + esc(r.p.email) + ' · ' + r.n30 + ' workouts in 30 days · ' + wt + (r.prog ? '' : ' · no programme') + ' · ' + (r.food ? 'food logged ' + daysAgo(r.food).toLowerCase() : 'no food logged') + '</span></div><span style="margin-left:auto">' + pill + '</span></button><button type="button" class="tk-btn sm ghost cl-food" data-cfood="' + r.p.id + '" aria-label="See ' + esc(r.p.name || r.p.email) + '\'s food history">' + ICON.history + 'Food history</button></div>';
      }).join('');
      $('cList').innerHTML = html || '<div class="tk-empty">' + (P.length ? 'No match.' : 'No clients yet. Send them the app link and ask them to sign in with Google: ' + BR.siteShort + '') + '</div>';
      $('cList').querySelectorAll('[data-client]').forEach(function (b) { b.onclick = function () { openClient(P.filter(function (p) { return p.id === b.dataset.client; })[0]); }; });
      $('cList').querySelectorAll('[data-cfood]').forEach(function (b) { b.onclick = function () { openClient(P.filter(function (p) { return p.id === b.dataset.cfood; })[0], 'food'); }; });
      $('cList').querySelectorAll('[data-remove]').forEach(function (b) { b.onclick = async function () {
        var c = P.filter(function (p) { return p.id === b.dataset.remove; })[0]; if (!c) return;
        if (!confirmBox('Remove ' + (c.name || c.email) + '? Their history is kept and you can restore them.')) return;
        b.disabled = true;
        var r = await sb.from('profiles').update({ archived: true }).eq('id', c.id);
        if (r.error) { b.disabled = false; return toast(r.error.message); }
        if (lsGet('mm_target', null) === c.id) lsSet('mm_target', null);
        toast((c.name || c.email) + ' removed'); renderClients();
      }; });
      var g = $('cGone'); if (!g) return;
      g.innerHTML = GONE.length ? '<details style="margin-top:16px"><summary class="tk-small" style="cursor:pointer">Removed clients (' + GONE.length + ')</summary><div class="tk-card" style="margin-top:8px">' + GONE.map(function (p) { return '<div class="pick-item" style="cursor:default">' + avatarHtml(p, 32) + '<div style="min-width:0;margin-left:10px"><b>' + esc(p.name || p.email) + '</b><span>' + esc(p.email) + '</span></div><button type="button" class="tk-btn sm" data-restore="' + p.id + '" style="margin-left:auto">Restore</button></div>'; }).join('') + '</div></details>' : '';
      g.querySelectorAll('[data-restore]').forEach(function (b) { b.onclick = async function () {
        b.disabled = true; var r = await sb.from('profiles').update({ archived: false }).eq('id', b.dataset.restore);
        if (r.error) { b.disabled = false; return toast(r.error.message); }
        toast('Client restored'); renderClients();
      }; });
    }
    $('cEdit').onclick = function () { edit = !edit; this.textContent = edit ? 'Done' : 'Edit list'; draw(($('cQ').value || '').toLowerCase().trim()); };
    $('cAdd').onclick = openAddClient;
    $('cQ').oninput = function () { draw(this.value.toLowerCase().trim()); };
    draw('');
  }
  async function openClient(p, tab) { S.target = p; lsSet('mm_target', p.id); S.tab = 'today'; S.openTab = tab || null; ev('tracker_coach_open_client'); $('view').innerHTML = '<div class="tk-empty">Loading…</div>'; await loadTarget(); window.scrollTo(0, 0); }

  // ---------- COACH HUB (home, workouts library, exercise library, menu, profile, invites) ----------
  var SITE = BR.site;
  var COACH_TABS = ['hub', 'clients', 'workouts', 'exercises', 'menu'];
  var SELF_TABS = ['today', 'plan', 'body', 'progress', 'history'];
  function soon(what) { toast(what + ' is coming soon'); }
  function firstName(p) { return ((p && (p.name || p.email)) || '').split(/[ @]/)[0]; }
  function avatarHtml(p, size) {
    size = size || 40;
    if (p && p.avatar_url) return '<img class="tk-ava" src="' + esc(p.avatar_url) + '" alt="" width="' + size + '" height="' + size + '" style="width:' + size + 'px;height:' + size + 'px">';
    return '<span class="tk-ava tk-ava-i" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.4) + 'px" aria-hidden="true">' + esc((firstName(p)[0] || '?').toUpperCase()) + '</span>';
  }
  function greet() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

  // ---------- website leads (saved by track.js from every website form) ----------
  var LEAD_ST = [['new', 'New'], ['contacted', 'Contacted'], ['won', 'Client'], ['lost', 'Not now'], ['spam', 'Spam']];
  async function leadsBanner() {
    if (BR.studio) return; // website leads belong to Mr & Mrs Lifestyle, not the studio app
    // watchBanner(); (Apple Watch / Whoop setup hidden for now)
    try {
      var r = await sb.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'new');
      var n = r && r.count; var el = $('leadsBanner'); if (!el || !n) return;
      el.innerHTML = '<button type="button" class="tk-card gold" id="lbOpen" style="display:block;width:100%;text-align:start;cursor:pointer"><div class="li"><div class="grow"><b>' + n + ' new website lead' + (n === 1 ? '' : 's') + '</b><span class="tk-small">Tap to see who enquired and follow up.</span></div>' + ICON.inbox + '</div></button>';
      $('lbOpen').onclick = openLeads;
    } catch (e) {}
  }
  // coach hub: reminder until Apple Watch and Whoop syncing are set up
  async function watchBanner() {
    try {
      var r = await sb.rpc('health_admin', { p_action: 'status' }); var st = r && r.data; var el = $('leadsBanner'); if (!el || !st) return;
      var whoop = !!(st.whoop_client_id && st.has_whoop_secret), apple = !!st.shortcut_url;
      var html = '<a class="tk-card' + (whoop && apple ? '' : ' gold') + '" href="/watch-setup.html" style="display:block;text-decoration:none;color:inherit"><div class="li"><div class="grow"><b>' + (whoop && apple ? 'Watch sync is on' : 'Set up Apple Watch &amp; Whoop sync') + '</b><span class="tk-small">' +
        (whoop && apple ? st.apple_clients + ' clients syncing Apple Watch · ' + st.whoop_clients + ' connected to Whoop' : 'Apple Watch: ' + (apple ? 'ready' : 'not set up') + ' · Whoop: ' + (whoop ? 'ready' : 'not set up') + '. One-time setup, then clients connect in one tap.') +
        '</span></div><span class="tk-btn sm' + (whoop && apple ? ' plain' : '') + '">' + (whoop && apple ? 'Settings' : 'Set up') + '</span></div></a>';
      var box = document.getElementById('watchBanner'); if (!box) { box = document.createElement('div'); box.id = 'watchBanner'; el.parentNode.insertBefore(box, el.nextSibling); }
      box.innerHTML = html;
    } catch (e) {}
  }
  async function openLeads() {
    var filter = 'new', rows = [];
    var m = modal('Website leads', '<div class="chips" role="group" aria-label="Filter leads" id="ldF">' + [['new', 'New']].concat(LEAD_ST.slice(1)).concat([['all', 'All']]).map(function (x, i) { return '<button type="button" aria-pressed="' + (i ? 'false' : 'true') + '" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div id="ldList"><p class="tk-muted">Loading leads…</p></div><button type="button" class="tk-btn sm ghost" id="ldCsv" style="margin-top:14px">Download all as CSV</button>');
    var r = await sb.from('leads').select('*').order('created_at', { ascending: false }).limit(500);
    if (r.error) { $('ldList').innerHTML = '<p class="tk-muted">Could not load leads: ' + esc(r.error.message) + '</p>'; return; }
    rows = r.data || [];
    function when(t) { var d = new Date(t); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
    function draw() {
      var list = rows.filter(function (x) { return filter === 'all' ? x.status !== 'spam' : x.status === filter; });
      if (!list.length) { $('ldList').innerHTML = '<div class="tk-empty">' + (filter === 'new' ? 'No new leads. New website enquiries and sign-ups appear here.' : 'Nothing here yet.') + '</div>'; return; }
      $('ldList').innerHTML = list.map(function (x) {
        var d = x.data || {}, ph = (x.phone || '').replace(/[^\d]/g, '');
        var extra = [d.goal, d.package, d.calories ? d.calories + ' kcal target' : '', d.message].filter(Boolean).map(function (t) { return esc(String(t).slice(0, 200)); }).join(' · ');
        return '<div class="tk-card" style="margin-top:10px"><div class="tk-row" style="justify-content:space-between;align-items:flex-start;gap:10px"><div style="min-width:0"><b>' + esc(x.name || 'No name') + '</b><div class="tk-small">' + when(x.created_at) + (x.language === 'ar' ? ' · Arabic' : '') + '</div></div>' +
          '<select class="tk-input" data-st="' + x.id + '" aria-label="Lead status" style="width:auto;padding:6px 8px">' + LEAD_ST.map(function (s) { return '<option value="' + s[0] + '"' + (x.status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></div>' +
          '<p class="tk-small" style="margin:8px 0 0">' + esc(x.source || x.subject || x.form || '') + (x.page ? ' · <span style="opacity:.7">' + esc(x.page) + '</span>' : '') + '</p>' +
          (extra ? '<p class="tk-small" style="margin:6px 0 0">' + extra + '</p>' : '') +
          '<div class="tk-grid2" style="margin-top:10px">' + (x.email ? '<a class="tk-btn sm" href="mailto:' + esc(x.email) + '">Email</a>' : '') + (ph ? '<a class="tk-btn sm" href="https://wa.me/' + ph + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</div>' +
          (x.email ? '<p class="tk-small" style="margin:6px 0 0;opacity:.7">' + esc(x.email) + (x.phone ? ' · ' + esc(x.phone) : '') + '</p>' : '') + '</div>';
      }).join('');
      $('ldList').querySelectorAll('[data-st]').forEach(function (sel) { sel.onchange = async function () {
        var id = sel.dataset.st, v = sel.value;
        var u = await sb.from('leads').update({ status: v }).eq('id', id);
        if (u.error) return toast(u.error.message);
        rows.forEach(function (x) { if (x.id === id) x.status = v; }); toast('Saved'); draw(); leadsBanner();
      }; });
    }
    $('ldF').querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { $('ldF').querySelectorAll('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true'); filter = b.dataset.f; draw(); }; });
    $('ldCsv').onclick = function () {
      var cols = ['created_at', 'status', 'name', 'email', 'phone', 'source', 'subject', 'page', 'language'];
      var q = function (v) { v = v == null ? '' : String(v); return '"' + v.replace(/"/g, '""') + '"'; };
      var csv = cols.join(',') + ',details\n' + rows.map(function (x) { return cols.map(function (c) { return q(x[c]); }).join(',') + ',' + q(JSON.stringify(x.data || {})); }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'website-leads.csv'; a.click();
    };
    draw();
  }

  async function renderHub() {
    var v = $('view');
    var head = '<h1 class="tk-h1">' + greet() + ', <em>' + esc(firstName(S.me)) + '</em></h1>';
    var tiles = '<div class="hub-tiles">' +
      '<button type="button" class="hub-tile" id="hAdd"><span>Add client</span>' + ICON.addUser + '</button>' +
      '<button type="button" class="hub-tile" id="hStart"><span>Start a workout</span>' + ICON.today + '</button>' +
      '<button type="button" class="hub-tile soon" id="hBook"><span>Book an activity<small>Coming soon</small></span>' + ICON.cal + '</button>' +
      '<button type="button" class="hub-tile soon" id="hChat"><span>Start chat<small>Coming soon</small></span>' + ICON.chat + '</button></div>';
    v.innerHTML = head + tiles + '<div id="leadsBanner"></div><div class="tk-empty">Loading your day…</div>';
    wireTiles();
    leadsBanner();
    var since = new Date(); since.setDate(since.getDate() - 7);
    var q = await Promise.all([
      scoped(sb.from('profiles').select('id,name,email,avatar_url').neq('id', S.me.id).eq('archived', false).eq('access', 'approved')),
      sb.from('workouts').select('user_id,date,title,duration_min,created_at').gte('date', iso(since)).order('created_at', { ascending: false }).limit(500),
      sb.from('programs').select('client_id,active'),
      sb.from('live_workouts').select('user_id,data,updated_at').neq('user_id', S.me.id),
      sb.from('client_invites').select('*').is('accepted_at', null).order('created_at', { ascending: false }),
      sb.from('habit_logs').select('user_id,date,steps,sleep,mood').neq('user_id', S.me.id).gte('date', iso(new Date(Date.now() - 14 * 864e5))).limit(5000)
    ]);
    if (S.tab !== 'hub') return;
    var P = q[0].data || [], W = q[1].data || [], PR = q[2].data || [], L = q[3].data || [], I = q[4].data || [], HL = q[5].data || [];
    if (BR.studio) { var mine = {}; P.forEach(function (p) { mine[p.id] = 1; }); W = W.filter(function (w) { return mine[w.user_id]; }); L = L.filter(function (x) { return mine[x.user_id]; }); HL = HL.filter(function (x) { return mine[x.user_id]; }); }
    function nm(id) { var p = P.filter(function (x) { return x.id === id; })[0]; return p ? (p.name || p.email) : 'A client'; }
    var trained = {}; W.forEach(function (w) { trained[w.user_id] = 1; });
    var noPlan = P.filter(function (p) { return !PR.some(function (x) { return x.client_id === p.id && x.active; }); }).length;
    var h = head + tiles + '<div id="leadsBanner"></div>';
    h += '<div class="tk-grid3" style="margin-top:14px"><button type="button" class="tk-stat hub-stat" data-go="clients"><b>' + P.length + '</b><span>Clients</span></button><button type="button" class="tk-stat hub-stat" data-go="clients"><b>' + Object.keys(trained).length + '</b><span>Trained 7 days</span></button><button type="button" class="tk-stat hub-stat" data-go="clients"><b>' + noPlan + '</b><span>Need a plan</span></button></div>';
    var now = L.filter(function (x) { return x.data && x.data.exercises && (Date.now() - new Date(x.updated_at).getTime()) < 3 * 3600e3; });
    h += '<h2 class="tk-h2 hub-h">Training now</h2><div class="tk-card">';
    if (!now.length) h += '<p class="tk-muted" style="margin:0">No one is training right now.</p>';
    now.forEach(function (x) {
      var mins = x.data.started ? Math.max(0, Math.round((Date.now() - x.data.started) / 60000)) : null;
      h += '<button type="button" class="pick-item" data-client="' + x.user_id + '"><div style="min-width:0"><b>' + esc(nm(x.user_id)) + '</b><span>' + esc(x.data.title || 'Workout') + ' · ' + (x.data.exercises || []).length + ' exercises' + (mins != null ? ' · ' + mins + ' min' : '') + '</span></div><span class="pill ok" style="margin-left:auto">Live</span></button>';
    });
    h += '</div>';
    var td = W.filter(function (w) { return w.date === today(); });
    h += '<h2 class="tk-h2 hub-h">Today\'s workouts</h2><div class="tk-card">';
    if (!td.length) h += '<p class="tk-muted" style="margin:0">No finished workouts yet today.</p>';
    td.forEach(function (w) { h += '<button type="button" class="pick-item" data-client="' + w.user_id + '" data-hist="1"><div style="min-width:0"><b>' + esc(nm(w.user_id)) + '</b><span>' + esc(w.title || 'Workout') + (w.duration_min ? ' · ' + w.duration_min + ' min' : '') + ' · ' + esc(timeAgo(w.created_at)) + '</span></div><span class="pill gold" style="margin-left:auto">Done</span></button>'; });
    h += '</div>';
    if (HL.length) {
      var nd = habitNudges(P, HL);
      h += '<h2 class="tk-h2 hub-h">Needs a nudge</h2><div class="tk-card">';
      if (!nd.length) h += '<p class="tk-muted" style="margin:0">Everyone logging habits is on track this week. 👏</p>';
      else h += '<p class="tk-small" style="margin:0 0 6px">Habits slipped this week compared with last week. A quick message now goes a long way.</p>';
      nd.forEach(function (x) { h += '<button type="button" class="pick-item" data-client="' + x.id + '" data-habits="1"><div style="min-width:0"><b>' + esc(x.name) + '</b><span>' + esc(x.why.join(' · ')) + '</span></div><span aria-hidden="true">›</span></button>'; });
      h += '</div>';
    }
    if (I.length) {
      h += '<h2 class="tk-h2 hub-h">Invited, not joined yet</h2><div class="tk-card">';
      I.forEach(function (x) { h += '<div class="tk-row" style="padding:8px 0;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b>' + esc(x.name || x.email) + '</b><div class="tk-small">' + esc(x.email) + ' · invited ' + esc(timeAgo(x.created_at)) + '</div></div><button type="button" class="tk-btn sm ghost" data-resend="' + x.id + '">Resend</button><button type="button" class="tk-icon-btn" data-uninv="' + x.id + '" aria-label="Cancel invite for ' + esc(x.name || x.email) + '">' + ICON.x + '</button></div>'; });
      h += '</div>';
    }
    v.innerHTML = h;
    wireTiles();
    leadsBanner();
    v.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
    v.querySelectorAll('[data-client]').forEach(function (b) { b.onclick = async function () { var p = await sb.from('profiles').select('*').eq('id', b.dataset.client).maybeSingle(); if (!p.data) return toast('Client not found'); await openClient(p.data); if (b.dataset.habits) { S.tab = 'habits'; render(); return; } if (b.dataset.hist) { S.tab = 'history'; render(); } }; });
    v.querySelectorAll('[data-resend]').forEach(function (b) { b.onclick = function () { var x = I.filter(function (y) { return y.id === b.dataset.resend; })[0]; shareInvite(x); }; });
    v.querySelectorAll('[data-uninv]').forEach(function (b) { b.onclick = async function () { if (!confirmBox('Cancel this invite?')) return; var r = await sb.from('client_invites').delete().eq('id', b.dataset.uninv); if (r.error) return toast(r.error.message); toast('Invite cancelled'); renderHub(); }; });
  }
  function wireTiles() {
    if ($('hAdd')) $('hAdd').onclick = openAddClient;
    if ($('hStart')) $('hStart').onclick = openStartWorkout;
    if ($('hBook')) $('hBook').onclick = function () { soon('Booking'); };
    if ($('hChat')) $('hChat').onclick = function () { soon('Chat'); };
  }
  function go(tab) { S.tab = tab; render(); window.scrollTo(0, 0); }

  async function openStartWorkout() {
    var m = modal('Start a workout', '<button type="button" class="tk-btn block" id="swMe">For myself</button><p class="tk-small" style="margin:14px 0 6px">Or log a session with a client:</p><div class="tk-field"><label for="swQ" class="sr">Search clients</label><input class="tk-input" id="swQ" type="search" placeholder="Search by name or email"></div><div id="swList"><p class="tk-muted">Loading…</p></div>');
    $('swMe').onclick = async function () { m.close(); if (viewingOther()) { S.target = S.me; lsSet('mm_target', null); await loadTarget(); } go('today'); };
    var r = await scoped(sb.from('profiles').select('*').neq('id', S.me.id).order('name'));
    var C = r.data || [];
    function draw() {
      var ql = ($('swQ').value || '').toLowerCase();
      $('swList').innerHTML = C.filter(function (c) { return !ql || ((c.name || '') + ' ' + c.email).toLowerCase().indexOf(ql) > -1; }).map(function (c) { return '<button type="button" class="pick-item" data-c="' + c.id + '">' + avatarHtml(c, 34) + '<div style="min-width:0;margin-left:10px"><b>' + esc(c.name || c.email) + '</b><span>' + esc(c.email) + '</span></div></button>'; }).join('') || '<div class="tk-empty">No clients found.</div>';
      $('swList').querySelectorAll('[data-c]').forEach(function (b) { b.onclick = async function () { m.close(); await openClient(C.filter(function (c) { return c.id === b.dataset.c; })[0]); }; });
    }
    $('swQ').oninput = draw; draw();
  }

  async function openAddClient() {
    var list = S.templates || await loadTemplates() || [];
    var m = modal('Add a client', '<p class="tk-muted">They sign in with Google using this email. Their name and programme are ready the moment they join.</p>' +
      '<div class="tk-field"><label for="iName">Client name</label><input class="tk-input" id="iName" autocomplete="off" placeholder="e.g. Sara Ahmed"></div>' +
      '<div class="tk-field"><label for="iEmail">Google email</label><input class="tk-input" id="iEmail" type="email" autocomplete="off" placeholder="name@gmail.com"></div>' +
      '<div class="tk-field"><label for="iTpl">Programme (optional)</label><select class="tk-select" id="iTpl"><option value="">No programme yet</option>' + list.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="tk-grid2" style="margin-top:16px"><button type="button" class="tk-btn plain" data-close>Cancel</button><button type="button" class="tk-btn" id="iSave">Create invite</button></div>');
    $('iSave').onclick = async function () {
      var name = $('iName').value.trim(), email = $('iEmail').value.trim().toLowerCase(), tpl = $('iTpl').value || null;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Enter a valid email'); return $('iEmail').focus(); }
      var btn = this; btn.disabled = true;
      var ex = await sb.from('profiles').select('*').eq('email', email).maybeSingle();
      if (ex.data) {
        btn.disabled = false;
        if (tpl) {
          var t = list.filter(function (x) { return x.id === tpl; })[0];
          if (!confirmBox((ex.data.name || email) + ' is already a client. Assign "' + t.name + '" to them now?')) return;
          var other = await sb.from('programs').select('id').eq('client_id', ex.data.id).eq('active', true);
          var r1 = await sb.from('programs').insert({ client_id: ex.data.id, created_by: S.me.id, template_id: t.id, name: t.name, notes: t.notes || null, days: JSON.parse(JSON.stringify(t.days || [])), active: true }).select('id').single();
          if (r1.error) return toast(r1.error.message);
          var ids = (other.data || []).map(function (x) { return x.id; }); if (ids.length) await sb.from('programs').update({ active: false }).in('id', ids);
          toast('Programme assigned to ' + (ex.data.name || email));
        } else toast((ex.data.name || email) + ' is already a client');
        m.close(); return openClient(ex.data);
      }
      var old = await sb.from('client_invites').select('id').eq('email', email).is('accepted_at', null).maybeSingle();
      var row = { email: email, name: name || null, template_id: tpl, created_by: S.me.id };
      var r = old.data ? await sb.from('client_invites').update(row).eq('id', old.data.id).select().single() : await sb.from('client_invites').insert(row).select().single();
      btn.disabled = false;
      if (r.error) return toast('Could not create the invite: ' + r.error.message);
      ev('tracker_client_invited', { with_programme: !!tpl });
      m.close(); shareInvite(r.data); if (S.tab === 'hub') renderHub();
    };
  }
  function inviteText(x) {
    return 'Hi ' + (x.name ? x.name.split(' ')[0] : 'there') + ', I\'ve set up your ' + (BR.key === 'tpr' ? 'Pilates journey' : 'training') + ' in the ' + BR.name + ' app' + (x.template_id ? ', and your programme is ready' : '') + '.\n\n1. Open ' + SITE + '\n2. Tap "Continue with Google" and sign in with ' + x.email + '\n3. Add it to your home screen so it works like an app\n\nSee you in there! ' + firstName(S.me);
  }
  function shareInvite(x) {
    var txt = inviteText(x);
    var m = modal('Send the invite', '<p class="tk-muted">Send this to ' + esc(x.name || x.email) + '. They must sign in with <b>' + esc(x.email) + '</b>.</p><div class="tk-card" style="white-space:pre-wrap;font-size:.9rem">' + esc(txt) + '</div>' +
      '<div class="tk-grid2" style="margin-top:14px"><button type="button" class="tk-btn plain" id="ivCopy">Copy message</button><a class="tk-btn" id="ivWa" href="https://wa.me/?text=' + encodeURIComponent(txt) + '" target="_blank" rel="noopener">Send on WhatsApp</a></div>');
    $('ivCopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('Copied'); }, function () { toast('Could not copy. Select the text and copy it.'); }); };
    $('ivWa').onclick = function () { ev('tracker_invite_whatsapp'); setTimeout(function () { m.close(); }, 300); };
  }

  async function renderWorkouts() {
    var v = $('view');
    v.innerHTML = '<h1 class="tk-h1">Workout <em>templates</em></h1><p class="tk-sub">Your saved programmes. Assign one to any client in two taps.</p><div class="tk-grid2" style="margin-top:12px"><button type="button" class="tk-btn" id="wNew">+ New template</button><button type="button" class="tk-btn plain" id="wFrom">Save a client\'s programme</button></div><div id="wList"><div class="tk-empty">Loading…</div></div>';
    $('wNew').onclick = function () { openBuilder(null, null, true); };
    $('wFrom').onclick = function () { toast('Open the client, go to their Plan tab and tap "Save as template"'); go('clients'); };
    var list = await loadTemplates(); if (S.tab !== 'workouts' || !list) return;
    var ar = await sb.from('programs').select('client_id,active,template_id').not('template_id', 'is', null);
    var cr = await scoped(sb.from('profiles').select('id,name,email').neq('id', S.me.id).eq('archived', false).eq('access', 'approved'));
    var A = ar.data || [], C = cr.data || [];
    var h = list.length ? '' : '<div class="tk-empty">No templates yet. Tap <b>+ New template</b>, or save a client\'s programme from their Plan tab.</div>';
    list.forEach(function (t) {
      var who = A.filter(function (x) { return x.template_id === t.id && x.active; }).map(function (x) { var c = C.filter(function (y) { return y.id === x.client_id; })[0]; return c ? (c.name || c.email) : null; }).filter(Boolean);
      h += '<div class="tk-card"><h2 class="tk-h2" style="margin:0 0 4px">' + esc(t.name) + '</h2><p class="tk-small">' + (t.days || []).length + ' days · ' + tplCount(t) + ' exercises</p>' +
        '<p class="tk-muted" style="margin:6px 0 6px">' + (t.days || []).map(function (d) { return esc(d.name || 'Day'); }).join(' · ') + '</p>' +
        '<p class="tk-small" style="margin:0 0 10px">' + (who.length ? 'Assigned to: <b>' + who.map(esc).join(', ') + '</b>' : 'Not assigned to anyone yet') + '</p>' +
        '<div class="tk-grid3"><button type="button" class="tk-btn plain sm" data-wedit="' + t.id + '">Edit</button><button type="button" class="tk-btn danger sm" data-wdel="' + t.id + '">Delete</button><button type="button" class="tk-btn sm" data-wuse="' + t.id + '">Assign</button></div></div>';
    });
    $('wList').innerHTML = h;
    function T(id) { return list.filter(function (x) { return x.id === id; })[0]; }
    v.querySelectorAll('[data-wuse]').forEach(function (b) { b.onclick = function () { openAssign(T(b.dataset.wuse)); }; });
    v.querySelectorAll('[data-wedit]').forEach(function (b) { b.onclick = function () { openBuilder(T(b.dataset.wedit), null, true); }; });
    v.querySelectorAll('[data-wdel]').forEach(function (b) { b.onclick = async function () {
      var t = T(b.dataset.wdel); if (!confirmBox('Delete the template "' + t.name + '"? Programmes already assigned to clients are not affected.')) return;
      var r = await sb.from('program_templates').delete().eq('id', t.id); if (r.error) return toast(r.error.message);
      S.templates = null; toast('Template deleted'); renderWorkouts();
    }; });
  }

  // ---------- TRAIN A MUSCLE: tap a muscle on the body map, get the exercises for it ----------
  // Our own drawn body (no outside images). Each muscle is drawn for the right side and mirrored.
  // m: keywords matched against an exercise's main muscles (the first one counts most); cats: whole categories.
  var MUS = [
    { id: 'chest', label: 'Chest', side: 'f', m: ['chest', 'upper chest', 'lower chest', 'inner chest'], cats: ['Chest'] },
    { id: 'shoulders', label: 'Shoulders', side: 'f', m: ['shoulders', 'front delts', 'side delts', 'front and side delts', 'side and rear delts', 'rotator cuff'] },
    { id: 'biceps', label: 'Biceps', side: 'f', m: ['biceps'], cats: ['Biceps'] },
    { id: 'forearms', label: 'Forearms', side: 'fb', m: ['forearms', 'grip'] },
    { id: 'abs', label: 'Abs', side: 'f', m: ['abs', 'lower abs', 'core', 'deep core'] },
    { id: 'obliques', label: 'Obliques', side: 'f', m: ['obliques'] },
    { id: 'quads', label: 'Quads', side: 'f', m: ['quads', 'legs'] },
    { id: 'adductors', label: 'Inner thighs', side: 'f', m: ['inner thighs'] },
    { id: 'calves', label: 'Calves', side: 'fb', m: ['calves'] },
    { id: 'traps', label: 'Traps', side: 'fb', m: ['traps'] },
    { id: 'reardelts', label: 'Rear delts', side: 'b', m: ['rear delts', 'side and rear delts'] },
    { id: 'upperback', label: 'Upper back', side: 'b', m: ['upper back', 'mid back'] },
    { id: 'lats', label: 'Lats', side: 'b', m: ['lats'] },
    { id: 'lowerback', label: 'Lower back', side: 'b', m: ['lower back'] },
    { id: 'triceps', label: 'Triceps', side: 'b', m: ['triceps'], cats: ['Triceps'] },
    { id: 'glutes', label: 'Glutes', side: 'b', m: ['glutes', 'glute medius'], cats: ['Glutes'] },
    { id: 'hamstrings', label: 'Hamstrings', side: 'b', m: ['hamstrings'] }
  ];
  if (BR.key === 'tpr') { // the studio's Pilates library words its muscles a little differently
    var MUS_TPR = { glutes: ['outer glutes'], reardelts: ['rear shoulders'], shoulders: ['side shoulders', 'arms'], abs: ['deep abs'], lowerback: ['back extensors', 'spine'], upperback: ['back'], adductors: ['inner and outer thighs'] };
    MUS.forEach(function (x) { if (MUS_TPR[x.id]) x.m = x.m.concat(MUS_TPR[x.id]); });
  }
  var MUSMAP = {}; MUS.forEach(function (x) { MUSMAP[x.id] = x; });
  // Right-hand half of each muscle (x from 100 to the right), in a 200 × 440 box per view.
  var BODY_F = {
    traps: ['M106,58 C114,66 124,70 136,73 L114,76 C110,72 107,66 106,58 Z'],
    shoulders: ['M137,73 C151,73 161,85 162,102 C160,111 154,117 147,120 C143,104 136,92 124,81 C127,77 131,74 137,73 Z'],
    chest: ['M102,80 L122,80 C136,88 145,101 144,118 C133,128 114,129 102,123 Z'],
    biceps: ['M147,123 C157,120 163,128 163,143 C163,159 159,170 155,177 C149,171 144,158 144,142 C144,134 145,127 147,123 Z'],
    forearms: ['M155,181 C163,184 169,198 169,213 C168,230 163,246 159,256 L151,256 C148,237 146,215 148,198 C149,190 151,184 155,181 Z'],
    abs: ['M102,128 L115,128 Q117,128 117,130 L117,145 L102,145 Z', 'M102,149 L117,149 L117,166 L102,166 Z', 'M102,170 L117,170 L117,187 L102,187 Z', 'M102,191 L117,191 L117,207 C113,216 107,221 102,223 Z'],
    obliques: ['M121,127 C133,131 141,141 142,158 C142,180 137,200 129,213 C125,206 121,196 121,186 Z'],
    adductors: ['M101,236 C107,244 110,262 110,288 C106,286 102,276 101,262 Z'],
    quads: ['M108,230 C119,224 133,224 141,233 C145,262 143,300 135,326 C127,335 117,335 112,327 C114,300 114,262 108,230 Z'],
    calves: ['M112,352 C121,347 131,350 133,366 C134,392 128,412 123,423 L115,423 C110,404 108,377 112,352 Z']
  };
  var BODY_B = {
    traps: ['M100,52 L106,58 C114,66 124,70 138,74 C128,80 118,84 112,88 C108,100 104,116 100,132 Z'],
    reardelts: ['M138,74 C152,73 161,85 162,102 C160,111 154,117 147,120 C144,106 140,94 132,84 Z'],
    upperback: ['M114,90 C121,86 128,82 133,85 C141,95 144,106 141,117 C132,116 120,114 112,111 C112,104 113,96 114,90 Z'],
    lats: ['M104,134 C106,126 109,118 112,114 C122,117 133,119 141,121 C143,142 138,166 122,186 L106,190 C105,172 104,152 104,134 Z'],
    lowerback: ['M101,170 C104,182 106,190 108,194 L120,190 C121,200 120,208 118,216 L101,216 Z'],
    triceps: ['M147,123 C157,120 163,128 163,143 C163,159 159,170 155,177 C149,171 144,158 144,142 C144,134 145,127 147,123 Z'],
    forearms: ['M155,181 C163,184 169,198 169,213 C168,230 163,246 159,256 L151,256 C148,237 146,215 148,198 C149,190 151,184 155,181 Z'],
    glutes: ['M101,221 C116,213 136,217 141,234 C145,254 135,270 119,271 C109,271 103,265 101,256 Z'],
    hamstrings: ['M105,277 C116,273 132,273 140,281 C142,304 139,322 133,334 C125,339 115,339 111,333 C105,313 103,293 105,277 Z'],
    calves: ['M110,347 C122,341 134,345 136,364 C137,384 129,398 123,405 L114,405 C108,391 106,369 110,347 Z']
  };
  // Parts that aren't muscles: head, neck, hands, knees, hips, feet, lower legs.
  var SKIN_F = ['M100,10 C112,10 119,20 119,33 C119,46 111,55 100,55 Z', 'M100,54 L107,54 L108,70 L100,74 Z', 'M152,258 L160,258 C166,266 167,276 162,282 C157,285 151,281 150,272 Z',
    'M112,328 C120,336 130,336 135,328 C137,338 135,346 131,350 C124,346 116,346 112,350 C111,343 111,335 112,328 Z', 'M100,212 C110,212 122,216 132,222 C120,224 110,228 104,234 L100,236 Z', 'M115,425 L123,425 C126,431 130,434 129,438 L112,438 C112,433 114,429 115,425 Z'];
  var SKIN_B = ['M100,10 C112,10 119,20 119,33 C119,46 111,55 100,55 Z', 'M152,258 L160,258 C166,266 167,276 162,282 C157,285 151,281 150,272 Z',
    'M112,335 C120,341 130,341 134,335 L135,346 C126,342 116,342 110,346 Z', 'M114,406 L123,406 L124,426 C127,431 131,434 130,438 L112,438 C112,431 114,426 114,406 Z'];
  function mirror(d) { return '<path d="' + d + '"/><path d="' + d + '" transform="translate(200,0) scale(-1,1)"/>'; }
  function bodyView(parts, skin, dx, label) {
    var shapes = Object.keys(parts).map(function (id) { return parts[id].map(mirror).join(''); }).join('') + skin.map(mirror).join('');
    var h = '<g transform="translate(' + dx + ',0)"><g class="mm-sil">' + shapes + '</g><g class="mm-skin">' + skin.map(mirror).join('') + '</g>';
    Object.keys(parts).forEach(function (id) { h += '<g class="mm-m" data-mus="' + id + '" role="button" tabindex="0" aria-label="' + esc(MUSMAP[id].label) + '"><title>' + esc(MUSMAP[id].label) + '</title>' + parts[id].map(mirror).join('') + '</g>'; });
    return h + '<text x="100" y="458" text-anchor="middle" class="mm-lbl">' + label + '</text></g>';
  }
  function bodyMapSvg() {
    return '<svg class="mm-svg" viewBox="0 0 420 466" role="group" aria-label="Body map. Tap a muscle to see exercises for it.">' + bodyView(BODY_F, SKIN_F, 0, 'FRONT') + bodyView(BODY_B, SKIN_B, 220, 'BACK') + '</svg>';
  }
  function exercisesFor(id) {
    var mu = MUSMAP[id]; if (!mu) return [];
    return EX.map(function (e, i) {
      if (e.cat === 'Cardio' || e.cat === 'Mobility') return null;
      var ms = String(e.m || '').toLowerCase().split(',').map(function (x) { return x.replace(/\(.*?\)/g, '').trim(); });
      var sc = 0;
      ms.forEach(function (x, j) { if (mu.m.indexOf(x) > -1) sc = Math.max(sc, j === 0 ? 3 : 1); });
      if (mu.cats && mu.cats.indexOf(e.cat) > -1) sc = Math.max(sc, 2);
      // Shoulder presses and raises belong to Shoulders, but rear-delt and trap moves go to their own muscles.
      if (id === 'shoulders' && e.cat === 'Shoulders' && !/^(rear delts|traps)/.test(ms[0])) sc = Math.max(sc, 2);
      return sc ? { e: e, sc: sc, v: vidsFor(e.name).length ? 1 : 0, i: i } : null;
    }).filter(Boolean).sort(function (a, b) { return (b.sc >= 2) - (a.sc >= 2) || b.v - a.v || b.sc - a.sc || a.i - b.i; });
  }
  // A ready-made workout: up to n exercises that are different movements (not four kinds of bench press).
  var EQUIP = /^(barbell|dumbbell|dumbbells|cable|machine|smith|ez-bar|kettlebell|single-leg|single-arm|seated|standing|lying|wide-grip|close-grip|assisted|rope|belt|weighted|band|plate|landmine|lever)$/;
  function moveKey(name) {
    var w = name.toLowerCase().replace(/\(.*?\)/g, '').split(/\s+/).filter(function (x) { return x && !EQUIP.test(x); });
    var tilt = w.indexOf('incline') > -1 ? 'incline ' : w.indexOf('decline') > -1 ? 'decline ' : '';
    return tilt + (w[w.length - 1] || name).replace(/e?s$/, '');
  }
  function varied(list, n) {
    var out = [], keys = [];
    list.forEach(function (x) { var k = moveKey(x.e.name); if (out.length < n && keys.indexOf(k) < 0) { out.push(x.e.name); keys.push(k); } });
    list.forEach(function (x) { if (out.length < Math.min(n, 3) && out.indexOf(x.e.name) < 0) out.push(x.e.name); });
    return out;
  }
  function mainL0(list) { return list.some(function (x) { return x.sc >= 2; }); }
  function openMuscleMap(startId) {
    var st = { id: null, picked: [] };
    var body = '<p class="tk-muted" style="margin:0 0 6px">Tap the muscle you want to train. We\'ll pick a workout for it, and you can change the exercises.</p>' +
      '<div class="mm-map">' + bodyMapSvg() + '</div>' +
      '<div class="chips mm-chips" role="group" aria-label="Muscles">' + MUS.map(function (x) { return '<button type="button" data-mc="' + x.id + '" aria-pressed="false">' + esc(x.label) + '</button>'; }).join('') + '</div>' +
      '<div id="mmRes"></div>';
    var m = modal('Train a muscle', body);
    m.querySelector('.modal-box').classList.add('mm-box');
    function pick(id) {
      st.id = id; var list = exercisesFor(id), main = list.filter(function (x) { return x.sc >= 2; });
      st.picked = varied(main.length ? main : list, 4);
      m.querySelectorAll('[data-mus]').forEach(function (g) { g.classList.toggle('on', g.dataset.mus === id); });
      m.querySelectorAll('[data-mc]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mc === id)); });
      ev('tracker_muscle_pick', { muscle: id });
      draw(list);
      var r = $('mmRes'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function draw(list) {
      var mu = MUSMAP[st.id], n = list.filter(function (x) { return x.sc >= 2; }).length;
      var row = function (x) {
        var e = x.e, on = st.picked.indexOf(e.name) > -1, hv = x.v;
        return '<div class="pick-row"><div class="pick-line"><button type="button" class="pick-item mm-ex' + (on ? ' on' : '') + '" data-mx="' + esc(e.name) + '" aria-pressed="' + on + '"><span class="mm-tick" aria-hidden="true">' + (on ? '✓' : '') + '</span><div><b>' + esc(e.name) + '</b><span>' + esc(e.m) + '</span></div></button>' +
          (hv ? '<button type="button" class="pill gold vid-pill pick-watch" data-watch="' + esc(e.name) + '" aria-expanded="false" aria-label="Watch the ' + esc(e.name) + ' demo">▶ Video</button>' : '') + '</div>' +
          (hv ? '<div class="pick-vid" hidden>' + videoBox(e.name, 'mm|' + e.name) + '</div>' : '') + '</div>';
      };
      var mainL = list.filter(function (x) { return x.sc >= 2; }), alsoL = list.filter(function (x) { return x.sc < 2; }).slice(0, mainL0(list) ? 8 : 30);
      var h = '<div class="mm-head"><h3 class="tk-h2">' + esc(mu.label) + '</h3><button type="button" class="tk-link" id="mmBack">↑ Change muscle</button></div>';
      if (!list.length) h += '<div class="tk-empty">No exercises for this muscle yet.</div>';
      h += mainL.map(row).join('');
      if (alsoL.length) h += '<p class="tk-label mm-also">' + (mainL.length ? 'Also works the ' + esc(mu.label.toLowerCase()) : 'Exercises') + '</p>' + alsoL.map(row).join('');
      h += '<div class="mm-go"><button type="button" class="tk-btn block" id="mmGo"></button></div>';
      $('mmRes').innerHTML = h;
      function label() { var k = st.picked.length, b = $('mmGo'); b.disabled = !k; b.textContent = !k ? 'Tick the exercises you want' : (S.draft && !S.draft.preview ? 'Add ' + k + (k === 1 ? ' exercise' : ' exercises') + ' to my workout' : 'Start workout · ' + k + (k === 1 ? ' exercise' : ' exercises')); }
      $('mmRes').querySelectorAll('[data-mx]').forEach(function (b) { b.onclick = function () {
        var nm = b.dataset.mx, i = st.picked.indexOf(nm); if (i > -1) st.picked.splice(i, 1); else st.picked.push(nm);
        var on = i < 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.querySelector('.mm-tick').textContent = on ? '✓' : ''; label();
      }; });
      wireVideos($('mmRes'));
      $('mmRes').querySelectorAll('[data-watch]').forEach(function (b) { b.onclick = function () { var pv = b.closest('.pick-row').querySelector('.pick-vid'); openHow(pv); b.setAttribute('aria-expanded', pv.hidden ? 'false' : 'true'); }; });
      label();
      $('mmBack').onclick = function () { m.querySelector('.modal-body').scrollTo({ top: 0, behavior: 'smooth' }); };
      $('mmGo').onclick = function () {
        if (!st.picked.length) return;
        var names = st.picked.slice();
        if (S.draft && !S.draft.preview) {
          names.forEach(function (nm) { S.draft.exercises.push(newDraftEx(nm)); }); saveDraft();
          m.close(); S.overview = false; S.tab = 'today'; render(); window.scrollTo(0, 0); toast('Added to your workout', true); return;
        }
        m.close();
        startDraft(null, null, { title: mu.label + ' workout', names: names });
      };
    }
    m.querySelectorAll('[data-mus]').forEach(function (g) {
      g.addEventListener('click', function () { pick(g.dataset.mus); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g.dataset.mus); } });
    });
    m.querySelectorAll('[data-mc]').forEach(function (b) { b.onclick = function () { pick(b.dataset.mc); }; });
    if (startId && MUSMAP[startId]) pick(startId);
  }

  function renderExercises() {
    var v = $('view'); S.exCat = S.exCat || 'All'; S.exQ = S.exQ || '';
    var withVid = EX.filter(function (e) { return vidsFor(e.name).length; }).length;
    v.innerHTML = '<h1 class="tk-h1">Exercise <em>library</em></h1><p class="tk-sub">' + EX.length + ' exercises, ' + withVid + ' with your own demo videos. Tap one to watch it.</p>' +
      (true ? '<button type="button" class="td-cardio td-muscle" id="xMuscle" style="margin-top:12px">' + ICON_MUSCLE + '<span><b>Pick by muscle</b><small>Tap the body to see exercises for each muscle</small></span><i aria-hidden="true">›</i></button>' : '') +
      '<div class="tk-field"><label class="sr" for="xQ">Search exercises</label><input class="tk-input" id="xQ" type="search" placeholder="Search exercises" value="' + esc(S.exQ) + '"></div>' +
      '<div class="chips" role="group" aria-label="Filter by muscle group">' + ['All', 'With video'].concat(CATS).map(function (c) { return '<button type="button" aria-pressed="' + (S.exCat === c) + '" data-xc="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div><div class="tk-card" id="xList"></div>';
    function draw() {
      var ql = S.exQ.toLowerCase().trim();
      var items = EX.filter(function (e) { return (S.exCat === 'All' || (S.exCat === 'With video' ? vidsFor(e.name).length : e.cat === S.exCat)) && (!ql || (e.name + ' ' + e.m + ' ' + e.cat).toLowerCase().indexOf(ql) > -1); });
      $('xList').innerHTML = items.slice(0, 200).map(function (e) { return '<button type="button" class="pick-item" data-xn="' + esc(e.name) + '"><div><b>' + esc(e.name) + (vidsFor(e.name).length ? ' <span class="pill gold vid-pill">▶ Video</span>' : '') + '</b><span>' + esc(e.cat) + ' · ' + esc(e.m) + '</span></div></button>'; }).join('') || '<div class="tk-empty">No match.</div>';
      $('xList').querySelectorAll('[data-xn]').forEach(function (b) { b.onclick = function () { openExercise(b.dataset.xn); }; });
    }
    if ($('xMuscle')) $('xMuscle').onclick = function () { openMuscleMap(); };
    $('xQ').oninput = function () { S.exQ = this.value; draw(); };
    v.querySelectorAll('[data-xc]').forEach(function (b) { b.onclick = function () { S.exCat = b.dataset.xc; v.querySelectorAll('[data-xc]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); draw(); }; });
    draw();
  }
  function openExercise(name) {
    var e = EX.filter(function (x) { return x.name === name; })[0] || { name: name };
    var m = modal(name, '<p class="tk-small">' + esc([e.cat, e.m].filter(Boolean).join(' · ')) + '</p>' + videoBox(name, 'lib|' + name) + (e.how ? '<p class="tk-muted" style="margin-top:10px">' + esc(e.how) + '</p>' : '') + (vidsFor(name).length ? '' : '<p class="tk-small" style="margin-top:10px">No demo video for this exercise yet.</p>'));
    var box = m.querySelector('[data-vbox]'); if (box) { wireVideos(m); playVideo(box, vidsFor(name)[0][0]); ev('tracker_video_play'); }
  }

  function renderMenu() {
    var v = $('view');
    function item(id, icon, label, sub, isSoon) { return '<button type="button" class="menu-item' + (isSoon ? ' soon' : '') + '" data-m="' + id + '">' + icon + '<span><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (isSoon ? '<span class="pill">Soon</span>' : '<span aria-hidden="true" class="menu-arrow">›</span>') + '</button>'; }
    var h = '<div class="menu-me">' + avatarHtml(S.me, 56) + '<div style="flex:1;min-width:0"><b>' + esc(S.me.name || S.me.email) + '</b><div class="tk-small">Coach · ' + esc(S.me.email) + '</div></div><button type="button" class="tk-btn sm ghost" id="mProf">Edit profile</button></div>';
    h += '<h2 class="tk-h2 hub-h">Coaching</h2><div class="menu">' +
      item('hub', ICON.hub, 'Hub', 'Your day at a glance') + item('clients', ICON.clients, 'Clients', 'Everyone you coach') + item('addclient', ICON.addUser, 'Add a client', 'Invite by email or WhatsApp') +
      item('workouts', ICON.plan, 'Workouts', 'Templates you assign') + item('exercises', ICON.today, 'Exercises', 'Library with your videos') + item('notifs', ICON.bell, 'Notifications', 'Workouts started and finished') + item('leads', ICON.inbox, 'Website leads', 'Enquiries, guide downloads and calculator sign-ups') + '</div>';
    h += '<h2 class="tk-h2 hub-h">My training</h2><div class="menu">' + item('today', ICON.today, 'Today', '') + item('plan', ICON.plan, 'My programme', '') + item('body', ICON.body, 'Body', 'Weight and measurements') + item('habits', ICON.check, 'Habits', 'Steps, water, sleep, mood') + item('food', ICON.food, 'Food log', 'Calories and macros') + item('progress', ICON.progress, 'Progress', '') + item('history', ICON.history, 'History', '') + '</div>';
    h += '<h2 class="tk-h2 hub-h">Coming soon</h2><div class="menu">' + item('s', ICON.chat, 'Chat', 'Message your clients', 1) + item('s', ICON.checkin, 'Check-ins', 'Weekly progress forms and photos', 1) + item('s', ICON.cal, 'Calendar', 'Sessions and bookings', 1) + item('s', ICON.info, 'Resources', 'Guides and files for clients', 1) + item('s', ICON.money, 'Financials', 'Payments and renewals', 1) + '</div>';
    h += '<div class="menu" style="margin-top:18px">' + item('settings', ICON.gear, 'Settings', 'Rest timer, sign out') + '<a class="menu-item" href="https://wa.me/' + BR.wa + '" target="_blank" rel="noopener">' + ICON.info + '<span><b>Support</b><small>Something not working? Tell us</small></span><span aria-hidden="true" class="menu-arrow">›</span></a></div>';
    v.innerHTML = h;
    $('mProf').onclick = openProfile;
    v.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () {
      var k = b.dataset.m;
      if (k === 's') return soon(b.querySelector('b').textContent);
      if (k === 'addclient') return openAddClient();
      if (k === 'notifs') return openNotifs();
      if (k === 'leads') return openLeads();
      if (k === 'settings') return openSettings();
      go(k);
    }; });
  }

  function openProfile() {
    var me = S.me;
    var m = modal('Your profile', '<div class="tk-row" style="gap:14px">' + '<span id="pAva">' + avatarHtml(me, 72) + '</span><div><label class="tk-btn sm ghost" for="pFile" style="cursor:pointer">Change photo</label><input type="file" id="pFile" accept="image/*" class="sr"><p class="tk-small" style="margin:6px 0 0">Your clients see this photo.</p></div></div>' +
      '<div class="tk-field"><label for="pName">Name</label><input class="tk-input" id="pName" value="' + esc(me.name || '') + '"></div>' +
      (isCoach() ? '<div class="tk-field"><label for="pBio">About you (shown to clients)</label><textarea class="tk-textarea" id="pBio" placeholder="e.g. Certified PT and nutrition coach. 10+ years helping clients build strength.">' + esc(me.bio || '') + '</textarea></div>' +
      '<div class="tk-field"><label for="pPhone">WhatsApp number</label><input class="tk-input" id="pPhone" inputmode="tel" placeholder="+971 50 000 0000" value="' + esc(me.phone || '') + '"></div>' +
      '<div class="tk-field"><label for="pIg">Instagram</label><input class="tk-input" id="pIg" placeholder="@yourhandle" value="' + esc(me.instagram || '') + '"></div>' : '') +
      '<button type="button" class="tk-btn block" id="pSave" style="margin-top:14px">Save</button>');
    var newUrl = null;
    $('pFile').onchange = async function () {
      var f = this.files && this.files[0]; if (!f) return;
      if (f.size > 8e6) return toast('Please choose a photo under 8 MB');
      toast('Uploading…');
      try {
        var blob = await shrinkImage(f, 512);
        var path = me.id + '/avatar-' + Date.now() + '.jpg';
        var up = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
        if (up.error) return toast('Upload failed: ' + up.error.message);
        newUrl = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
        $('pAva').innerHTML = avatarHtml({ avatar_url: newUrl }, 72); toast('Photo ready. Tap Save.');
      } catch (e) { toast('Could not read that photo'); }
    };
    $('pSave').onclick = async function () {
      var row = { name: $('pName').value.trim() || null };
      if (isCoach()) { row.bio = $('pBio').value.trim() || null; row.phone = $('pPhone').value.trim() || null; row.instagram = $('pIg').value.trim().replace(/^@/, '') || null; }
      if (newUrl) row.avatar_url = newUrl;
      var r = await sb.from('profiles').update(row).eq('id', me.id).select().single();
      if (r.error) return toast(r.error.message);
      S.me = r.data; if (!viewingOther()) S.target = r.data; m.close(); render(); toast('Profile saved');
    };
  }
  function shrinkImage(file, max) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s);
        var side = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = Math.min(side, max);
        var sx = (img.width - Math.min(img.width, img.height)) / 2, sy = (img.height - Math.min(img.width, img.height)) / 2, sz = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, sx, sy, sz, sz, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); c.toBlob(function (b) { b ? ok(b) : bad(); }, 'image/jpeg', 0.86);
      };
      img.onerror = bad; img.src = url;
    });
  }

  // client side: "Your coach" card
  /* The Chloe Method: a chapter every 10 completed sessions, the TPR Inner Circle from 70.
     Sessions come from Chloe's check-in (rewards card) when the client's email matches; otherwise from sessions logged here.
     Milestone gifts stay a surprise: the card only says something is waiting. */
  var CHAPTERS = ['Foundation', 'Control', 'Strength', 'Confidence', 'Refinement', 'Resilience', 'Lifestyle'];
  var JOURNEY = {};
  async function journeyCard() {
    var tid = S.target && S.target.id; if (!tid) return '';
    var n = null;
    if (JOURNEY[tid] == null) {
      try { var r = await sb.rpc('tpr_journey', { p_user: tid }); if (!r.error && r.data != null) JOURNEY[tid] = +r.data; } catch (e) {}
    }
    n = JOURNEY[tid];
    if (n == null || n < 0) n = S.workouts.length;
    var ch = Math.floor(n / 10), inner = n >= 70, chName = inner ? 'TPR Inner Circle' : CHAPTERS[Math.min(ch, 6)];
    var next = (Math.floor(n / 10) + 1) * 10, left = next - n, pct = Math.round((n % 10) * 10);
    var dots = ''; for (var i = 0; i < 10; i++) dots += '<i class="' + (i < n % 10 ? 'on' : '') + '"></i>';
    return '<div class="tk-card jr"><div class="jr-top"><span class="tk-tag">The Chloe Method</span><span class="jr-count"><b>' + n + '</b> session' + (n === 1 ? '' : 's') + '</span></div>' +
      '<h2 class="jr-ch">' + (inner ? '' : '<span>Chapter ' + (Math.min(ch, 6) + 1) + '</span>') + esc(chName) + '</h2>' +
      '<div class="jr-dots" role="img" aria-label="' + (n % 10) + ' of 10 sessions towards your next milestone">' + dots + '</div>' +
      '<p class="tk-small jr-next">' + (left === 1 ? 'One more session' : left + ' more sessions') + ' to your next milestone. Something from Chloe will be waiting on your Reformer.</p></div>';
  }
  var COACHES = null;
  async function coachCard() {
    if (isCoach()) return '';
    if (!COACHES) { var r = await sb.from('profiles').select('id,name,avatar_url,bio,phone,instagram').eq('role', 'coach'); COACHES = r.data || []; }
    var pool = COACHES.filter(function (x) { return x.name || x.bio; }); var c = (BR.coachName && pool.filter(function (x) { return (x.name || '').toLowerCase().indexOf(BR.coachName.toLowerCase()) > -1; })[0]) || pool[0]; if (!c) return '';
    var wa = (c.phone || '').replace(/[^\d]/g, '');
    if (NX) return nxCoachCard(c, wa || BR.wa);
    return '<div class="tk-card coach-card"><span class="tk-tag">Your coach</span><div class="tk-row" style="gap:12px;margin-top:8px">' + avatarHtml(c, 56) + '<div style="flex:1;min-width:0"><b>' + esc(c.name || 'Coach') + '</b>' + (c.bio ? '<p class="tk-small" style="margin:4px 0 0">' + esc(c.bio) + '</p>' : '') + '</div></div>' +
      ((wa || c.instagram) ? '<div class="tk-grid2" style="margin-top:12px">' + (wa ? '<a class="tk-btn sm" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + (c.instagram ? '<a class="tk-btn sm plain" href="https://www.instagram.com/' + encodeURIComponent(c.instagram) + '/" target="_blank" rel="noopener">Instagram</a>' : '') + '</div>' : '') + '</div>';
  }

  // ---------- settings ----------
  function openSettings() {
    var me = S.me;
    var body = '<div class="tk-field"><label for="sName">Your name</label><input class="tk-input" id="sName" value="' + esc(me.name || '') + '"></div>' +
      '<div class="tk-field"><label for="sGoal">Your goal</label><input class="tk-input" id="sGoal" value="' + esc(me.goal || '') + '" placeholder="e.g. lose 8 kg before summer"></div>' +
      '<div class="tk-field"><label for="sRest">Default rest between sets (seconds)</label><input class="tk-input" id="sRest" inputmode="numeric" value="' + lsGet('mm_rest', 90) + '"></div>' +
      '<button type="button" class="tk-btn block" id="sSave" style="margin-top:14px">Save</button>' +
      '<button type="button" class="tk-btn plain block" id="sProf" style="margin-top:10px">Profile photo' + (isCoach() ? ' and coach info' : '') + '</button>' +
      '<div class="tk-card"><b>Add the tracker to your home screen</b><p class="tk-muted" style="margin-top:4px">iPhone: open this page in Safari, tap Share, then "Add to Home Screen".<br>Android: open the Chrome menu (⋮), then "Install app" or "Add to Home screen".</p></div>' +
      '<p class="tk-small" style="margin-top:12px">Signed in as ' + esc(me.email) + '</p><button type="button" class="tk-btn danger block" id="sOut" style="margin-top:8px">Sign out</button>';
    var m = modal('Settings', body);
    $('sSave').onclick = async function () {
      var rest = parseInt($('sRest').value, 10); if (rest > 0 && rest < 900) lsSet('mm_rest', rest);
      var r = await sb.from('profiles').update({ name: $('sName').value.trim() || null, goal: $('sGoal').value.trim() || null }).eq('id', me.id).select().single();
      if (r.error) return toast(r.error.message);
      S.me = r.data; if (!viewingOther()) S.target = r.data; m.close(); render(); toast('Saved');
    };
    $('sOut').onclick = signOut;
    $('sProf').onclick = function () { m.close(); openProfile(); };
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('gear').innerHTML = ICON.gear; $('gear').onclick = function () { if (S.me) openSettings(); };
    boot();
  });
  setInterval(function () { if (S.draft && !S.overview && S.tab === 'today' && !document.querySelector('.modal') && document.activeElement && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { var el = document.querySelector('.tk-row.tk-small span:nth-child(2)'); if (el) el.textContent = '· ' + elapsedLabel(S.draft.started); } }, 30000);
})();
