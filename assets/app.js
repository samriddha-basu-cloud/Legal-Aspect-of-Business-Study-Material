/* Legal Aspects of Business — study site behaviour */
(function () {
  "use strict";
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // Wrap tables so they scroll horizontally on phones
  document.querySelectorAll("article table").forEach(function (t) {
    if (t.parentElement.classList.contains("table-wrap")) return;
    var w = document.createElement("div"); w.className = "table-wrap";
    t.parentNode.insertBefore(w, t); w.appendChild(t);
  });

  // Theme toggle
  var themeBtn = document.querySelector(".theme-btn");
  themeBtn && themeBtn.addEventListener("click", function () {
    var cur = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = cur;
    try { localStorage.setItem("lab-theme", cur); } catch (e) {}
  });

  // Mobile menu
  var menuBtn = document.querySelector(".menu-btn");
  function closeMenu() { document.body.classList.remove("menu-open"); menuBtn && menuBtn.setAttribute("aria-expanded", "false"); }
  menuBtn && menuBtn.addEventListener("click", function () {
    var open = document.body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.querySelector(".overlay").addEventListener("click", closeMenu);

  // Reading progress + back-to-top
  var bar = document.querySelector(".progress-bar span");
  var topBtn = document.querySelector(".top-btn");
  function onScroll() {
    var h = document.documentElement;
    var pct = (h.scrollTop) / Math.max(1, h.scrollHeight - h.clientHeight) * 100;
    bar.style.width = pct + "%";
    topBtn.classList.toggle("show", h.scrollTop > 800);
  }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  topBtn.addEventListener("click", function () { window.scrollTo({ top: 0 }); });

  // Reading time
  var rt = document.querySelector("[data-read-time]");
  if (rt) {
    var words = (document.querySelector("article").innerText || "").split(/\s+/).length;
    rt.textContent = "≈ " + Math.max(1, Math.round(words / 200)) + " min read";
  }

  // TOC scrollspy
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

  // Progress tracking (units studied)
  var done = store.get("lab-done", {});
  function renderDone() {
    var count = 0;
    document.querySelectorAll("[data-done]").forEach(function (el) {
      var on = !!done[el.getAttribute("data-done")]; el.classList.toggle("on", on);
    });
    Object.keys(done).forEach(function (k) { if (done[k]) count++; });
    document.querySelectorAll("[data-progress-count]").forEach(function (el) { el.textContent = count; });
    document.querySelectorAll("[data-progress-bar]").forEach(function (el) { el.style.width = (count / 8 * 100) + "%"; });
    document.querySelectorAll("[data-mark]").forEach(function (b) {
      var on = !!done[b.getAttribute("data-mark")];
      b.classList.toggle("on", on);
      b.textContent = on ? "✓ Studied (click to undo)" : "Mark this unit as studied";
    });
  }
  document.querySelectorAll("[data-mark]").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.getAttribute("data-mark"); done[k] = !done[k]; store.set("lab-done", done); renderDone();
    });
  });
  renderDone();

  // Search
  var input = document.getElementById("search");
  var box = document.querySelector(".search-results");
  var idx = window.SEARCH_INDEX || [];
  var sel = -1;
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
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

  // Close mobile menu on nav click
  document.querySelectorAll(".nav a").forEach(function (a) { a.addEventListener("click", closeMenu); });
})();
