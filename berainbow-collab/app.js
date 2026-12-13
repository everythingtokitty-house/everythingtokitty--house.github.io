/* 비더레인보우 블로그·클립 공동 작업실 */
(function () {
  "use strict";

  var META = window.BRB_META || {};
  var PRODUCTS = window.BRB_PRODUCTS || [];
  var SHEET = META.sheet || {};
  var GID = SHEET.gid || 589044476;
  var WGID = SHEET.weekGid || 0;
  var GAS_KEY = "brb.gas.url";
  var CHK_KEY = "brb.chk.";

  var CUE = {
    pearle: "3종 구성과 7영업일",
    seal: "야광 소재와 1+1 구성",
    meinring: "1,000원과 사이즈 조절",
    turtle: "6색과 태어난 달 표",
    princess: "겹쳐 끼는 순서",
    beadkeyring: "1점 제작과 재입고"
  };

  var state = {
    product: PRODUCTS.length ? PRODUCTS[0].id : null,
    preset: {},          // 제품별 선택한 주제
    tab: "blog",
    rows: null,          // 발행 현황
    syncedAt: null,
    error: null,
    weekRows: null,      // 주간 체크리스트
    weekAt: null,
    weekError: null,
    gen: null            // 마지막으로 만든 새 주제 결과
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
    }, 2200);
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
    ["studio", "board", "week", "guide"].forEach(function (p) {
      var el = $("#panel-" + p);
      if (el) el.hidden = (p !== name);
    });
    if (name === "board" && !state.rows && !state.error) fetchSheet(true);
    if (name === "week" && !state.weekRows && !state.weekError) fetchWeek(false);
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

  function productById(id) {
    return PRODUCTS.filter(function (x) { return x.id === id; })[0] || null;
  }

  /* 주제·키워드 프리셋 */
  function presetsOf(p) {
    var list = [{ key: "base", label: p.topic || "대표 글", blog: p.blog, clip: p.clip, seo: p.seo, keyword: (p.seo && p.seo.main && p.seo.main[0]) || "" }];
    (p.more || []).forEach(function (m, i) {
      list.push({
        key: "m" + i,
        label: m.label,
        blog: m.blog,
        clip: m.clip,
        seo: m.seo,
        keyword: m.keyword || (m.seo && m.seo.main && m.seo.main[0]) || ""
      });
    });
    return list;
  }

  function currentPreset(p) {
    var list = presetsOf(p);
    var want = state.preset[p.id] || "base";
    return list.filter(function (x) { return x.key === want; })[0] || list[0];
  }

  function presetChips(p) {
    var list = presetsOf(p);
    if (list.length < 2) return "";
    var cur = currentPreset(p);
    return '<div class="topics" role="tablist" aria-label="주제·키워드">' +
      '<span class="topics__label">주제·키워드</span>' +
      list.map(function (x) {
        return '<button type="button" role="tab" aria-selected="' + (x.key === cur.key ? "true" : "false") +
          '" class="topic' + (x.key === cur.key ? " is-active" : "") + '" data-topic="' + esc(x.key) + '">' +
          esc(x.label) + "</button>";
      }).join("") +
      "</div>";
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
      (a.n != null ? '<div class="asset__role">본문 [사진 ' + a.n + "]" : "") +
      "</div>" + (acts ? '<div class="asset__acts">' + acts + "</div>" : "") +
      "</div>";
  }

  function renderProduct() {
    var card = $("#product-card");
    if (!card) return;
    var p = productById(state.product);
    if (!p) { card.innerHTML = ""; return; }
    var preset = currentPreset(p);

    var sub = [
      ["blog", "📝 블로그 초안"],
      ["clip", "🎬 클립 패키지"],
      ["seo", "🔍 SEO·GEO·AEO"],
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
    if (state.tab === "blog") body = blogBlock(p, preset);
    if (state.tab === "clip") body = clipBlock(p, preset);
    if (state.tab === "seo") body = seoBlock(p, preset);
    if (state.tab === "assets") body = assetsBlock(p);
    if (state.tab === "prompt") body = promptBlock(p, preset);

    card.innerHTML = head + presetChips(p) + tabs + body;
  }

  function blogBlock(p, preset) {
    var b = preset.blog || {};
    var plain = (b.title ? b.title + "\n\n" : "") + (b.body || "");
    return '<div class="block">' +
      '<div class="block__head"><h3 class="block__title">블로그 글 초안</h3>' +
      '<div class="block__tools">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-copy="blogtitle">제목만 복사</button>' +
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

  function clipBlock(p, preset) {
    var c = preset.clip || {};
    var tags = (c.tags || []).join(" ");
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

  /* ---------------- SEO · GEO · AEO ---------------- */
  function seoOf(p, preset) {
    return (preset && preset.seo) || p.seo || { main: [], sub: [], geo: "", qa: [] };
  }

  function kwPills(list, kind) {
    return '<div class="kw-list">' + (list || []).map(function (k, i) {
      return '<span class="kw' + (kind === "main" && i === 0 ? " kw--first" : "") + '">' + esc(k) + "</span>";
    }).join("") + "</div>";
  }

  function chkKey(p, preset) { return CHK_KEY + p.id + "." + preset.key; }

  function getChecks(p, preset) {
    try {
      var raw = localStorage.getItem(chkKey(p, preset));
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function setChecks(p, preset, arr) {
    try { localStorage.setItem(chkKey(p, preset), JSON.stringify(arr)); } catch (e) { }
  }

  function seoBlock(p, preset) {
    var s = seoOf(p, preset);
    var list = ((META.seoGuide || {}).checklist) || [];
    var checked = getChecks(p, preset);
    var done = list.filter(function (_, i) { return checked[i]; }).length;
    var qa = s.qa || [];

    var out = '<div class="block">' +
      '<div class="block__head"><h3 class="block__title">검색 최적화 키워드 &amp; 구조</h3>' +
      '<div class="block__tools"><button type="button" class="btn btn--accent btn--sm" data-copy="seoall">📋 세트 전체 복사</button></div></div>' +
      '<p class="hint" style="margin-top:0">‘📌 같이 쓰는 규칙’ 탭의 SEO·GEO·AEO 기준을 이 제품 값으로 정리했어요. 제목은 ‘📝 블로그 초안’의 제목을 그대로 씁니다.</p>' +

      '<div class="seo-cut">' +
        '<div class="seo-cut__head"><span class="tag tag--seo">SEO</span><b>메인 키워드</b>' +
        '<button type="button" class="btn btn--tiny" data-copy="kwmain">복사</button></div>' +
        kwPills(s.main, "main") +
        '<p class="hint">제목 앞 15자 안에 첫 번째 키워드. 본문에 3~5회, 첫 문단과 마지막 문단에 꼭.</p>' +
      "</div>" +

      '<div class="seo-cut">' +
        '<div class="seo-cut__head"><span class="tag tag--seo">SEO</span><b>서브·연관 키워드</b>' +
        '<button type="button" class="btn btn--tiny" data-copy="kwsub">복사</button></div>' +
        kwPills(s.sub, "sub") +
        '<p class="hint">소제목마다 하나씩 붙여요. 사진 설명과 해시태그에도 같은 말을 씁니다.</p>' +
      "</div>" +

      '<div class="geo-box">' +
        '<div class="geo-box__head"><span class="tag tag--geo">GEO</span><b>AI 인용용 한눈에 요약</b>' +
        '<button type="button" class="btn btn--tiny" data-copy="geo">복사</button></div>' +
        '<p class="geo-box__text">' + esc(s.geo || "") + "</p>" +
        '<p class="hint">브랜드명·제품명·확인된 스펙만. 추정 수치는 넣지 않았어요 — 가격·재고가 바뀌면 이 문단도 함께 고쳐 주세요.</p>' +
      "</div>" +

      '<div class="qa-wrap">' +
        '<div class="qa-wrap__head"><span class="tag tag--aeo">AEO</span><b>질문형 Q&amp;A ' + qa.length + "쌍</b>" +
        (qa.length ? '<button type="button" class="btn btn--tiny" data-copy="qa">전체 복사</button>' : "") + "</div>" +
        qa.map(function (x, i) {
          return '<div class="qa">' +
            '<div class="qa__q"><span class="qa__badge">Q</span><span>' + esc(x.q) + "</span>" +
            '<button type="button" class="btn btn--tiny" data-copy="qa" data-qa="' + i + '">복사</button></div>' +
            '<p class="qa__a"><span class="qa__badge qa__badge--a">A</span>' + esc(x.a) + "</p>" +
            "</div>";
        }).join("") +
        '<p class="hint">질문은 실제 검색창에 칠 법한 말로, 답은 2~3문장 안에 결론부터. 클립 첫 자막도 질문형으로 쓰면 이탈이 줄어요.</p>' +
      "</div>" +

      '<div class="check">' +
        '<div class="check__head"><b>발행 전 자가점검 ' + list.length + "항목</b>" +
        '<span class="check__bar"><i style="width:' + (list.length ? Math.round(done / list.length * 100) : 0) + '%"></i></span>' +
        '<span class="check__count" id="chk-count">' + done + " / " + list.length + "</span>" +
        '<button type="button" class="btn btn--tiny" data-chk-reset="1">초기화</button></div>' +
        '<div class="check__list">' + list.map(function (c, i) {
          return '<label class="check__item' + (checked[i] ? " is-done" : "") + '">' +
            '<input type="checkbox" data-chk="' + i + '"' + (checked[i] ? " checked" : "") + ">" +
            "<span><b>" + esc(c.t) + "</b><em>" + esc(c.d) + "</em></span></label>";
        }).join("") + "</div>" +
        '<p class="hint">체크 상태는 이 브라우저에만 저장돼요. 두 사람이 같은 화면을 보려면 ‘🗓 주간 체크리스트’ 탭을 쓰세요.</p>' +
      "</div>" +

      '<div class="block__tools" style="margin-top:14px">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-goto="gen">✍️ 이 제품으로 새 주제 글 만들기 ↓</button>' +
      "</div></div>";
    return out;
  }

  function seoText(p, preset) {
    var s = seoOf(p, preset);
    var b = (preset.blog || {});
    var qa = s.qa || [];
    return "[제목] " + (b.title || "") + "\n" +
      "[메인 키워드] " + (s.main || []).join(", ") + "\n" +
      "[서브 키워드] " + (s.sub || []).join(", ") + "\n\n" +
      "[GEO 요약]\n" + (s.geo || "") + "\n\n" +
      "[AEO 질문·직답]\n" + qa.map(function (x) { return "Q. " + x.q + "\nA. " + x.a; }).join("\n\n");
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
          return assetRow({ name: a.name, id: a.id, role: a.role, note: a.note, n: a.n, type: "사진" });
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

  function promptText(p, preset) {
    var topicLine = preset.blog && preset.blog.title
      ? preset.blog.title + " (타깃 키워드: " + (preset.keyword || (preset.seo && preset.seo.main && preset.seo.main[0]) || "") + ")"
      : "{{주제를 넣으세요}}";
    return String(p.prompt || "").replace(/\{\{주제를 넣으세요\}\}/g, topicLine);
  }

  function promptBlock(p, preset) {
    return '<div class="block"><div class="block__head"><h3 class="block__title">GPT에 붙여 넣는 프롬프트</h3>' +
      '<div class="block__tools"><button type="button" class="btn btn--accent btn--sm" data-copy="prompt">📋 복사</button></div></div>' +
      '<pre class="prompt" id="prompt-body">' + esc(promptText(p, preset)) + "</pre>" +
      '<p class="hint">주제 자리는 지금 고른 주제·키워드로 채워져 있어요. 직접 바꿔도 됩니다. 결과가 마음에 안 들면 “사진 자리를 3장으로 줄여서 다시”처럼 한 번에 한 가지만 고쳐 달라고 해 보세요.</p>' +
      "</div>";
  }

  /* ---------------- 새 주제·키워드 만들기 ---------------- */
  function genKeyword(p) {
    var input = $("#gen-kw");
    var topic = $("#gen-topic");
    var kw = input ? String(input.value || "").trim() : "";
    if (!kw && topic && topic.value.trim()) kw = topic.value.trim();
    if (!kw) {
      var s = p.seo || {};
      kw = (s.main && s.main[0]) || p.name;
    }
    return kw;
  }

  function buildGen(p) {
    var topicEl = $("#gen-topic");
    var topic = topicEl ? String(topicEl.value || "").trim() : "";
    var kw = genKeyword(p);
    var s = p.seo || {};
    var cue = CUE[p.id] || "";
    var photos = p.photos || [];

    var titles = [
      kw + " 추천, " + p.name + (cue ? " " + cue : ""),
      kw + " 고르기 전에 확인할 3가지 (" + p.name + ")",
      kw + "는 어떻게 고를까요? " + p.name + (cue ? " " + cue : "")
    ];

    var qa = (s.qa || []).slice(0, 2);
    var skeleton = qa.map(function (x) { return { q: x.q, a: x.a, done: true }; });
    skeleton.push({ q: kw + " 가격은 얼마인가요?", a: "→ 확인된 금액만 적고, 없으면 ‘스토어에서 확인’으로 안내해요. (2~3문장)", done: false });
    skeleton.push({ q: kw + " 배송·제작은 얼마나 걸리나요?", a: "→ 확인된 배송·제작 기간을 첫 문장에. (2~3문장)", done: false });
    skeleton.push({ q: kw + " 사용할 때 주의할 점은?", a: "→ 소재·관리 주의사항을 2문장으로. (2~3문장)", done: false });

    var picks = [];
    var roles = ["표지", "1번 소제목 아래", "2번 소제목 아래", "3번 소제목 아래", "4번 소제목 아래", "마무리 문단"];
    for (var i = 0; i < Math.min(photos.length, roles.length); i++) {
      var ph = photos[i];
      picks.push({ where: roles[i], name: ph.name, role: ph.role || "", n: ph.n });
    }
    if (!photos.length) picks.push({ where: "표지", name: "(사진 없음 — 촬영 필요)", role: "드라이브에 사진을 먼저 올려 주세요", n: 0 });

    var prompt = [
      "너는 액세서리 브랜드 '비더레인보우(B.the rainbow)'의 블로그 작가야.",
      "",
      "[브랜드 톤]",
      "- 차분한 정보형 해요체. 과장·감탄 최소. 한 줄에 한 호흡(8~14자)으로 줄을 끊고 문단 사이 빈 줄.",
      "- 시작 4줄: \"안녕하세요:)\" / \"소중한 순간을 더욱 특별하게 만들어 주는\" / \"핸드메이드 주얼리 브랜드,\" / \"비더레인보우(B.the rainbow) 입니다. ♡\"",
      "- 본문은 '> 1. 소제목' 인용구 3~5개, 각 소제목 아래 3~6문단. 끝에 제품 안내 2문단 + 해시태그 5~6개.",
      "",
      "[제품 사실 — 이 값만 써. 없는 값은 쓰지 말 것]",
      "- " + p.name + ": " + (p.facts || []).join(" / "),
      "",
      "[이번 글]",
      "- 주제: " + (topic || "{{주제를 넣으세요}}"),
      "- 메인 키워드: " + kw,
      "- 서브 키워드: " + (s.sub || []).join(", "),
      "",
      "[SEO 규칙] 제목 앞 15자 안에 메인 키워드. 소제목마다 서브 키워드 1개. 메인 키워드를 첫·마지막 문단에 넣고 전체 3~5회. 해시태그도 같은 키워드로.",
      "[GEO 규칙] 인사 다음 첫 문단에 브랜드명 + 제품명 + 구성·소재·사이즈·가격·배송을 2~3문장 완결형으로. 기준일을 함께. 추정 수치 금지.",
      "[AEO 규칙] 소제목 3~5개 중 2개 이상을 실제 검색 질문으로 쓰고, 바로 다음 2~3문장에서 결론부터 답하기.",
      "",
      "[사진] 아래 파일명 자리에 [사진 N: 파일명] 형태로 표시:",
      picks.map(function (x) { return "- " + x.where + ": " + x.name; }).join("\n"),
      "",
      "[금지] " + ((META.styles && META.styles.banned) || []).join(" / "),
      "",
      "[요청] 1,200~1,800자, 소제목 3~5개(2개 이상 질문형), 사진 자리는 [사진 1: 파일명]으로 표시."
    ].join("\n");

    return { topic: topic, kw: kw, titles: titles, skeleton: skeleton, geo: s.geo || "", picks: picks, prompt: prompt };
  }

  function renderGen() {
    var out = $("#gen-out");
    if (!out) return;
    var p = productById(state.product);
    if (!p) { out.innerHTML = ""; return; }
    var g = buildGen(p);
    state.gen = g;

    function copyBtn(kind, label, extra) {
      return '<button type="button" class="btn btn--tiny" data-copy="' + kind + '"' + (extra || "") + ">" + label + "</button>";
    }

    out.innerHTML =
      '<div class="gen__out">' +
        '<div class="gen__sec">' +
          '<div class="gen__sec-head"><span class="tag tag--seo">SEO</span><b>제목 후보 3개</b>' + copyBtn("gentitles", "3개 복사") + "</div>" +
          g.titles.map(function (t, i) {
            return '<div class="gen-title"><span class="gen-title__no">' + (i + 1) + "</span><span>" + esc(t) + "</span>" +
              '<button type="button" class="btn btn--tiny" data-copy="gentitle" data-i="' + i + '">복사</button></div>';
          }).join("") +
          '<p class="hint">첫 번째는 검색형, 두 번째는 정보형, 세 번째는 질문형이에요. 제목 앞 15자 안에 키워드가 들어갔는지 보고 고르세요.</p>' +
        "</div>" +

        '<div class="gen__sec">' +
          '<div class="gen__sec-head"><span class="tag tag--aeo">AEO</span><b>질문형 소제목 뼈대</b>' + copyBtn("genoutline", "뼈대 복사") + "</div>" +
          g.skeleton.map(function (x, i) {
            return '<div class="qa">' +
              '<div class="qa__q"><span class="qa__badge">Q' + (i + 1) + "</span><span>" + esc(x.q) + "</span></div>" +
              '<p class="qa__a' + (x.done ? "" : " qa__a--todo") + '">' + esc(x.a) + "</p></div>";
          }).join("") +
          '<p class="hint">앞의 두 개는 이 제품에서 확인된 답이에요. 뒤의 세 개는 확인된 값으로 직접 채워 주세요.</p>' +
        "</div>" +

        '<div class="gen__sec">' +
          '<div class="gen__sec-head"><span class="tag tag--geo">GEO</span><b>스펙 요약 블록</b>' + copyBtn("gengeo", "복사") + "</div>" +
          '<p class="geo-box__text">' + esc(g.geo) + "</p>" +
        "</div>" +

        '<div class="gen__sec">' +
          '<div class="gen__sec-head"><span class="tag">📷</span><b>사진 배치 추천</b>' + copyBtn("genphotos", "배치 복사") + "</div>" +
          '<ul class="todo">' + g.picks.map(function (x) {
            return "<li>" + esc(x.where) + " — <b>" + esc(x.name) + "</b>" + (x.role ? " (" + esc(x.role) + ")" : "") + "</li>";
          }).join("") + "</ul>" +
          '<p class="hint">사진은 ‘🖼 사진·영상’ 탭에서 바로 열 수 있어요. 인물 컷은 초상권 확인된 것만.</p>' +
        "</div>" +

        '<div class="gen__sec">' +
          '<div class="gen__sec-head"><span class="tag tag--seo">PROMPT</span><b>붙여넣어 완성글 뽑기</b>' + copyBtn("genprompt", "📋 프롬프트 복사") + "</div>" +
          '<pre class="prompt" style="max-height:260px">' + esc(g.prompt) + "</pre>" +
          '<p class="hint">GPT·클로드·키티 어디에 붙여도 됩니다. 결과가 어색하면 한 번에 한 가지만 고쳐 달라고 하세요.</p>' +
        "</div>" +
      "</div>";
  }

  function bindGen() {
    var form = $("#gen-form");
    if (!form) return;
    var timer = null;
    var run = function () {
      clearTimeout(timer);
      timer = setTimeout(renderGen, 220);
    };
    ["gen-topic", "gen-kw"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", run);
    });
    var btn = $("#gen-run");
    if (btn) btn.addEventListener("click", function () {
      renderGen();
      var out = $("#gen-out");
      if (out && out.scrollIntoView) out.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    var clr = $("#gen-clear");
    if (clr) clr.addEventListener("click", function () {
      var t = $("#gen-topic"), k = $("#gen-kw");
      if (t) t.value = ""; if (k) k.value = "";
      renderGen();
      if (t) t.focus();
    });

    var out = $("#gen-out");
    if (out) out.addEventListener("click", function (ev) {
      var cp = ev.target.closest ? ev.target.closest("[data-copy]") : null;
      if (!cp) return;
      var g = state.gen;
      if (!g) return;
      var kind = cp.getAttribute("data-copy");
      if (kind === "gentitles") copyText(g.titles.join("\n"), "제목 후보를 복사");
      if (kind === "gentitle") copyText(g.titles[parseInt(cp.getAttribute("data-i"), 10)] || "", "제목을 복사");
      if (kind === "genoutline") copyText(g.skeleton.map(function (x, i) { return "Q" + (i + 1) + ". " + x.q + "\nA. " + x.a; }).join("\n\n"), "소제목 뼈대를 복사");
      if (kind === "gengeo") copyText(g.geo || "", "GEO 요약을 복사");
      if (kind === "genphotos") copyText(g.picks.map(function (x) { return x.where + " — " + x.name + (x.role ? " (" + x.role + ")" : ""); }).join("\n"), "사진 배치를 복사");
      if (kind === "genprompt") copyText(g.prompt || "", "프롬프트를 복사");
    });
  }

  /* ---------------- 카드 이벤트 ---------------- */
  function bindCard() {
    var card = $("#product-card");
    if (!card) return;
    card.addEventListener("click", function (ev) {
      var t = ev.target.closest ? ev.target : null;
      if (!t) return;

      var tp = t.closest("[data-topic]");
      if (tp) {
        state.preset[state.product] = tp.getAttribute("data-topic");
        renderProduct(); renderGen();
        return;
      }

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

      var goGen = t.closest("[data-goto]");
      if (goGen) {
        var gen = $("#gen");
        if (gen && gen.scrollIntoView) gen.scrollIntoView({ behavior: "smooth", block: "start" });
        var gi = $("#gen-topic");
        if (gi) gi.focus();
        return;
      }

      var rst = t.closest("[data-chk-reset]");
      if (rst) {
        var p0 = productById(state.product);
        if (p0) setChecks(p0, currentPreset(p0), []);
        renderProduct();
        return;
      }

      var cp = t.closest("[data-copy]");
      if (cp) {
        var p = productById(state.product);
        if (!p) return;
        var preset = currentPreset(p);
        var kind = cp.getAttribute("data-copy");
        var s = seoOf(p, preset);
        if (kind === "blog") copyText((preset.blog.title ? preset.blog.title + "\n\n" : "") + (preset.blog.body || ""), "블로그 초안을 복사");
        if (kind === "blogtitle") copyText(preset.blog.title || "", "제목을 복사");
        if (kind === "clip") copyText((preset.clip.title || "") + "\n\n" + (preset.clip.body || "") + "\n\n" + (preset.clip.tags || []).join(" "), "클립 문안을 복사");
        if (kind === "cliptitle") copyText(preset.clip.title || "", "클립 제목을 복사");
        if (kind === "prompt") copyText(promptText(p, preset), "프롬프트를 복사");
        if (kind === "kwmain") copyText((s.main || []).join(", "), "메인 키워드를 복사");
        if (kind === "kwsub") copyText((s.sub || []).join(", "), "서브 키워드를 복사");
        if (kind === "geo") copyText(s.geo || "", "GEO 요약을 복사");
        if (kind === "qa") {
          var idx = cp.getAttribute("data-qa");
          var qaAll = (s.qa || []).map(function (x) { return "Q. " + x.q + "\nA. " + x.a; }).join("\n\n");
          if (idx != null) {
            var one = (s.qa || [])[parseInt(idx, 10)];
            if (one) copyText("Q. " + one.q + "\nA. " + one.a, "Q&A를 복사");
          } else copyText(qaAll, "Q&A를 복사");
        }
        if (kind === "seoall") copyText(seoText(p, preset), "SEO·GEO·AEO 세트를 복사");
      }
    });

    card.addEventListener("change", function (ev) {
      var box = ev.target.closest("input[data-chk]");
      if (!box) return;
      var p = productById(state.product);
      if (!p) return;
      var preset = currentPreset(p);
      var list = ((META.seoGuide || {}).checklist) || [];
      var arr = getChecks(p, preset);
      arr[parseInt(box.getAttribute("data-chk"), 10)] = box.checked;
      for (var i = 0; i < list.length; i++) if (arr[i] === undefined) arr[i] = false;
      setChecks(p, preset, arr);

      var item = box.closest(".check__item");
      if (item) item.classList.toggle("is-done", box.checked);
      var done = arr.filter(Boolean).length;
      var cnt = $("#chk-count");
      if (cnt) cnt.textContent = done + " / " + list.length;
      var bar = $(".check__bar i");
      if (bar) bar.style.width = Math.round(done / list.length * 100) + "%";
    });
  }

  /* ---------------- 발행 현황 시트 ---------------- */
  function sheetLink(rowIndex) {
    var r = rowIndex || 2;
    return "https://docs.google.com/spreadsheets/d/" + SHEET.id + "/edit#gid=" + GID + "&range=D" + r + ":E" + r;
  }

  function weekCellLink(rowIndex) {
    var r = rowIndex || 2;
    var base = "https://docs.google.com/spreadsheets/d/" + SHEET.id + "/edit";
    return base + (WGID ? "#gid=" + WGID : "") + "&range=C" + r + ":E" + r;
  }

  function jsonp(tab, cbName, onData, onError) {
    var done = false;
    window[cbName] = function (res) {
      if (done) return;
      done = true;
      onData(res);
    };
    var s = document.createElement("script");
    s.src = "https://docs.google.com/spreadsheets/d/" + SHEET.id + "/gviz/tq?tqx=responseHandler:" + cbName +
      "&sheet=" + encodeURIComponent(tab) + "&_=" + Date.now();
    s.onerror = function () {
      if (done) return;
      done = true;
      onError(new Error("시트에 연결하지 못했어요"));
    };
    document.head.appendChild(s);
  }

  function fetchSheet(manual) {
    setSync("loading");
    var cb = "brbGviz" + Date.now();
    jsonp(SHEET.tab || "발행 현황", cb, function (res) {
      try {
        state.rows = parseGviz(res, "제품ID");
        state.error = null;
        state.syncedAt = new Date();
        setSync("live");
        renderBoard();
        chips(); renderProduct();
      } catch (e) {
        state.error = e;
        setSync("error");
      }
    }, function (err) {
      state.error = err;
      setSync("error");
      if (manual) toast("시트에 연결하지 못했어요 — 잠시 뒤 다시 시도해 주세요");
    });
  }

  function parseGviz(res, keyField) {
    var table = res && res.table;
    if (!table || !table.rows) return [];
    var labels = (table.cols || []).map(function (c) { return c && c.label ? String(c.label) : ""; });
    var hasLabels = labels.filter(Boolean).length >= 3;
    var rows = table.rows;
    var head = hasLabels ? labels : (rows.length ? rows[0].c.map(function (cell) { return cell ? String(cell.v || "") : ""; }) : []);
    var body = hasLabels ? rows : rows.slice(1);
    return body.map(function (row) {
      var o = {};
      (row.c || []).forEach(function (cell, i) {
        o[head[i] || ("col" + i)] = cell ? (cell.f != null ? String(cell.f) : (cell.v != null ? String(cell.v) : "")) : "";
      });
      return o;
    }).filter(function (o) { return o[keyField || "제품ID"]; });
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
      var p = productById(String(r["제품ID"]).trim()) || {};
      var rowIndex = i + 2;
      var sel = function (field, val) {
        return '<select class="st__sel" data-field="' + field + '" data-row="' + rowIndex + '">' +
          options.map(function (o) {
            return "<option" + (o === val ? " selected" : "") + ">" + o + "</option>";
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
      ? "✅ 웹 앱이 연결되어 있어요 — 상태 칸에서 바로 저장할 수 있습니다."
      : "아직 연결 전이라, 상태를 바꾸면 시트의 해당 칸이 새 창으로 열립니다.";
  }

  /* ---------------- 주간 체크리스트 ---------------- */
  function fetchWeek(manual) {
    setWeekSync("loading");
    var cb = "brbWeek" + Date.now();
    jsonp(SHEET.weekTab || "주간 체크리스트", cb, function (res) {
      try {
        state.weekRows = parseGviz(res, (META.week && META.week.fields && META.week.fields.id) || "항목ID");
        state.weekError = null;
        state.weekAt = new Date();
        setWeekSync("live");
        renderWeek();
      } catch (e) {
        state.weekError = e;
        setWeekSync("error");
      }
    }, function (err) {
      state.weekError = err;
      setWeekSync("error");
      if (manual) toast("체크리스트 시트에 연결하지 못했어요");
    });
  }

  function setWeekSync(kind) {
    var dot = $("#week-dot"), txt = $("#week-text");
    if (!dot || !txt) return;
    dot.className = "dot";
    if (kind === "live") {
      dot.classList.add("is-live");
      var t = state.weekAt ? state.weekAt.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) : "";
      txt.textContent = "시트 연결됨 · " + t + " 기준 · " + (state.weekRows ? state.weekRows.length : 0) + "개 할 일";
    } else if (kind === "error") {
      dot.classList.add("is-error");
      txt.textContent = "‘주간 체크리스트’ 탭을 읽지 못했어요 — 시트 공유 설정을 확인해 주세요";
    } else {
      txt.textContent = "체크리스트를 불러오는 중…";
    }
  }

  function renderWeek() {
    var box = $("#week-list");
    if (!box) return;
    var rows = state.weekRows || [];
    var W = META.week || { who: [], status: [] };
    if (!rows.length) {
      box.innerHTML = '<p class="hint">아직 읽은 할 일이 없어요. 위 <strong>🔄 새로고침</strong>을 누르거나 시트의 ‘주간 체크리스트’ 탭에 항목을 추가해 주세요.</p>';
      setWeekProgress(rows);
      return;
    }
    var whoList = W.who || ["은빈", "윤아", "함께"];
    var stList = W.status || ["할 일", "진행 중", "완료"];

    box.innerHTML = rows.map(function (r, i) {
      var rowIndex = i + 2;
      var status = String(r["상태"] || "할 일").trim();
      var p = r["제품ID"] ? productById(String(r["제품ID"]).trim()) : null;
      var sel = function (field, opts, val) {
        return '<select class="wk__sel" data-wfield="' + field + '" data-row="' + rowIndex + '">' +
          opts.map(function (o) { return "<option" + (o === val ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select>";
      };
      return '<div class="wk' + (status === "완료" ? " is-done" : "") + '">' +
        '<div class="wk__top">' +
          '<span class="wk__task">' + esc(r["할 일"] || "") + "</span>" +
          '<span class="pill pill--st" data-st="' + esc(status) + '">' + esc(status) + "</span>" +
        "</div>" +
        '<div class="wk__meta">' +
          '<span class="wk__chip">담당 · ' + esc(r["담당"] || "미정") + "</span>" +
          '<span class="wk__chip">요일 · ' + esc(r["요일"] || "-") + "</span>" +
          (r["마감"] ? '<span class="wk__chip">마감 · ' + esc(r["마감"]) + "</span>" : "") +
          (p ? '<span class="wk__chip">' + esc(p.emoji || "") + " " + esc(p.name) + "</span>" : "") +
        "</div>" +
        (r["메모"] ? '<p class="wk__memo">' + esc(r["메모"]) + "</p>" : "") +
        '<div class="wk__foot">' +
          '<div class="wk__sel-wrap"><span class="st__label">담당</span>' + sel("담당", whoList, String(r["담당"] || "").trim()) + "</div>" +
          '<div class="wk__sel-wrap"><span class="st__label">상태</span>' + sel("상태", stList, status) + "</div>" +
          '<a class="btn btn--tiny" style="margin-left:auto" href="' + weekCellLink(rowIndex) + '" target="_blank" rel="noopener">✏️ 시트에서 체크</a>' +
        "</div>" +
      "</div>";
    }).join("");
    setWeekProgress(rows);
  }

  function setWeekProgress(rows) {
    var el = $("#week-progress");
    if (!el) return;
    var done = rows.filter(function (r) { return String(r["상태"] || "").trim() === "완료"; }).length;
    var doing = rows.filter(function (r) { return String(r["상태"] || "").trim() === "진행 중"; }).length;
    var total = rows.length;
    el.innerHTML = total
      ? '<b>' + done + " / " + total + " 완료</b><span class=\"tagline\">진행 중 " + doing + "개</span>" +
        '<span class="check__bar"><i style="width:' + Math.round(done / total * 100) + '%"></i></span>'
      : "";
  }

  function bindWeek() {
    var box = $("#week-list");
    if (box) box.addEventListener("change", function (ev) {
      var sel = ev.target.closest("select[data-wfield]");
      if (!sel) return;
      var field = sel.getAttribute("data-wfield");
      var rowIndex = parseInt(sel.getAttribute("data-row"), 10);
      var r = (state.weekRows || [])[rowIndex - 2];
      if (!r) return;
      var value = sel.value;
      var gas = gasUrl();
      if (!gas) {
        toast("시트에서 바꿔 주세요 — 칸을 열어 드릴게요");
        window.open(weekCellLink(rowIndex), "_blank", "noopener");
        sel.value = String(r[field] || "").trim();
        return;
      }
      var payload = { action: "syncWeekly", rows: [{}] };
      payload.rows[0]["항목ID"] = String(r["항목ID"]).trim();
      payload.rows[0][field] = value;
      fetch(gas, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) })
        .then(function (res) { return res.json(); })
        .then(function () { toast("체크리스트에 저장했어요"); fetchWeek(false); })
        .catch(function () { toast("저장에 실패했어요 — 시트에서 직접 바꿔 주세요"); });
    });
    var rf = $("#week-refresh");
    if (rf) rf.addEventListener("click", function () { fetchWeek(true); });
    var open = $("#week-sheet");
    if (open) open.href = (SHEET.url || open.href) + (WGID ? "#gid=" + WGID : "");
  }

  /* ---------------- 가이드 ---------------- */
  function renderGuide() {
    var box = $("#guide-grid");
    if (!box) return;
    var s = META.styles || {};
    var sg = META.seoGuide || {};
    var cards = [];

    cards.push('<div class="gcard gcard--wide"><h3>🔍 검색 최적화 3종, 한 번에 맞추기</h3>' +
      '<p class="gcard__lead">' + esc(sg.intro || "") + "</p>" +
      '<div class="seo-trio">' + (sg.cards || []).map(function (c) {
        return '<div class="seo-card" data-key="' + esc(c.key) + '">' +
          "<h4>" + esc(c.title) + "</h4>" +
          '<p class="seo-card__lead">' + esc(c.lead) + "</p>" +
          "<ol>" + c.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ol>" +
          "</div>";
      }).join("") + "</div></div>");

    if (sg.example) {
      cards.push('<div class="gcard gcard--wide"><h3>✍️ ' + esc(sg.example.title) + "</h3>" +
        '<div class="ex">' +
        '<div class="ex__row"><span class="ex__badge ex__badge--bad">아쉬운 예</span><span>' + esc(sg.example.bad) + "</span></div>" +
        '<div class="ex__row"><span class="ex__badge ex__badge--good">좋은 예</span><span>' + esc(sg.example.good) + "</span></div>" +
        "</div>" +
        '<p class="hint">' + esc(sg.example.why) + "</p></div>");
    }

    cards.push('<div class="gcard"><h3>✅ 발행 전 자가점검 ' + ((sg.checklist || []).length) + "항목</h3>" +
      '<ol class="clist">' + (sg.checklist || []).map(function (c) {
        return "<li><b>" + esc(c.t) + "</b><em>" + esc(c.d) + "</em></li>";
      }).join("") + "</ol>" +
      '<p class="hint">제품 작업실의 ‘🔍 SEO·GEO·AEO’ 탭에서 제품별로 체크할 수 있어요.</p></div>');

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
      "<li>이번 주 할 일은 ‘🗓 주간 체크리스트’ 시트 탭에서 함께 봅니다.</li>" +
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
    "var WEEK = '주간 체크리스트';",
    "var WHEAD = ['항목ID','할 일','담당','요일','상태','마감','메모','제품ID'];",
    "",
    "function sheet_() {",
    "  var ss = SpreadsheetApp.openById(SHEET_ID);",
    "  var sh = ss.getSheetByName(TAB);",
    "  if (!sh) { sh = ss.insertSheet(TAB); sh.appendRow(HEAD); }",
    "  return sh;",
    "}",
    "function weekSheet_() {",
    "  var ss = SpreadsheetApp.openById(SHEET_ID);",
    "  var sh = ss.getSheetByName(WEEK);",
    "  if (!sh) { sh = ss.insertSheet(WEEK); sh.appendRow(WHEAD); }",
    "  return sh;",
    "}",
    "function readRows_(sh, head) {",
    "  var v = sh.getDataRange().getValues(), out = [];",
    "  for (var i = 1; i < v.length; i++) {",
    "    var r = v[i]; if (!r[0]) continue;",
    "    var o = {};",
    "    for (var c = 0; c < head.length; c++) o[head[c]] = (r[c] === null || r[c] === undefined) ? '' : String(r[c]);",
    "    out.push(o);",
    "  }",
    "  return out;",
    "}",
    "function writeRows_(sh, head, rows) {",
    "  var last = sh.getMaxRows() - 1;",
    "  if (last > 0) sh.getRange(2, 1, last, head.length).clearContent();",
    "  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows.map(function (o) {",
    "    return head.map(function (h) { return o[h] || ''; });",
    "  }));",
    "}",
    "function json_(o) {",
    "  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);",
    "}",
    "function doGet() { return json_({ ok: true, rows: readRows_(sheet_(), HEAD), week: readRows_(weekSheet_(), WHEAD) }); }",
    "function doPost(e) {",
    "  var b = {};",
    "  try { b = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { b = {}; }",
    "  if (b.action === 'pull') return json_({ ok: true, rows: readRows_(sheet_(), HEAD) });",
    "  var lock = LockService.getScriptLock();",
    "  try { lock.waitLock(20000); } catch (err) { }",
    "  try {",
    "    if (b.action === 'syncWeekly') {",
    "      var wsh = weekSheet_(), wmap = {};",
    "      readRows_(wsh, WHEAD).forEach(function (r) { wmap[r['항목ID']] = r; });",
    "      (b.rows || []).forEach(function (u) {",
    "        if (!u || !u['항목ID']) return;",
    "        var cur = wmap[u['항목ID']] || { '항목ID': u['항목ID'] };",
    "        for (var k in u) if (u[k] !== undefined && u[k] !== null) cur[k] = u[k];",
    "        wmap[u['항목ID']] = cur;",
    "      });",
    "      var wout = []; for (var wid in wmap) wout.push(wmap[wid]);",
    "      writeRows_(wsh, WHEAD, wout);",
    "      return json_({ ok: true, week: wout });",
    "    }",
    "    var map = {};",
    "    readRows_(sheet_(), HEAD).forEach(function (r) { map[r['제품ID']] = r; });",
    "    (b.rows || []).forEach(function (u) {",
    "      if (!u || !u['제품ID']) return;",
    "      var cur = map[u['제품ID']] || { '제품ID': u['제품ID'] };",
    "      for (var k in u) if (u[k] !== undefined && u[k] !== null) cur[k] = u[k];",
    "      map[u['제품ID']] = cur;",
    "    });",
    "    var out = []; for (var id in map) out.push(map[id]);",
    "    writeRows_(sheet_(), HEAD, out);",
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
      chips(); renderProduct(); renderGen();
      var card = $("#product-card");
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    chips(); renderProduct(); renderGuide(); bindCard(); bindBoard(); bindWeek(); bindGen(); renderGen();

    var close = $("#code-close");
    if (close) close.addEventListener("click", function () { $("#code-modal").hidden = true; });
    var cc = $("#code-copy");
    if (cc) cc.addEventListener("click", function () { copyText(GAS_CODE, "코드를 복사"); });

    var of = $("#open-sheet");
    if (of) of.href = (SHEET.url || of.href);

    fetchSheet(false);
    fetchWeek(false);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && state.syncedAt && Date.now() - state.syncedAt.getTime() > 45000) fetchSheet(false);
      if (!document.hidden && state.weekAt && Date.now() - state.weekAt.getTime() > 45000) fetchWeek(false);
    });
    setInterval(function () {
      if (!document.hidden && state.syncedAt && Date.now() - state.syncedAt.getTime() > 60000) fetchSheet(false);
      if (!document.hidden && state.weekAt && Date.now() - state.weekAt.getTime() > 60000) fetchWeek(false);
    }, 60000);

    document.documentElement.setAttribute("data-brb", "ready");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
