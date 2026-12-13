/* 비더레인보우 블로그·클립 공동 작업실 */
(function () {
  "use strict";

  var META = window.BRB_META || {};
  var PRODUCTS = window.BRB_PRODUCTS || [];
  var SHEET = META.sheet || {};
  var GID = 589044476; // 발행 현황 탭
  var GAS_KEY = "brb.gas.url";

  var state = {
    product: PRODUCTS.length ? PRODUCTS[0].id : null,
    tab: "blog",
    rows: null,          // 시트에서 읽은 행
    syncedAt: null,
    error: null
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* 사진 표시 줄을 살짝 강조해서 보여 주기 */
  function formatDraft(text) {
    return esc(text).replace(/\[사진\s*\d+:[^\]]*\]/g, function (m) { return '<em>' + m + '</em>'; });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add("is-on"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-on");
      setTimeout(function () { el.hidden = true; }, 220);
    }, 1900);
  }

  function copyText(text, label) {
    var done = function () { toast((label || "복사") + "했어요"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("복사에 실패했어요 — 길게 눌러 선택해 주세요"); }
      document.body.removeChild(ta);
    }
  }

  /* ---------------- 탭 ---------------- */
  function setTab(name) {
    $$(".tab").forEach(function (t) {
      var on = t.getAttribute("data-tab") === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    ["studio", "board", "guide"].forEach(function (p) {
      var el = $("#panel-" + p);
      if (el) el.hidden = (p !== name);
    });
    if (name === "board" && !state.rows && !state.error) fetchSheet(true);
  }

  /* ---------------- 제품 카드 ---------------- */
  function chips() {
    var box = $("#product-chips");
    if (!box) return;
    box.innerHTML = PRODUCTS.map(function (p) {
      return '<button type="button" class="chip' + (p.id === state.product ? " is-active" : "") + '" data-product="' + esc(p.id) + '">' +
        "<b aria-hidden=\"true\">" + esc(p.emoji || "•") + "</b>" + esc(p.name) + "</button>";
    }).join("");
  }

  function statusOf(id) {
    if (!state.rows) return null;
    for (var i = 0; i < state.rows.length; i++) {
      if (String(state.rows[i]["제품ID"]).trim() === id) return state.rows[i];
    }
    return null;
  }

  function statusPills(id) {
    var r = statusOf(id);
    if (!r) return "";
    var out = "";
    if (r["블로그 상태"]) out += '<span class="pill pill--st" data-st="' + esc(r["블로그 상태"]) + '">블로그 · ' + esc(r["블로그 상태"]) + "</span>";
    if (r["클립 상태"]) out += '<span class="pill pill--st" data-st="' + esc(r["클립 상태"]) + '">클립 · ' + esc(r["클립 상태"]) + "</span>";
    return out;
  }

  function assetRow(a, kind) {
    var type = a.type || kind;
    var acts = "";
    if (a.id && a.id !== "pending") {
      acts = '<a class="btn btn--tiny" href="https://drive.google.com/file/d/' + esc(a.id) + '/view" target="_blank" rel="noopener">열기</a>' +
        '<a class="btn btn--tiny" href="https://drive.google.com/uc?export=download&id=' + esc(a.id) + '" target="_blank" rel="noopener">다운로드</a>';
    }
    return '<div class="asset">' +
      '<span class="asset__badge" data-type="' + esc(type) + '">' + esc(type) + "</span>" +
      '<div class="asset__main"><div class="asset__name">' + esc(a.name) + "</div>" +
      (a.role ? '<div class="asset__role">' + esc(a.role) + (a.spec ? " · " + esc(a.spec) : "") + "</div>" : "") +
      (a.note ? '<div class="asset__role">' + esc(a.note) + "</div>" : "") +
      (a.n != null ? '<div class="asset__role">본문 [사진 ' + a.n + "]</div>" : "") +
      "</div>" + (acts ? '<div class="asset__acts">' + acts + "</div>" : "") +
      "</div>";
  }

  function renderProduct() {
    var card = $("#product-card");
    if (!card) return;
    var p = PRODUCTS.filter(function (x) { return x.id === state.product; })[0];
    if (!p) { card.innerHTML = ""; return; }

    var sub = [
      ["blog", "📝 블로그 초안"],
      ["clip", "🎬 클립 패키지"],
      ["assets", "🖼 사진·영상"],
      ["prompt", "🤖 GPT 프롬프트"]
    ];

    var head = '<div class="phead">' +
      '<div class="phead__emoji" aria-hidden="true">' + esc(p.emoji || "•") + "</div>" +
      "<div><h2 class=\"phead__name\">" + esc(p.name) + "</h2>" +
      '<div class="phead__meta"><span class="pill pill--line">' + esc(p.line) + "</span>" +
      (p.badge ? '<span class="pill">' + esc(p.badge) + "</span>" : "") +
      statusPills(p.id) +
      (p.folder ? '<a class="pill" href="' + esc(p.folder.url) + '" target="_blank" rel="noopener" style="text-decoration:none">🗂 ' + esc(p.folder.name) + " 폴더</a>" : "") +
      "</div>" +
      (p.facts ? '<ul class="phead__facts">' + p.facts.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : "") +
      "</div></div>";

    var tabs = '<div class="subtabs" role="tablist">' + sub.map(function (s) {
      return '<button type="button" class="subtab' + (s[0] === state.tab ? " is-active" : "") + '" data-sub="' + s[0] + '">' + s[1] + "</button>";
    }).join("") + "</div>";

    var body = "";
    if (state.tab === "blog") body = blogBlock(p);
    if (state.tab === "clip") body = clipBlock(p);
    if (state.tab === "assets") body = assetsBlock(p);
    if (state.tab === "prompt") body = promptBlock(p);

    card.innerHTML = head + tabs + body;
  }

  function blogBlock(p) {
    var b = p.blog || {};
    var plain = (b.title ? b.title + "\n\n" : "") + (b.body || "");
    return '<div class="block">' +
      '<div class="block__head"><h3 class="block__title">블로그 글 초안</h3>' +
      '<div class="block__tools">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-copy="title">제목만 복사</button>' +
      '<button type="button" class="btn btn--accent btn--sm" data-copy="blog">📋 전체 복사</button>' +
      "</div></div>" +
      '<div class="meta-row"><span class="pill">' + esc(b.title) + "</span>" +
      '<span class="tagline">' + (b.body ? b.body.replace(/\s/g, "").length.toLocaleString() + "자" : "") + "</span></div>" +
      '<div class="draft" id="draft-body">' + formatDraft(b.body || "") + "</div>" +
      '<div class="more"><button type="button" class="btn btn--ghost btn--sm" id="draft-more">펼쳐 보기</button></div>' +
      (b.note ? '<p class="note">✍️ ' + esc(b.note) + "</p>" : "") +
      (p.todo && p.todo.length ? '<ul class="todo">' + p.todo.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="hint">본문의 <code>[사진 1: 파일명]</code> 자리에 같은 이름의 사진을 넣으면 됩니다. 사진 파일은 ‘🖼 사진·영상’ 탭에서 바로 열 수 있어요.</p>' +
      '<div class="block__tools" style="margin-top:12px">' +
      '<a class="btn btn--sm" href="https://blog.naver.com/b_the_rainbow" target="_blank" rel="noopener">✏️ 네이버 블로그 글쓰기 열기</a>' +
      "</div></div>";
  }

  function clipBlock(p) {
    var c = p.clip || {};
    var tags = (c.tags || []).join(" ");
    var copyAll = (c.title || "") + "\n\n" + (c.body || "") + "\n\n" + tags;
    return '<div class="block">' +
      '<div class="block__head"><h3 class="block__title">네이버 클립 패키지</h3>' +
      '<div class="block__tools">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-copy="cliptitle">제목 복사</button>' +
      '<button type="button" class="btn btn--accent btn--sm" data-copy="clip">📋 전체 복사</button>' +
      "</div></div>" +
      '<div class="meta-row"><span class="pill">' + esc(c.title) + "</span></div>" +
      '<div class="draft is-open" style="max-height:none">' + esc(c.body || "") +
      (tags ? "\n\n" + esc(tags) : "") + "</div>" +
      (c.files && c.files.length ? '<h4 class="block__title" style="margin:14px 0 6px;font-size:13.5px">쓸 영상·사진</h4><ul class="todo">' +
        c.files.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : "") +
      (c.edit && c.edit.length ? '<h4 class="block__title" style="margin:14px 0 6px;font-size:13.5px">편집 순서</h4><ol class="steps">' +
        c.edit.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ol>" : "") +
      '<div class="meta-row" style="margin-top:12px"><span class="tagline">커버 · ' + esc(c.cover || "-") + "</span></div>" +
      '<div class="meta-row"><span class="tagline">카테고리 · ' + esc(c.category || "-") + "</span></div>" +
      (c.after ? '<p class="note">💡 ' + esc(c.after) + "</p>" : "") +
      '<div class="block__tools" style="margin-top:12px">' +
      '<a class="btn btn--sm" href="https://clipcreators.naver.com/web" target="_blank" rel="noopener">🎬 클립 크리에이터 열기</a>' +
      "</div>" +
      '<p class="hint">휴대폰은 최대 1분 30초, PC 웹은 3분 초과도 올릴 수 있어요. 해시태그는 최대 5개까지입니다.</p>' +
      "</div>";
  }

  function assetsBlock(p) {
    var out = '<div class="block"><div class="block__head"><h3 class="block__title">드라이브 사진·영상</h3>' +
      (p.folder ? '<div class="block__tools"><a class="btn btn--ghost btn--sm" href="' + esc(p.folder.url) + '" target="_blank" rel="noopener">🗂 폴더 열기</a></div>' : "") +
      "</div>";
    var any = false;
    if (p.photos && p.photos.length) {
      any = true;
      out += '<h4 class="block__title" style="margin:6px 0 8px;font-size:13.5px">사진 ' + p.photos.length + "장</h4>" +
        '<div class="assets">' + p.photos.map(function (a) {
          var o = { name: a.name, id: a.id, role: a.role, note: a.note, n: a.n, type: "사진" };
          return assetRow(o);
        }).join("") + "</div>";
    }
    if (p.videos && p.videos.length) {
      any = true;
      out += '<h4 class="block__title" style="margin:14px 0 8px;font-size:13.5px">영상 ' + p.videos.length + "개</h4>" +
        '<div class="assets">' + p.videos.map(function (a) {
          return assetRow({ name: a.name, id: a.id, role: a.role, note: a.note, spec: a.spec, type: "영상" });
        }).join("") + "</div>";
    }
    if (p.carousel && p.carousel.length) {
      any = true;
      out += '<h4 class="block__title" style="margin:14px 0 8px;font-size:13.5px">기존 카드뉴스 ' + p.carousel.length + "장</h4>" +
        '<div class="assets">' + p.carousel.map(function (a) {
          return assetRow({ name: a.name, id: a.id, type: "카드" });
        }).join("") + "</div>";
    }
    if (!any) out += '<p class="hint">아직 연결된 파일이 없어요.</p>';
    out += '<p class="hint">파일은 드라이브 원본으로 연결됩니다(이 페이지에 사진을 복사해 두지 않아요). 인물이 나오는 컷은 게시 전 초상권 확인이 필요합니다.</p></div>';
    return out;
  }

  function promptBlock(p) {
    return '<div class="block"><div class="block__head"><h3 class="block__title">GPT에 붙여 넣는 프롬프트</h3>' +
      '<div class="block__tools"><button type="button" class="btn btn--accent btn--sm" data-copy="prompt">📋 복사</button></div></div>' +
      '<pre class="prompt" id="prompt-body">' + esc(p.prompt || "") + "</pre>" +
      '<p class="hint">마지막 <code>{{주제를 넣으세요}}</code>만 바꿔서 쓰면 됩니다. 결과가 마음에 안 들면 “사진 자리를 3장으로 줄여서 다시”처럼 한 번에 한 가지만 고쳐 달라고 해 보세요.</p>' +
      "</div>";
  }

  function bindCard() {
    var card = $("#product-card");
    if (!card) return;
    card.addEventListener("click", function (ev) {
      var t = ev.target.closest ? ev.target : null;
      if (!t) return;
      var sub = t.closest("[data-sub]");
      if (sub) { state.tab = sub.getAttribute("data-sub"); renderProduct(); return; }
      var more = t.closest("#draft-more");
      if (more) {
        var d = $("#draft-body");
        if (d) {
          d.classList.toggle("is-open");
          more.textContent = d.classList.contains("is-open") ? "접기" : "펼쳐 보기";
        }
        return;
      }
      var cp = t.closest("[data-copy]");
      if (cp) {
        var p = PRODUCTS.filter(function (x) { return x.id === state.product; })[0];
        if (!p) return;
        var kind = cp.getAttribute("data-copy");
        if (kind === "blog") copyText((p.blog.title ? p.blog.title + "\n\n" : "") + p.blog.body, "블로그 초안을 복사");
        if (kind === "title" || kind === "blogtitle") copyText(p.blog.title || "", "제목을 복사");
        if (kind === "clip") copyText((p.clip.title || "") + "\n\n" + (p.clip.body || "") + "\n\n" + (p.clip.tags || []).join(" "), "클립 문안을 복사");
        if (kind === "cliptitle") copyText(p.clip.title || "", "클립 제목을 복사");
        if (kind === "prompt") copyText(p.prompt || "", "프롬프트를 복사");
      }
    });
  }

  /* ---------------- 시트 ---------------- */
  function sheetLink(rowIndex) {
    var r = rowIndex || 2;
    return "https://docs.google.com/spreadsheets/d/" + SHEET.id + "/edit#gid=" + GID + "&range=D" + r + ":E" + r;
  }

  function fetchSheet(manual) {
    setSync("loading");
    var cb = "brbGviz" + Date.now();
    var done = false;
    window[cb] = function (res) {
      if (done) return;
      done = true;
      try {
        var rows = parseGviz(res);
        state.rows = rows;
        state.error = null;
        state.syncedAt = new Date();
        setSync("live");
        renderBoard();
        chips(); renderProduct();
      } catch (e) {
        state.error = e;
        setSync("error");
      }
    };
    var s = document.createElement("script");
    s.src = "https://docs.google.com/spreadsheets/d/" + SHEET.id + "/gviz/tq?tqx=responseHandler:" + cb +
      "&sheet=" + encodeURIComponent(SHEET.tab || "발행 현황") + "&_=" + Date.now();
    s.onerror = function () {
      if (done) return;
      done = true;
      state.error = new Error("시트에 연결하지 못했어요");
      setSync("error");
      if (manual) toast("시트에 연결하지 못했어요 — 잠시 뒤 다시 시도해 주세요");
    };
    document.head.appendChild(s);
  }

  function parseGviz(res) {
    var table = res && res.table;
    if (!table || !table.rows) return [];
    var labels = (table.cols || []).map(function (c) { return c && c.label ? String(c.label) : ""; });
    var hasLabels = labels.filter(Boolean).length >= 3;
    var rows = table.rows;
    // 구글 시트는 첫 줄을 머리글로 인식하면 cols.label에 이름을 넣고 rows에는 데이터만 준다.
    var head = hasLabels ? labels : (rows.length ? rows[0].c.map(function (cell) { return cell ? String(cell.v || "") : ""; }) : []);
    var body = hasLabels ? rows : rows.slice(1);
    return body.map(function (row) {
      var o = {};
      (row.c || []).forEach(function (cell, i) {
        o[head[i] || ("col" + i)] = cell ? (cell.f != null ? String(cell.f) : (cell.v != null ? String(cell.v) : "")) : "";
      });
      return o;
    }).filter(function (o) { return o["제품ID"]; });
  }

  function setSync(kind) {
    var dot = $("#sync-dot"), txt = $("#sync-text");
    if (!dot || !txt) return;
    dot.className = "dot";
    if (kind === "live") {
      dot.classList.add("is-live");
      var t = state.syncedAt ? state.syncedAt.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) : "";
      txt.textContent = "시트 연결됨 · " + t + " 기준 · " + (state.rows ? state.rows.length : 0) + "개 제품";
    } else if (kind === "error") {
      dot.classList.add("is-error");
      txt.textContent = "시트에 연결하지 못했어요 — 시트 공유 설정(링크가 있는 사용자)을 확인해 주세요";
    } else {
      txt.textContent = "시트에 연결하는 중…";
    }
  }

  function renderBoard() {
    var box = $("#board-table");
    if (!box) return;
    if (!state.rows || !state.rows.length) {
      box.innerHTML = '<p class="hint">아직 시트에서 읽은 내용이 없어요. 위 <strong>🔄 새로고침</strong>을 눌러 보세요.</p>';
      return;
    }
    var options = ["시작 전", "초안 완료", "블로그 발행", "클립 발행", "모두 완료"];
    box.innerHTML = state.rows.map(function (r, i) {
      var p = PRODUCTS.filter(function (x) { return x.id === String(r["제품ID"]).trim(); })[0] || {};
      var rowIndex = i + 2;
      var sel = function (field, val) {
        return '<select class="st__sel" data-field="' + field + '" data-row="' + rowIndex + '">' +
          options.map(function (o) {
            return '<option' + (o === val ? " selected" : "") + ">" + o + "</option>";
          }).join("") + "</select>";
      };
      var links = "";
      if (r["블로그 링크"]) links += '<a href="' + esc(r["블로그 링크"]) + '" target="_blank" rel="noopener">블로그 글 열기 ↗</a>';
      if (r["클립 링크"]) links += '<a href="' + esc(r["클립 링크"]) + '" target="_blank" rel="noopener">클립 열기 ↗</a>';
      return '<div class="row">' +
        '<div class="row__top"><span class="row__name">' + esc(r["제품"] || p.name || "") + '</span>' +
        '<span class="row__line">' + esc(r["라인"] || p.line || "") + "</span>" +
        '<span class="row__line" style="margin-left:auto">담당 · ' + esc(r["담당"] || "미정") + "</span></div>" +
        '<div class="row__grid">' +
        '<div class="st"><span class="st__label">블로그</span><b>' + sel("블로그 상태", r["블로그 상태"]) + "</b></div>" +
        '<div class="st"><span class="st__label">클립</span><b>' + sel("클립 상태", r["클립 상태"]) + "</b></div>" +
        "</div>" +
        (r["메모"] ? '<p class="row__memo">' + esc(r["메모"]) + "</p>" : "") +
        '<div class="row__foot"><span>수정일 · ' + esc(r["수정일"] || "-") + "</span>" +
        '<span class="row__links">' + links + "</span>" +
        '<a class="btn btn--tiny" style="margin-left:auto" href="' + sheetLink(rowIndex) + '" target="_blank" rel="noopener">✏️ 시트에서 바꾸기</a>' +
        "</div></div>";
    }).join("");
  }

  function bindBoard() {
    var box = $("#board-table");
    if (!box) return;
    box.addEventListener("change", function (ev) {
      var sel = ev.target.closest("select[data-field]");
      if (!sel) return;
      var field = sel.getAttribute("data-field");
      var rowIndex = parseInt(sel.getAttribute("data-row"), 10);
      var value = sel.value;
      var r = state.rows[rowIndex - 2];
      var id = r ? String(r["제품ID"]).trim() : "";
      var gas = gasUrl();

      if (!gas) {
        toast("구글 시트에서 바꿔 주세요 — 칸을 열어 드릴게요");
        window.open(sheetLink(rowIndex), "_blank", "noopener");
        sel.value = field === "블로그 상태" ? r["블로그 상태"] : r["클립 상태"];
        return;
      }
      var payload = { action: "sync", rows: [{}] };
      payload.rows[0]["제품ID"] = id;
      payload.rows[0][field] = value;
      payload.rows[0]["수정일"] = new Date().toLocaleDateString("sv-SE");
      fetch(gas, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) })
        .then(function (res) { return res.json(); })
        .then(function () { toast("시트에 저장했어요"); fetchSheet(false); })
        .catch(function () { toast("저장에 실패했어요 — 시트에서 직접 바꿔 주세요"); });
    });

    var rf = $("#sync-refresh");
    if (rf) rf.addEventListener("click", function () { fetchSheet(true); });

    var input = $("#gas-url");
    if (input) {
      input.value = gasUrl() || "";
      var save = $("#gas-save");
      if (save) save.addEventListener("click", function () {
        var v = input.value.trim();
        try {
          if (v) { localStorage.setItem(GAS_KEY, v); toast("웹 앱 URL을 저장했어요"); }
          else { localStorage.removeItem(GAS_KEY); toast("연결을 해제했어요"); }
        } catch (e) { toast("이 브라우저에서는 저장할 수 없어요"); }
        setGasState();
      });
      setGasState();
    }
    var codeBtn = $("#gas-code");
    if (codeBtn) codeBtn.addEventListener("click", openCode);
  }

  function gasUrl() {
    try { return localStorage.getItem(GAS_KEY) || ""; } catch (e) { return ""; }
  }

  function setGasState() {
    var el = $("#gas-state");
    if (!el) return;
    el.textContent = gasUrl()
      ? "✅ 웹 앱이 연결되어 있어요 — 위 상태 칸에서 바로 저장할 수 있습니다."
      : "아직 연결 전이라, 상태를 바꾸면 시트의 해당 칸이 새 창으로 열립니다.";
  }

  /* ---------------- 가이드 ---------------- */
  function renderGuide() {
    var box = $("#guide-grid");
    if (!box) return;
    var s = META.styles || {};
    var cards = [];

    cards.push('<div class="gcard"><h3>🖋 블로그 문체 (이렇게 씁니다)</h3><ul>' +
      (s.tone || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div>");

    cards.push('<div class="gcard"><h3>🚫 쓰지 않는 표현</h3><ul>' +
      (s.banned || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div>");

    cards.push('<div class="gcard"><h3>📝 블로그 발행 순서</h3><ol>' +
      (META.blogRules || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ol></div>");

    cards.push('<div class="gcard"><h3>🎬 네이버 클립 규칙</h3><ul>' +
      (META.clipRules || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div>");

    cards.push('<div class="gcard"><h3>🎨 브랜드 컬러</h3><div class="swatches">' +
      (s.colors || []).map(function (c) {
        return '<div class="sw"><span style="background:' + esc(c.hex) + '"></span>' + esc(c.name) + "<br>" + esc(c.use) + "</div>";
      }).join("") + "</div>" +
      '<p class="hint">비율은 <strong>브랜드 블루 50% · 시즌 컬러 30% · 사진 20%</strong>를 기준으로 합니다.</p></div>');

    cards.push('<div class="gcard"><h3>🖼 사진 넣는 법</h3><ol>' +
      "<li>‘🖼 사진·영상’ 탭에서 파일 이름을 확인합니다.</li>" +
      "<li>드라이브에서 사진을 내려받아 블로그 에디터에 올립니다.</li>" +
      "<li>초안의 <code>[사진 1: 파일명]</code> 자리에 그 사진을 넣습니다.</li>" +
      "<li>사진 아래 한 줄 설명을 넣으면 체류 시간이 늘어납니다.</li>" +
      "<li>인물이 나오는 사진은 초상권 확인이 끝난 컷만 사용합니다.</li>" +
      "</ol></div>");

    cards.push('<div class="gcard"><h3>🤝 같이 쓸 때 약속</h3><ul>' +
      "<li>발행 전에 ‘발행 현황’ 시트에서 같은 제품 글이 없는지 확인합니다.</li>" +
      "<li>발행 후 블로그 링크를 시트 G열에 붙여 넣습니다.</li>" +
      "<li>가격·재고는 발행 시점에 스토어에서 다시 확인합니다.</li>" +
      "<li>이 페이지에는 개인 정보·정산 정보를 올리지 않습니다.</li>" +
      "</ul></div>");

    box.innerHTML = cards.join("");
  }

  /* ---------------- 앱스 스크립트 코드 ---------------- */
  var GAS_CODE = [
    "/** 비더레인보우 블로그·클립 공동 운영 현황 — 시트 동기화 웹앱 (선택)",
    "    시트 → 확장 프로그램 → Apps Script → 붙여넣기 → 배포 → 웹 앱(실행: 나 / 액세스: 모든 사용자) */",
    "var SHEET_ID = '" + (SHEET.id || "") + "';",
    "var TAB = '발행 현황';",
    "var HEAD = ['제품ID','제품','라인','블로그 상태','클립 상태','담당','블로그 링크','클립 링크','메모','수정일'];",
    "",
    "function sheet_() {",
    "  var ss = SpreadsheetApp.openById(SHEET_ID);",
    "  var sh = ss.getSheetByName(TAB);",
    "  if (!sh) { sh = ss.insertSheet(TAB); sh.appendRow(HEAD); }",
    "  return sh;",
    "}",
    "function read_() {",
    "  var v = sheet_().getDataRange().getValues(), out = [];",
    "  for (var i = 1; i < v.length; i++) {",
    "    var r = v[i]; if (!r[0]) continue;",
    "    var o = {};",
    "    for (var c = 0; c < HEAD.length; c++) o[HEAD[c]] = (r[c] === null || r[c] === undefined) ? '' : String(r[c]);",
    "    out.push(o);",
    "  }",
    "  return out;",
    "}",
    "function write_(rows) {",
    "  var sh = sheet_(), last = sh.getMaxRows() - 1;",
    "  if (last > 0) sh.getRange(2, 1, last, HEAD.length).clearContent();",
    "  if (rows.length) sh.getRange(2, 1, rows.length, HEAD.length).setValues(rows.map(function (o) {",
    "    return HEAD.map(function (h) { return o[h] || ''; });",
    "  }));",
    "}",
    "function json_(o) {",
    "  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);",
    "}",
    "function doGet() { return json_({ ok: true, rows: read_() }); }",
    "function doPost(e) {",
    "  var b = {};",
    "  try { b = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { b = {}; }",
    "  if (b.action === 'pull') return json_({ ok: true, rows: read_() });",
    "  var lock = LockService.getScriptLock();",
    "  try { lock.waitLock(20000); } catch (err) { }",
    "  try {",
    "    var map = {};",
    "    read_().forEach(function (r) { map[r['제품ID']] = r; });",
    "    (b.rows || []).forEach(function (u) {",
    "      if (!u || !u['제품ID']) return;",
    "      var cur = map[u['제품ID']] || { '제품ID': u['제품ID'] };",
    "      for (var k in u) if (u[k] !== undefined && u[k] !== null) cur[k] = u[k];",
    "      map[u['제품ID']] = cur;",
    "    });",
    "    var out = [];",
    "    for (var id in map) out.push(map[id]);",
    "    write_(out);",
    "    return json_({ ok: true, rows: out });",
    "  } finally {",
    "    try { lock.releaseLock(); } catch (e2) { }",
    "  }",
    "}"
  ].join("\n");

  function openCode() {
    var m = $("#code-modal");
    if (!m) return;
    $("#code-body").textContent = GAS_CODE;
    m.hidden = false;
  }

  /* ---------------- 시작 ---------------- */
  function syncTopbarHeight() {
    var bar = document.querySelector(".topbar");
    if (!bar) return;
    var apply = function () {
      document.documentElement.style.setProperty("--topbar-h", bar.offsetHeight + "px");
    };
    apply();
    window.addEventListener("resize", apply);
    if (window.ResizeObserver) new ResizeObserver(apply).observe(bar);
    if (window.requestAnimationFrame) requestAnimationFrame(apply);
  }

  function init() {
    syncTopbarHeight();
    $$(".tab").forEach(function (t) {
      t.addEventListener("click", function () { setTab(t.getAttribute("data-tab")); });
    });
    var chipsBox = $("#product-chips");
    if (chipsBox) chipsBox.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-product]");
      if (!b) return;
      state.product = b.getAttribute("data-product");
      state.tab = state.tab || "blog";
      chips(); renderProduct();
      var card = $("#product-card");
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    chips(); renderProduct(); renderGuide(); bindCard(); bindBoard();

    var close = $("#code-close");
    if (close) close.addEventListener("click", function () { $("#code-modal").hidden = true; });
    var cc = $("#code-copy");
    if (cc) cc.addEventListener("click", function () { copyText(GAS_CODE, "코드를 복사"); });

    var of = $("#open-sheet");
    if (of) of.href = (SHEET.url || of.href);

    fetchSheet(false);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && state.syncedAt && Date.now() - state.syncedAt.getTime() > 45000) fetchSheet(false);
    });
    setInterval(function () {
      if (!document.hidden && state.syncedAt && Date.now() - state.syncedAt.getTime() > 60000) fetchSheet(false);
    }, 60000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
