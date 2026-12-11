(function () {
  var TRD = null;
  try { TRD = JSON.parse(document.getElementById("map-tr").textContent); } catch (e) {}
  var root = document.documentElement;
  var UI = {
    en: { back: "← all maps", foot: "tap → expand · drag leaves → rearrange · ↺ → reset layout", home: "Reset view", resetPos: "Reset bubble positions", toast: "Layout reset", search: "Search the map", ph: "Search…", lang: "Türkçeye geç", light: "Switch to light mode", dark: "Switch to dark mode", rootTag: "ROOT" },
    tr: { back: "← tüm haritalar", foot: "dokun → aç · yaprakları sürükle → düzenle · ↺ → düzeni sıfırla", home: "Görünümü sıfırla", resetPos: "Baloncuk konumlarını sıfırla", toast: "Düzen sıfırlandı", search: "Haritada ara", ph: "Ara…", lang: "Switch to English", light: "Açık moda geç", dark: "Koyu moda geç", rootTag: "KÖK" }
  };
  var KEYS = ["subtitle", "searchPlaceholder", "rootLabel", "rootTitle", "rootDesc"];
  var EN = { cfg: {}, mods: [] , title: document.title };
  KEYS.forEach(function (k) { EN.cfg[k] = CFG[k]; });
  DATA.forEach(function (m) { EN.mods.push({ title: m.title, sub: m.sub, desc: m.desc, children: m.children.map(function (c) { return { title: c.title, desc: c.desc }; }) }); });
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lang() { return root.getAttribute("data-lang") === "tr" && TRD ? "tr" : "en"; }
  function ui() { return UI[lang()]; }

  var headerP = document.querySelector("header p");
  var footer = document.querySelector("footer");
  var back = document.querySelector(".back-link");
  var search = document.getElementById("search");
  var homeBtn = document.getElementById("homeBtn");
  var resetBtn = document.getElementById("resetPosBtn");
  var h1 = document.querySelector("header h1");
  var topbar = document.querySelector(".topbar");

  if (h1) {
    var tn = h1.firstChild;
    var emo = "";
    if (tn && tn.nodeType === 3) tn.nodeValue = tn.nodeValue.replace(/^([^\x20-\x7E]+)\s*/, function (_, e) { emo = e; return ""; });
    var tile = document.createElement("span"); tile.className = emo ? "cm-tile cm-emoji" : "cm-tile"; tile.setAttribute("aria-hidden", "true");
    if (emo) tile.textContent = emo;
    h1.insertBefore(tile, h1.firstChild);
  }
  var right = document.createElement("div"); right.className = "cm-right";
  if (topbar) topbar.appendChild(right);
  if (back) right.appendChild(back);

  var langBtn = document.createElement("button");
  langBtn.type = "button"; langBtn.className = "cm-btn cm-lang";
  langBtn.innerHTML = '<span data-l="en">EN</span><span data-l="tr">TR</span>';
  var modeBtn = document.createElement("button");
  modeBtn.type = "button"; modeBtn.className = "cm-btn cm-mode";
  modeBtn.innerHTML = '<svg class="cm-sun" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="cm-moon" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  if (TRD) right.appendChild(langBtn);
  right.appendChild(modeBtn);

  [homeBtn, resetBtn].forEach(function (b) {
    if (!b) return;
    b.setAttribute("role", "button"); b.setAttribute("tabindex", "0");
    b.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } });
  });
  var panelEl = document.getElementById("panel");
  if (panelEl) panelEl.setAttribute("aria-live", "polite");

  /* keyboard access to bubbles */
  var bg = document.getElementById("bubbles");
  function prep(b) {
    if (!b || !b.classList || !b.classList.contains("bubble") || b.hasAttribute("tabindex")) return;
    b.setAttribute("tabindex", "0"); b.setAttribute("role", "button");
    var l = b.querySelector(".lbl"); if (l) b.setAttribute("aria-label", l.textContent);
  }
  if (bg) {
    Array.prototype.forEach.call(bg.children, prep);
    new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, prep); }); }).observe(bg, { childList: true });
    bg.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var b = e.target.closest ? e.target.closest(".bubble") : null; if (!b) return;
      e.preventDefault();
      if (b.classList.contains("leaf")) {
        openModules.forEach(function (rec, id) {
          var i = rec.bubbles.indexOf(b); if (i < 0) return;
          var m = DATA.find(function (d) { return d.id === id; }), c = m.children[i];
          document.querySelectorAll(".bubble.leaf").forEach(function (x) { x.classList.remove("active"); });
          b.classList.add("active"); showPanel(m.tag, c.title, c.desc);
        });
      } else b.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  }

  /* panel tag for root */
  var origShow = showPanel;
  showPanel = function (tag, title, desc) { origShow(tag === "ROOT" ? ui().rootTag : tag, title, desc); };
  var origToast = toast;
  toast = function (msg) { origToast(msg === "Layout reset" ? ui().toast : msg); };

  function applyText() {
    var L = lang(), T = L === "tr" ? TRD : null;
    KEYS.forEach(function (k) { CFG[k] = (T && T[k]) || EN.cfg[k]; });
    DATA.forEach(function (m, i) {
      var e = EN.mods[i], t = T && T.modules && T.modules[i] || {};
      m.title = t.title || e.title; m.sub = t.sub || e.sub; m.desc = t.desc || e.desc;
      m.children.forEach(function (c, j) {
        var tc = t.children && t.children[j] || {};
        c.title = tc.title || e.children[j].title; c.desc = tc.desc || e.children[j].desc;
      });
      if (m.el) { var l = m.el.querySelector(".lbl"); if (l) l.textContent = m.title; m.el.setAttribute("aria-label", m.title); }
    });
    var rl = document.querySelector(".bubble.root .lbl");
    if (rl) { rl.textContent = CFG.rootLabel; rl.closest(".bubble").setAttribute("aria-label", CFG.rootLabel); }
    document.title = (T && T.title) || EN.title;
    var u = ui();
    if (headerP && CFG.subtitle) headerP.textContent = CFG.subtitle;
    if (footer) footer.textContent = u.foot;
    if (back) back.textContent = u.back;
    if (search) { search.placeholder = CFG.searchPlaceholder || u.ph; search.setAttribute("aria-label", u.search); }
    if (homeBtn) { homeBtn.title = u.home; homeBtn.setAttribute("aria-label", u.home); }
    if (resetBtn) { resetBtn.title = u.resetPos; resetBtn.setAttribute("aria-label", u.resetPos); }
    langBtn.setAttribute("aria-label", u.lang); langBtn.title = u.lang;
    langBtn.querySelectorAll("span").forEach(function (s) { s.classList.toggle("on", s.getAttribute("data-l") === L); });
    root.lang = L;
  }
  function applyMode() {
    var dark = root.getAttribute("data-mode") !== "light", u = ui();
    var t = dark ? u.light : u.dark;
    modeBtn.setAttribute("aria-label", t); modeBtn.title = t;
  }
  function refreshMap() {
    collapseAll();
    if (search) search.value = "";
    document.querySelectorAll(".bubble").forEach(function (b) { b.classList.remove("dim"); });
    fitView(overviewBox(), true);
    showPanel("ROOT", CFG.rootTitle, CFG.rootDesc);
  }
  langBtn.addEventListener("click", function () {
    var n = lang() === "tr" ? "en" : "tr";
    root.setAttribute("data-lang", n); save("conceptmap:lang", n);
    applyText(); applyMode(); refreshMap();
  });
  modeBtn.addEventListener("click", function () {
    var n = root.getAttribute("data-mode") === "light" ? "dark" : "light";
    root.setAttribute("data-mode", n); save("conceptmap:mode", n); applyMode();
  });
  applyText(); applyMode();
  showPanel("ROOT", CFG.rootTitle, CFG.rootDesc);
})();
