/* Folio reader: progress, bookmarks, settings, contents, keyboard + swipe. No dependencies. */
(function () {
  "use strict";
  var K = { progress: "folio:progress", shelf: "folio:shelf", bookmarks: "folio:bookmarks", prefs: "folio:prefs" };
  var D = document.body.dataset;
  var id = D.id, n = Number(D.n), total = Number(D.total), base = D.base || "";
  var root = document.documentElement;

  function get(k, f) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch (e) { return f; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function $(s) { return document.querySelector(s); }

  /* ---------- prefs ---------- */
  var DEF = { size: 19, font: "serif", width: "medium", theme: "auto" };
  var prefs = Object.assign({}, DEF, get(K.prefs, {}));
  function applyPrefs() {
    root.dataset.theme = prefs.theme; root.dataset.font = prefs.font; root.dataset.width = prefs.width;
    root.style.setProperty("--r-size", prefs.size + "px");
    var out = $("#size-out"); if (out) out.textContent = prefs.size + "px";
    document.querySelectorAll(".seg button[data-k]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(prefs[b.dataset.k] === b.dataset.v));
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", getComputedStyle(document.body).backgroundColor);
  }
  function savePrefs() { set(K.prefs, prefs); applyPrefs(); }
  document.querySelectorAll(".seg button[data-k]").forEach(function (b) {
    b.addEventListener("click", function () { var pct = scrollPct(); prefs[b.dataset.k] = b.dataset.v; savePrefs(); scrollToPct(pct); });
  });
  $("#size-down").addEventListener("click", function () { var pct = scrollPct(); prefs.size = Math.max(14, prefs.size - 1); savePrefs(); scrollToPct(pct); });
  $("#size-up").addEventListener("click", function () { var pct = scrollPct(); prefs.size = Math.min(28, prefs.size + 1); savePrefs(); scrollToPct(pct); });
  applyPrefs();

  /* ---------- scroll + progress ---------- */
  function maxScroll() { return Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  function scrollPct() { return Math.min(1, Math.max(0, window.scrollY / maxScroll())); }
  function scrollToPct(p) { window.scrollTo(0, Math.round(p * maxScroll())); }
  var bar = $(".rprogress i");
  var saveTimer = null, lastY = window.scrollY, rbar = $(".rbar");
  function saveProgress() {
    var all = get(K.progress, {});
    all[id] = { n: n, pct: Number(scrollPct().toFixed(4)), t: Date.now(), title: D.title, author: D.author, chapter: D.chapter, total: total, cover: D.cover === "1" };
    set(K.progress, all);
  }
  window.addEventListener("scroll", function () {
    var p = scrollPct();
    bar.style.width = (p * 100).toFixed(2) + "%";
    var y = window.scrollY;
    if (y > lastY + 6 && y > 120 && !anyOpen()) rbar.classList.add("hide");
    else if (y < lastY - 6) rbar.classList.remove("hide");
    lastY = y;
    clearTimeout(saveTimer); saveTimer = setTimeout(saveProgress, 400);
  }, { passive: true });
  window.addEventListener("pagehide", saveProgress);

  // restore position: #p=0.42 (bookmark link) > saved progress for this chapter > top
  function restore() {
    var m = /[#&]p=([\d.]+)/.exec(location.hash);
    var saved = get(K.progress, {})[id];
    if (m) scrollToPct(Number(m[1]));
    else if (location.hash.length > 1) { /* native anchor jump */ }
    else if (saved && saved.n === n && saved.pct > 0.01 && saved.pct < 0.995) scrollToPct(saved.pct);
    saveProgress();
    bar.style.width = (scrollPct() * 100).toFixed(2) + "%";
  }
  if (document.readyState === "complete") restore(); else window.addEventListener("load", restore);

  /* ---------- navigation: keys + swipe ---------- */
  var prev = $("a[data-prev]"), next = $("a[data-next]");
  function go(a) { if (a) { saveProgress(); location.href = a.href; } }
  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    var t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === "Escape") { closeAll(); return; }
    if (anyOpen()) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(next); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(prev); }
  });
  var sx = 0, sy = 0, st = 0, multi = false;
  document.addEventListener("touchstart", function (e) {
    multi = e.touches.length > 1; if (multi) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (multi || anyOpen()) return;
    var sel = window.getSelection && String(window.getSelection()); if (sel) return;
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st < 700 && Math.abs(dx) > 90 && Math.abs(dy) < 50) go(dx < 0 ? next : prev);
  }, { passive: true });

  /* ---------- panels ---------- */
  var scrim = $(".scrim"), settings = $("#settings"), drawer = $("#toc");
  var bSettings = $("#btn-settings"), bToc = $("#btn-toc");
  function anyOpen() { return !settings.hidden || !drawer.hidden; }
  function closeAll() { settings.hidden = true; drawer.hidden = true; scrim.hidden = true; bSettings.setAttribute("aria-expanded", "false"); bToc.setAttribute("aria-expanded", "false"); }
  bSettings.addEventListener("click", function () {
    var open = settings.hidden; closeAll();
    if (open) { settings.hidden = false; bSettings.setAttribute("aria-expanded", "true"); }
  });
  scrim.addEventListener("click", closeAll);
  document.addEventListener("click", function (e) {
    if (!settings.hidden && !settings.contains(e.target) && !bSettings.contains(e.target)) closeAll();
  });
  $("#toc-close").addEventListener("click", closeAll);
  var tocLoaded = false;
  bToc.addEventListener("click", function () {
    closeAll(); drawer.hidden = false; scrim.hidden = false; bToc.setAttribute("aria-expanded", "true");
    if (tocLoaded) { focusCur(); return; }
    fetch(base + "/data/toc/" + id + ".json").then(function (r) { return r.json(); }).then(function (list) {
      tocLoaded = true;
      var ol = $("#toc ol"); ol.textContent = "";
      list.forEach(function (t, i) {
        var li = document.createElement("li"), a = document.createElement("a"), s = document.createElement("small");
        a.href = base + "/read/" + id + "/" + (i + 1) + "/";
        if (i + 1 === n) { a.className = "cur"; a.setAttribute("aria-current", "page"); } else if (i + 1 < n) a.className = "done";
        s.textContent = String(i + 1); a.appendChild(s); a.appendChild(document.createTextNode(t));
        li.appendChild(a); ol.appendChild(li);
      });
      focusCur();
    }).catch(function () { $("#toc ol").innerHTML = '<li style="padding:12px">Could not load contents.</li>'; });
  });
  function focusCur() { var c = $("#toc a.cur"); if (c) { c.scrollIntoView({ block: "center" }); c.focus({ preventScroll: true }); } }

  /* ---------- shelf + bookmarks ---------- */
  var toastEl = $(".toast"), toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("show"); }, 1800); }
  function firstVisibleText() {
    var ps = document.querySelectorAll(".text p");
    for (var i = 0; i < ps.length; i++) {
      var r = ps[i].getBoundingClientRect();
      if (r.bottom > 70 && ps[i].textContent.trim().length > 20) return ps[i].textContent.replace(/\s+/g, " ").trim().slice(0, 90);
    }
    return "";
  }
  $("#btn-bookmark").addEventListener("click", function () {
    var list = get(K.bookmarks, []);
    list.push({ id: Number(id), n: n, pct: Number(scrollPct().toFixed(4)), title: D.title, chapter: D.chapter, text: firstVisibleText(), ts: Date.now() });
    set(K.bookmarks, list.slice(-200));
    toast("Bookmark saved to your shelf");
  });
  var bShelf = $("#btn-shelf");
  function shelfState() { var on = Boolean(get(K.shelf, {})[id]); bShelf.classList.toggle("on", on); bShelf.setAttribute("aria-pressed", String(on)); bShelf.title = on ? "On your shelf" : "Add to shelf"; return on; }
  bShelf.addEventListener("click", function () {
    var s = get(K.shelf, {});
    if (s[id]) { delete s[id]; toast("Removed from your shelf"); }
    else { s[id] = { title: D.title, author: D.author, added: Date.now(), cover: D.cover === "1" }; toast("Added to your shelf"); }
    set(K.shelf, s); shelfState();
  });
  shelfState();
})();
