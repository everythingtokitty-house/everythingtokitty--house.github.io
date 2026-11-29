/* 계정별 편집·경쟁사 가이드 — 데이터(accounts.json/js)를 받아 탭·섹션을 그린다.
   innerHTML 을 쓰지 않고 DOM 노드로만 만든다. */
(function () {
  "use strict";

  var DATA = null;
  var META = null;
  var current = null;
  var toastTimer = null;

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
      li.appendChild(el("span", "connect-step-no", String(i + 1)));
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

    more.appendChild(el("h4", "mini-h", "파일 6개"));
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
    var ol = el("ol", "mini-list");
    (sb.workflow || []).forEach(function (x) { ol.appendChild(el("li", null, x)); });
    body.appendChild(ol);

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
    var pos = el("p", "row-v");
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
    var s2 = section("②", "경쟁사·레퍼런스", (t.competitors || []).length + "곳 비교");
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
      block.appendChild(el("p", "summary-label", "Codex가 원본을 고르는 순서"));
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
        cn.appendChild(el("b", null, "주의 "));
        cn.appendChild(document.createTextNode(cc.note));
        block.appendChild(cn);
      }
    }
    if (d.note) {
      var dn = el("div", "drive-note");
      dn.appendChild(el("b", null, "주의 "));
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
    var s10 = section("⑩", "Codex 연결", "프롬프트·가이드 복사/다운로드");
    var cc = el("div", "card codex-card");
    cc.appendChild(el("p", "codex-file", "가이드 파일 · " + t.id + ".md (대시보드와 같은 내용)"));
    var pre = el("pre", "codex-pre");
    pre.textContent = t.prompt;
    cc.appendChild(pre);

    var acts2 = el("div", "codex-actions");
    var copyPrompt = el("button", "btn btn--accent", "프롬프트 복사");
    copyPrompt.type = "button";
    copyPrompt.setAttribute("data-copy", "prompt");
    copyPrompt.addEventListener("click", function () {
      copyText(t.prompt, "Codex 프롬프트를 복사했어요", copyPrompt);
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
    getState: function () { return { track: current }; },
    getData: function () { return DATA; }
  };

  if (document.readyState === "loading" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
