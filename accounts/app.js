/* 계정별 편집·경쟁사 가이드 — 데이터(accounts.json/js)를 받아 탭·섹션을 그린다.
   innerHTML 을 쓰지 않고 DOM 노드로만 만든다. */
(function () {
  "use strict";

  var DATA = null;
  var META = null;
  var current = null;
  var toastTimer = null;
  var genState = { account: "kitty", platform: "reels", mode: "content", kit: null };
  var genResult = null;

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined && txt !== null) n.appendChild(document.createTextNode(String(txt)));
    return n;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setAccent(node, t) {
    if (!node || !node.style) return;
    if (typeof node.style.setProperty !== "function") return;
    node.style.setProperty("--acc", t.accent);
    node.style.setProperty("--acc-soft", t.soft);
    node.style.setProperty("--acc-ink", t.accent);
  }

  function toast(msg) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function flash(btn, label) {
    if (!btn) return;
    var old = btn.textContent;
    if (label) btn.textContent = label;
    btn.className = btn.className + " is-done";
    setTimeout(function () {
      btn.textContent = old;
      btn.className = btn.className.replace(" is-done", "");
    }, 1600);
  }

  function copyText(text, msg, btn) {
    function done() { toast(msg || "복사했어요"); flash(btn, "복사됨 ✓"); }
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        done();
      } catch (e) {
        toast("복사가 막혔어요 — 길게 눌러 직접 복사해 주세요");
      }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var p = navigator.clipboard.writeText(text);
        if (p && typeof p.then === "function") { p.then(done, fallback); return; }
        done(); return;
      }
    } catch (e) { /* fallthrough */ }
    fallback();
  }

  function downloadText(name, text) {
    try {
      if (typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
        var blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        return true;
      }
    } catch (e) { /* fallthrough */ }
    return false;
  }

  function ul(items) {
    var l = el("ul", "bullets");
    (items || []).forEach(function (x) { l.appendChild(el("li", null, x)); });
    return l;
  }

  /* 롱폼 데이터 구분: 구(롱폼 길이·자막 실측)는 standard/measured/band,
     신(⑪ 롱폼 가이드)은 videos/template/mute_unboxing 키를 가진다. */
  function isLegacyLongform(lf) {
    return !!(lf && (lf.standard || lf.measured || lf.band));
  }

  function kvCard(title, rows, note) {
    var card = el("div", "card");
    if (title) card.appendChild(el("p", "summary-label", title));
    var box = el("div", "spec-rows");
    (rows || []).forEach(function (r) {
      if (!r || !r[1]) return;
      var line = el("div", "spec-row");
      line.appendChild(el("span", "spec-k", r[0]));
      line.appendChild(el("span", "spec-v", r[1]));
      box.appendChild(line);
    });
    card.appendChild(box);
    if (note) card.appendChild(el("p", "comp-src", note));
    return card;
  }

  function bulletCard(title, lines) {
    var card = el("div", "card");
    if (title) card.appendChild(el("p", "summary-label", title));
    card.appendChild(ul(lines || []));
    return card;
  }

  function section(no, title, sub) {
    var sec = el("section", "sec");
    var head = el("div", "sec-head");
    var h = el("h3", "sec-title");
    h.appendChild(el("span", "sec-no", no));
    h.appendChild(document.createTextNode(title));
    head.appendChild(h);
    if (sub) head.appendChild(el("p", "sec-sub", sub));
    sec.appendChild(head);
    sec.setAttribute("data-sec", no);
    return sec;
  }

  /* ---------- connect banner ---------- */
  function renderConnect(meta) {
    var steps = $("connect-steps");
    clear(steps);
    (meta.guide_steps || []).forEach(function (s, i) {
      var li = el("li", "connect-step");
      var body = el("div");
      body.appendChild(el("p", "connect-step-title", s.title));
      body.appendChild(el("p", "connect-step-body", s.body));
      li.appendChild(body);
      steps.appendChild(li);
    });

    var more = $("connect-more-body");
    clear(more);
    (meta.chat_split || []).forEach(function (s) {
      more.appendChild(el("h4", "mini-h", s.title));
      more.appendChild(el("p", "mini-p", s.body));
    });

    more.appendChild(el("h4", "mini-h", "파일 " + (meta.files || []).length + "개"));
    var table = el("div", "file-map");
    (meta.files || []).forEach(function (f) {
      var row = el("div", "file-map-row");
      var top = el("p", "file-map-name");
      top.appendChild(el("code", null, f.file));
      top.appendChild(document.createTextNode(" · " + f.label));
      row.appendChild(top);
      row.appendChild(el("p", "mini-p", f.when + " — 부르는 말: " + f.call));
      table.appendChild(row);
    });
    more.appendChild(table);

    more.appendChild(el("h4", "mini-h", "갱신 방법"));
    more.appendChild(el("p", "mini-p", "accounts.json을 고친 뒤 python3 site/accounts-hub/tools/build_data.py를 실행하면 이 화면과 guides/*.md가 같이 바뀝니다."));

    var btn = $("connect-copy");
    if (btn) {
      btn.addEventListener("click", function () {
        copyText(meta.link_prompt, "연결 프롬프트를 복사했어요", btn);
      });
    }
  }

  /* ---------- storyboard standard ---------- */
  function renderStory(meta) {
    var body = $("story-body");
    if (!body) return;
    clear(body);
    var sb = meta.storyboard;
    if (!sb) return;

    body.appendChild(el("p", "drive-intro", sb.intro));

    body.appendChild(el("h4", "mini-h", "진행 순서 — 계획 → 승인 → 캡컷"));
    body.appendChild(ul(sb.workflow));

    body.appendChild(el("h4", "mini-h", "두 가지 HTML 형식"));
    var grid = el("div", "spec-grid");
    [sb.spec_a, sb.spec_b].forEach(function (spec) {
      if (!spec) return;
      var card = el("div", "spec");
      card.appendChild(el("p", "spec-name", spec.name));
      var rows = el("div", "spec-rows");
      (spec.rows || []).forEach(function (r) {
        var line = el("div", "spec-row");
        line.appendChild(el("span", "spec-k", r.k));
        line.appendChild(el("span", "spec-v", r.v));
        rows.appendChild(line);
      });
      card.appendChild(rows);
      grid.appendChild(card);
    });
    body.appendChild(grid);

    body.appendChild(el("h4", "mini-h", "지켜야 하는 규칙"));
    body.appendChild(ul(sb.rules));

    if (sb.copy_example) {
      body.appendChild(el("h4", "mini-h", "'선택 결과 복사' 텍스트 예시"));
      var pre = el("pre", "copy-example");
      pre.textContent = sb.copy_example;
      body.appendChild(pre);
    }

    var ds = meta.design;
    if (ds) {
      body.appendChild(el("h4", "mini-h", "HTML 디자인·폰트 규격 (필수)"));
      body.appendChild(ul(ds.fonts));
      body.appendChild(el("h4", "mini-h", "레이아웃·프레임"));
      body.appendChild(ul(ds.layout));
      body.appendChild(el("h4", "mini-h", "컴포넌트"));
      body.appendChild(ul(ds.components));
      body.appendChild(el("h4", "mini-h", "보여주기 전 확인"));
      body.appendChild(ul(ds.checks));
      body.appendChild(el("h4", "mini-h", "기본 CSS 템플릿 — 그대로 시작점으로"));
      var cssPre = el("pre", "copy-example");
      cssPre.textContent = ds.css;
      body.appendChild(cssPre);
      var cssBtn = el("button", "btn btn--ghost", "기본 CSS 템플릿 복사");
      cssBtn.type = "button";
      cssBtn.setAttribute("data-copy", "css");
      cssBtn.addEventListener("click", function () {
        copyText(ds.css, "CSS 템플릿을 복사했어요", cssBtn);
      });
      var cssBar = el("div", "codex-actions");
      cssBar.appendChild(cssBtn);
      body.appendChild(cssBar);
    }

    var ms = meta.measurement;
    if (ms) {
      body.appendChild(el("h4", "mini-h", "실제 업로드 영상 실측 규칙"));
      body.appendChild(el("p", "mini-p", ms.intro));
      body.appendChild(ul(ms.method));
      body.appendChild(el("h4", "mini-h", "기준값 — 실제 프레임 실측으로 대체"));
      var mrows = el("div", "spec-rows");
      (ms.fields || []).forEach(function (f) {
        var line = el("div", "spec-row");
        line.appendChild(el("span", "spec-k", f.label));
        line.appendChild(el("span", "spec-v", f.value + " — " + f.note));
        mrows.appendChild(line);
      });
      body.appendChild(mrows);
      body.appendChild(el("h4", "mini-h", "공개 영상에서 확인한 것"));
      (ms.observations || []).forEach(function (ob) {
        var card = el("div", "capcut-project");
        card.appendChild(el("p", "capcut-name", ob.source));
        var look = el("p", "capcut-look");
        look.appendChild(el("b", null, "관찰 "));
        look.appendChild(document.createTextNode(ob.look));
        card.appendChild(look);
        var take = el("p", "capcut-look");
        take.appendChild(el("b", null, "적용 "));
        take.appendChild(document.createTextNode(ob.take));
        card.appendChild(take);
        body.appendChild(card);
      });
      body.appendChild(el("p", "mini-p", ms.rule));
    }

    var btn = $("story-copy");
    if (btn) {
      btn.addEventListener("click", function () {
        copyText(sb.prompt, "스토리보드 지시 프롬프트를 복사했어요", btn);
      });
    }
  }

  /* ---------- drive (global) ---------- */
  function renderDrive(meta) {
    var d = meta.drive;
    var body = $("drive-body");
    if (!body) return;
    clear(body);
    if (!d) return;

    var asof = $("drive-asof");
    if (asof) asof.textContent = "확인 " + d.asof;

    body.appendChild(el("p", "drive-intro", d.intro));

    var cm = meta.capcut;
    if (cm) {
      var cap = el("p", "drive-capcut");
      cap.appendChild(el("b", null, "CapCut 개인 공간 "));
      cap.appendChild(document.createTextNode(cm.account + " / " + cm.space + " · 폴더 " + (cm.folders || []).join(" · ")));
      body.appendChild(cap);
    }

    body.appendChild(el("h4", "mini-h", "원본을 고르는 순서"));
    var ol = el("ol", "mini-list");
    (d.matching || []).forEach(function (x) { ol.appendChild(el("li", null, x)); });
    body.appendChild(ol);

    body.appendChild(el("h4", "mini-h", "폴더 " + (d.folders || []).length + "곳"));
    var grid = el("div", "drive-folders");
    (d.folders || []).forEach(function (f) {
      var card = el("div", "drive-folder");
      card.appendChild(el("p", "drive-folder-path", f.path));
      card.appendChild(el("p", "drive-folder-what", f.what));
      if (f.files && f.files.length) {
        var list = el("ul", "drive-files");
        f.files.forEach(function (x) { list.appendChild(el("li", null, x)); });
        card.appendChild(list);
      }
      grid.appendChild(card);
    });
    body.appendChild(grid);

    body.appendChild(el("h4", "mini-h", "파일명 규칙"));
    var pats = el("div", "patterns");
    (d.patterns || []).forEach(function (p) {
      var chip = el("span", "pattern");
      chip.appendChild(el("b", null, p.code));
      chip.appendChild(el("span", null, p.meaning));
      pats.appendChild(chip);
    });
    body.appendChild(pats);

    var two = el("div", "drive-two");
    if (d.gaps && d.gaps.length) {
      var note = el("div", "drive-note");
      note.appendChild(el("b", null, "아직 없는 폴더 — 미확인으로 기록"));
      note.appendChild(ul(d.gaps));
      two.appendChild(note);
    }
    if (d.exclude && d.exclude.length) {
      var ex = el("div", "drive-note");
      ex.appendChild(el("b", null, "범위에서 빼는 것"));
      ex.appendChild(ul(d.exclude));
      two.appendChild(ex);
    }
    body.appendChild(two);
  }

  /* ---------- account quick nav ---------- */
  function genCfg() { return (DATA && DATA.generator) || null; }

  function genAccountCfg() {
    var g = genCfg();
    return g && g.accounts ? (g.accounts[genState.account] || null) : null;
  }

  function scrollToEl(id) {
    var n = $(id);
    if (n && typeof n.scrollIntoView === "function") {
      try { n.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { /* 구형 */ }
    }
  }

  function renderAccountNav() {
    var g = genCfg(), box = $("acct-nav");
    if (!g || !box) return;
    clear(box);
    ["kitty", "appletrip", "characters"].forEach(function (id) {
      var a = g.accounts[id];
      if (!a) return;
      var b = el("button", "acct-btn");
      b.type = "button";
      b.setAttribute("data-acct", id);
      b.appendChild(el("span", "acct-emoji", a.emoji));
      var tx = el("span", "acct-text");
      tx.appendChild(el("b", null, a.name));
      tx.appendChild(el("span", "acct-handle", a.handle));
      b.appendChild(tx);
      if (b.style && typeof b.style.setProperty === "function") b.style.setProperty("--tab-acc", a.accent);
      b.addEventListener("click", function () {
        select(id, true);
        scrollToEl("panel");
      });
      box.appendChild(b);
    });
    var gen = el("button", "acct-btn acct-btn--gen");
    gen.type = "button";
    gen.setAttribute("data-acct", "generator");
    gen.appendChild(el("span", "acct-emoji", "🧩"));
    var gt = el("span", "acct-text");
    gt.appendChild(el("b", null, "생성기"));
    gt.appendChild(el("span", "acct-handle", "대본·캡션 바로"));
    gen.appendChild(gt);
    gen.addEventListener("click", function () { scrollToEl("gen"); });
    box.appendChild(gen);
  }

  /* ---------- generator ---------- */
  function genSetAccount(id) {
    var g = genCfg();
    if (!g || !g.accounts[id]) return;
    genState.account = id;
    var allowed = g.accounts[id].platforms || [];
    if (allowed.indexOf(genState.platform) < 0) genState.platform = allowed[0];
    renderGenAccounts();
    renderGenPlatforms();
  }

  function renderGenAccounts() {
    var g = genCfg(), box = $("gen-accounts");
    if (!g || !box) return;
    clear(box);
    ["kitty", "appletrip", "characters"].forEach(function (id) {
      var a = g.accounts[id];
      if (!a) return;
      var b = el("button", "gen-chip");
      b.type = "button";
      b.setAttribute("data-gen-account", id);
      b.setAttribute("aria-pressed", genState.account === id ? "true" : "false");
      if (b.style && typeof b.style.setProperty === "function") b.style.setProperty("--tab-acc", a.accent);
      b.appendChild(el("span", "gen-chip-emoji", a.emoji));
      var tx = el("span", "gen-chip-text");
      tx.appendChild(el("b", null, a.name));
      tx.appendChild(el("span", "gen-chip-sub", a.tone));
      b.appendChild(tx);
      b.addEventListener("click", function () { genSetAccount(id); });
      box.appendChild(b);
    });
  }

  function renderGenMode() {
    var box = $("gen-mode");
    if (!box) return;
    clear(box);
    [["content", "콘텐츠 생성기", "링크·가이드라인 → 커맨드·대본·캡션"],
     ["collab", "브랜드 협업", "브랜드 정보 → 기획 3안 → 대본 → 캡션+점검"]].forEach(function (m) {
      var b = el("button", "gen-chip" + (genState.mode === m[0] ? " is-on" : ""));
      b.type = "button";
      b.setAttribute("data-gen-mode", m[0]);
      var tx = el("span", "gen-chip-text");
      tx.appendChild(el("span", null, m[1]));
      tx.appendChild(el("span", "gen-chip-sub", m[2]));
      b.appendChild(tx);
      b.addEventListener("click", function () {
        genState.mode = m[0];
        renderGenMode();
        renderGenKits();
        var note = $("gen-note");
        if (note) note.textContent = genState.mode === "collab"
          ? "브랜드·제품·필수 문구·금지어·마감을 한 번에 붙여넣으면 기획 3안이 나옵니다. 가이드라인 프리셋을 누르면 등록된 브랜드 가이드가 그대로 들어갑니다."
          : (genCfg() ? genCfg().note : "");
      });
      box.appendChild(b);
    });
  }

  function renderHistory() {
    var box = $("gen-history");
    if (!box) return;
    clear(box);
    var list = (DATA && DATA.history) || [];
    box.appendChild(el("p", "gen-history-head", "최근 작업 이력 " + list.length + "건"));
    if (!list.length) {
      box.appendChild(el("p", "gen-history-empty", "아직 기록이 없습니다 — Claude Code에서 history.py add 로 남깁니다."));
      return;
    }
    list.slice(0, 6).forEach(function (h) {
      var row = el("div", "gen-history-row");
      row.appendChild(el("span", "gen-history-date", h.date || ""));
      var mid = el("span", "gen-history-title");
      mid.appendChild(el("span", null, h.title || "(제목 없음)"));
      if (h.adopted) mid.appendChild(el("span", "gen-history-adopted", "채택: " + h.adopted));
      if (h.fixes && h.fixes.length) mid.appendChild(el("span", "gen-history-fix", "고침: " + h.fixes.join(" / ")));
      row.appendChild(mid);
      box.appendChild(row);
    });
  }

  function renderGenPlatforms() {
    var g = genCfg(), box = $("gen-platforms");
    if (!g || !box) return;
    clear(box);
    var a = genAccountCfg();
    if (!a) return;
    (a.platforms || []).forEach(function (pid) {
      var p = g.platforms[pid];
      if (!p) return;
      var b = el("button", "gen-chip gen-chip--sm");
      b.type = "button";
      b.setAttribute("data-gen-platform", pid);
      b.setAttribute("aria-pressed", genState.platform === pid ? "true" : "false");
      var tx = el("span", "gen-chip-text");
      tx.appendChild(el("b", null, p.label));
      tx.appendChild(el("span", "gen-chip-sub", p.ratio.split(" ")[0] + " · " + (a.lengths && a.lengths[pid] ? a.lengths[pid] : p.length)));
      b.appendChild(tx);
      b.addEventListener("click", function () {
        genState.platform = pid;
        renderGenPlatforms();
      });
      box.appendChild(b);
    });
  }

  function kitById(id) {
    var g = genCfg();
    var list = (g && g.brandkits) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* 브랜드 협업 모드: 등록된 브랜드 가이드라인 프리셋 버튼 + 선택한 가이드 요약 카드 */
  function renderGenKits() {
    var g = genCfg(), box = $("gen-kits");
    if (!g || !box) return;
    clear(box);
    var kits = g.brandkits || [];
    var show = genState.mode === "collab" && kits.length > 0;
    box.hidden = !show;
    if (!show) {
      var empty = $("gen-kitcard");
      if (empty) { clear(empty); empty.hidden = true; }
      return;
    }
    box.appendChild(el("span", "gen-presets-label", "가이드라인 불러오기"));
    kits.forEach(function (k) {
      var b = el("button", "preset-btn preset-btn--kit" + (genState.kit === k.id ? " is-on" : ""));
      b.type = "button";
      b.setAttribute("data-kit", k.id);
      b.setAttribute("aria-pressed", genState.kit === k.id ? "true" : "false");
      b.textContent = "📋 " + k.label;
      b.addEventListener("click", function () { applyKit(k); });
      box.appendChild(b);
    });
    renderKitCard();
  }

  function renderKitCard() {
    var box = $("gen-kitcard");
    if (!box) return;
    clear(box);
    var k = genState.kit ? kitById(genState.kit) : null;
    if (!k) { box.hidden = true; return; }
    box.hidden = false;

    var head = el("div", "kit-head");
    head.appendChild(el("p", "kit-kicker", "📋 등록된 브랜드 가이드라인 · " + (k.asof || "")));
    head.appendChild(el("h4", "kit-title", k.brand + " · " + (k.product || "")));
    if (k.fee) head.appendChild(el("p", "kit-sub", k.fee));
    box.appendChild(head);

    var sched = el("div", "kit-sched");
    (k.schedule || []).forEach(function (s) {
      var row = el("div", "kit-sched-row");
      row.appendChild(el("span", "kit-sched-label", s.label));
      row.appendChild(el("span", "kit-sched-val", "피드 " + (s.feed || "—") + " · 릴스 " + (s.reels || "—")));
      if (s.note) row.appendChild(el("span", "kit-sched-note", s.note));
      sched.appendChild(row);
    });
    box.appendChild(sched);

    var tags = el("div", "kit-tags");
    tags.appendChild(el("span", "kit-tags-label", "필수 태그"));
    (k.required_hashtags || []).forEach(function (t) { tags.appendChild(el("span", "kit-chip", t)); });
    (k.required_mentions || []).forEach(function (t) { tags.appendChild(el("span", "kit-chip kit-chip--acct", t)); });
    box.appendChild(tags);

    var rows = el("div", "kit-rows");
    var addRow = function (label, text) {
      if (!text) return;
      var r = el("div", "kit-row");
      r.appendChild(el("b", null, label));
      r.appendChild(el("span", null, text));
      rows.appendChild(r);
    };
    addRow("금지", (k.forbidden || []).join(" · "));
    addRow("필수 앵글", (k.must_include || []).slice(0, 3).join(" / "));
    addRow("체크리스트", (k.checklist || []).length + "개 — 생성 결과 캡션 아래 '가이드 점검'에서 ✓/✗로 확인");
    box.appendChild(rows);

    var foot = el("div", "kit-foot");
    if (k.guide_md) {
      var a = el("a", "kit-link", "가이드 전문 보기");
      a.setAttribute("href", "./guides/" + k.guide_md);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
      foot.appendChild(a);
    }
    if (k.collab_note) foot.appendChild(el("p", "kit-note", k.collab_note));
    box.appendChild(foot);
  }

  function applyKit(k) {
    genState.kit = k.id;
    if (k.account) genSetAccount(k.account);
    if (k.default_platform) {
      var a = genAccountCfg();
      if (!a || (a.platforms || []).indexOf(k.default_platform) >= 0) {
        genState.platform = k.default_platform;
        renderGenPlatforms();
      }
    }
    var u = $("gen-url"), m = $("gen-memo");
    if (u) u.value = k.url || "";
    if (m) m.value = k.brief_memo || "";
    renderGenKits();
    updateGenLive();
    toast(k.label + " 가이드라인을 불러왔어요");
  }

  function renderGenPresets() {
    var g = genCfg(), box = $("gen-presets");
    if (!g || !box) return;
    clear(box);
    box.appendChild(el("span", "gen-presets-label", "예시로 채우기"));
    (g.presets || []).forEach(function (p) {
      var b = el("button", "preset-btn");
      b.type = "button";
      b.setAttribute("data-preset", p.id);
      b.textContent = p.label;
      b.addEventListener("click", function () { applyPreset(p); });
      box.appendChild(b);
    });
  }

  function applyPreset(p) {
    genState.kit = null;
    genSetAccount(p.account);
    genState.platform = p.platform;
    renderGenPlatforms();
    var u = $("gen-url"), m = $("gen-memo");
    if (u) u.value = p.url;
    if (m) m.value = p.memo;
    renderGenKits();
    updateGenLive();
    toast(p.label + " 예시를 채웠어요");
  }

  function updateGenLive() {
    var box = $("gen-live"), g = genCfg();
    if (!box || !g || !window.CreatorGen) return;
    var u = $("gen-url"), m = $("gen-memo");
    // 브랜드 규칙 줄(브랜드:·필수:·금지: 등)은 사실 파싱에서 뺀다 — 라이브 칩에 새지 않게
    var memoForParse = String(m ? m.value : "").split(/\r?\n/).filter(function (line) {
      return !/^(브랜드|제품|필수|금지|태그|마감|가이드)\s*[:：]/.test(line.trim());
    }).join("\n");
    var b = window.CreatorGen.parse({ url: u ? u.value : "", memo: memoForParse }, g);
    clear(box);
    if (b.empty) {
      box.appendChild(el("span", "gen-live-hint", "링크를 넣으면 도메인을, 메모를 넣으면 가격·기간·구성을 바로 읽습니다."));
      return;
    }
    box.appendChild(el("span", "gen-live-label", "실시간 파싱"));
    (b.chips.length ? b.chips : ["읽은 정보 없음 — 메모에 가격·기간을 적어주세요"]).forEach(function (c) {
      box.appendChild(el("span", "parse-chip", c));
    });
  }

  function renderGenResults() {
    var box = $("gen-results");
    if (!box) return;
    clear(box);
    if (!genResult) return;

    var sum = el("div", "gen-summary");
    sum.appendChild(el("span", "gen-summary-acct", genResult.account.emoji + " " + genResult.account.name));
    sum.appendChild(el("span", "gen-summary-pf", genResult.platform.label + " · " + genResult.platform.ratio));
    sum.appendChild(el("span", "gen-summary-cnt", "결과 " + genResult.results.length + "개"));
    box.appendChild(sum);

    genResult.results.forEach(function (r, i) { box.appendChild(genResultCard(r, i)); });
  }

  function genResultCard(r, i) {
    var card = el("article", "res");
    card.setAttribute("data-result", r.key);

    var head = el("div", "res-head");
    var left = el("div", "res-head-text");
    left.appendChild(el("p", "res-kicker", (i + 1) + " · " + r.kicker));
    left.appendChild(el("h3", "res-title", r.title));
    head.appendChild(left);
    var btn = el("button", "btn btn--accent res-copy", "복사");
    btn.type = "button";
    btn.setAttribute("data-copy", r.key);
    btn.addEventListener("click", function () { copyText(r.text, r.kicker.replace(/^\S+\s/, "") + " 복사했어요", btn); });
    head.appendChild(btn);
    card.appendChild(head);

    var body = el("div", "res-body");
    if (r.rows && r.rows.length) {
      (r.blocks || []).forEach(function (bl) {
        var bd = el("div", "res-block");
        bd.appendChild(el("p", "res-h", bl.head));
        bl.lines.forEach(function (l) { bd.appendChild(el("p", "res-line", l)); });
        body.appendChild(bd);
      });
      body.appendChild(el("p", "res-h", "■ 컷 구성"));
      var table = el("div", "cut-table");
      var hrow = el("div", "cut-row cut-row--head");
      ["구간", "화면", "자막", "사운드"].forEach(function (h) { hrow.appendChild(el("span", null, h)); });
      table.appendChild(hrow);
      r.rows.forEach(function (row) {
        var line = el("div", "cut-row");
        line.appendChild(el("span", "cut-t", row.t));
        line.appendChild(el("span", "cut-shot", row.shot));
        var sub = el("span", "cut-sub");
        sub.appendChild(el("span", "cut-kr", row.kr));
        if (row.jp) sub.appendChild(el("span", "cut-jp", "🇯🇵 " + row.jp));
        line.appendChild(sub);
        line.appendChild(el("span", "cut-sound", row.sound || "—"));
        table.appendChild(line);
      });
      body.appendChild(table);
    } else {
      var pre = el("pre", "res-pre");
      pre.textContent = r.text;
      body.appendChild(pre);
    }
    card.appendChild(body);
    return card;
  }

  function runGenerate() {
    var g = genCfg();
    if (!g || !window.CreatorGen) { toast("생성기를 불러오지 못했어요 — 새로고침해 주세요"); return; }
    var u = $("gen-url"), m = $("gen-memo");
    var url = u ? u.value : "";
    var memo = m ? m.value : "";
    if (!String(url).trim() && !String(memo).trim()) {
      toast("링크나 가이드라인을 먼저 넣어주세요");
      if (u && u.focus) u.focus();
      return;
    }
    var payload = {
      account: genState.account, platform: genState.platform, url: url, memo: memo,
      brandkit: genState.mode === "collab" ? genState.kit : null
    };
    genResult = genState.mode === "collab" && window.CreatorGen.generateCollab
      ? window.CreatorGen.generateCollab(payload, DATA)
      : window.CreatorGen.generate(payload, DATA);
    renderGenResults();
    scrollToEl("gen-results");
    toast(genState.mode === "collab" ? "기획 3안·대본·캡션을 만들었어요" : "커맨드·대본·캡션을 만들었어요");
  }

  function clearGenerator() {
    var u = $("gen-url"), m = $("gen-memo");
    if (u) u.value = "";
    if (m) m.value = "";
    genResult = null;
    var box = $("gen-results");
    if (box) clear(box);
    updateGenLive();
  }

  function openGenerator(accountId) {
    if (accountId) genSetAccount(accountId);
    scrollToEl("gen");
  }

  function renderGenerator() {
    var g = genCfg();
    if (!g) return;
    var a = $("gen-asof"), b = $("gen-lede"), c = $("gen-note");
    if (a) a.textContent = g.asof + " 기준";
    if (b) b.textContent = g.intro || "";
    if (c) c.textContent = g.note || "";
    renderGenMode();
    renderGenAccounts();
    renderGenPlatforms();
    renderGenPresets();
    renderGenKits();
    renderHistory();
    updateGenLive();

    var run = $("gen-run"), clr = $("gen-clear");
    if (run) run.addEventListener("click", runGenerate);
    if (clr) clr.addEventListener("click", clearGenerator);
    var u = $("gen-url"), m = $("gen-memo");
    if (u && u.addEventListener) u.addEventListener("input", updateGenLive);
    if (m && m.addEventListener) m.addEventListener("input", updateGenLive);
  }

  /* ---------- account analysis dashboard ---------- */
  function dashStats(accId, t) {
    var a = DATA.analysis.accounts[accId], p = a.profile, out = [];
    out.push({ v: p.ig_followers, l: "인스타 팔로워", n: "게시물 " + p.ig_posts });
    if (p.yt_subs && p.yt_subs !== "—") {
      out.push({ v: p.yt_subs, l: "유튜브 구독자", n: "동영상 " + p.yt_videos + " · 조회 " + p.yt_views });
    } else {
      out.push({ v: "없음", l: "유튜브 채널", n: "인스타 숏폼·캐러셀만" });
    }
    var ratios = [], names = [];
    (t.platforms || []).forEach(function (pf) {
      ratios.push(pf.ratio.split(" ")[0]);
      names.push(pf.name);
    });
    out.push({ v: ratios.join(" / ") || "9:16", l: "대표 포맷", n: names.join(" / ") });
    out.push({ v: p.ig_recent.replace(/^최근 6건\s*(중\s*)?/, ""), l: "최근 6건 구성", n: "임베드에서 직접 확인" });
    return out;
  }

  function renderDash(t) {
    var a = DATA.analysis.accounts[t.id];
    var sec = el("section", "dash");
    sec.setAttribute("data-dash", t.id);

    var head = el("div", "dash-head");
    var lf = el("div");
    lf.appendChild(el("p", "dash-kicker", "계정 분석 · " + DATA.analysis.asof + " 실측"));
    lf.appendChild(el("h3", "dash-title", t.links && t.links[0] ? t.links[0].handle : t.name));
    head.appendChild(lf);
    var gb = el("button", "btn btn--accent dash-gen", "이 계정으로 생성기");
    gb.type = "button";
    gb.setAttribute("data-gen-open", t.id);
    gb.addEventListener("click", function () { openGenerator(t.id); });
    head.appendChild(gb);
    sec.appendChild(head);

    sec.appendChild(el("p", "dash-headline", a.headline));

    var stats = el("div", "dash-stats");
    dashStats(t.id, t).forEach(function (s) {
      var box = el("div", "dash-stat");
      box.appendChild(el("p", "dash-stat-v", s.v));
      box.appendChild(el("p", "dash-stat-l", s.l));
      box.appendChild(el("p", "dash-stat-n", s.n));
      stats.appendChild(box);
    });
    sec.appendChild(stats);

    var grid = el("div", "dash-grid");
    var b1 = el("div", "dash-box");
    b1.appendChild(el("p", "dash-h", "콘텐츠 축"));
    var tl = el("ul", "dash-list");
    (a.themes || []).forEach(function (th) {
      var li = el("li");
      li.appendChild(el("b", null, th.name));
      li.appendChild(el("span", "dash-ex", " — " + th.example));
      tl.appendChild(li);
    });
    b1.appendChild(tl);
    grid.appendChild(b1);

    var b2 = el("div", "dash-box");
    b2.appendChild(el("p", "dash-h", "캡션 구조 (실제 게시물 기준)"));
    var ol = el("ol", "dash-steps");
    (a.structure || []).forEach(function (s) { ol.appendChild(el("li", null, s)); });
    b2.appendChild(ol);
    grid.appendChild(b2);
    sec.appendChild(grid);

    if (a.script_style) {
      var ss = el("div", "dash-script");
      ss.appendChild(el("p", "dash-h", "🎙 실제 대본 2종에서 뽑은 말투 순서"));
      ss.appendChild(el("p", "dash-src", a.script_style.source));
      var beats = el("ol", "beat-list");
      (a.script_style.beats || []).forEach(function (bt) {
        var li = el("li", "beat");
        li.appendChild(el("span", "beat-no", String(bt.no)));
        var bd = el("div");
        bd.appendChild(el("p", "beat-name", bt.name));
        bd.appendChild(el("p", "beat-ex", "\u201C" + bt.example + "\u201D"));
        if (bt.example2) bd.appendChild(el("p", "beat-ex", "\u201C" + bt.example2 + "\u201D"));
        li.appendChild(bd);
        beats.appendChild(li);
      });
      ss.appendChild(beats);
      (a.script_style.notes || []).forEach(function (n) { ss.appendChild(el("p", "dash-note", "· " + n)); });
      sec.appendChild(ss);
    }

    sec.appendChild(el("p", "dash-h", "실제 캡션 " + (a.caption_samples || []).length + "건 — 첫 줄 → CTA → 태그"));
    var caps = el("div", "cap-list");
    (a.caption_samples || []).forEach(function (c) {
      var card = el("article", "cap");
      card.appendChild(el("p", "cap-theme", c.theme));
      card.appendChild(el("p", "cap-first", "\u201C" + c.first + "\u201D"));
      card.appendChild(el("p", "cap-cta", "→ " + c.cta));
      card.appendChild(el("p", "cap-tags", c.tags));
      if (c.jp) card.appendChild(el("p", "cap-jp", "🇯🇵 " + c.jp));
      caps.appendChild(card);
    });
    sec.appendChild(caps);

    var det = el("details", "fold dash-more");
    det.appendChild(el("summary", null, "숫자 쓰는 법 · 말투 · 해시태그 · CTA 규칙 · 출처 펼치기"));
    var db = el("div");
    var addH = function (h, arr) {
      if (!arr || !arr.length) return;
      db.appendChild(el("p", "dash-h", h));
      var ul2 = el("ul", "dash-list");
      arr.forEach(function (x) { ul2.appendChild(el("li", null, x)); });
      db.appendChild(ul2);
    };
    addH("숫자 쓰는 법", a.numbers);
    addH("말투", a.voice);
    addH("이모지", a.emoji);
    addH("해시태그 규칙", a.hashtags);
    addH("CTA 규칙", a.cta_rules);
    addH("유튜브 제목 패턴", a.yt_titles);
    if (a.jp_rule) db.appendChild(el("p", "dash-note", "🇯🇵 " + a.jp_rule));
    var pf = el("div", "dash-profile");
    pf.appendChild(el("p", "dash-h", "프로필 실측"));
    var rows2 = el("div", "rows");
    var pr = a.profile;
    [
      ["인스타 이름", pr.ig_name], ["인스타 규모", "팔로워 " + pr.ig_followers + " · 게시물 " + pr.ig_posts],
      ["유튜브", pr.yt_name + (pr.yt_subs !== "—" ? " · 구독자 " + pr.yt_subs + " · 동영상 " + pr.yt_videos : "")],
      ["유튜브 소개", pr.yt_bio], ["확인일", pr.source]
    ].forEach(function (r) {
      var row = el("div", "row");
      row.appendChild(el("p", "row-k", r[0]));
      row.appendChild(el("p", "row-v", r[1]));
      rows2.appendChild(row);
    });
    pf.appendChild(rows2);
    db.appendChild(pf);
    var srcs = el("div", "dash-srcs");
    (a.sources || []).forEach(function (s) {
      var link = el("a", "src-link", s);
      link.setAttribute("href", s);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener");
      srcs.appendChild(link);
    });
    db.appendChild(srcs);
    det.appendChild(db);
    sec.appendChild(det);
    return sec;
  }

  /* ---------- tabs ---------- */
  function renderTabs(tracks) {
    var tabs = $("tabs");
    clear(tabs);
    tracks.forEach(function (t) {
      var b = el("button", "tab");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("data-track", t.id);
      b.setAttribute("aria-controls", "panel");
      if (t.style !== undefined) { /* noop */ }
      if (b.style && typeof b.style.setProperty === "function") {
        b.style.setProperty("--tab-acc", t.accent);
      }
      b.appendChild(el("span", "tab-emoji", t.emoji));
      b.appendChild(document.createTextNode(t.name));
      b.addEventListener("click", function () { select(t.id, true); });
      tabs.appendChild(b);
    });
  }

  /* ---------- panel ---------- */
  function summaryRow(k, v) {
    var row = el("div", "row");
    row.appendChild(el("p", "row-k", k));
    row.appendChild(el("p", "row-v", v));
    return row;
  }

  /* ---------- ⑪ 롱폼 가이드 · ⑫ 말투 학습 (kitty 등 데이터가 있는 트랙만) ---------- */
  function compCard(name, handle, scale, rows, src) {
    var card = el("article", "comp");
    var top = el("div", "comp-top");
    var left = el("div");
    left.appendChild(el("p", "comp-name", name));
    if (handle) left.appendChild(el("p", "comp-handle", handle));
    top.appendChild(left);
    if (scale) top.appendChild(el("p", "comp-scale", scale));
    card.appendChild(top);
    if (rows && rows.length) {
      var box = el("div", "comp-rows");
      rows.forEach(function (r) {
        if (!r || !r[1]) return;
        var line = el("p", "comp-row");
        if (r[0]) line.appendChild(el("b", null, r[0]));
        line.appendChild(document.createTextNode(r[1]));
        box.appendChild(line);
      });
      card.appendChild(box);
    }
    if (src) card.appendChild(el("p", "comp-src", src));
    return card;
  }

  function renderLongform(t) {
    var lf = t.longform;
    if (!lf || isLegacyLongform(lf)) return null;
    if (!lf.videos && !lf.template && !lf.mute_unboxing) return null;

    var s = section("⑪", lf.title || "롱폼 가이드", lf.subtitle || "");
    if (lf.badge) s.appendChild(el("p", "comp-src", "근거 강도 · " + lf.badge));

    if (lf.videos && lf.videos.length) {
      var vg = el("div", "comp-grid");
      lf.videos.forEach(function (v) {
        var card = compCard("롱폼 " + v.no + " · " + v.title,
          v.length + " · 공개 " + v.published,
          "조회 " + v.views + " · 좋아요 " + v.likes,
          [["메모", v.note]]);
        if (v.url) {
          var a = el("a", "comp-src", "영상 열기 · " + v.url);
          a.setAttribute("href", v.url);
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener");
          card.appendChild(a);
        }
        vg.appendChild(card);
      });
      s.appendChild(vg);
    }

    var th = lf.thumbnail;
    if (th) {
      if (th.rules && th.rules.length) s.appendChild(bulletCard(th.title || "썸네일 문구 규칙", th.rules));
      if (th.real_texts && th.real_texts.length) {
        s.appendChild(bulletCard("실제 썸네일 문구 " + th.real_texts.length + "개 · 띄어쓰기 없이", th.real_texts));
      }
    }

    if (lf.structure && lf.structure.length) {
      s.appendChild(el("p", "summary-label", "본문 " + lf.structure.length + "블록 · 구간별 화면과 실제 대사"));
      var sg = el("div", "comp-grid");
      lf.structure.forEach(function (b) {
        sg.appendChild(compCard(b.t + " · " + b.block, b.screen, "", [["대사", "“" + (b.quote || "") + "”"]]));
      });
      s.appendChild(sg);
    }

    if (lf.subtitle_style && lf.subtitle_style.length) {
      s.appendChild(kvCard("자막 스타일", lf.subtitle_style.map(function (x) { return [x.k, x.v]; })));
    }

    if (lf.template && lf.template.length) {
      s.appendChild(kvCard("롱폼 기본 템플릿 " + lf.template.length + "블록",
        lf.template.map(function (b) { return [b.time, b.block + " · " + b.rule]; })));
    }

    var mu = lf.mute_unboxing;
    if (mu) {
      var mcard = el("div", "card");
      mcard.appendChild(el("p", "summary-label", "무음 언박싱 — 자막·컷·길이 기준"));
      if (mu.assumption) mcard.appendChild(el("p", "mini-p", mu.assumption));
      s.appendChild(mcard);

      var mg = el("div", "spec-grid");
      if (mu.caption_rules && mu.caption_rules.length) {
        mg.appendChild(kvCard("자막 규칙 " + mu.caption_rules.length + "개",
          mu.caption_rules.map(function (x) { return [x.no + ". " + x.rule, x.value]; })));
      }
      if (mu.cut_rules && mu.cut_rules.length) {
        mg.appendChild(kvCard("컷 규칙 " + mu.cut_rules.length + "개",
          mu.cut_rules.map(function (x) { return [x.no + ". " + x.rule, x.value]; })));
      }
      if (mu.length_rules && mu.length_rules.length) {
        mg.appendChild(kvCard("길이 규칙", mu.length_rules.map(function (x) { return [x.k, x.v]; })));
      }
      s.appendChild(mg);

      if (mu.block_template && mu.block_template.length) {
        s.appendChild(kvCard("무음 언박싱 블록 템플릿 " + mu.block_template.length + "블록",
          mu.block_template.map(function (b) {
            return [b.t, b.block + " · " + b.screen + " — “" + b.caption + "”"];
          })));
      }

      if (mu.shortform_3 && mu.shortform_3.length) {
        s.appendChild(el("p", "summary-label", "같은 원본 숏폼 " + mu.shortform_3.length + "안"));
        var sf = el("div", "comp-grid");
        mu.shortform_3.forEach(function (a) {
          var beats = (a.beats || []).map(function (b) { return b.t + "초 “" + b.caption + "”"; });
          sf.appendChild(compCard(a.id + "안 · " + a.name, a.sec + "초 · " + beats.length + "컷", "", null, beats.join(" → ")));
        });
        s.appendChild(sf);
      }
    }

    if (lf.unknowns && lf.unknowns.length) {
      var dn = el("div", "drive-note");
      dn.appendChild(el("b", null, "미확인 "));
      dn.appendChild(document.createTextNode(lf.unknowns.join(" · ")));
      s.appendChild(dn);
    }
    return s;
  }

  function renderTone(t) {
    var tn = t.tone;
    if (!tn) return null;

    var s = section("⑫", tn.title || "말투 학습", tn.subtitle || "");
    if (tn.badge) s.appendChild(el("p", "comp-src", "근거 · " + tn.badge));

    if (tn.profile && tn.profile.length) {
      s.appendChild(kvCard("말투 프로필", tn.profile.map(function (x) { return [x.k, x.v]; })));
    }

    if (tn.samples && tn.samples.length) {
      var card = el("div", "card");
      card.appendChild(el("p", "summary-label", "문장 표본 " + tn.samples.length + "개 · 영상·캡션·제목에서 그대로"));
      var rows = el("div", "rows");
      tn.samples.forEach(function (x) {
        var row = el("div", "row");
        row.appendChild(el("p", "row-k", ("0" + x.no).slice(-2)));
        var v = el("p", "row-v", x.text);
        v.appendChild(el("span", "sub", x.source));
        row.appendChild(v);
        rows.appendChild(row);
      });
      card.appendChild(rows);
      s.appendChild(card);
    }

    if (tn.points && tn.points.length) {
      s.appendChild(el("p", "summary-label", "표현 패턴 " + tn.points.length + "종 · 문형과 실제 예"));
      var pg = el("div", "comp-grid");
      tn.points.forEach(function (p) {
        pg.appendChild(compCard(p.type, p.form, "", null, (p.examples || []).join(" / ")));
      });
      s.appendChild(pg);
    }

    if (tn.hooks && tn.hooks.length) {
      s.appendChild(el("p", "summary-label", "제목·훅 문형 " + tn.hooks.length + "종"));
      var hg = el("div", "comp-grid");
      tn.hooks.forEach(function (h) {
        hg.appendChild(compCard(h.type, h.form, "", null, (h.examples || []).join(" / ")));
      });
      s.appendChild(hg);
    }

    if (tn.conversions && tn.conversions.length) {
      var ccard = el("div", "card");
      ccard.appendChild(el("p", "summary-label", "설명조 → 키티 말투 변환 " + tn.conversions.length + "개"));
      var cr = el("div", "comp-rows");
      tn.conversions.forEach(function (c) {
        var line = el("p", "comp-row");
        line.appendChild(el("b", null, "전 · " + c.before));
        line.appendChild(document.createTextNode("→ " + c.after));
        cr.appendChild(line);
      });
      ccard.appendChild(cr);
      s.appendChild(ccard);
    }

    if (tn.mute_unboxing_tone) {
      var mc = el("div", "card");
      mc.appendChild(el("p", "summary-label", "무음 언박싱 톤 (유저 지정)"));
      if (tn.mute_unboxing_tone.note) mc.appendChild(el("p", "mini-p", tn.mute_unboxing_tone.note));
      mc.appendChild(ul(tn.mute_unboxing_tone.examples));
      s.appendChild(mc);
    }

    if (tn.forbidden && tn.forbidden.length) {
      var fc = el("div", "card");
      fc.appendChild(el("p", "summary-label", "쓰지 않는 말투 " + tn.forbidden.length + "가지"));
      fc.appendChild(ul(tn.forbidden));
      s.appendChild(fc);
    }
    return s;
  }

  function renderPanel(t) {
    var panel = $("panel");
    while (panel.firstChild) panel.removeChild(panel.firstChild);
    setAccent(panel, t);

    /* head */
    var head = el("header", "track-head");
    head.appendChild(el("span", "track-emoji", t.emoji));
    var htxt = el("div");
    htxt.appendChild(el("p", "track-kicker", (t.kind === "account" ? "계정" : "편집 유형") + " · " + t.label));
    htxt.appendChild(el("h2", "track-name", t.name));
    htxt.appendChild(el("p", "track-tagline", t.tagline));
    head.appendChild(htxt);
    var acts = el("div", "track-actions");
    (t.links || []).forEach(function (l) {
      var a = el("a", "link-chip");
      a.setAttribute("href", l.url);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
      a.setAttribute("data-link", l.label);
      a.appendChild(el("span", "link-chip-label", l.label));
      a.appendChild(el("span", "link-chip-handle", l.handle));
      a.title = l.what;
      acts.appendChild(a);
    });
    var callBtn = el("button", "call-chip", t.call + " 복사");
    callBtn.type = "button";
    callBtn.setAttribute("data-copy", "call");
    callBtn.addEventListener("click", function () {
      copyText(t.call, "호출 문구를 복사했어요", callBtn);
    });
    acts.appendChild(callBtn);
    head.appendChild(acts);
    if (t.links_note) {
      head.appendChild(el("p", "track-links-note", t.links_note));
    }
    panel.appendChild(head);

    if (DATA.analysis && DATA.analysis.accounts && DATA.analysis.accounts[t.id]) {
      panel.appendChild(renderDash(t));
    }

    /* 1 summary + target */
    var s1 = section("①", "요약 & 타겟", t.kind === "account" ? "계정 정체성" : "유형 정의");
    var grid = el("div", "summary-grid");
    var c1 = el("div", "card");
    c1.appendChild(el("p", "summary-label", "요약"));
    var rows = el("div", "rows");
    rows.appendChild(summaryRow("채널", t.summary.channels.join(" / ")));
    rows.appendChild(summaryRow("규모·조건", t.summary.scale.join(" / ")));
    rows.appendChild(summaryRow("구성", t.summary.mix.join(" / ")));
    c1.appendChild(rows);
    var pos = el("p", "row-v positioning-note");
    pos.appendChild(el("strong", null, "포지셔닝 "));
    pos.appendChild(document.createTextNode(t.summary.positioning));
    c1.appendChild(pos);
    grid.appendChild(c1);

    var c2 = el("div", "card");
    c2.appendChild(el("p", "summary-label", "타겟"));
    var trows = el("div", "rows");
    (t.target || []).forEach(function (r) { trows.appendChild(summaryRow(r.k, r.v)); });
    c2.appendChild(trows);
    grid.appendChild(c2);
    s1.appendChild(grid);
    panel.appendChild(s1);

    /* 2 competitors */
    var s2 = section("②", "경쟁사·레퍼런스", (t.competitors || []).length + "곳 비교" +
      ((t.vlog_references && t.vlog_references.length) ? " + 브이로그 레퍼런스 " + t.vlog_references.length + "곳" : ""));
    var cgrid = el("div", "comp-grid");
    (t.competitors || []).forEach(function (c) {
      var card = el("article", "comp");
      card.setAttribute("data-name", c.name);
      var top = el("div", "comp-top");
      var left = el("div");
      left.appendChild(el("p", "comp-name", c.name));
      left.appendChild(el("p", "comp-handle", c.handle + " · " + c.platform));
      top.appendChild(left);
      top.appendChild(el("p", "comp-scale", c.scale));
      card.appendChild(top);

      var rowsBox = el("div", "comp-rows");
      [["특징", c.feature, ""], ["배울 점", c.learn, ""], ["차별화", c.diff, "diff"]].forEach(function (r) {
        var line = el("p", "comp-row" + (r[2] ? " diff" : ""));
        line.appendChild(el("b", null, r[0]));
        line.appendChild(document.createTextNode(r[1]));
        rowsBox.appendChild(line);
      });
      card.appendChild(rowsBox);
      card.appendChild(el("p", "comp-src", "출처 " + c.source));
      cgrid.appendChild(card);
    });
    s2.appendChild(cgrid);

    if (t.longform && isLegacyLongform(t.longform)) {
      var lf = t.longform;
      var lfCard = el("article", "comp longform");
      var lfTop = el("div", "comp-top");
      var lfLeft = el("div");
      lfLeft.appendChild(el("p", "comp-name", "롱폼 기준"));
      lfLeft.appendChild(el("p", "comp-handle", lf.standard || ""));
      lfTop.appendChild(lfLeft);
      lfTop.appendChild(el("p", "comp-scale", lf.band || ""));
      lfCard.appendChild(lfTop);
      var lfRows = el("div", "comp-rows");
      [["실측 롱폼", lf.measured], ["챕터 마커", lf.chapters], ["썸네일", lf.thumbnail], ["일본어 병기", lf.jp_subtitles]].forEach(function (r) {
        if (!r[1]) return;
        var line = el("p", "comp-row");
        line.appendChild(el("b", null, r[0]));
        line.appendChild(document.createTextNode(r[1]));
        lfRows.appendChild(line);
      });
      if (lf.subtitle_styles && lf.subtitle_styles.length) {
        var ssLine = el("p", "comp-row");
        ssLine.appendChild(el("b", null, "자막 3종"));
        ssLine.appendChild(document.createTextNode(lf.subtitle_styles.join(" / ")));
        lfRows.appendChild(ssLine);
      }
      lfCard.appendChild(lfRows);
      if (lf.unverified && lf.unverified.length) {
        lfCard.appendChild(el("p", "comp-src", "직접 확인 필요 " + lf.unverified.join(" · ")));
      }
      s2.appendChild(lfCard);
    }

    if (t.vlog_references && t.vlog_references.length) {
      s2.appendChild(el("p", "summary-label", "브이로그 레퍼런스 " + t.vlog_references.length + "곳 (유저 지정 — 하나 고르거나 조합)"));
      var vgrid = el("div", "comp-grid");
      t.vlog_references.forEach(function (v) {
        var card = el("article", "comp vlogref");
        card.setAttribute("data-plan", v.plan);
        var top = el("div", "comp-top");
        var left = el("div");
        left.appendChild(el("p", "comp-name", v.plan + " · " + v.name));
        left.appendChild(el("p", "comp-handle", v.handle + " · " + (v.scale || "")));
        top.appendChild(left);
        top.appendChild(el("p", "comp-scale", v.user_point));
        card.appendChild(top);
        var rowsBox = el("div", "comp-rows");
        (v.videos || []).forEach(function (x) {
          var l1 = el("p", "comp-row");
          l1.appendChild(el("b", null, x.length));
          l1.appendChild(document.createTextNode(x.title + " · " + (x.views || "") ));
          rowsBox.appendChild(l1);
        });
        (v.observed || []).forEach(function (o) {
          var l2 = el("p", "comp-row");
          l2.appendChild(el("b", null, "실측"));
          l2.appendChild(document.createTextNode(o));
          rowsBox.appendChild(l2);
        });
        card.appendChild(rowsBox);
        card.appendChild(el("p", "comp-src", "채널 " + (v.channel_url || "") + " · 미확인 " + (v.unverified || []).join(", ")));
        vgrid.appendChild(card);
      });
      s2.appendChild(vgrid);
    }

    if (t.stats && t.stats.length) {
      var stats = el("div", "stats");
      t.stats.forEach(function (s) {
        var box = el("div", "stat");
        box.appendChild(el("p", "stat-v", s.value));
        box.appendChild(el("p", "stat-l", s.label));
        box.appendChild(el("p", "stat-n", s.note));
        stats.appendChild(box);
      });
      s2.appendChild(stats);
    }
    panel.appendChild(s2);

    /* 3 drive */
    var d = t.drive || {};
    var s3 = section("③", "실제 내 드라이브·CapCut 레퍼런스", d.asof ? "확인 " + d.asof : "");
    var block = el("div", "drive-block");
    block.appendChild(el("p", "drive-track-folder", "폴더: " + (d.folder || "미확인")));
    if (d.files && d.files.length) {
      var fl = el("ul", "file-list");
      d.files.forEach(function (f) {
        var li = el("li", "file-item");
        li.appendChild(el("span", "file-path", f.path));
        li.appendChild(el("span", "file-note", f.note));
        fl.appendChild(li);
      });
      block.appendChild(fl);
    }
    if (d.match && d.match.length) {
      block.appendChild(el("p", "summary-label", "AI가 원본을 고르는 순서"));
      block.appendChild(ul(d.match));
    }
    var cc = t.capcut;
    if (cc) {
      block.appendChild(el("p", "summary-label", "CapCut 프로젝트"));
      block.appendChild(el("p", "drive-track-folder", "CapCut 폴더: " + (cc.folder || "미확인")));
      (cc.projects || []).forEach(function (p) {
        var card = el("div", "capcut-project");
        var top = el("p", "capcut-name");
        top.appendChild(el("code", null, p.name));
        top.appendChild(el("span", "capcut-badge", p.type));
        top.appendChild(el("span", "capcut-len", p.length));
        card.appendChild(top);
        var look = el("p", "capcut-look");
        look.appendChild(el("b", null, "화면 "));
        look.appendChild(document.createTextNode(p.look));
        card.appendChild(look);
        var learn = el("p", "capcut-look");
        learn.appendChild(el("b", null, "배울 점 "));
        learn.appendChild(document.createTextNode(p.learn));
        card.appendChild(learn);
        block.appendChild(card);
      });
      if (cc.sub_styles && cc.sub_styles.length) {
        block.appendChild(el("p", "summary-label", "하위 스타일"));
        block.appendChild(ul(cc.sub_styles));
      }
      if (cc.note) {
        var cn = el("div", "drive-note");
        cn.appendChild(el("b", null, "CapCut 주의 "));
        cn.appendChild(document.createTextNode(cc.note));
        block.appendChild(cn);
      }
    }
    if (d.note) {
      var dn = el("div", "drive-note");
      dn.appendChild(el("b", null, "드라이브 주의 "));
      dn.appendChild(document.createTextNode(d.note));
      block.appendChild(dn);
    }
    s3.appendChild(block);
    panel.appendChild(s3);

    /* 4 hooks */
    var s4 = section("④", "첫 3초 훅 5종", "장면·문구·이유");
    var hooks = el("div", "hooks");
    (t.hooks || []).forEach(function (h) {
      var card = el("article", "hook");
      card.setAttribute("data-no", String(h.no));
      card.appendChild(el("span", "hook-no", String(h.no)));
      var body = el("div");
      body.appendChild(el("p", "hook-type", h.type));
      body.appendChild(el("p", "hook-line", h.line));
      var meta = el("div", "hook-meta");
      [["장면", h.scene], ["이유", h.why], ["캡션", h.caption]].forEach(function (r) {
        var line = el("p");
        line.appendChild(el("b", null, r[0]));
        line.appendChild(document.createTextNode(r[1]));
        meta.appendChild(line);
      });
      body.appendChild(meta);
      card.appendChild(body);
      hooks.appendChild(card);
    });
    s4.appendChild(hooks);
    panel.appendChild(s4);

    /* 5 platforms */
    var s5 = section("⑤", "플랫폼별 편집법", "같은 계정도 플랫폼마다 다름");
    var pgrid = el("div", "comp-grid");
    (t.platforms || []).forEach(function (pf) {
      var card = el("article", "comp pf");
      card.setAttribute("data-platform", pf.name);
      var top = el("div", "comp-top");
      var left = el("div");
      left.appendChild(el("p", "comp-name", "[" + pf.name + "]"));
      left.appendChild(el("p", "comp-handle", pf.ratio + " · " + pf.length));
      top.appendChild(left);
      top.appendChild(el("p", "comp-scale", pf.target));
      card.appendChild(top);
      card.appendChild(ul(pf.rules));
      card.appendChild(el("p", "comp-src", "예시 " + pf.examples.join(" / ")));
      pgrid.appendChild(card);
    });
    s5.appendChild(pgrid);
    panel.appendChild(s5);

    /* 6 storyboard */
    var sb = t.storyboard || {};
    var s6 = section("⑥", "1차 시각화 스토리보드", sb.format || "");
    var sbc = el("div", "card codex-card");
    sbc.appendChild(el("p", "summary-label", "이 트랙의 챕터 구조"));
    sbc.appendChild(ul(sb.chapters));
    if (sb.ab && sb.ab.length) {
      sbc.appendChild(el("p", "summary-label", "A/B로 물어볼 지점"));
      sbc.appendChild(ul(sb.ab));
    }
    if (sb.note) sbc.appendChild(el("p", "mini-p", sb.note));
    s6.appendChild(sbc);
    panel.appendChild(s6);

    /* 7 rules */
    var s7 = section("⑦", "자막·사운드·컷 리듬", "편집 규칙");
    var rg = el("div", "rules-grid");
    [
      ["✂️", "컷 리듬", t.rules.cut],
      ["🔤", "자막", t.rules.subtitle],
      ["🔊", "사운드", t.rules.sound],
      ["🎯", "마무리·CTA", t.rules.ending]
    ].forEach(function (b) {
      var box = el("div", "rule-block");
      var title = el("p", "rule-title");
      title.appendChild(el("span", null, b[0]));
      title.appendChild(document.createTextNode(b[1]));
      box.appendChild(title);
      box.appendChild(ul(b[2]));
      rg.appendChild(box);
    });
    s7.appendChild(rg);
    panel.appendChild(s7);

    /* 8 taboos */
    var s8 = section("⑧", "금지·주의사항", "법·브랜드 가이드 우선");
    var tc = el("div", "card taboo-card");
    tc.appendChild(ul(t.taboos));
    s8.appendChild(tc);
    panel.appendChild(s8);

    /* 9 checklist */
    var s9 = section("⑨", "시안 승인 전 체크리스트", "누르면 체크");
    var cl = el("div", "checklist");
    (t.checklist || []).forEach(function (x) {
      var label = el("label", "check");
      var input = document.createElement("input");
      input.type = "checkbox";
      var span = el("span", null, x);
      label.appendChild(input);
      label.appendChild(span);
      input.addEventListener("change", function () {
        if (input.checked) label.className = "check done";
        else label.className = "check";
      });
      cl.appendChild(label);
    });
    s9.appendChild(cl);
    panel.appendChild(s9);

    /* 10 codex */
    var s10 = section("⑩", "Claude Code 연결", "커맨드 파일·가이드 복사/다운로드");
    var cc = el("div", "card codex-card");
    cc.appendChild(el("p", "codex-file", ".claude/commands/" + t.id + ".md (아래 전체를 저장 → /" + t.id + ")"));
    var pre = el("pre", "codex-pre");
    pre.textContent = t.command || t.prompt;
    cc.appendChild(pre);

    var acts2 = el("div", "codex-actions");
    var copyPrompt = el("button", "btn btn--accent", "커맨드 복사");
    copyPrompt.type = "button";
    copyPrompt.setAttribute("data-copy", "prompt");
    copyPrompt.addEventListener("click", function () {
      copyText(t.command || t.prompt, "Claude Code 커맨드를 복사했어요", copyPrompt);
    });
    acts2.appendChild(copyPrompt);

    var copyMd = el("button", "btn btn--ghost", "가이드 .md 복사");
    copyMd.type = "button";
    copyMd.setAttribute("data-copy", "guide");
    copyMd.addEventListener("click", function () {
      var url = "./guides/" + t.id + ".md";
      if (typeof fetch !== "function") { toast("파일을 불러올 수 없어요 — 다운로드를 눌러주세요"); return; }
      fetch(url).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.text();
      }).then(function (txt) {
        copyText(txt, t.id + ".md 전체를 복사했어요", copyMd);
      })["catch"](function () {
        toast("가이드 파일을 불러오지 못했어요 — 다운로드를 눌러주세요");
      });
    });
    acts2.appendChild(copyMd);

    var dl = el("button", "btn btn--ghost", "가이드 .md 다운로드");
    dl.type = "button";
    dl.setAttribute("data-copy", "download");
    dl.addEventListener("click", function () {
      if (typeof fetch !== "function") { toast("다운로드를 지원하지 않는 환경이에요"); return; }
      fetch("./guides/" + t.id + ".md").then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.text();
      }).then(function (txt) {
        if (downloadText(t.id + ".md", txt)) toast(t.id + ".md 다운로드 시작");
        else copyText(txt, "다운로드 대신 파일 내용을 복사했어요", dl);
      })["catch"](function () { toast("다운로드에 실패했어요"); });
    });
    acts2.appendChild(dl);

    cc.appendChild(acts2);
    s10.appendChild(cc);
    panel.appendChild(s10);

    /* 11·12 롱폼 가이드 · 말투 학습 (데이터가 있는 트랙만 그린다) */
    var sLf = renderLongform(t);
    if (sLf) panel.appendChild(sLf);
    var sTn = renderTone(t);
    if (sTn) panel.appendChild(sTn);

    /* status */
    var status = $("status");
    if (status) {
      status.textContent = t.name + " · 경쟁사 " + (t.competitors || []).length + "곳 · 훅 " +
        (t.hooks || []).length + "종 · 드라이브 폴더 " + (d.folder || "미확인");
    }
  }

  /* ---------- selection ---------- */
  function select(id, pushHash) {
    if (!DATA) return;
    var t = null;
    (DATA.tracks || []).forEach(function (x) { if (x.id === id) t = x; });
    if (!t) t = DATA.tracks[0];
    current = t.id;

    var tabBox = $("tabs");
    var tabs = tabBox ? tabBox.childNodes : [];
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].nodeType === 3) continue;
      var on = tabs[i].getAttribute("data-track") === t.id;
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
      tabs[i].setAttribute("tabindex", on ? "0" : "-1");
    }
    renderPanel(t);

    if (pushHash !== false && typeof location !== "undefined" && location.hash !== "#" + t.id) {
      try {
        if (typeof history !== "undefined" && history.replaceState) {
          history.replaceState(null, "", "#" + t.id);
        }
      } catch (e) { /* file:// 등 */ }
    }
  }

  function fromHash(tracks) {
    var h = (typeof location !== "undefined" && location.hash) ? location.hash.replace("#", "") : "";
    var found = null;
    tracks.forEach(function (t) { if (t.id === h) found = t.id; });
    return found || tracks[0].id;
  }

  /* ---------- footer ---------- */
  function renderFooter(meta) {
    var fm = $("footer-meta");
    if (fm) {
      fm.textContent = meta.owner + " · 갱신 " + meta.updated + " · v" + meta.version +
        " · 트랙 " + (DATA.tracks || []).length + "개";
    }
    var notes = $("footer-notes");
    clear(notes);
    var uln = el("ul");
    (meta.notes || []).forEach(function (n) { uln.appendChild(el("li", null, n)); });
    notes.appendChild(uln);
    var asof = $("asof");
    if (asof) asof.textContent = meta.updated + " 기준";
  }

  /* ---------- boot ---------- */
  function init(data) {
    if (!data || !data.tracks || !data.tracks.length) {
      var p = $("panel");
      if (p) {
        clear(p);
        var warn = el("p", "noscript", "가이드 데이터를 불러오지 못했어요. 새로고침하거나 data/accounts.json을 확인해 주세요.");
        p.appendChild(warn);
      }
      return;
    }
    DATA = data;
    META = data.meta || {};
    renderAccountNav();
    renderGenerator();
    renderConnect(META);
    renderStory(META);
    renderDrive(META);
    renderTabs(data.tracks);
    renderFooter(META);
    select(fromHash(data.tracks), false);

    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("hashchange", function () {
        var id = fromHash(data.tracks);
        if (id !== current) select(id, false);
      });
    }
  }

  function load() {
    var fallback = (typeof window !== "undefined" && window.__ACCOUNTS_HUB__) ? window.__ACCOUNTS_HUB__ : null;
    if (typeof fetch !== "function") { init(fallback); return; }
    fetch("./data/accounts.json?v=" + Date.now()).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(init)["catch"](function () { init(fallback); });
  }

  window.__ACCOUNTS_HUB_APP__ = {
    init: init,
    select: select,
    getState: function () { return { track: current, gen: { account: genState.account, platform: genState.platform, mode: genState.mode, kit: genState.kit }, result: genResult ? genResult.results : null }; },
    getData: function () { return DATA; },
    getGenResult: function () { return genResult; },
    setGenAccount: genSetAccount,
    setGenPlatform: function (id) { genState.platform = id; renderGenPlatforms(); },
    setGenMode: function (id) { genState.mode = id; renderGenMode(); renderGenKits(); },
    applyKitIndex: function (i) { var g = genCfg(); if (g && g.brandkits && g.brandkits[i]) applyKit(g.brandkits[i]); },
    applyPresetIndex: function (i) { var g = genCfg(); if (g && g.presets[i]) applyPreset(g.presets[i]); },
    setInput: function (url, memo) {
      var u = $("gen-url"), m = $("gen-memo");
      if (u) u.value = url || "";
      if (m) m.value = memo || "";
      updateGenLive();
    },
    runGenerate: runGenerate,
    openGenerator: openGenerator
  };

  if (document.readyState === "loading" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
