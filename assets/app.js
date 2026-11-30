/* Legal Aspects of Business — study site behaviour + progress tracker */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- utils */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function fmtDur(sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec > 0 ? "<1m" : "0m";
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? h + "h " + pad(m) + "m" : m + "m";
  }
  function fmtTime(ts) { var d = new Date(ts); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function fmtDate(ts) { return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  function ago(ts) {
    var s = (Date.now() - ts) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    var d = Math.round(s / 86400); return d === 1 ? "yesterday" : d + " days ago";
  }

  var PAGE = document.body.getAttribute("data-page");
  var MANIFEST = window.LAB_MANIFEST || [];
  var UNIT = null;
  MANIFEST.forEach(function (u) { if (u.slug === PAGE) UNIT = u; });

  /* ------------------------------------------------------- progress store */
  var KEY = "lab-progress-v1";
  function blank() { return { version: 1, created: Date.now(), units: {}, days: {}, sessions: [], lastPage: null }; }
  function load() {
    var st = lsGet(KEY, null);
    if (!st || typeof st !== "object" || !st.units) {
      st = blank();
      // migrate the older "units studied" flags
      var legacy = lsGet("lab-done", null);
      if (legacy) {
        MANIFEST.forEach(function (u) {
          if (legacy[u.slug]) {
            var unit = st.units[u.slug] = { done: {}, q: {}, time: 0 };
            u.sections.forEach(function (s) { unit.done[s.id] = Date.now(); });
          }
        });
      }
      lsSet(KEY, st);
    }
    st.days = st.days || {}; st.sessions = st.sessions || [];
    return st;
  }
  // read-modify-write so two open tabs don't overwrite each other
  function update(fn) { var st = load(); fn(st); lsSet(KEY, st); return st; }
  function unitOf(st, slug) {
    var u = st.units[slug] || (st.units[slug] = {});
    u.done = u.done || {}; u.q = u.q || {}; u.time = u.time || 0;
    return u;
  }
  function unitPct(st, m) {
    var u = st.units[m.slug]; if (!u || !m.sections.length) return 0;
    var n = 0; m.sections.forEach(function (s) { if (u.done && u.done[s.id]) n++; });
    return Math.round(n / m.sections.length * 100);
  }
  function totals(st) {
    var done = 0, all = 0, q = 0, qAll = 0, time = 0;
    MANIFEST.forEach(function (m) {
      var u = st.units[m.slug] || {};
      all += m.sections.length; qAll += m.questions;
      m.sections.forEach(function (s) { if (u.done && u.done[s.id]) done++; });
      q += Object.keys(u.q || {}).length;
    });
    Object.keys(st.units).forEach(function (k) { time += st.units[k].time || 0; });
    return { done: done, all: all, pct: all ? Math.round(done / all * 100) : 0, q: q, qAll: qAll, time: time };
  }
  function streak(st) {
    var d = new Date(), n = 0;
    if ((st.days[dayKey(d)] || 0) < 300) d.setDate(d.getDate() - 1); // today not yet counted is fine
    while ((st.days[dayKey(d)] || 0) >= 300) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ------------------------------------------------------- general UI bits */
  document.querySelectorAll("article table").forEach(function (t) {
    if (t.parentElement.classList.contains("table-wrap")) return;
    var w = document.createElement("div"); w.className = "table-wrap";
    t.parentNode.insertBefore(w, t); w.appendChild(t);
  });
  // wide tables keep readable column widths on phones (they scroll sideways instead of squashing)
  document.querySelectorAll("article table").forEach(function (t) {
    var row = t.querySelector("tr"); if (!row) return;
    var cols = row.children.length;
    if (cols >= 4) t.style.minWidth = (cols * 128) + "px";
    else if (cols === 3) t.style.minWidth = "420px";
  });

  var themeBtn = document.querySelector(".theme-btn");
  themeBtn && themeBtn.addEventListener("click", function () {
    var cur = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = cur;
    try { localStorage.setItem("lab-theme", cur); } catch (e) {}
  });

  var menuBtn = document.querySelector(".menu-btn");
  function closeMenu() { document.body.classList.remove("menu-open"); menuBtn && menuBtn.setAttribute("aria-expanded", "false"); }
  menuBtn && menuBtn.addEventListener("click", function () {
    var open = document.body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.querySelector(".overlay").addEventListener("click", closeMenu);
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closeMenu(); });
  window.addEventListener("resize", function () { if (window.innerWidth > 860) closeMenu(); });
  document.querySelectorAll(".nav a").forEach(function (a) { a.addEventListener("click", closeMenu); });

  var bar = document.querySelector(".progress-bar span");
  var topBtn = document.querySelector(".top-btn");
  function onScrollUI() {
    var h = document.documentElement;
    bar.style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) * 100) + "%";
    topBtn.classList.toggle("show", h.scrollTop > 800);
  }
  window.addEventListener("scroll", onScrollUI, { passive: true }); onScrollUI();
  topBtn.addEventListener("click", function () { window.scrollTo({ top: 0 }); });

  var rt = document.querySelector("[data-read-time]");
  if (rt) {
    var words = (document.querySelector("article").innerText || "").split(/\s+/).length;
    rt.textContent = "≈ " + Math.max(1, Math.round(words / 200)) + " min read";
  }

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a"));
  if (tocLinks.length && "IntersectionObserver" in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[decodeURIComponent(a.getAttribute("href").slice(1))] = a; });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && map[en.target.id]) {
          tocLinks.forEach(function (a) { a.classList.remove("on"); });
          map[en.target.id].classList.add("on");
        }
      });
    }, { rootMargin: "-70px 0px -70% 0px" });
    document.querySelectorAll("article h2[id], article h3[id]").forEach(function (h) { obs.observe(h); });
  }

  /* ------------------------------------------------ section "Mark done" UI */
  function renderAll() {
    var st = load(), t = totals(st);
    document.querySelectorAll("[data-overall]").forEach(function (el) { el.textContent = t.pct + "%"; });
    document.querySelectorAll("[data-progress-bar]").forEach(function (el) { el.style.width = t.pct + "%"; });
    document.querySelectorAll("[data-today]").forEach(function (el) { el.textContent = "Today: " + fmtDur(st.days[dayKey()] || 0); });
    var sk = streak(st);
    document.querySelectorAll("[data-streak]").forEach(function (el) { el.textContent = sk ? "🔥 " + sk + "-day streak" : ""; });
    MANIFEST.forEach(function (m) {
      var p = unitPct(st, m);
      document.querySelectorAll('[data-pct="' + m.slug + '"]').forEach(function (el) {
        el.textContent = p === 100 ? "✓" : p > 0 ? p + "%" : "";
        el.classList.toggle("full", p === 100);
      });
    });
    if (UNIT) {
      var u = st.units[UNIT.slug] || {}, done = u.done || {};
      document.querySelectorAll(".sec-done").forEach(function (b) {
        var on = !!done[b.getAttribute("data-sec")];
        b.classList.toggle("on", on);
        b.textContent = on ? "✓ Done" : "Mark done";
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      UNIT.sections.forEach(function (s) {
        var a = document.querySelector('.toc a[href="#' + s.id + '"]');
        if (a) a.classList.toggle("sec-ok", !!done[s.id]);
      });
      var p = unitPct(st, UNIT);
      document.querySelectorAll("[data-mark]").forEach(function (b) {
        b.classList.toggle("on", p === 100);
        b.textContent = p === 100 ? "✓ Unit complete (click to clear)" : "Mark all sections as studied (" + p + "% done)";
      });
      var up = document.querySelector("[data-unit-pct]");
      if (up) up.textContent = p + "% complete";
    }
    if (PAGE === "progress") renderDashboard();
  }

  if (UNIT) {
    // unit-progress pill in the page header
    var meta = document.querySelector(".unit-meta");
    if (meta) { var sp = document.createElement("span"); sp.className = "unit-pct"; sp.setAttribute("data-unit-pct", ""); meta.appendChild(sp); }
    UNIT.sections.forEach(function (s) {
      var h = document.getElementById(s.id); if (!h) return;
      var b = document.createElement("button");
      b.type = "button"; b.className = "sec-done"; b.setAttribute("data-sec", s.id);
      b.title = "Mark this section as studied";
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        update(function (st) {
          var u = unitOf(st, UNIT.slug);
          if (u.done[s.id]) delete u.done[s.id]; else u.done[s.id] = Date.now();
        });
        renderAll();
      });
      h.classList.add("has-done"); h.appendChild(b);
    });
    document.querySelectorAll("[data-mark]").forEach(function (b) {
      b.addEventListener("click", function () {
        update(function (st) {
          var u = unitOf(st, UNIT.slug), all = UNIT.sections.every(function (s) { return u.done[s.id]; });
          UNIT.sections.forEach(function (s) { if (all) delete u.done[s.id]; else if (!u.done[s.id]) u.done[s.id] = Date.now(); });
        });
        renderAll();
      });
    });
    // practice questions: opening a model answer counts as an attempt
    document.querySelectorAll("details.question").forEach(function (d, i) {
      d.addEventListener("toggle", function () {
        if (!d.open) return;
        update(function (st) { var u = unitOf(st, UNIT.slug); if (!u.q[i]) u.q[i] = Date.now(); });
        d.classList.add("attempted");
      });
      var st0 = load(), u0 = st0.units[UNIT.slug];
      if (u0 && u0.q && u0.q[i]) d.classList.add("attempted");
    });
  }

  /* ------------------------------------------------- Simple Notes: tabs */
  var tabsRoot = document.querySelector(".easy-tabs");
  if (tabsRoot) {
    var panels = Array.prototype.slice.call(tabsRoot.querySelectorAll(".easy-panel"));
    var bar2 = document.createElement("div");
    bar2.className = "unit-tabs"; bar2.setAttribute("role", "tablist"); bar2.setAttribute("aria-label", "Units");
    panels.forEach(function (pn, i) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "tab"); b.id = "tab-" + pn.id;
      b.setAttribute("aria-controls", pn.id);
      b.innerHTML = "<b>" + esc(pn.getAttribute("data-tab")) + "</b>" + esc(pn.getAttribute("data-label"));
      b.addEventListener("click", function () { activate(i, true); history.replaceState(null, "", "#" + pn.id); });
      bar2.appendChild(b);
      pn.setAttribute("role", "tabpanel"); pn.setAttribute("aria-labelledby", b.id);
      // previous / next unit buttons at the end of each panel
      var nav = document.createElement("div"); nav.className = "panel-nav";
      if (i > 0) nav.innerHTML += '<button type="button" class="prev" data-go="' + (i - 1) + '"><small>Previous</small>← Unit ' + esc(panels[i - 1].getAttribute("data-tab")) + ': ' + esc(panels[i - 1].getAttribute("data-label")) + '</button>';
      if (i < panels.length - 1) nav.innerHTML += '<button type="button" class="next" data-go="' + (i + 1) + '"><small>Next</small>Unit ' + esc(panels[i + 1].getAttribute("data-tab")) + ': ' + esc(panels[i + 1].getAttribute("data-label")) + ' →</button>';
      pn.appendChild(nav);
    });
    tabsRoot.parentNode.insertBefore(bar2, tabsRoot);
    tabsRoot.addEventListener("click", function (ev) {
      var g = ev.target.closest("[data-go]"); if (!g) return;
      var i = +g.getAttribute("data-go"); activate(i, true); history.replaceState(null, "", "#" + panels[i].id);
    });
    bar2.addEventListener("keydown", function (ev) {
      var cur = panels.findIndex(function (p) { return !p.hidden; });
      if (ev.key === "ArrowRight" && cur < panels.length - 1) { activate(cur + 1, true); bar2.children[cur + 1].focus(); }
      if (ev.key === "ArrowLeft" && cur > 0) { activate(cur - 1, true); bar2.children[cur - 1].focus(); }
    });
    var tocTop = Array.prototype.slice.call(document.querySelectorAll(".toc > ul > li"));
    var activate = function (i, scroll) {
      panels.forEach(function (pn, j) {
        pn.hidden = j !== i;
        var b = bar2.children[j];
        b.setAttribute("aria-selected", j === i ? "true" : "false");
        b.tabIndex = j === i ? 0 : -1;
      });
      bar2.children[i].scrollIntoView({ block: "nearest", inline: "center" });
      var h2 = panels[i].querySelector("h2");
      tocTop.forEach(function (li) {
        var a = li.querySelector("a"); li.hidden = !(h2 && a && a.getAttribute("href") === "#" + h2.id);
      });
      try { localStorage.setItem("lab-easy-tab", panels[i].id); } catch (e) {}
      if (scroll) {
        var y = bar2.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(bar2).top || 0);
        if (window.scrollY > y) window.scrollTo({ top: y });
      }
    };
    var fromHash = function () {
      var id = decodeURIComponent(location.hash.slice(1)); if (!id) return false;
      var el = document.getElementById(id); if (!el) return false;
      var pn = el.classList.contains("easy-panel") ? el : el.closest(".easy-panel"); if (!pn) return false;
      activate(panels.indexOf(pn), false);
      if (pn !== el) setTimeout(function () { el.scrollIntoView(); }, 30);
      return true;
    };
    window.addEventListener("hashchange", fromHash);
    if (!fromHash()) {
      var saved = null; try { saved = localStorage.getItem("lab-easy-tab"); } catch (e) {}
      var si = panels.findIndex(function (p) { return p.id === saved; });
      activate(si >= 0 ? si : 0, false);
    }
  }

  /* --------------------------------------------- time & session tracking */
  var TICK = 5, IDLE = 120000, GAP = 30 * 60 * 1000;
  var lastAct = Date.now();
  ["scroll", "mousemove", "mousedown", "keydown", "touchstart", "wheel"].forEach(function (ev) {
    window.addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true });
  });
  function tick() {
    if (document.visibilityState !== "visible" || !document.hasFocus() || Date.now() - lastAct > IDLE) return;
    var now = Date.now();
    update(function (st) {
      var u = unitOf(st, PAGE);
      u.time += TICK; u.last = now;
      var dk = dayKey(); st.days[dk] = (st.days[dk] || 0) + TICK;
      var cur = st.sessions[st.sessions.length - 1];
      if (!cur || now - cur.e > GAP) { cur = { s: now - TICK * 1000, e: now, t: 0, p: [] }; st.sessions.push(cur); }
      cur.e = now; cur.t += TICK;
      if (cur.p.indexOf(PAGE) < 0) cur.p.push(PAGE);
      if (st.sessions.length > 300) st.sessions = st.sessions.slice(-300);
    });
    renderSidebarOnly();
  }
  function renderSidebarOnly() {
    var st = load();
    document.querySelectorAll("[data-today]").forEach(function (el) { el.textContent = "Today: " + fmtDur(st.days[dayKey()] || 0); });
    var sk = streak(st);
    document.querySelectorAll("[data-streak]").forEach(function (el) { el.textContent = sk ? "🔥 " + sk + "-day streak" : ""; });
    if (PAGE === "progress") renderDashboard();
  }
  setInterval(tick, TICK * 1000);

  /* ------------------------------------------------ resume / last position */
  function currentSection() {
    if (!UNIT) return null;
    var best = null;
    UNIT.sections.forEach(function (s) {
      var h = document.getElementById(s.id);
      if (h && h.getBoundingClientRect().top < 140) best = s;
    });
    return best;
  }
  var posTimer = null;
  function savePos() {
    if (!UNIT || resumeShown) return;
    var sec = currentSection(), y = window.scrollY;
    update(function (st) {
      var u = unitOf(st, UNIT.slug);
      u.pos = { y: y, anchor: sec ? sec.id : "", title: sec ? sec.title : "", ts: Date.now() };
      st.lastPage = { slug: UNIT.slug, title: UNIT.title, unit: UNIT.unit, anchor: sec ? sec.id : "", section: sec ? sec.title : "", ts: Date.now() };
    });
  }
  window.addEventListener("scroll", function () { clearTimeout(posTimer); posTimer = setTimeout(savePos, 800); }, { passive: true });

  var resumeShown = false;
  if (UNIT) {
    var stR = load(), uR = stR.units[UNIT.slug];
    update(function (st) { var u = unitOf(st, UNIT.slug); u.visits = (u.visits || 0) + 1; });
    if (!location.hash && uR && uR.pos && uR.pos.y > 700) {
      resumeShown = true;
      var toast = document.createElement("div");
      toast.className = "resume-toast";
      toast.innerHTML = '<div><small>Last time you were reading</small><b>' + esc(uR.pos.title || "this unit") + '</b><small>' + ago(uR.pos.ts) + '</small></div>' +
        '<button class="rt-go">Resume</button><button class="rt-x" aria-label="Dismiss">✕</button>';
      document.body.appendChild(toast);
      var closeToast = function () { toast.classList.add("hide"); resumeShown = false; setTimeout(function () { toast.remove(); }, 400); };
      toast.querySelector(".rt-go").addEventListener("click", function () { window.scrollTo({ top: uR.pos.y, behavior: "smooth" }); closeToast(); });
      toast.querySelector(".rt-x").addEventListener("click", closeToast);
      setTimeout(function () { if (document.body.contains(toast)) closeToast(); }, 15000);
    } else {
      // record arrival so "continue" points here even without scrolling
      setTimeout(savePos, 1500);
    }
  }

  function resumeCardHTML(st) {
    var lp = st.lastPage;
    if (!lp) return '<div class="resume-card empty"><div><small>Start studying</small><b>Begin with Unit 1: Legal Systems &amp; Concepts</b></div><a class="rc-btn" href="unit-1.html">Start →</a></div>';
    var href = lp.slug + ".html" + (lp.anchor ? "#" + lp.anchor : "");
    return '<div class="resume-card"><div><small>Continue where you left off · ' + ago(lp.ts) + '</small><b>Unit ' + lp.unit + ': ' + esc(lp.title) + '</b>' +
      (lp.section ? '<span>' + esc(lp.section) + '</span>' : "") + '</div><a class="rc-btn" href="' + href + '">Continue →</a></div>';
  }
  if (PAGE === "index") {
    var art = document.querySelector("article .page-head");
    if (art) {
      var wrap = document.createElement("div"); wrap.className = "home-progress";
      var stH = load(), tH = totals(stH);
      wrap.innerHTML = resumeCardHTML(stH) +
        '<a class="home-stats" href="progress.html"><span><b>' + tH.pct + '%</b> complete</span><span><b>' + tH.done + '/' + tH.all + '</b> sections</span><span><b>' + fmtDur(tH.time) + '</b> studied</span><span class="hs-link">My Progress →</span></a>';
      art.parentNode.insertBefore(wrap, art.nextSibling);
    }
  }

  /* ------------------------------------------------------------ dashboard */
  var dashBuilt = false;
  function renderDashboard() {
    var root = document.getElementById("progress-app"); if (!root) return;
    var st = load(), t = totals(st), sk = streak(st);
    var todaySec = st.days[dayKey()] || 0;
    var unitsDone = MANIFEST.filter(function (m) { return unitPct(st, m) === 100; }).length;

    // last 14 days chart
    var days = [], max = 0;
    for (var i = 13; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var k = dayKey(d), v = st.days[k] || 0; if (v > max) max = v;
      days.push({ k: k, v: v, label: d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2), date: d.getDate() });
    }
    var weekSec = days.slice(7).reduce(function (a, b) { return a + b.v; }, 0);
    var chart = days.map(function (d) {
      var h = max ? Math.max(d.v ? 4 : 0, Math.round(d.v / max * 100)) : 0;
      return '<div class="ch-col" title="' + d.k + ': ' + fmtDur(d.v) + '"><div class="ch-val">' + (d.v ? fmtDur(d.v) : "") + '</div><div class="ch-bar-wrap"><div class="ch-bar' + (d.k === dayKey() ? " today" : "") + '" style="height:' + h + '%"></div></div><div class="ch-lbl">' + d.label + '<br>' + d.date + '</div></div>';
    }).join("");

    var rows = MANIFEST.map(function (m) {
      var u = st.units[m.slug] || {}, p = unitPct(st, m);
      var nd = 0; m.sections.forEach(function (s) { if (u.done && u.done[s.id]) nd++; });
      var nq = Object.keys(u.q || {}).length;
      var next = null; m.sections.some(function (s) { if (!(u.done && u.done[s.id])) { next = s; return true; } return false; });
      return '<tr><td><a href="' + m.slug + '.html"><b>Unit ' + m.unit + '</b> · ' + esc(m.title) + '</a>' +
        (next && p > 0 ? '<div class="pg-next">Next: <a href="' + m.slug + '.html#' + next.id + '">' + esc(next.title) + '</a></div>' : "") + '</td>' +
        '<td><div class="pg-bar"><span style="width:' + p + '%"></span></div><small>' + p + '%</small></td>' +
        '<td>' + nd + '/' + m.sections.length + '</td><td>' + nq + '/' + m.questions + '</td>' +
        '<td>' + fmtDur(u.time) + '</td><td>' + (u.last ? ago(u.last) : "—") + '</td></tr>';
    }).join("");

    var names = {}; MANIFEST.forEach(function (m) { names[m.slug] = "U" + m.unit; });
    names.index = "Home"; names.revision = "Revision"; names.progress = "Progress"; names.easy = "Simple";
    var sess = st.sessions.slice().reverse().slice(0, 15).map(function (s) {
      return '<tr><td>' + fmtDate(s.s) + '</td><td>' + fmtTime(s.s) + '–' + fmtTime(s.e) + '</td><td><b>' + fmtDur(s.t) + '</b></td><td>' +
        s.p.map(function (p) { return '<span class="pg-chip">' + esc(names[p] || p) + '</span>'; }).join(" ") + '</td></tr>';
    }).join("");
    var avg = st.sessions.length ? st.sessions.reduce(function (a, s) { return a + s.t; }, 0) / st.sessions.length : 0;

    // remaining time estimate based on teaching hours not yet covered
    var html =
      resumeCardHTML(st) +
      '<div class="pg-tiles">' +
      tile(t.pct + "%", "Overall complete", t.done + " of " + t.all + " sections") +
      tile(unitsDone + "/" + MANIFEST.length, "Units completed", "100% of sections ticked") +
      tile(fmtDur(t.time), "Total study time", "Today " + fmtDur(todaySec) + " · last 7 days " + fmtDur(weekSec)) +
      tile((sk || 0) + (sk === 1 ? " day" : " days"), "Current streak", "Days with ≥ 5 min of study") +
      tile(st.sessions.length, "Study sessions", "Average " + fmtDur(avg)) +
      tile(t.q + "/" + t.qAll, "Practice questions", "Model answers opened") +
      '</div>' +
      '<h3 class="pg-h">Unit-wise progress</h3>' +
      '<div class="table-wrap"><table class="pg-table"><thead><tr><th>Unit</th><th>Progress</th><th>Sections</th><th>Questions</th><th>Time</th><th>Last studied</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<h3 class="pg-h">Study time: last 14 days</h3>' +
      '<div class="pg-chart">' + (max ? chart : '<p class="pg-empty">No study time recorded yet. Time is counted while you actively read any page.</p>') + '</div>' +
      '<h3 class="pg-h">Recent sessions</h3>' +
      (sess ? '<div class="table-wrap"><table class="pg-table"><thead><tr><th>Date</th><th>Time</th><th>Duration</th><th>Pages</th></tr></thead><tbody>' + sess + '</tbody></table></div>' : '<p class="pg-empty">No sessions yet.</p>') +
      '<h3 class="pg-h">Backup &amp; sync between devices</h3>' +
      '<div class="pg-backup"><button class="pg-btn" data-act="export">⬇ Export backup</button>' +
      '<label class="pg-btn">⬆ Import backup<input type="file" accept="application/json,.json" data-act="import" hidden></label>' +
      '<button class="pg-btn danger" data-act="reset">Reset all progress</button><span class="pg-msg" role="status"></span></div>' +
      '<p class="pg-small">Tracking since ' + fmtDate(st.created || Date.now()) + '. Stored only in this browser.</p>';

    // avoid re-rendering while the user is interacting with the backup controls
    var active = document.activeElement;
    if (dashBuilt && active && root.contains(active) && active.matches("button,input,label")) return;
    var msg = root.querySelector(".pg-msg"); var msgText = msg ? msg.textContent : "";
    root.innerHTML = html; dashBuilt = true;
    if (msgText) root.querySelector(".pg-msg").textContent = msgText;
    bindBackup(root);
  }
  function tile(v, l, s) { return '<div class="pg-tile"><div class="pg-v">' + v + '</div><div class="pg-l">' + l + '</div><div class="pg-s">' + s + '</div></div>'; }

  var resetArmed = false;
  function bindBackup(root) {
    var msg = root.querySelector(".pg-msg");
    root.querySelector('[data-act="export"]').addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(load(), null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "lab-progress-" + dayKey() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      msg.textContent = "Backup downloaded.";
    });
    root.querySelector('[data-act="import"]').addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var inc = JSON.parse(r.result);
          if (!inc || !inc.units || !inc.days) throw new Error("bad");
          update(function (st) { mergeInto(st, inc); });
          msg.textContent = "Backup imported and merged with this device's progress.";
          dashBuilt = false; renderAll();
        } catch (e) { msg.textContent = "That file is not a valid progress backup."; }
      };
      r.readAsText(f);
    });
    var rb = root.querySelector('[data-act="reset"]');
    if (resetArmed) rb.textContent = "Click again to erase everything";
    rb.addEventListener("click", function () {
      if (!resetArmed) { resetArmed = true; rb.textContent = "Click again to erase everything"; setTimeout(function () { resetArmed = false; rb.textContent = "Reset all progress"; }, 5000); return; }
      resetArmed = false; lsSet(KEY, blank()); try { localStorage.removeItem("lab-done"); } catch (e) {}
      msg.textContent = "All progress cleared."; dashBuilt = false; renderAll();
    });
  }
  // merge: union of ticks, max of times, union of sessions
  function mergeInto(st, inc) {
    Object.keys(inc.units || {}).forEach(function (k) {
      var a = unitOf(st, k), b = inc.units[k] || {};
      Object.keys(b.done || {}).forEach(function (s) { if (!a.done[s]) a.done[s] = b.done[s]; });
      Object.keys(b.q || {}).forEach(function (s) { if (!a.q[s]) a.q[s] = b.q[s]; });
      a.time = Math.max(a.time || 0, b.time || 0);
      a.visits = Math.max(a.visits || 0, b.visits || 0);
      if ((b.last || 0) > (a.last || 0)) a.last = b.last;
      if (b.pos && (!a.pos || b.pos.ts > a.pos.ts)) a.pos = b.pos;
    });
    Object.keys(inc.days || {}).forEach(function (k) { st.days[k] = Math.max(st.days[k] || 0, inc.days[k] || 0); });
    var seen = {}; st.sessions.forEach(function (s) { seen[s.s] = true; });
    (inc.sessions || []).forEach(function (s) { if (s && s.s && !seen[s.s]) st.sessions.push(s); });
    st.sessions.sort(function (x, y) { return x.s - y.s; });
    if (inc.lastPage && (!st.lastPage || inc.lastPage.ts > st.lastPage.ts)) st.lastPage = inc.lastPage;
    st.created = Math.min(st.created || Date.now(), inc.created || Date.now());
  }

  // keep other open tabs in sync
  window.addEventListener("storage", function (e) { if (e.key === KEY) { dashBuilt = dashBuilt && PAGE === "progress"; renderAll(); } });

  renderAll();

  /* --------------------------------------------------------------- search */
  var input = document.getElementById("search");
  var box = document.querySelector(".search-results");
  var idx = window.SEARCH_INDEX || [];
  var sel = -1;
  function hl(s, terms) {
    var out = esc(s);
    terms.forEach(function (t) {
      if (t.length < 2) return;
      out = out.replace(new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    });
    return out;
  }
  function snippet(text, terms) {
    var low = text.toLowerCase(), pos = -1;
    for (var i = 0; i < terms.length; i++) { pos = low.indexOf(terms[i]); if (pos >= 0) break; }
    var start = Math.max(0, pos - 60);
    return (start > 0 ? "…" : "") + text.substr(start, 170) + "…";
  }
  function search(q) {
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var res = [];
    idx.forEach(function (e) {
      var tl = e.title.toLowerCase(), xl = e.text.toLowerCase(), score = 0, all = true;
      terms.forEach(function (t) {
        var inT = tl.indexOf(t) >= 0, inX = xl.indexOf(t) >= 0;
        if (!inT && !inX) all = false;
        if (inT) score += 10;
        if (inX) score += Math.min(5, xl.split(t).length - 1);
      });
      if (all) res.push({ e: e, s: score });
    });
    res.sort(function (a, b) { return b.s - a.s; });
    return res.slice(0, 12).map(function (r) { return r.e; });
  }
  function render() {
    var q = input.value.trim();
    if (q.length < 2) { box.classList.remove("open"); box.innerHTML = ""; return; }
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var r = search(q); sel = -1;
    box.innerHTML = r.length ? r.map(function (e) {
      return '<a href="' + e.url + '"><div class="sr-page">' + esc(e.page) + '</div><div class="sr-title">' + hl(e.title, terms) + '</div><div class="sr-snip">' + hl(snippet(e.text, terms), terms) + "</div></a>";
    }).join("") : '<div class="sr-empty">No matches. Try a section number (e.g. "138"), a case name, or a keyword.</div>';
    box.classList.add("open");
  }
  if (input) {
    input.addEventListener("input", render);
    input.addEventListener("focus", render);
    input.addEventListener("keydown", function (ev) {
      var links = box.querySelectorAll("a");
      if (ev.key === "ArrowDown") { sel = Math.min(links.length - 1, sel + 1); ev.preventDefault(); }
      else if (ev.key === "ArrowUp") { sel = Math.max(0, sel - 1); ev.preventDefault(); }
      else if (ev.key === "Enter" && links[sel >= 0 ? sel : 0]) { window.location = links[sel >= 0 ? sel : 0].href; return; }
      else if (ev.key === "Escape") { box.classList.remove("open"); input.blur(); return; }
      links.forEach(function (a, i) { a.classList.toggle("sel", i === sel); });
      if (links[sel]) links[sel].scrollIntoView({ block: "nearest" });
    });
    document.addEventListener("click", function (ev) { if (!ev.target.closest(".search")) box.classList.remove("open"); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "/" && document.activeElement !== input && !/input|textarea/i.test(document.activeElement.tagName)) { ev.preventDefault(); input.focus(); }
    });
  }
})();
