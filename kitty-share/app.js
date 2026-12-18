/* 🎀 방구석키티 자료나눔 — 사진 · 배경화면 · AI 프롬프트 아카이브 */
(function () {
  "use strict";

  const TYPE_LABEL = { prompt: "💬 프롬프트", image: "🖼 사진·이미지" };

  const state = {
    items: [],
    filter: "all",
    query: ""
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(s) {
    if (!s) return "";
    const m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return String(s);
    return m[1] + "." + m[2].padStart(2, "0") + "." + m[3].padStart(2, "0");
  }

  function strList(v) {
    return Array.isArray(v) ? v.map((x) => String(x)).filter((x) => x.trim() !== "") : [];
  }

  function normalizeItem(raw, idx) {
    if (!raw || typeof raw !== "object") return null;
    const type = raw.type === "image" ? "image" : "prompt";
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).replace(/^#/, "").trim()).filter(Boolean)
      : [];
    const prompts = Array.isArray(raw.prompts)
      ? raw.prompts
          .filter((p) => p && typeof p === "object" && String(p.text || "").trim() !== "")
          .map((p) => ({ label: p.label ? String(p.label) : "", text: String(p.text) }))
      : [];
    return {
      id: String(raw.id || "item-" + (idx + 1)),
      type: type,
      featured: raw.featured === true,
      title: String(raw.title || "제목 없는 자료"),
      date: raw.date ? String(raw.date) : "",
      tags: tags,
      description: raw.description ? String(raw.description) : "",
      promptText: raw.promptText ? String(raw.promptText) : "",
      prompts: prompts,
      highlights: strList(raw.highlights),
      steps: strList(raw.steps),
      cautions: strList(raw.cautions),
      imageUrl: raw.imageUrl ? String(raw.imageUrl) : "",
      downloadName: raw.downloadName ? String(raw.downloadName) : ""
    };
  }

  async function loadItems() {
    try {
      const res = await fetch("./data/items.json", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const list = Array.isArray(json) ? json : json && Array.isArray(json.items) ? json.items : [];
        return list;
      }
    } catch (e) {
      /* file:// 이거나 오프라인일 때는 items.js 데이터로 동작 */
    }
    const fallback = window.__KITTY_SHARE_DATA__;
    if (Array.isArray(fallback)) return fallback;
    if (fallback && Array.isArray(fallback.items)) return fallback.items;
    return [];
  }

  function filteredItems() {
    const tokens = state.query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.replace(/^#/, ""))
      .filter(Boolean);

    return state.items.filter((it) => {
      if (state.filter !== "all" && it.type !== state.filter) return false;
      if (!tokens.length) return true;
      const hay = [
        it.title,
        it.description,
        it.tags.join(" "),
        it.tags.map((t) => "#" + t).join(" "),
        it.promptText,
        it.highlights.join(" "),
        it.steps.join(" "),
        it.cautions.join(" "),
        it.prompts.map((p) => p.label + " " + p.text).join(" ")
      ]
        .join(" ")
        .toLowerCase();
      return tokens.every((t) => hay.indexOf(t) !== -1);
    });
  }

  function itemById(id) {
    return state.items.find((it) => it.id === id) || null;
  }

  function promptBlockHtml(p, index) {
    return (
      '<div class="prompt-block">' +
      (p.label ? '<p class="prompt-label">' + esc(p.label) + "</p>" : "") +
      '<div class="prompt-box"><pre class="prompt-text">' +
      esc(p.text) +
      "</pre></div>" +
      '<button type="button" class="btn btn-primary btn-copy" data-action="copy" data-prompt-index="' +
      index +
      '">📋 프롬프트 복사</button>' +
      "</div>"
    );
  }

  function guideSectionHtml(title, inner) {
    return (
      '<section class="guide-section">' +
      '<h3 class="guide-heading">' +
      esc(title) +
      "</h3>" +
      inner +
      "</section>"
    );
  }

  function guideHtml(it) {
    const colA = [];
    const colB = [];

    if (it.highlights.length) {
      colA.push(
        guideSectionHtml(
          "핵심",
          '<ul class="guide-list guide-list--check">' +
            it.highlights.map((s) => "<li>" + esc(s) + "</li>").join("") +
            "</ul>"
        )
      );
    }
    if (it.steps.length) {
      colA.push(
        guideSectionHtml(
          "진행 순서",
          '<ol class="step-list">' +
            it.steps
              .map(
                (s, i) =>
                  '<li><span class="step-num" aria-hidden="true">' +
                  (i + 1) +
                  '</span><span class="step-text">' +
                  esc(s) +
                  "</span></li>"
              )
              .join("") +
            "</ol>"
        )
      );
    }
    if (it.prompts.length) {
      colB.push(
        guideSectionHtml(
          "보내는 프롬프트",
          '<div class="prompt-blocks">' + it.prompts.map(promptBlockHtml).join("") + "</div>"
        )
      );
    }
    if (it.cautions.length) {
      colB.push(
        guideSectionHtml(
          "주의할 점",
          '<ul class="guide-list guide-list--caution">' +
            it.cautions.map((s) => "<li>" + esc(s) + "</li>").join("") +
            "</ul>"
        )
      );
    }

    return (
      '<div class="guide-layout">' +
      '<div class="guide-col">' +
      colA.join("") +
      "</div>" +
      '<div class="guide-col">' +
      colB.join("") +
      "</div>" +
      "</div>"
    );
  }

  function cardHtml(it) {
    const tagButtons = it.tags
      .map(
        (t) =>
          '<li><button type="button" class="tag" data-action="tag" data-tag="' +
          esc(t) +
          '">#' +
          esc(t) +
          "</button></li>"
      )
      .join("");

    let body = "";
    let action = "";
    let hasGuide = false;

    if (it.type === "image") {
      if (it.imageUrl) {
        body =
          '<button type="button" class="card-media" data-action="zoom" aria-label="' +
          esc(it.title) +
          ' 이미지 크게 보기">' +
          '<img src="' +
          esc(it.imageUrl) +
          '" alt="' +
          esc(it.title) +
          '" loading="lazy" decoding="async">' +
          '<span class="media-hint">🔍 크게 보기</span>' +
          "</button>";
      }
      action =
        '<button type="button" class="btn btn-primary" data-action="download">⬇️ 이미지 저장</button>';
    } else if (it.highlights.length || it.steps.length || it.prompts.length || it.cautions.length) {
      hasGuide = true;
      body = guideHtml(it);
    } else {
      const isLong = (it.promptText || "").length > 90 || (it.promptText || "").split("\n").length > 4;
      body =
        '<div class="prompt-box">' +
        '<pre class="prompt-text' +
        (isLong ? " is-clamped" : "") +
        '">' +
        esc(it.promptText) +
        "</pre>" +
        (isLong
          ? '<button type="button" class="prompt-toggle" data-action="toggle-prompt" aria-expanded="false" hidden>펼치기 ▾</button>'
          : "") +
        "</div>";
      action =
        '<button type="button" class="btn btn-primary" data-action="copy">📋 프롬프트 복사</button>';
    }

    const descHtml = it.description ? '<p class="card-desc">' + esc(it.description) + "</p>" : "";
    const tagsHtml = tagButtons ? '<ul class="tags" aria-label="태그">' + tagButtons + "</ul>" : "";
    const actionsHtml = action ? '<div class="card-actions">' + action + "</div>" : "";

    return (
      '<article class="card' +
      (it.featured ? " card--featured" : "") +
      '" data-id="' +
      esc(it.id) +
      '" data-type="' +
      esc(it.type) +
      '">' +
      '<div class="card-top">' +
      '<span class="badge badge-' +
      esc(it.type) +
      '">' +
      TYPE_LABEL[it.type] +
      "</span>" +
      (it.date
        ? '<time class="card-date" datetime="' + esc(it.date) + '">' + esc(formatDate(it.date)) + "</time>"
        : "") +
      "</div>" +
      '<h2 class="card-title">' +
      esc(it.title) +
      "</h2>" +
      (hasGuide ? descHtml + body : body + descHtml) +
      tagsHtml +
      actionsHtml +
      "</article>"
    );
  }

  function setupPromptToggles(root) {
    root.querySelectorAll(".prompt-box").forEach((box) => {
      const pre = box.querySelector(".prompt-text");
      const btn = box.querySelector(".prompt-toggle");
      if (!pre || !btn) return;
      pre.classList.add("is-clamped");
      const overflow = pre.scrollHeight > pre.clientHeight + 2;
      if (overflow) {
        btn.hidden = false;
      } else {
        pre.classList.remove("is-clamped");
        btn.hidden = true;
      }
    });
  }

  function updateTabs() {
    const counts = {
      all: state.items.length,
      prompt: state.items.filter((it) => it.type === "prompt").length,
      image: state.items.filter((it) => it.type === "image").length
    };
    $$(".tab").forEach((tab) => {
      const f = tab.getAttribute("data-filter");
      const active = f === state.filter;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
      const countEl = tab.querySelector(".tab-count");
      if (countEl) {
        if (counts[f] > 0) {
          countEl.textContent = String(counts[f]);
          countEl.hidden = false;
        } else {
          countEl.hidden = true;
        }
      }
    });
  }

  function render() {
    updateTabs();

    const grid = $("#grid");
    const emptyState = $("#emptyState");
    const noResults = $("#noResults");
    const resultCount = $("#resultCount");
    const total = state.items.length;

    emptyState.hidden = total > 0;

    if (total === 0) {
      grid.hidden = true;
      grid.innerHTML = "";
      noResults.hidden = true;
      resultCount.hidden = true;
      return;
    }

    const list = filteredItems();
    if (list.length === 0) {
      grid.hidden = true;
      grid.innerHTML = "";
      noResults.hidden = false;
      resultCount.hidden = false;
      resultCount.textContent = "조건에 맞는 자료 0개";
      return;
    }

    noResults.hidden = true;
    grid.hidden = false;
    grid.innerHTML = list.map(cardHtml).join("");
    setupPromptToggles(grid);

    const narrowed = state.filter !== "all" || state.query.trim() !== "";
    resultCount.hidden = false;
    resultCount.textContent = narrowed
      ? "조건에 맞는 자료 " + list.length + "개"
      : "자료 " + list.length + "개";
  }

  /* ── Toast ─────────────────────────────── */
  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  /* ── Copy ──────────────────────────────── */
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        /* 아래 fallback 시도 */
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  /* ── Download ──────────────────────────── */
  function triggerDownload(href, filename) {
    const a = document.createElement("a");
    a.href = href;
    if (filename) a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function downloadImage(it) {
    if (!it || !it.imageUrl) return;
    const filename = it.downloadName || it.id + ".jpg";
    try {
      const res = await fetch(it.imageUrl);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      triggerDownload(objectUrl, filename);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
    } catch (e) {
      triggerDownload(it.imageUrl, filename);
    }
    showToast("이미지 저장을 시작했어요 ⬇️");
  }

  /* ── Image modal ───────────────────────── */
  let lastFocus = null;

  function openModal(it) {
    if (!it || !it.imageUrl) return;
    lastFocus = document.activeElement;
    const img = $("#modalImg");
    img.src = it.imageUrl;
    img.alt = it.title || "이미지";
    $("#modalTitle").textContent = it.title || "이미지";
    $("#modalDesc").textContent = it.description || "";
    const dateEl = $("#modalDate");
    dateEl.textContent = formatDate(it.date);
    dateEl.setAttribute("datetime", it.date || "");
    dateEl.hidden = !it.date;

    const modal = $("#imageModal");
    modal.hidden = false;
    document.body.classList.add("modal-open");
    $("#modalClose").focus();
    modal.dataset.itemId = it.id;
  }

  function closeModal() {
    const modal = $("#imageModal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    delete modal.dataset.itemId;
    document.body.classList.remove("modal-open");
    $("#modalImg").removeAttribute("src");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  /* ── Events ────────────────────────────── */
  function bindEvents() {
    $$(".tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.filter = tab.getAttribute("data-filter") || "all";
        render();
      });
    });

    const input = $("#searchInput");
    const clearBtn = $("#searchClear");

    input.addEventListener("input", () => {
      state.query = input.value;
      clearBtn.hidden = input.value === "";
      render();
    });

    clearBtn.addEventListener("click", () => {
      input.value = "";
      state.query = "";
      clearBtn.hidden = true;
      render();
      input.focus();
    });

    $("#resetFilter").addEventListener("click", () => {
      state.filter = "all";
      state.query = "";
      input.value = "";
      clearBtn.hidden = true;
      render();
    });

    $("#grid").addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-action]");
      if (!trigger) return;
      const card = trigger.closest(".card");
      if (!card) return;
      const it = itemById(card.getAttribute("data-id"));
      if (!it) return;
      const action = trigger.getAttribute("data-action");

      if (action === "copy") {
        const idxAttr = trigger.getAttribute("data-prompt-index");
        const text =
          idxAttr !== null && it.prompts[Number(idxAttr)]
            ? it.prompts[Number(idxAttr)].text
            : it.promptText || "";
        copyText(text).then((ok) => {
          showToast(ok ? "프롬프트를 복사했어요 ✓" : "복사에 실패했어요 — 길게 눌러 직접 복사해 주세요");
        });
      } else if (action === "toggle-prompt") {
        const pre = card.querySelector(".prompt-text");
        if (!pre) return;
        const collapsed = pre.classList.toggle("is-clamped");
        trigger.textContent = collapsed ? "펼치기 ▾" : "접기 ▴";
        trigger.setAttribute("aria-expanded", collapsed ? "false" : "true");
      } else if (action === "download") {
        downloadImage(it);
      } else if (action === "zoom") {
        openModal(it);
      } else if (action === "tag") {
        const tag = trigger.getAttribute("data-tag") || "";
        state.query = tag;
        input.value = tag;
        clearBtn.hidden = tag === "";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    const modal = $("#imageModal");
    $("#modalClose").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    $("#modalDownload").addEventListener("click", () => {
      const id = modal.dataset.itemId;
      if (id) downloadImage(itemById(id));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  async function init() {
    bindEvents();
    const raw = await loadItems();
    state.items = raw.map(normalizeItem).filter(Boolean);
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
