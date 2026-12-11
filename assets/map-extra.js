(function () {
  var X = null;
  try { X = JSON.parse(document.getElementById("map-extra").textContent); } catch (e) { return; }
  var root = document.documentElement;
  var T = {
    en: { learned: "Learned", markLearned: "Mark as learned", related: "Related on other maps", iq: "Interview question", quiz: "Quiz", quizT: "Open quiz", prog: "learned", modProg: "{a} of {b} concepts learned", graph: "Open the concept graph",
      tabC: "Flashcards", tabI: "Interview", onlyNew: "Only concepts I haven't learned", show: "Show answer", knew: "I knew it", notYet: "Not yet", next: "Next", close: "Close quiz",
      cover: "Concepts to cover in your answer:", done: "You went through every card in this set.", again: "Start again", allDone: "Every concept on this map is marked as learned. Untick the option above to review them all.", keys: "space: show · → knew it · ← not yet · esc: close", of: "of" },
    tr: { learned: "Öğrendim", markLearned: "Öğrendim olarak işaretle", related: "Diğer haritalarda ilgili", iq: "Mülakat sorusu", quiz: "Quiz", quizT: "Quizi aç", prog: "öğrenildi", modProg: "{b} kavramdan {a} tanesi öğrenildi", graph: "Kavram grafiğini aç",
      tabC: "Kartlar", tabI: "Mülakat", onlyNew: "Sadece öğrenmediğim kavramlar", show: "Cevabı göster", knew: "Biliyordum", notYet: "Henüz değil", next: "Sonraki", close: "Quizi kapat",
      cover: "Cevabında değinmen gereken kavramlar:", done: "Bu setteki bütün kartları bitirdin.", again: "Baştan başla", allDone: "Bu haritadaki bütün kavramlar öğrenildi olarak işaretli. Hepsini tekrar etmek için yukarıdaki seçeneği kaldır.", keys: "boşluk: göster · → biliyordum · ← henüz değil · esc: kapat", of: "/" }
  };
  function L() { return root.getAttribute("data-lang") === "tr" ? "tr" : "en"; }
  function t(k) { return T[L()][k]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var KEY = "conceptmap:learned:" + X.id, learned = {};
  try { (JSON.parse(localStorage.getItem(KEY) || "[]") || []).forEach(function (k) { learned[k] = 1; }); } catch (e) {}
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(Object.keys(learned))); } catch (e) {} }
  var total = 0; DATA.forEach(function (m) { total += m.children.length; });
  function count() { var n = 0; DATA.forEach(function (m, i) { m.children.forEach(function (c, j) { if (learned[i + "-" + j]) n++; }); }); return n; }

  /* toolbar */
  var tb = document.querySelector(".toolbar");
  var prog = document.createElement("span"); prog.className = "cm-prog"; prog.setAttribute("aria-live", "polite");
  var qb = document.createElement("button"); qb.type = "button"; qb.className = "cm-btn cm-quiz-btn";
  qb.innerHTML = '<svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 2h12a2 2 0 0 1 2 2v12"/></svg><span class="t"></span>';
  if (tb) { tb.appendChild(prog); tb.appendChild(qb); }
  var right = document.querySelector(".cm-right");
  var gl = document.createElement("a"); gl.className = "cm-icon-link"; gl.href = X.graph; gl.target = "_top";
  gl.innerHTML = '<svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="12" cy="18" r="2.5"/><circle cx="19" cy="15" r="2"/><path d="M7.3 7.1l3.4 8.6M16.6 5.4L7.5 6M13.9 16.6l3.4-1M19 7.5V13"/></svg>';
  if (right) right.insertBefore(gl, right.firstChild ? right.firstChild.nextSibling : null);
  function paintProg() {
    var n = count(), p = total ? Math.round(n * 100 / total) : 0;
    prog.innerHTML = '<span class="bar" aria-hidden="true"><i style="width:' + p + '%"></i></span>' + n + "/" + total + " · " + p + "%";
    prog.title = n + "/" + total + " " + t("prog");
  }
  function paintLabels() {
    qb.querySelector(".t").textContent = t("quiz"); qb.setAttribute("aria-label", t("quizT")); qb.title = t("quizT");
    gl.setAttribute("aria-label", t("graph")); gl.title = t("graph");
    paintProg();
  }
  function paintBubbles() {
    DATA.forEach(function (m, i) {
      var rec = openModules.get(m.id); if (!rec) return;
      rec.bubbles.forEach(function (b, j) { b.classList.toggle("cm-learned", !!learned[i + "-" + j]); });
    });
  }
  var origOpen = openModuleFn;
  openModuleFn = function (m) { origOpen(m); paintBubbles(); };

  /* panel */
  var panel = document.getElementById("panel");
  var cur = null;
  var origShow = showPanel;
  showPanel = function (tag, title, desc) {
    origShow(tag, title, desc);
    cur = null;
    var i = -1;
    DATA.forEach(function (m, k) { if (m.tag === tag) i = k; });
    if (i < 0 || !panel) return;
    var m = DATA[i], j = -1;
    m.children.forEach(function (c, k) { if (c.title === title && j < 0) j = k; });
    cur = { i: i, j: j, tag: tag, title: title, desc: desc };
    var box = document.createElement("div"); box.className = "cm-x";
    if (j >= 0) {
      var key = i + "-" + j, on = !!learned[key];
      var b = document.createElement("button"); b.type = "button"; b.className = "cm-learn"; b.setAttribute("aria-pressed", on ? "true" : "false");
      b.innerHTML = '<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">' + (on ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<rect x="4" y="4" width="16" height="16" rx="4"/>') + '</svg>' + esc(on ? t("learned") : t("markLearned"));
      b.addEventListener("click", function () { toggle(key); showPanel(tag, title, desc); var nb = panel.querySelector(".cm-learn"); if (nb) nb.focus(); });
      box.appendChild(b);
      var rel = X.rel[key];
      if (rel && rel.length) {
        var w = document.createElement("div");
        w.innerHTML = "<h4>" + esc(t("related")) + "</h4>";
        var row = document.createElement("div"); row.className = "cm-rel";
        rel.forEach(function (r) {
          var a = document.createElement("a"); a.href = r[0]; a.target = "_top";
          var li = L() === "tr" ? 1 : 0;
          a.innerHTML = '<span class="e" aria-hidden="true">' + esc(r[1]) + "</span><span>" + esc(r[4 + li]) + "<small>" + esc(r[2 + li]) + "</small></span>";
          row.appendChild(a);
        });
        w.appendChild(row); box.appendChild(w);
      }
    } else {
      var n = 0; m.children.forEach(function (c, k) { if (learned[i + "-" + k]) n++; });
      var mp = document.createElement("div"); mp.className = "cm-modprog";
      mp.textContent = t("modProg").replace("{a}", n).replace("{b}", m.children.length);
      box.appendChild(mp);
      var q = X.iq[i];
      if (q) { var w2 = document.createElement("div"); w2.innerHTML = "<h4>" + esc(t("iq")) + '</h4><p class="cm-iq">' + esc(q[L() === "tr" ? 1 : 0]) + "</p>"; box.appendChild(w2); }
    }
    panel.appendChild(box);
  };
  function toggle(key) { if (learned[key]) delete learned[key]; else learned[key] = 1; persist(); paintProg(); paintBubbles(); }

  /* quiz */
  var ov = document.createElement("div"); ov.className = "cm-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  ov.innerHTML = '<div class="cm-card"><div class="cm-card-top"><div class="cm-tabs" role="tablist"><button type="button" role="tab" data-m="c"></button><button type="button" role="tab" data-m="i"></button></div><button type="button" class="cm-btn cm-close"><svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><label class="cm-opt"><input type="checkbox" checked><span></span></label><div class="cm-count"><span class="n"></span><span class="bar"><i></i></span></div><div class="cm-face" aria-live="polite"></div><div class="cm-acts"></div><div class="cm-keys"></div></div>';
  document.body.appendChild(ov);
  var face = ov.querySelector(".cm-face"), acts = ov.querySelector(".cm-acts"), only = ov.querySelector(".cm-opt input");
  var Q = { mode: "c", deck: [], pos: 0, shown: false, last: null };
  function shuffle(a) { for (var k = a.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), x = a[k]; a[k] = a[r]; a[r] = x; } return a; }
  function build() {
    var d = [];
    if (Q.mode === "c") DATA.forEach(function (m, i) { m.children.forEach(function (c, j) { if (!only.checked || !learned[i + "-" + j]) d.push([i, j]); }); });
    else DATA.forEach(function (m, i) { if (X.iq[i]) d.push([i, -1]); });
    Q.deck = shuffle(d); Q.pos = 0; Q.shown = false; render();
  }
  function btn(label, cls, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = label; if (cls) b.className = cls; b.addEventListener("click", fn); acts.appendChild(b); return b; }
  function render() {
    ov.setAttribute("aria-label", t("quiz"));
    var tabs = ov.querySelectorAll(".cm-tabs button");
    tabs[0].textContent = t("tabC"); tabs[1].textContent = t("tabI");
    tabs.forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-m") === Q.mode ? "true" : "false"); });
    ov.querySelector(".cm-opt").style.display = Q.mode === "c" ? "" : "none";
    ov.querySelector(".cm-opt span").textContent = t("onlyNew");
    var cl = ov.querySelector(".cm-close"); cl.setAttribute("aria-label", t("close")); cl.title = t("close");
    ov.querySelector(".cm-keys").textContent = t("keys");
    var N = Q.deck.length;
    ov.querySelector(".cm-count .n").textContent = (N ? Math.min(Q.pos + 1, N) : 0) + " " + t("of") + " " + N;
    ov.querySelector(".cm-count .bar i").style.width = (N ? Math.round(Q.pos * 100 / N) : 0) + "%";
    acts.innerHTML = "";
    if (!N) { face.innerHTML = '<p class="empty">' + esc(t("allDone")) + "</p>"; return; }
    if (Q.pos >= N) { face.innerHTML = '<p class="empty">' + esc(t("done")) + "</p>"; btn(t("again"), "pri", build).focus(); return; }
    var it = Q.deck[Q.pos], m = DATA[it[0]];
    if (Q.mode === "c") {
      var c = m.children[it[1]];
      face.innerHTML = '<span class="mod">' + esc(m.tag + " · " + m.title) + "</span><h3>" + esc(c.title) + "</h3>" + (Q.shown ? '<div class="ans">' + esc(c.desc) + "</div>" : "");
      if (!Q.shown) btn(t("show"), "pri", reveal).focus();
      else { btn(t("notYet"), "", function () { step(false); }); btn(t("knew"), "pri", function () { step(true); }).focus(); }
    } else {
      var q = X.iq[it[0]][L() === "tr" ? 1 : 0];
      face.innerHTML = '<span class="mod">' + esc(m.tag + " · " + m.title) + "</span><h3>" + esc(q) + "</h3>" + (Q.shown ? '<div class="ans">' + esc(t("cover")) + "<ul>" + m.children.map(function (c) { return "<li>" + esc(c.title) + "</li>"; }).join("") + "</ul></div>" : "");
      if (!Q.shown) btn(t("show"), "pri", reveal).focus();
      else btn(t("next"), "pri", function () { step(false); }).focus();
    }
  }
  function reveal() { Q.shown = true; render(); }
  function step(knew) {
    var it = Q.deck[Q.pos];
    if (knew && it && it[1] >= 0) { learned[it[0] + "-" + it[1]] = 1; persist(); paintProg(); paintBubbles(); }
    Q.pos++; Q.shown = false; render();
  }
  function openQuiz() { Q.last = document.activeElement; ov.classList.add("open"); build(); }
  function closeQuiz() { ov.classList.remove("open"); if (cur) showPanel(cur.tag, cur.title, cur.desc); if (Q.last && Q.last.focus) Q.last.focus(); }
  qb.addEventListener("click", openQuiz);
  ov.querySelector(".cm-close").addEventListener("click", closeQuiz);
  ov.addEventListener("click", function (e) { if (e.target === ov) closeQuiz(); });
  ov.querySelectorAll(".cm-tabs button").forEach(function (b) { b.addEventListener("click", function () { Q.mode = b.getAttribute("data-m"); build(); }); });
  only.addEventListener("change", build);
  document.addEventListener("keydown", function (e) {
    if (!ov.classList.contains("open")) return;
    if (e.key === "Escape") { e.preventDefault(); closeQuiz(); return; }
    if (e.target && e.target.tagName === "INPUT") return;
    if (Q.pos >= Q.deck.length) return;
    if (e.key === " " && !Q.shown) { e.preventDefault(); reveal(); }
    else if (Q.shown && e.key === "ArrowRight") { e.preventDefault(); step(Q.mode === "c"); }
    else if (Q.shown && e.key === "ArrowLeft") { e.preventDefault(); step(false); }
    else if (e.key === "Tab") {
      var f = ov.querySelectorAll("button, input"), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /* language changes: relabel */
  new MutationObserver(function () { paintLabels(); if (ov.classList.contains("open")) render(); }).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  paintLabels();

  /* deep link #k<module>-<concept> */
  var h = /^#k(\d+)-(\d+)$/.exec(location.hash || "");
  if (h) {
    var mi = +h[1], ci = +h[2], mm = DATA[mi];
    if (mm && mm.children[ci]) {
      setTimeout(function () {
        try {
          if (!openModules.has(mm.id)) toggleModule(mm);
          var rec = openModules.get(mm.id), bb = rec && rec.bubbles[ci];
          document.querySelectorAll(".bubble.leaf").forEach(function (x) { x.classList.remove("active"); });
          if (bb) bb.classList.add("active");
          showPanel(mm.tag, mm.children[ci].title, mm.children[ci].desc);
        } catch (e) {}
      }, 60);
    }
  }
})();
