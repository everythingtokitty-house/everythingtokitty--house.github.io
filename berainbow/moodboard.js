/* 비더레인보우 브랜드 무드보드 — 복사 · 체크 저장 · 섹션 표시 · 인쇄 */
(function () {
  "use strict";

  var STORE_KEY = "berainbow.moodboard.v1";
  var toastEl = document.getElementById("toast");
  var toastTimer = null;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-on");
      setTimeout(function () { toastEl.hidden = true; }, 240);
    }, 1900);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) { /* noop */ }
    document.body.removeChild(area);
  }

  /* 값 복사 (HEX 등) */
  document.addEventListener("click", function (event) {
    var hexBtn = event.target.closest("[data-copy]");
    if (hexBtn) {
      var value = hexBtn.getAttribute("data-copy");
      copyText(value).then(function () { toast(value + " 복사했어요"); });
      return;
    }

    var targetBtn = event.target.closest("[data-copy-target]");
    if (targetBtn) {
      var target = document.getElementById(targetBtn.getAttribute("data-copy-target"));
      if (!target) return;
      var label = targetBtn.getAttribute("data-copy-label") || "복사";
      copyText(target.textContent.trim()).then(function () { toast(label + " 완료 — 붙여넣기 하세요"); });
      return;
    }

    if (event.target.closest("[data-print]")) {
      window.print();
    }
  });

  /* 체크리스트 저장 */
  var checks = Array.prototype.slice.call(document.querySelectorAll("[data-check]"));
  var countEl = document.getElementById("check-count");
  var barEl = document.getElementById("check-bar");

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveState(state) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* noop */ }
  }

  function paintCount() {
    if (!countEl) return;
    var done = checks.filter(function (input) { return input.checked; }).length;
    countEl.textContent = done + " / " + checks.length;
    if (barEl) barEl.style.width = (checks.length ? Math.round((done / checks.length) * 100) : 0) + "%";
  }

  if (checks.length) {
    var state = loadState();
    checks.forEach(function (input) {
      if (state[input.getAttribute("data-check")]) input.checked = true;
      input.addEventListener("change", function () {
        var next = loadState();
        next[input.getAttribute("data-check")] = input.checked;
        saveState(next);
        paintCount();
      });
    });
    paintCount();
  }

  /* 현재 섹션 표시 */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".topbar-nav a[href^='#']"));
  var sections = navLinks.map(function (link) {
    return document.getElementById(link.getAttribute("href").slice(1));
  }).filter(Boolean);

  function markActive(id) {
    navLinks.forEach(function (link) {
      if (link.getAttribute("href") === "#" + id) link.classList.add("is-active");
      else link.classList.remove("is-active");
    });
  }

  if ("IntersectionObserver" in window && sections.length) {
    var observer = new IntersectionObserver(function (entries) {
      var visible = entries.filter(function (entry) { return entry.isIntersecting; });
      if (!visible.length) return;
      visible.sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; });
      markActive(visible[0].target.id);
    }, { rootMargin: "-88px 0px -55% 0px", threshold: [0.01, 0.3, 0.6] });
    sections.forEach(function (section) { observer.observe(section); });
  }

  /* 인쇄 시 체크 상태 유지 (print 이벤트는 브라우저가 처리) */
  window.addEventListener("beforeprint", function () {
    document.querySelectorAll(".check-list input").forEach(function (input) {
      input.setAttribute("data-printed", input.checked ? "1" : "0");
    });
  });
})();
