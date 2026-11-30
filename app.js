/* 은빈 아카이브 — 렌더링/검색/필터/캘린더
   순수 바닐라 JS, 빌드 없음. 데이터는 ./data/briefs.json 을 fetch하고,
   file:// 로 열어 fetch가 막히면 data/briefs.js 의 window.__BRIEFS__ 로 대체한다.
   모든 사용자 데이터는 textNode로만 그린다(innerHTML 미사용). */
(function () {
  "use strict";

  /* 내부 뷰 탭 — 아카이브 안에서 보는 화면 */
  var VIEWS = [
    { key: "todos", label: "오늘 업무", icon: "✅" },
    { key: "calendar", label: "캘린더", icon: "📅" },
    { key: "briefs", label: "모닝 브리핑", icon: "☀️" },
    { key: "extras", label: "단신·아이디어", icon: "📰" },
    { key: "income", label: "월별 수입", icon: "💰" }
  ];
  var VIEW_BY_KEY = {};
  VIEWS.forEach(function (view) { VIEW_BY_KEY[view.key] = view; });

  /* 모닝 브리핑 안의 카테고리 칩 */
  var CATS = [
    { key: "all", label: "전체", emoji: "" },
    { key: "trend", label: "국내 화제", emoji: "🔥" },
    { key: "marketing", label: "마케터 뉴스", emoji: "📊" },
    { key: "ai", label: "AI 정보", emoji: "🤖" }
  ];
  var CAT_BY_KEY = {};
  CATS.forEach(function (cat) { CAT_BY_KEY[cat.key] = cat; });

  /* 외부 전용 대시보드 바로가기 (아카이브 밖으로 나가는 링크) */
  var HUB_LINKS = [
    { key: "accounts", icon: "🎛️", title: "계정 대시보드", desc: "3계정 분석 · 프롬프트 생성기",
      url: "https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/accounts/" },
    { key: "rainbow", icon: "🌈", title: "비더레인보우", desc: "사업 운영 대시보드",
      url: "https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/berainbow/" }
  ];

  var WEEKDAYS = { 월: "월요일", 화: "화요일", 수: "수요일", 목: "목요일", 금: "금요일", 토: "토요일", 일: "일요일" };
  var CAL_WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
  var CAL_FILTERS = [
    { key: "upcoming", label: "다가오는 일정" },
    { key: "today", label: "오늘" },
    { key: "week", label: "이번 주" },
    { key: "deadline", label: "협업 마감", cat: "deadline" },
    { key: "settlement", label: "정산", cat: "settlement" },
    { key: "payment", label: "결제일", cat: "payment" }
  ];
  var THEME_KEY = "morning-brief-theme";
  var TODOS_KEY = "morningBrief.todos.v1";
  var INCOME_KEY = "morningBrief.income.v1";
  var CLAMP_LENGTH = 480;

  var els = {};
  var data = null;
  var state = { view: "briefs", date: "all", cat: "all", q: "", month: "",
                calMonth: "", calDate: "", calFilter: "upcoming" };
  var expandedIds = Object.create(null);
  var todoState = {};
  var todoDate = "";
  var todoUi = { section: null, list: null, progressText: null, fill: null, track: null };
  var todoTabCount = null;
  var incomeTabCount = null;

  /* ---------- helpers ---------- */
  function $(sel) { return document.querySelector(sel); }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function formatDate(date) { return date.slice(5).replace("-", "."); }

  function getTerms() {
    return state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  /* ---------- text rendering (safe) ---------- */
  var URL_RE = /https?:\/\/[^\s<>"')\]]+/g;

  function appendMarked(parent, text, terms) {
    if (!terms || !terms.length) {
      parent.appendChild(document.createTextNode(text));
      return;
    }
    var sorted = terms.slice().sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp("(" + sorted.map(escapeRe).join("|") + ")", "gi");
    var parts = text.split(re);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      if (i % 2 === 1) {
        var mark = document.createElement("mark");
        mark.textContent = parts[i];
        parent.appendChild(mark);
      } else {
        parent.appendChild(document.createTextNode(parts[i]));
      }
    }
  }

  function appendText(parent, text, terms) {
    var last = 0, m;
    URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(text)) !== null) {
      if (m.index > last) appendMarked(parent, text.slice(last, m.index), terms);
      var url = m[0], trail = "";
      while (url && /[.,;:!?]/.test(url.charAt(url.length - 1))) {
        trail = url.charAt(url.length - 1) + trail;
        url = url.slice(0, -1);
      }
      var a = el("a", "inline-link", url);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      parent.appendChild(a);
      if (trail) parent.appendChild(document.createTextNode(trail));
      last = m.index + m[0].length;
    }
    if (last < text.length) appendMarked(parent, text.slice(last), terms);
  }

  function inline(parent, text, terms) {
    var parts = String(text).split(/(\*\*[^*]+\*\*)/g);
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (part.length > 4 && part.slice(0, 2) === "**" && part.slice(-2) === "**") {
        var strong = document.createElement("strong");
        appendText(strong, part.slice(2, -2), terms);
        parent.appendChild(strong);
      } else {
        appendText(parent, part, terms);
      }
    }
  }

  function renderLines(parent, text, terms) {
    var lines = String(text || "").split("\n");
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.trim()) continue;
      var bullet = /^\s*[-•]\s+(.*)$/.exec(line);
      var div = document.createElement("div");
      if (bullet) {
        div.className = "bullet";
        inline(div, bullet[1], terms);
      } else {
        div.className = "line";
        inline(div, line, terms);
      }
      parent.appendChild(div);
    }
  }

  /* ---------- matching ---------- */
  function plain(text) { return String(text || "").replace(/\*\*/g, ""); }

  function itemHay(item) {
    var parts = [
      item.title, item.summary, item.whyHot, item.insight, item.note,
      item.checked, item.sourceText, item.categoryLabel
    ];
    (item.sources || []).forEach(function (s) { parts.push(s.label, s.url); });
    return plain(parts.join(" ")).toLowerCase();
  }

  function extraHay(extra) {
    var parts = [extra.title, extra.body, extra.group];
    (extra.sources || []).forEach(function (s) { parts.push(s.label, s.url); });
    return plain(parts.join(" ")).toLowerCase();
  }

  function hitText(hay, terms) {
    for (var i = 0; i < terms.length; i++) {
      if (hay.indexOf(terms[i]) < 0) return false;
    }
    return true;
  }

  function matchItem(item, terms) {
    if (state.cat !== "all" && item.category !== state.cat) return false;
    if (!terms.length) return true;
    return hitText(itemHay(item), terms);
  }

  function countIn(days, terms) {
    var n = 0;
    days.forEach(function (day) {
      day.items.forEach(function (item) { if (matchItem(item, terms)) n += 1; });
      if (state.cat === "all") {
        day.extras.forEach(function (e) { if (hitText(extraHay(e), terms)) n += 1; });
        day.ideas.forEach(function (t) { if (hitText(plain(t).toLowerCase(), terms)) n += 1; });
      }
    });
    return n;
  }

  /* ---------- theme ---------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var btn = els.themeToggle;
    if (btn) {
      btn.textContent = theme === "dark" ? "☀️" : "🌙";
      btn.setAttribute("aria-label", theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환");
      btn.setAttribute("title", theme === "dark" ? "라이트 모드" : "다크 모드");
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#131216" : "#FFFBF9");
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { saved = null; }
    var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    applyTheme(saved || (mq && mq.matches ? "dark" : "light"));
    if (mq) {
      var onChange = function (e) {
        var stored = null;
        try { stored = localStorage.getItem(THEME_KEY); } catch (err) { stored = null; }
        if (!stored) applyTheme(e.matches ? "dark" : "light");
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ---------- data ---------- */
  function loadData() {
    return fetch("./data/briefs.json", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .catch(function (err) {
        if (window.__BRIEFS__) return window.__BRIEFS__;
        throw err;
      });
  }

  /* ---------- components ---------- */
  function sourceChips(sources) {
    var wrap = el("div", "sources");
    (sources || []).forEach(function (source) {
      var a = el("a", "chip");
      a.href = source.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.appendChild(el("span", "chip-dot"));
      a.appendChild(el("span", "chip-label", source.label));
      wrap.appendChild(a);
    });
    return wrap;
  }

  function card(item, terms) {
    var cat = CAT_BY_KEY[item.category] || CATS[1];
    var article = el("article", "card card--" + item.category);
    article.setAttribute("aria-labelledby", "t-" + item.id);

    var head = el("div", "card-head");
    head.appendChild(el("span", "badge badge--" + item.category,
      (cat.emoji ? cat.emoji + " " : "") + item.categoryLabel));
    head.appendChild(el("span", "card-no", String(item.no).padStart(2, "0")));
    article.appendChild(head);

    var title = el("h3", "card-title");
    title.id = "t-" + item.id;
    inline(title, item.title, terms);
    article.appendChild(title);

    if (item.checked) {
      var checked = el("p", "checked");
      checked.appendChild(el("span", "checked-label", "확인"));
      inline(checked, item.checked, terms);
      article.appendChild(checked);
    }

    var summary = el("div", "card-summary");
    renderLines(summary, item.summary, terms);
    article.appendChild(summary);

    var long = plain(item.summary).length > CLAMP_LENGTH;
    if (long && !expandedIds[item.id]) summary.className += " is-clamped";
    if (long) {
      var more = el("button", "more-btn", expandedIds[item.id] ? "접기 ▴" : "전체 내용 보기 ▾");
      more.type = "button";
      more.setAttribute("aria-expanded", String(!!expandedIds[item.id]));
      more.addEventListener("click", function () {
        if (expandedIds[item.id]) delete expandedIds[item.id];
        else expandedIds[item.id] = true;
        summary.classList.toggle("is-clamped", !expandedIds[item.id]);
        more.textContent = expandedIds[item.id] ? "접기 ▴" : "전체 내용 보기 ▾";
        more.setAttribute("aria-expanded", String(!!expandedIds[item.id]));
      });
      article.appendChild(more);
    }

    if (item.whyHot) {
      var why = el("div", "why");
      why.appendChild(el("span", "why-label", "왜 터졌나"));
      var whyBody = document.createElement("div");
      renderLines(whyBody, item.whyHot, terms);
      why.appendChild(whyBody);
      article.appendChild(why);
    }

    if (item.insight) {
      var insight = el("div", "insight");
      var label = el("span", "insight-label");
      label.appendChild(document.createTextNode("💡 "));
      var labelText = el("span", null, "마케터·숏폼 인사이트");
      label.appendChild(labelText);
      insight.appendChild(label);
      var body = document.createElement("div");
      renderLines(body, item.insight, terms);
      insight.appendChild(body);
      article.appendChild(insight);
    }

    if (item.note) {
      var note = el("p", "note");
      inline(note, item.note, terms);
      article.appendChild(note);
    }

    if (item.sources && item.sources.length) {
      article.appendChild(sourceChips(item.sources));
    }
    if (item.sourceText) {
      var srcText = el("p", "source-text");
      inline(srcText, "출처 " + item.sourceText, []);
      article.appendChild(srcText);
    }
    return article;
  }

  function extraBlock(list, terms) {
    if (!list.length) return null;
    var wrap = el("div", "extras");
    var title = el("h3", "block-title", "짧게 전하는 소식");
    wrap.appendChild(title);

    var groups = [], byGroup = {};
    list.forEach(function (extra) {
      var key = extra.group || "그 밖의 소식";
      if (!byGroup[key]) { byGroup[key] = []; groups.push(key); }
      byGroup[key].push(extra);
    });

    groups.forEach(function (key) {
      var group = el("div", "extra-group");
      if (groups.length > 1 || key !== "짧게 전하는 소식") {
        group.appendChild(el("p", "extra-group-label", key));
      }
      byGroup[key].forEach(function (extra) {
        var box = el("div", "extra");
        if (extra.title) {
          var t = el("p", "extra-title");
          inline(t, extra.title, terms);
          box.appendChild(t);
        }
        var body = el("div", "extra-body");
        renderLines(body, extra.body, terms);
        box.appendChild(body);
        if (extra.sources && extra.sources.length) box.appendChild(sourceChips(extra.sources));
        group.appendChild(box);
      });
      wrap.appendChild(group);
    });
    return wrap;
  }

  function ideasBlock(ideas, terms) {
    if (!ideas.length) return null;
    var sec = el("section", "ideas");
    sec.appendChild(el("h3", "block-title", "오늘 바로 쓸 수 있는 기획 아이디어"));
    var ol = el("ol", "ideas-list");
    ideas.forEach(function (text) {
      var li = document.createElement("li");
      inline(li, text, terms);
      ol.appendChild(li);
    });
    sec.appendChild(ol);
    return sec;
  }

  function caveatsBlock(caveats, terms, open) {
    if (!caveats.length) return null;
    var details = el("details", "caveats");
    if (open) details.open = true;
    var summary = document.createElement("summary");
    summary.textContent = "확인하지 못한 것 · 주의 " + caveats.length;
    details.appendChild(summary);
    var ul = el("ul", "caveats-list");
    caveats.forEach(function (text) {
      var li = document.createElement("li");
      inline(li, text, terms);
      ul.appendChild(li);
    });
    details.appendChild(ul);
    return details;
  }

  /* ---------- 📅 캘린더 (구글 캘린더 연동) ---------- */
  function calData() {
    if (!data || !data.calendar || !(data.calendar.events || []).length) return null;
    return data.calendar;
  }

  function calCategories() {
    var cal = calData();
    return (cal && cal.categories) || [];
  }

  function calCat(key) {
    var list = calCategories();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) return list[i];
    }
    return { key: key, label: key, emoji: "" };
  }

  function isoParts(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return { y: 1970, m: 1, d: 1 };
    return { y: parseInt(m[1], 10), m: parseInt(m[2], 10), d: parseInt(m[3], 10) };
  }

  function isoToday() {
    var now = new Date();
    return now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
  }

  function isoAddDays(iso, delta) {
    var p = isoParts(iso);
    var dt = new Date(p.y, p.m - 1, p.d + delta);
    return dt.getFullYear() + "-" + pad2(dt.getMonth() + 1) + "-" + pad2(dt.getDate());
  }

  function isoWeekday(iso) {
    var p = isoParts(iso);
    return (new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7; // 0=월 … 6=일
  }

  function dayDiff(fromIso, toIso) {
    var a = isoParts(fromIso), b = isoParts(toIso);
    var ta = Date.UTC(a.y, a.m - 1, a.d);
    var tb = Date.UTC(b.y, b.m - 1, b.d);
    return Math.round((tb - ta) / 86400000);
  }

  function monthKeyOf(iso) { return String(iso).slice(0, 7); }

  function monthShift(key, delta) {
    var p = isoParts(key + "-01");
    var total = p.y * 12 + (p.m - 1) + delta;
    var y = Math.floor(total / 12);
    var m = total % 12 + 1;
    return y + "-" + pad2(m);
  }

  function monthLabel(key) {
    var p = isoParts(key + "-01");
    return p.y + "년 " + p.m + "월";
  }

  function shortDate(iso) {
    var p = isoParts(iso);
    return p.m + "월 " + p.d + "일";
  }

  function weekRange(iso) {
    var from = isoAddDays(iso, -isoWeekday(iso));
    return { from: from, to: isoAddDays(from, 6) };
  }

  function calRange() {
    var cal = calData();
    var r = (cal && cal.range) || {};
    var today = isoToday();
    var from = /^\d{4}-\d{2}-\d{2}$/.test(r.from || "") ? r.from : monthKeyOf(today) + "-01";
    var to = /^\d{4}-\d{2}-\d{2}$/.test(r.to || "") ? isoAddDays(r.to, -1) : from;
    return { from: from, to: to };
  }

  function calEndDay(ev) {
    // 종일 일정의 end 는 배타적(다음 날)이라 마지막 날을 따로 구한다
    if (!ev.end || ev.end <= ev.start) return ev.start;
    return isoAddDays(ev.end, -1);
  }

  function calCovers(ev, iso) {
    return iso >= ev.start && iso <= calEndDay(ev);
  }

  var calIndexCache = null;

  function calPush(map, key, ev) {
    if (!map[key]) map[key] = [];
    map[key].push(ev);
  }

  function calSort(a, b) {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    var at = a.startTime || "", bt = b.startTime || "";
    if (at !== bt) return at < bt ? -1 : 1;
    return a.title < b.title ? -1 : (a.title > b.title ? 1 : 0);
  }

  function calIndex() {
    if (calIndexCache) return calIndexCache;
    var idx = {};
    var cal = calData();
    if (!cal) { calIndexCache = idx; return idx; }
    cal.events.forEach(function (ev) {
      var last = calEndDay(ev);
      if (last <= ev.start) { calPush(idx, ev.start, ev); return; }
      var cur = ev.start, guard = 0;
      while (cur <= last && guard < 400) {
        calPush(idx, cur, ev);
        cur = isoAddDays(cur, 1);
        guard += 1;
      }
    });
    Object.keys(idx).forEach(function (date) { idx[date].sort(calSort); });
    calIndexCache = idx;
    return idx;
  }

  function eventsOn(iso) {
    var list = calIndex()[iso];
    return list ? list.slice() : [];
  }

  function ensureCalState() {
    var range = calRange();
    var today = isoToday();
    if (!state.calDate || !/^\d{4}-\d{2}-\d{2}$/.test(state.calDate)) {
      state.calDate = (today >= range.from && today <= range.to) ? today : range.from;
    }
    if (!state.calMonth || !/^\d{4}-\d{2}$/.test(state.calMonth)) {
      state.calMonth = monthKeyOf(state.calDate);
    }
  }

  function calDayCats(iso) {
    var order = calCategories().map(function (c) { return c.key; });
    var seen = [];
    eventsOn(iso).forEach(function (ev) {
      if (seen.indexOf(ev.category) < 0) seen.push(ev.category);
    });
    seen.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    return seen;
  }

  function calItemBody(ev) {
    var cat = calCat(ev.category);
    var body = el("div", "cal-item-body");
    var top = el("div", "cal-item-top");
    top.appendChild(el("span", "cal-badge cal-badge--" + ev.category,
      (cat.emoji ? cat.emoji + " " : "") + cat.label));
    if (ev.tag) top.appendChild(el("span", "cal-tag", ev.tag));
    body.appendChild(top);
    body.appendChild(el("p", "cal-item-title", ev.title));
    var sub = [];
    var last = calEndDay(ev);
    if (last > ev.start) sub.push(formatDate(ev.start) + "~" + formatDate(last));
    if (ev.location) sub.push(ev.location);
    if (ev.description) {
      var first = String(ev.description).split("\n")[0].trim();
      if (first) sub.push(first.length > 90 ? first.slice(0, 90) + "…" : first);
    }
    if (sub.length) body.appendChild(el("p", "cal-item-sub", sub.join(" · ")));
    return body;
  }

  function calEventRow(ev) {
    var li = el("li", "cal-item cal-item--" + ev.category);
    li.setAttribute("data-id", ev.id);
    li.appendChild(el("span", "cal-item-time" + (ev.allDay ? " is-allday" : ""),
      ev.allDay ? "종일" : (ev.timeLabel || "미정")));
    li.appendChild(calItemBody(ev));
    return li;
  }

  function calUpcomingList(filterKey) {
    var cal = calData();
    if (!cal) return [];
    var today = isoToday();
    var week = weekRange(today);
    var filter = null;
    CAL_FILTERS.forEach(function (f) { if (f.key === filterKey) filter = f; });
    var list = cal.events.filter(function (ev) {
      var last = calEndDay(ev);
      if (filterKey === "today") return calCovers(ev, today);
      if (filterKey === "week") return last >= week.from && ev.start <= week.to;
      if (last < today) return false;
      if (filter && filter.cat) return ev.category === filter.cat;
      return true;
    });
    list.sort(function (a, b) {
      if (a.start !== b.start) return a.start < b.start ? -1 : 1;
      return calSort(a, b);
    });
    if (filterKey === "upcoming") list = list.slice(0, 14);
    return list;
  }

  function calMonthGrid(key) {
    var p = isoParts(key + "-01");
    var offset = isoWeekday(key + "-01");
    var days = new Date(p.y, p.m, 0).getDate();
    var cells = [], i;
    for (i = 0; i < offset; i++) cells.push({ blank: true });
    for (i = 1; i <= days; i++) cells.push({ day: i, date: key + "-" + pad2(i) });
    while (cells.length % 7 !== 0) cells.push({ blank: true });
    return cells;
  }

  function calMonthSection() {
    ensureCalState();
    var key = state.calMonth;
    var today = isoToday();
    var range = calRange();
    var sec = el("section", "cal-month");

    var head = el("div", "cal-head");
    var prev = el("button", "cal-nav", "‹");
    prev.type = "button";
    prev.setAttribute("aria-label", "이전 달");
    if (monthKeyOf(range.from) >= key) prev.disabled = true;
    prev.addEventListener("click", function () {
      if (monthKeyOf(range.from) >= state.calMonth) return;
      state.calMonth = monthShift(state.calMonth, -1);
      state.calDate = state.calMonth + "-01";
      render();
    });
    head.appendChild(prev);

    var title = el("div", "cal-title-box");
    title.appendChild(el("h3", "cal-title", monthLabel(key)));
    title.appendChild(el("p", "cal-sub", "일정 " + countCalMonth(key) + "건"));
    head.appendChild(title);

    var todayBtn = el("button", "cal-today-btn", "오늘");
    todayBtn.type = "button";
    todayBtn.setAttribute("aria-label", "오늘 날짜로 이동");
    todayBtn.addEventListener("click", function () {
      var now = isoToday();
      state.calDate = now;
      state.calMonth = monthKeyOf(now);
      render();
      scrollToResults();
    });
    head.appendChild(todayBtn);

    var next = el("button", "cal-nav", "›");
    next.type = "button";
    next.setAttribute("aria-label", "다음 달");
    if (monthKeyOf(range.to) <= key) next.disabled = true;
    next.addEventListener("click", function () {
      if (monthKeyOf(range.to) <= state.calMonth) return;
      state.calMonth = monthShift(state.calMonth, 1);
      state.calDate = state.calMonth + "-01";
      render();
    });
    head.appendChild(next);
    sec.appendChild(head);

    var week = el("div", "cal-week");
    CAL_WEEKDAYS.forEach(function (label, idx) {
      week.appendChild(el("span", "cal-weekday" + (idx === 5 ? " is-sat" : idx === 6 ? " is-sun" : ""), label));
    });
    sec.appendChild(week);

    var grid = el("div", "cal-grid");
    calMonthGrid(key).forEach(function (cell) {
      if (cell.blank) {
        grid.appendChild(el("div", "cal-cell is-blank"));
        return;
      }
      var iso = cell.date;
      var btn = el("button", "cal-cell");
      btn.type = "button";
      btn.setAttribute("data-date", iso);
      btn.setAttribute("aria-pressed", String(state.calDate === iso));
      btn.setAttribute("aria-label", shortDate(iso) + " 일정 " + eventsOn(iso).length + "건");
      var wd = isoWeekday(iso);
      if (wd === 5) btn.className += " is-sat";
      if (wd === 6) btn.className += " is-sun";
      if (iso === today) btn.className += " is-today";
      if (state.calDate === iso) btn.className += " is-selected";
      btn.appendChild(el("span", "cal-daynum", String(cell.day)));
      var cats = calDayCats(iso);
      var dots = el("span", "cal-dots");
      cats.slice(0, 3).forEach(function (catKey) {
        dots.appendChild(el("span", "cal-dot cal-dot--" + catKey));
      });
      if (cats.length > 3) dots.appendChild(el("span", "cal-dots-more", "+" + (cats.length - 3)));
      btn.appendChild(dots);
      btn.addEventListener("click", function () {
        state.calDate = iso;
        render();
        scrollToResults();
      });
      grid.appendChild(btn);
    });
    sec.appendChild(grid);

    var legend = el("div", "cal-legend");
    calCategories().forEach(function (cat) {
      legend.appendChild(el("span", "cal-legend-item cal-legend-item--" + cat.key,
        cat.emoji + " " + cat.label));
    });
    sec.appendChild(legend);
    return sec;
  }

  function countCalMonth(key) {
    var n = 0;
    calData().events.forEach(function (ev) {
      if (calCovers(ev, key + "-01") || monthKeyOf(ev.start) === key || monthKeyOf(calEndDay(ev)) === key) n += 1;
    });
    return n;
  }

  function calDayPanel() {
    ensureCalState();
    var iso = state.calDate;
    var list = eventsOn(iso);
    var sec = el("section", "cal-day-panel");
    var head = el("div", "cal-day-head");
    head.appendChild(el("h3", "cal-day-title", shortDate(iso) + " (" + CAL_WEEKDAYS[isoWeekday(iso)] + ")"));
    if (iso === isoToday()) head.appendChild(el("span", "cal-day-today", "오늘"));
    head.appendChild(el("span", "cal-day-count", list.length + "건"));
    sec.appendChild(head);
    if (!list.length) {
      sec.appendChild(el("p", "cal-empty", "이 날은 등록된 일정이 없습니다. 점이 있는 날짜를 눌러 보세요."));
      return sec;
    }
    var ul = el("ul", "cal-items");
    list.forEach(function (ev) { ul.appendChild(calEventRow(ev)); });
    sec.appendChild(ul);
    return sec;
  }

  function calUpcomingSection() {
    var today = isoToday();
    var sec = el("section", "cal-upcoming");
    var head = el("div", "cal-sec-head");
    head.appendChild(el("h3", "cal-sec-title", "다가오는 주요 일정"));
    head.appendChild(el("span", "cal-sec-note", "오늘 " + formatDate(today) + " " + CAL_WEEKDAYS[isoWeekday(today)] + " 기준"));
    sec.appendChild(head);

    var filters = el("div", "cal-filters");
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", "일정 종류 필터");
    CAL_FILTERS.forEach(function (f) {
      var on = state.calFilter === f.key;
      var btn = el("button", "cal-filter-btn" + (on ? " is-active" : ""));
      btn.type = "button";
      btn.setAttribute("data-filter", f.key);
      btn.setAttribute("aria-pressed", String(on));
      btn.appendChild(el("span", null, f.label));
      btn.addEventListener("click", function () {
        if (state.calFilter === f.key) return;
        state.calFilter = f.key;
        render();
      });
      filters.appendChild(btn);
    });
    sec.appendChild(filters);

    var list = calUpcomingList(state.calFilter);
    if (!list.length) {
      sec.appendChild(el("p", "cal-empty",
        state.calFilter === "upcoming" ? "오늘 이후로 등록된 일정이 없습니다."
          : "이 조건에 맞는 일정이 없습니다. 다른 필터를 눌러 보세요."));
      return sec;
    }
    var ul = el("ul", "cal-up-list");
    list.forEach(function (ev) {
      var li = el("li", "cal-up-row cal-up-row--" + ev.category);
      li.setAttribute("data-id", ev.id);
      var pill = el("span", "cal-up-date");
      pill.appendChild(el("span", "cal-up-md", formatDate(ev.start)));
      pill.appendChild(el("span", "cal-up-wd", CAL_WEEKDAYS[isoWeekday(ev.start)]));
      li.appendChild(pill);
      li.appendChild(calItemBody(ev));
      var diff = dayDiff(today, ev.start);
      var tag;
      if (calCovers(ev, today)) tag = "오늘";
      else if (diff === 1) tag = "내일";
      else if (diff > 1) tag = "D-" + diff;
      else tag = "진행중";
      li.appendChild(el("span", "cal-dday" + (calCovers(ev, today) ? " is-now" : ""), tag));
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    sec.appendChild(el("p", "cal-note",
      "구글 캘린더(" + ((calData() && calData().calendarId) || "everythingtokitty@gmail.com") + ")에서 " +
      ((calData() && (calData().range || {}).from) || "") + " ~ " +
      ((calData() && (calData().range || {}).to) || "") + " 직전 일정을 읽어 왔습니다. 원본을 고치면 다음 빌드에 반영됩니다."));
    return sec;
  }

  function calendarView() {
    ensureCalState();
    var today = isoToday();
    var week = weekRange(today);
    var cal = calData();
    var monthCount = countCalMonth(state.calMonth);
    var weekCount = cal.events.filter(function (ev) {
      return calEndDay(ev) >= week.from && ev.start <= week.to;
    }).length;
    var todayCount = eventsOn(today).length;

    var view = el("div", "cal-view");
    var hero = el("section", "cal-hero");
    hero.appendChild(el("p", "cal-kicker", "📅 캘린더 · 구글 캘린더 연동"));
    hero.appendChild(el("h2", "cal-hero-title", monthLabel(state.calMonth) + " 일정"));
    var stats = el("div", "cal-stats");
    stats.appendChild(calStat("이번 달", monthCount + "건"));
    stats.appendChild(calStat("이번 주", weekCount + "건"));
    stats.appendChild(calStat("오늘", todayCount + "건"));
    stats.appendChild(calStat("전체", cal.counts.events + "건"));
    hero.appendChild(stats);
    hero.appendChild(el("p", "cal-hero-note",
      "날짜를 누르면 그날 일정이 아래에 펼쳐지고, 아래 목록은 협업 마감·정산·결제일로 걸러 볼 수 있습니다."));
    view.appendChild(hero);
    view.appendChild(calMonthSection());
    view.appendChild(calDayPanel());
    view.appendChild(calUpcomingSection());
    return view;
  }

  function calStat(label, value) {
    var box = el("div", "cal-stat");
    box.appendChild(el("span", "cal-stat-label", label));
    box.appendChild(el("span", "cal-stat-value", value));
    return box;
  }

  /* ---------- ✅ 오늘 업무 (대시보드) ---------- */
  function todayStat(icon, label, value) {
    var box = el("div", "today-stat");
    box.appendChild(el("span", "today-stat-icon", icon));
    var text = el("span", "today-stat-text");
    text.appendChild(el("span", "today-stat-label", label));
    text.appendChild(el("span", "today-stat-value", value));
    box.appendChild(text);
    return box;
  }

  function todayView() {
    var today = isoToday();
    var list = calData() ? eventsOn(today) : [];
    var counts = todoCounts();
    var week = weekRange(today);
    var weekCount = 0;
    if (calData()) {
      weekCount = calData().events.filter(function (ev) {
        return calEndDay(ev) >= week.from && ev.start <= week.to;
      }).length;
    }

    var view = el("div", "today-view");

    var hero = el("section", "today-hero");
    hero.appendChild(el("p", "today-kicker",
      "✅ 오늘 업무 · " + shortDate(today) + " (" + CAL_WEEKDAYS[isoWeekday(today)] + ")"));
    hero.appendChild(el("h2", "today-title", "오늘 할 일과 일정"));
    var stats = el("div", "today-stats");
    stats.appendChild(todayStat("📅", "오늘 일정", list.length + "건"));
    stats.appendChild(todayStat("✅", "남은 업무", counts.open + " / " + counts.total));
    stats.appendChild(todayStat("🗓️", "이번 주 일정", weekCount + "건"));
    hero.appendChild(stats);
    view.appendChild(hero);

    var sched = el("section", "today-sched");
    var head = el("div", "today-sec-head");
    head.appendChild(el("h3", "today-sec-title", "오늘 일정"));
    var jump = el("button", "today-jump", "캘린더에서 이번 주 보기 →");
    jump.type = "button";
    jump.addEventListener("click", function () {
      state.view = "calendar";
      state.calDate = isoToday();
      state.calMonth = monthKeyOf(isoToday());
      render();
      scrollToResults();
    });
    head.appendChild(jump);
    sched.appendChild(head);
    if (list.length) {
      var ul = el("ul", "cal-items");
      list.forEach(function (ev) { ul.appendChild(calEventRow(ev)); });
      sched.appendChild(ul);
    } else {
      sched.appendChild(el("p", "cal-empty", "오늘은 등록된 일정이 없습니다. 캘린더에서 이번 주 일정을 확인해 보세요."));
    }
    view.appendChild(sched);

    var todos = todosSection(false);
    if (todos) view.appendChild(todos);
    return view;
  }

  /* ---------- 📰 단신·아이디어 ---------- */
  function extrasView(terms) {
    var view = el("div", "extras-view");
    var totalExtras = 0, totalIdeas = 0;
    data.briefs.forEach(function (day) {
      totalExtras += day.extras.length;
      totalIdeas += day.ideas.length;
    });

    var hero = el("section", "extras-hero");
    hero.appendChild(el("p", "extras-kicker", "📰 단신·아이디어"));
    hero.appendChild(el("h2", "extras-title", "짧게 전하는 소식과 기획 아이디어"));
    hero.appendChild(el("p", "extras-desc",
      "브리핑 카드에 다 담지 못한 단신과 '오늘 바로 쓸 수 있는 기획 아이디어'를 날짜별로 모았습니다."));
    hero.appendChild(el("p", "extras-count",
      "최근 " + data.briefs.length + "일 · 단신 " + totalExtras + "건 · 아이디어 " + totalIdeas + "개"));
    view.appendChild(hero);

    var shown = 0;
    data.briefs.forEach(function (day, idx) {
      var extras = day.extras.filter(function (extra) { return hitText(extraHay(extra), terms); });
      var ideas = day.ideas.filter(function (text) { return hitText(plain(text).toLowerCase(), terms); });
      if (!extras.length && !ideas.length) return;
      shown += 1;
      var box = el("details", "extras-day");
      box.open = terms.length > 0 || idx < 2;
      var sum = document.createElement("summary");
      sum.appendChild(el("span", "extras-day-date", formatDate(day.date) + " " + day.weekday));
      sum.appendChild(el("span", "extras-day-note", "단신 " + extras.length + " · 아이디어 " + ideas.length));
      box.appendChild(sum);
      var body = el("div", "extras-day-body");
      var extraNode = extraBlock(extras, terms);
      if (extraNode) body.appendChild(extraNode);
      var ideaNode = ideasBlock(ideas, terms);
      if (ideaNode) body.appendChild(ideaNode);
      box.appendChild(body);
      view.appendChild(box);
    });

    if (!shown) view.appendChild(emptyState(terms));
    return view;
  }

  function metaBlock(day) {
    if (!day.meta || !day.meta.length) return null;
    var details = el("details", "day-meta");
    var summary = document.createElement("summary");
    summary.textContent = "조사 범위·검증 원칙";
    details.appendChild(summary);
    var body = el("div", "day-meta-body");
    day.meta.forEach(function (m) {
      var row = el("div", "meta-row");
      row.appendChild(el("span", "meta-label", m.label));
      var value = el("div", "meta-value");
      if (m.extra) {
        var ex = el("div", "meta-extra");
        ex.textContent = m.extra;
        value.appendChild(ex);
      }
      var v = document.createElement("div");
      inline(v, m.value, []);
      value.appendChild(v);
      row.appendChild(value);
      body.appendChild(row);
    });
    details.appendChild(body);
    return details;
  }

  function daySection(day, terms) {
    var items = day.items.filter(function (item) { return matchItem(item, terms); });
    var showSupp = state.cat === "all";
    var extras = showSupp ? day.extras.filter(function (e) { return hitText(extraHay(e), terms); }) : [];
    var ideas = showSupp ? day.ideas.filter(function (t) { return hitText(plain(t).toLowerCase(), terms); }) : [];
    var caveats = showSupp ? day.caveats.filter(function (t) { return hitText(plain(t).toLowerCase(), terms); }) : [];
    if (!items.length && !extras.length && !ideas.length && !caveats.length) return null;

    var sec = el("section", "day");
    sec.id = "day-" + day.date;

    var head = el("header", "day-head");
    var date = el("h2", "day-date", formatDate(day.date));
    head.appendChild(date);
    head.appendChild(el("span", "day-week", WEEKDAYS[day.weekday] || day.weekday + "요일"));
    head.appendChild(el("span", "day-count",
      (items.length ? "이슈 " + items.length : "") +
      (items.length && extras.length ? " · " : "") +
      (extras.length ? "단신 " + extras.length : "")));
    sec.appendChild(head);

    if (!terms.length && day.headline) {
      var headline = el("div", "headline");
      headline.appendChild(el("span", "headline-label", "오늘의 한 줄"));
      var text = el("p", "headline-text");
      inline(text, day.headline, terms);
      headline.appendChild(text);
      sec.appendChild(headline);
    }

    if (!terms.length && state.cat === "all") {
      var meta = metaBlock(day);
      if (meta) sec.appendChild(meta);
    }

    if (items.length) {
      var cards = el("div", "cards");
      items.forEach(function (item) { cards.appendChild(card(item, terms)); });
      sec.appendChild(cards);
    }

    var extrasEl = extraBlock(extras, terms);
    if (extrasEl) sec.appendChild(extrasEl);

    var ideasEl = ideasBlock(ideas, terms);
    if (ideasEl) sec.appendChild(ideasEl);

    var caveatsEl = caveatsBlock(caveats, terms, Boolean(terms.length));
    if (caveatsEl) sec.appendChild(caveatsEl);

    return sec;
  }

  /* ---------- ✅ 오늘의 핵심 업무 TOP 5 ---------- */
  function todoItems() {
    return (data && data.todos && data.todos.items) ? data.todos.items : [];
  }

  function loadTodoState() {
    todoState = {};
    try {
      var raw = localStorage.getItem(TODOS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) todoState = parsed;
      }
    } catch (e) { todoState = {}; }
  }

  function saveTodoState() {
    try { localStorage.setItem(TODOS_KEY, JSON.stringify(todoState)); } catch (e) { /* 저장 불가(사생활 보호 모드 등) */ }
  }

  function todoDay() {
    if (!todoState[todoDate] || typeof todoState[todoDate] !== "object") {
      todoState[todoDate] = { done: [], custom: [] };
    }
    var day = todoState[todoDate];
    if (!Array.isArray(day.done)) day.done = [];
    if (!Array.isArray(day.custom)) day.custom = [];
    return day;
  }

  function todoRows() {
    var rows = [];
    todoItems().forEach(function (item) {
      rows.push({ id: item.id, badge: item.badge, tone: item.tone, title: item.title,
        detail: item.detail, custom: false });
    });
    todoDay().custom.forEach(function (item) {
      rows.push({ id: item.id, badge: item.badge || "직접 추가", tone: "custom", title: item.title,
        detail: item.detail || "", custom: true });
    });
    return rows;
  }

  function todoCounts() {
    var rows = todoRows();
    var ids = Object.create(null);
    rows.forEach(function (row) { ids[row.id] = true; });
    var done = todoDay().done.filter(function (id) { return ids[id]; }).length;
    return { total: rows.length, done: done, open: rows.length - done };
  }

  function refreshTodoTab() {
    if (todoTabCount) todoTabCount.textContent = String(todoCounts().open);
  }

  function updateTodoProgress() {
    var c = todoCounts();
    var complete = c.total > 0 && c.done === c.total;
    var pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
    if (todoUi.progressText) {
      todoUi.progressText.textContent = c.done + " / " + c.total + " 완료" + (complete ? " 🎉" : "");
      todoUi.progressText.classList.toggle("is-complete", complete);
    }
    if (todoUi.fill) todoUi.fill.setAttribute("style", "width:" + pct + "%");
    if (todoUi.track) {
      todoUi.track.setAttribute("aria-valuenow", String(c.done));
      todoUi.track.setAttribute("aria-valuemax", String(c.total));
    }
    if (todoUi.section) todoUi.section.classList.toggle("is-complete", complete);
    refreshTodoTab();
  }

  function fillTodoList() {
    if (!todoUi.list) return;
    var day = todoDay();
    todoUi.list.textContent = "";
    todoRows().forEach(function (row) {
      var done = day.done.indexOf(row.id) >= 0;
      var li = el("li", "todo-item" + (done ? " is-done" : "") + (row.custom ? " todo-item--custom" : ""));
      li.setAttribute("data-id", row.id);

      var label = el("label", "todo-check");
      var box = document.createElement("input");
      box.type = "checkbox";
      box.className = "todo-box";
      box.checked = done;
      box.setAttribute("aria-label", row.title + " 완료");
      box.addEventListener("change", function () { toggleTodo(row.id, box.checked); });
      label.appendChild(box);
      label.appendChild(el("span", "todo-tick", "✓"));
      li.appendChild(label);

      var body = el("div", "todo-body");
      body.appendChild(el("span", "todo-badge tone-" + (row.tone || "etc"), row.badge));
      body.appendChild(el("p", "todo-title", row.title));
      if (row.detail) body.appendChild(el("p", "todo-detail", row.detail));
      li.appendChild(body);

      if (row.custom) {
        var del = el("button", "todo-del", "✕");
        del.type = "button";
        del.setAttribute("aria-label", row.title + " 삭제");
        del.addEventListener("click", function () { removeCustomTodo(row.id); });
        li.appendChild(del);
      }
      todoUi.list.appendChild(li);
    });
    updateTodoProgress();
  }

  function toggleTodo(id, done) {
    var day = todoDay();
    var at = day.done.indexOf(id);
    if (done && at < 0) day.done.push(id);
    if (!done && at >= 0) day.done.splice(at, 1);
    saveTodoState();
    var li = todoUi.list ? todoUi.list.querySelector('[data-id="' + id + '"]') : null;
    if (li) li.classList.toggle("is-done", Boolean(done));
    updateTodoProgress();
  }

  function addCustomTodo(text) {
    var value = String(text || "").trim();
    if (!value) return false;
    todoDay().custom.push({
      id: "c-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
      badge: "직접 추가",
      title: value.slice(0, 120),
      detail: ""
    });
    saveTodoState();
    fillTodoList();
    return true;
  }

  function removeCustomTodo(id) {
    var day = todoDay();
    day.custom = day.custom.filter(function (item) { return item.id !== id; });
    day.done = day.done.filter(function (done) { return done !== id; });
    saveTodoState();
    fillTodoList();
  }

  function todosSection(full) {
    if (!todoItems().length) return null;
    var todo = data.todos;
    var section = el("section", "todos" + (full ? " todos--full" : " todos--today"));
    section.id = "todos-panel";
    section.setAttribute("aria-labelledby", "todos-title");

    var head = el("div", "todos-head");
    head.appendChild(el("p", "todos-kicker", "✅ 은빈 님 오늘의 핵심 업무"));
    var title = el("h2", "todos-title", "오늘의 핵심 업무 TOP 5");
    title.id = "todos-title";
    head.appendChild(title);
    head.appendChild(el("p", "todos-meta",
      "제안 " + formatDate(todo.date) + (todo.weekday ? " (" + todo.weekday + ")" : "") +
      (todo.note ? " · " + todo.note : " · 긴급한 순서")));
    section.appendChild(head);

    var progress = el("div", "todo-progress");
    var progressText = el("span", "todo-progress-text", "0 / 0 완료");
    progressText.setAttribute("role", "status");
    progressText.setAttribute("aria-live", "polite");
    progress.appendChild(progressText);
    var track = el("div", "todo-bar");
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", "오늘 업무 진행률");
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "0");
    track.setAttribute("aria-valuenow", "0");
    var fill = el("span", "todo-bar-fill");
    fill.setAttribute("style", "width:0%");
    track.appendChild(fill);
    progress.appendChild(track);
    section.appendChild(progress);

    var list = el("ul", "todo-list");
    section.appendChild(list);

    var form = el("form", "todo-add");
    var input = document.createElement("input");
    input.type = "text";
    input.className = "todo-add-input";
    input.maxLength = 120;
    input.setAttribute("placeholder", "+ 직접 할 일 추가 — 예: 올리브영 리뷰 3건");
    input.setAttribute("aria-label", "직접 추가할 오늘의 할 일");
    form.appendChild(input);
    var addBtn = el("button", "todo-add-btn", "추가");
    addBtn.type = "submit";
    form.appendChild(addBtn);
    form.addEventListener("submit", function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (addCustomTodo(input.value)) input.value = "";
      input.focus();
    });
    section.appendChild(form);
    section.appendChild(el("p", "todo-note",
      "체크와 직접 추가한 항목은 이 기기 브라우저에 날짜별로 저장됩니다. 5건은 매일 아침 브리핑과 함께 새로 제안됩니다."));

    if (full) {
      var foot = el("div", "todos-foot");
      var back = el("button", null, "모닝 브리핑 보기 →");
      back.type = "button";
      back.addEventListener("click", function () {
        state.view = "briefs";
        render();
        scrollToResults();
      });
      foot.appendChild(back);
      section.appendChild(foot);
    }

    todoUi.section = section;
    todoUi.list = list;
    todoUi.progressText = progressText;
    todoUi.fill = fill;
    todoUi.track = track;
    fillTodoList();
    return section;
  }

  /* ---------- 💰 월별 수입·정산 ---------- */
  var INCOME_STATUS = ["paid", "confirmed", "scheduled", "overdue"];
  var INCOME_STATUS_LABEL = {
    paid: "입금 완료", confirmed: "확정·지급중",
    scheduled: "예정·대기", overdue: "미수·지연"
  };
  // 월급(salary)과 월급 외 수익(side)을 따로 기록·집계한다.
  var INCOME_CATEGORY = ["salary", "side"];
  var INCOME_CATEGORY_LABEL = { salary: "월급", side: "월급 외" };
  var INCOME_CATEGORY_EMOJI = { salary: "💼", side: "✨" };
  var INCOME_FILTERS = [
    { key: "all", label: "전체" },
    { key: "salary", label: "💼 월급" },
    { key: "side", label: "✨ 월급 외" }
  ];
  var WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
  var incomeStore = null;
  var incomeUi = {
    main: null, sub: null, alert: null, pending: null,
    splitSalary: null, splitSalaryCount: null, splitSide: null, splitSideCount: null,
    splitBarSalary: null, splitBarSide: null,
    tiles: {}, bars: {}, barValues: {}, barSalary: {}, barSide: {}, timeline: null
  };

  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  function won(n) {
    n = Math.round(Number(n) || 0);
    var neg = n < 0;
    var s = String(Math.abs(n));
    var out = "";
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += ",";
      out += s.charAt(i);
    }
    return (neg ? "-" : "") + out;
  }

  function parseAmount(value) {
    var n = parseInt(String(value == null ? "" : value).replace(/[^0-9]/g, ""), 10);
    return isNaN(n) ? 0 : n;
  }

  function parseDay(value) {
    var n = parseInt(String(value == null ? "" : value).replace(/[^0-9]/g, ""), 10);
    return isNaN(n) || n < 1 || n > 31 ? null : n;
  }

  function dateInfo(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    var wd = new Date(y, mo - 1, d).getDay();
    return { y: y, m: mo, d: d, slash: pad2(mo) + "/" + pad2(d), week: WEEKDAY_KO[wd] };
  }

  function incomeData() {
    return (data && data.income && data.income.months && data.income.months.length) ? data.income : null;
  }

  function incomeKind(value, fallback) {
    return INCOME_CATEGORY.indexOf(value) >= 0 ? value : (fallback || "side");
  }

  function incomeFilter() {
    return incomeStore && INCOME_CATEGORY.indexOf(incomeStore.kind) >= 0 ? incomeStore.kind : "all";
  }

  function incomeMonths() { var inc = incomeData(); return inc ? inc.months : []; }

  function monthMeta(month) {
    var list = incomeMonths();
    for (var i = 0; i < list.length; i++) if (list[i].month === month) return list[i];
    return null;
  }

  function thisMonthKey() {
    var now = new Date();
    return now.getFullYear() + "-" + pad2(now.getMonth() + 1);
  }

  function defaultIncomeMonth() {
    var list = incomeMonths();
    if (!list.length) return "";
    var key = thisMonthKey();
    for (var i = 0; i < list.length; i++) if (list[i].month === key) return key;
    return list[list.length - 1].month;
  }

  function ensureIncomeMonth() {
    var list = incomeMonths();
    if (!list.length) { state.month = ""; return; }
    for (var i = 0; i < list.length; i++) if (list[i].month === state.month) return;
    state.month = defaultIncomeMonth();
  }

  function defaultIncomeStore() {
    return { fixedCustom: [], fixedOverrides: {}, itemOverrides: {}, custom: {}, month: null, kind: "all" };
  }

  function loadIncomeStore() {
    incomeStore = defaultIncomeStore();
    try {
      var raw = localStorage.getItem(INCOME_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      if (Array.isArray(parsed.fixedCustom)) {
        incomeStore.fixedCustom = parsed.fixedCustom.filter(function (f) {
          return f && typeof f === "object" && typeof f.id === "string" && String(f.source || "").trim();
        }).map(function (f) {
          return {
            id: f.id,
            source: String(f.source).slice(0, 40),
            amount: typeof f.amount === "number" && f.amount >= 0 ? f.amount : 0,
            day: typeof f.day === "number" && f.day >= 1 && f.day <= 31 ? f.day : null,
            status: INCOME_STATUS.indexOf(f.status) >= 0 ? f.status : "scheduled",
            category: incomeKind(f.category)
          };
        });
      }
      if (parsed.fixedOverrides && typeof parsed.fixedOverrides === "object" && !Array.isArray(parsed.fixedOverrides)) {
        incomeStore.fixedOverrides = parsed.fixedOverrides;
      }
      if (parsed.itemOverrides && typeof parsed.itemOverrides === "object" && !Array.isArray(parsed.itemOverrides)) {
        incomeStore.itemOverrides = parsed.itemOverrides;
      }
      if (parsed.custom && typeof parsed.custom === "object" && !Array.isArray(parsed.custom)) {
        incomeStore.custom = parsed.custom;
      }
      if (typeof parsed.month === "string") incomeStore.month = parsed.month;
      if (parsed.kind === "all" || INCOME_CATEGORY.indexOf(parsed.kind) >= 0) incomeStore.kind = parsed.kind;
    } catch (e) { incomeStore = defaultIncomeStore(); }
  }

  function saveIncomeStore() {
    try { localStorage.setItem(INCOME_KEY, JSON.stringify(incomeStore)); } catch (e) { /* 저장 불가(사생활 보호 모드 등) */ }
  }

  function fixedSlots() {
    var inc = incomeData();
    var out = [];
    (inc ? inc.fixed : []).forEach(function (f) {
      var o = incomeStore.fixedOverrides[f.id] || {};
      out.push({
        id: f.id, key: "fixed:" + f.id, custom: false,
        source: typeof o.source === "string" && o.source ? o.source : f.source,
        amount: typeof o.amount === "number" && o.amount >= 0 ? o.amount : f.amount,
        day: typeof o.day === "number" ? o.day : f.day,
        status: INCOME_STATUS.indexOf(o.status) >= 0 ? o.status : f.status,
        category: incomeKind(o.category, incomeKind(f.category)),
        note: f.note || ""
      });
    });
    incomeStore.fixedCustom.forEach(function (f) {
      out.push({
        id: f.id, key: "fixed:" + f.id, custom: true,
        source: f.source, amount: f.amount, day: f.day, status: f.status,
        category: incomeKind(f.category), note: ""
      });
    });
    return out;
  }

  function incomeRows(month) {
    var meta = monthMeta(month);
    var rows = [];
    var ord = 0;
    if (meta) {
      meta.items.forEach(function (it) {
        var o = incomeStore.itemOverrides[month + ":" + it.id] || {};
        var amount = typeof o.amount === "number" && o.amount >= 0 ? o.amount : it.amount;
        rows.push({
          ord: ord++, key: month + ":" + it.id, id: it.id,
          fixed: false, custom: false,
          source: it.source, detail: it.detail || "",
          category: incomeKind(o.category, incomeKind(it.category)),
          amount: amount, gross: it.gross,
          amountTbd: Boolean(it.amountTbd) && !amount,
          status: INCOME_STATUS.indexOf(o.status) >= 0 ? o.status : it.status,
          date: o.date !== undefined ? o.date : it.date,
          dateNote: it.dateNote || "",
          note: it.note || ""
        });
      });
    }
    (incomeStore.custom[month] || []).forEach(function (it) {
      rows.push({
        ord: ord++, key: month + ":" + it.id, id: it.id,
        fixed: false, custom: true,
        source: String(it.source || "직접 추가"), detail: it.detail || "",
        category: incomeKind(it.category),
        amount: typeof it.amount === "number" && it.amount >= 0 ? it.amount : 0, gross: null,
        amountTbd: false,
        status: INCOME_STATUS.indexOf(it.status) >= 0 ? it.status : "scheduled",
        date: it.date || null, dateNote: "", note: it.note || ""
      });
    });
    var parts = /^(\d{4})-(\d{2})$/.exec(month || "");
    var y = parts ? parseInt(parts[1], 10) : 0;
    var mo = parts ? parseInt(parts[2], 10) : 0;
    var dim = parts ? new Date(y, mo, 0).getDate() : 30;
    fixedSlots().forEach(function (f) {
      if (!(f.amount > 0)) return;
      var date = null;
      var dateNote = "급여일 미입력";
      if (f.day) {
        date = month + "-" + pad2(Math.min(f.day, dim));
        dateNote = "매월 " + f.day + "일";
      }
      rows.push({
        ord: ord++, key: f.key, id: f.id,
        fixed: true, custom: f.custom,
        source: f.source, detail: "",
        category: f.category,
        amount: f.amount, gross: null, amountTbd: false,
        status: f.status, date: date, dateNote: dateNote, note: f.note || ""
      });
    });
    rows.sort(function (a, b) {
      if (!a.date && !b.date) return a.ord - b.ord;
      if (!a.date) return 1;
      if (!b.date) return -1;
      if (a.date === b.date) return a.ord - b.ord;
      return a.date < b.date ? -1 : 1;
    });
    return rows;
  }

  function incomeTotals(rows) {
    var t = {
      paid: 0, confirmed: 0, scheduled: 0, overdue: 0, expected: 0, fixed: 0, count: rows.length,
      salary: 0, side: 0, salaryCount: 0, sideCount: 0, salaryPaid: 0, sidePaid: 0, pending: 0
    };
    rows.forEach(function (r) {
      if (INCOME_STATUS.indexOf(r.status) >= 0) t[r.status] += r.amount;
      if (r.fixed) t.fixed += r.amount;
      if (r.category === "salary") {
        t.salaryCount += 1;
        if (r.status !== "overdue") t.salary += r.amount;
        if (r.status === "paid") t.salaryPaid += r.amount;
      } else {
        t.sideCount += 1;
        if (r.status !== "overdue") t.side += r.amount;
        if (r.status === "paid") t.sidePaid += r.amount;
      }
      if (r.amountTbd) t.pending += 1;
    });
    t.expected = t.paid + t.confirmed + t.scheduled;
    return t;
  }

  function incomeBadge(status) {
    return el("span", "income-badge income-badge--" + status,
      INCOME_STATUS_LABEL[status] || status);
  }

  function barHeight(value, max) {
    if (!(max > 0) || !(value > 0)) return 6;
    return Math.max(6, Math.round((value / max) * 86));
  }

  function selectIncomeMonth(month) {
    if (state.month === month) return;
    state.month = month;
    incomeStore.month = month;
    saveIncomeStore();
    render();
    scrollToResults();
  }

  function incomeField(labelText, control, extraClass) {
    var wrap = el("label", "income-field" + (extraClass ? " " + extraClass : ""));
    wrap.appendChild(el("span", "income-field-label", labelText));
    wrap.appendChild(control);
    return wrap;
  }

  function incomeStatusSelect(current, cls) {
    var sel = document.createElement("select");
    sel.className = cls;
    INCOME_STATUS.forEach(function (s) {
      var opt = document.createElement("option");
      opt.value = s;
      opt.textContent = INCOME_STATUS_LABEL[s];
      if (s === current) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.value = INCOME_STATUS.indexOf(current) >= 0 ? current : "scheduled";
    return sel;
  }

  function incomeCategorySelect(current, cls) {
    var sel = document.createElement("select");
    sel.className = cls;
    INCOME_CATEGORY.forEach(function (c) {
      var opt = document.createElement("option");
      opt.value = c;
      opt.textContent = INCOME_CATEGORY_EMOJI[c] + " " + INCOME_CATEGORY_LABEL[c];
      if (c === current) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.value = incomeKind(current);
    return sel;
  }

  function setIncomeStatus(row, status) {
    if (INCOME_STATUS.indexOf(status) < 0) return;
    if (row.fixed) {
      var slot = null;
      fixedSlots().forEach(function (f) { if (f.id === row.id) slot = f; });
      if (!slot) return;
      writeFixed(slot, { status: status });
      return;
    }
    if (row.custom) {
      (incomeStore.custom[state.month] || []).forEach(function (it) {
        if (it.id === row.id) it.status = status;
      });
    } else {
      var key = state.month + ":" + row.id;
      var ov = incomeStore.itemOverrides[key] || {};
      ov.status = status;
      incomeStore.itemOverrides[key] = ov;
    }
    saveIncomeStore();
    render();
  }

  function writeFixed(slot, patch, summaryOnly) {
    if (slot.custom) {
      incomeStore.fixedCustom.forEach(function (f) {
        if (f.id !== slot.id) return;
        if (patch.source !== undefined) {
          var src = String(patch.source || "").trim().slice(0, 40);
          if (src) f.source = src;
        }
        if (patch.amount !== undefined) f.amount = patch.amount;
        if (patch.day !== undefined) f.day = patch.day;
        if (patch.status !== undefined) f.status = patch.status;
        if (patch.category !== undefined) f.category = incomeKind(patch.category);
      });
    } else {
      var o = incomeStore.fixedOverrides[slot.id] || {};
      if (patch.source !== undefined) {
        var src2 = String(patch.source || "").trim().slice(0, 40);
        if (src2) o.source = src2;
      }
      if (patch.amount !== undefined) o.amount = patch.amount;
      if (patch.day !== undefined) o.day = patch.day;
      if (patch.status !== undefined) o.status = patch.status;
      if (patch.category !== undefined) o.category = incomeKind(patch.category);
      incomeStore.fixedOverrides[slot.id] = o;
    }
    saveIncomeStore();
    // 입력 중인 칸의 포커스를 잃지 않도록 전체를 다시 그리지 않고 합계·타임라인만 갱신한다
    refreshIncomeSummary();
    if (!summaryOnly) refreshIncomeTimeline();
  }

  function applyIncomeEdit(row, amountValue, dateValue, statusValue, categoryValue) {
    var amount = parseAmount(amountValue);
    var date = String(dateValue || "").trim();
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) date = "";
    var status = INCOME_STATUS.indexOf(statusValue) >= 0 ? statusValue : row.status;
    var category = incomeKind(categoryValue, row.category);
    if (row.fixed) {
      var slot = null;
      fixedSlots().forEach(function (f) { if (f.id === row.id) slot = f; });
      if (slot) writeFixed(slot, { amount: amount, status: status, category: category,
        day: date ? parseDay(date.slice(8, 10)) : slot.day });
      return;
    }
    if (row.custom) {
      (incomeStore.custom[state.month] || []).forEach(function (it) {
        if (it.id !== row.id) return;
        it.amount = amount;
        it.date = date || null;
        it.status = status;
        it.category = category;
      });
    } else {
      var key = state.month + ":" + row.id;
      incomeStore.itemOverrides[key] = { amount: amount, date: date || null, status: status, category: category };
    }
    saveIncomeStore();
    render();
  }

  function removeIncomeRow(row) {
    if (!row.custom) return;
    var list = incomeStore.custom[state.month] || [];
    incomeStore.custom[state.month] = list.filter(function (it) { return it.id !== row.id; });
    saveIncomeStore();
    render();
  }

  function closeIncomeEditor(box) {
    if (box && box.parentNode && box.parentNode.removeChild) box.parentNode.removeChild(box);
  }

  function openIncomeEditor(li, row) {
    if (li.querySelector(".income-editor")) return;
    var box = el("div", "income-editor");
    var form = el("form", "income-editor-form");

    var amount = document.createElement("input");
    amount.type = "number";
    amount.className = "income-editor-amount";
    amount.min = "0";
    amount.step = "1";
    amount.inputMode = "numeric";
    amount.value = String(row.amount || 0);
    amount.setAttribute("aria-label", "금액(원)");

    var date = document.createElement("input");
    date.type = "date";
    date.className = "income-editor-date";
    date.value = row.date || "";
    date.setAttribute("aria-label", "입금일");

    var status = incomeStatusSelect(row.status, "income-editor-status");
    status.setAttribute("aria-label", "상태");

    var kind = incomeCategorySelect(row.category, "income-editor-kind");
    kind.setAttribute("aria-label", "구분(월급/월급 외)");

    form.appendChild(incomeField("금액(원)", amount, "income-field--amount"));
    form.appendChild(incomeField("입금일", date, "income-field--date"));
    form.appendChild(incomeField("구분", kind, "income-field--kind"));
    form.appendChild(incomeField("상태", status, "income-field--status"));

    var acts = el("div", "income-editor-acts");
    var save = el("button", "income-editor-save", "저장");
    save.type = "submit";
    var cancel = el("button", "income-editor-cancel", "취소");
    cancel.type = "button";
    cancel.addEventListener("click", function () { closeIncomeEditor(box); });
    acts.appendChild(save);
    acts.appendChild(cancel);
    if (row.custom && !row.fixed) {
      var del = el("button", "income-editor-del", "삭제");
      del.type = "button";
      del.setAttribute("aria-label", row.source + " 삭제");
      del.addEventListener("click", function () { removeIncomeRow(row); });
      acts.appendChild(del);
    }
    form.appendChild(acts);
    form.addEventListener("submit", function (e) {
      if (e && e.preventDefault) e.preventDefault();
      applyIncomeEdit(row, amount.value, date.value, status.value, kind.value);
    });
    box.appendChild(form);
    li.appendChild(box);
    if (amount.focus) amount.focus();
  }

  function incomeRowItem(row) {
    var li = el("li", "income-row income-row--" + row.status +
      (row.fixed ? " income-row--fixed" : "") + (row.custom ? " income-row--custom" : ""));
    li.setAttribute("data-key", row.key);

    var di = row.date ? dateInfo(row.date) : null;
    var dateBox = el("div", "income-date" + (di ? "" : " is-tbd"));
    dateBox.appendChild(el("span", "income-date-md", di ? di.slash : "날짜"));
    dateBox.appendChild(el("span", "income-date-week", di ? di.week : "미정"));
    li.appendChild(dateBox);

    var body = el("div", "income-body");
    var head = el("div", "income-head");
    head.appendChild(el("span", "income-kind income-kind--" + row.category,
      INCOME_CATEGORY_EMOJI[row.category] + " " + INCOME_CATEGORY_LABEL[row.category]));
    head.appendChild(el("span", "income-source", row.source));
    if (row.fixed) head.appendChild(el("span", "income-tag", "고정"));
    if (row.custom) head.appendChild(el("span", "income-tag", "직접 추가"));
    head.appendChild(incomeBadge(row.status));
    body.appendChild(head);

    var subParts = [];
    if (row.detail) subParts.push(row.detail);
    if (row.gross && String(row.detail || "").replace(/,/g, "").indexOf(String(row.gross)) < 0) {
      subParts.push("세전 " + won(row.gross) + "원");
    }
    if (row.dateNote) subParts.push(row.dateNote);
    if (subParts.length) body.appendChild(el("p", "income-sub", subParts.join(" · ")));
    if (row.note) body.appendChild(el("p", "income-note", row.note));

    var acts = el("div", "income-acts");
    if (row.status !== "paid") {
      var check = el("button", "income-check", "입금 확인 ✓");
      check.type = "button";
      check.setAttribute("aria-label", row.source + " 입금 완료로 표시");
      check.addEventListener("click", function () { setIncomeStatus(row, "paid"); });
      acts.appendChild(check);
    }
    var edit = el("button", "income-edit", "✎ 금액·입금일 수정");
    edit.type = "button";
    edit.setAttribute("aria-label", row.source + " 금액·입금일 수정");
    edit.addEventListener("click", function () { openIncomeEditor(li, row); });
    acts.appendChild(edit);
    body.appendChild(acts);
    li.appendChild(body);

    var amountBox = el("div", "income-amount");
    if (row.amountTbd) {
      amountBox.appendChild(el("span", "income-amount-tbd", "금액 미정"));
    } else {
      amountBox.appendChild(el("span", "income-amount-value", won(row.amount)));
      amountBox.appendChild(el("span", "income-amount-unit", "원"));
    }
    li.appendChild(amountBox);
    return li;
  }

  function incomeFixedSection(month) {
    var sec = el("section", "income-fixed");
    var head = el("div", "income-sec-head");
    head.appendChild(el("h3", "income-sec-title", "고정 수입 (매월 반복)"));
    head.appendChild(el("span", "income-sec-note", "합계에 자동 반영"));
    sec.appendChild(head);
    sec.appendChild(el("p", "income-fixed-desc",
      "매달 반복되는 월급 외 고정 수입(정산·알바 등)을 금액·입금일·구분과 함께 적어 두면 모든 달 합계와 타임라인에 함께 잡힙니다. 월급은 장부의 급여 항목으로 들어가 있습니다. 입력값은 이 브라우저에만 저장됩니다."));

    var list = el("ul", "income-fixed-list");
    fixedSlots().forEach(function (slot) {
      var li = el("li", "income-fixed-row" + (slot.custom ? " is-custom" : ""));
      li.setAttribute("data-key", slot.key);

      var src = document.createElement("input");
      src.type = "text";
      src.className = "income-fixed-source";
      src.maxLength = 40;
      src.value = slot.source;
      src.setAttribute("aria-label", "고정 수입 이름");
      src.addEventListener("change", function () { writeFixed(slot, { source: src.value }); });
      li.appendChild(src);

      var fields = el("div", "income-fixed-fields");
      var amount = document.createElement("input");
      amount.type = "number";
      amount.className = "income-fixed-amount";
      amount.min = "0";
      amount.step = "1";
      amount.inputMode = "numeric";
      amount.value = String(slot.amount || 0);
      amount.setAttribute("aria-label", "고정 수입 금액(원)");
      amount.addEventListener("input", function () { writeFixed(slot, { amount: parseAmount(amount.value) }, true); });
      amount.addEventListener("change", function () { writeFixed(slot, { amount: parseAmount(amount.value) }); });
      fields.appendChild(incomeField("금액(원)", amount, "income-field--amount"));

      var day = document.createElement("input");
      day.type = "number";
      day.className = "income-fixed-day";
      day.min = "1";
      day.max = "31";
      day.step = "1";
      day.inputMode = "numeric";
      day.value = slot.day ? String(slot.day) : "";
      day.setAttribute("placeholder", "예: 25");
      day.setAttribute("aria-label", "급여일(일)");
      day.addEventListener("change", function () { writeFixed(slot, { day: parseDay(day.value) }); });
      fields.appendChild(incomeField("급여일", day, "income-field--day"));

      var kd = incomeCategorySelect(slot.category, "income-fixed-kind");
      kd.setAttribute("aria-label", "고정 수입 구분");
      kd.addEventListener("change", function () { writeFixed(slot, { category: kd.value }); });
      fields.appendChild(incomeField("구분", kd, "income-field--kind"));

      var st = incomeStatusSelect(slot.status, "income-fixed-status");
      st.setAttribute("aria-label", "고정 수입 상태");
      st.addEventListener("change", function () { writeFixed(slot, { status: st.value }); });
      fields.appendChild(incomeField("상태", st, "income-field--status"));

      if (slot.custom) {
        var del = el("button", "income-fixed-del", "✕");
        del.type = "button";
        del.setAttribute("aria-label", slot.source + " 고정 수입 삭제");
        del.addEventListener("click", function () {
          incomeStore.fixedCustom = incomeStore.fixedCustom.filter(function (f) { return f.id !== slot.id; });
          saveIncomeStore();
          render();
        });
        fields.appendChild(del);
      }
      li.appendChild(fields);
      list.appendChild(li);
    });
    sec.appendChild(list);

    var addBtn = el("button", "income-fixed-add", "＋ 고정 수입 슬롯 추가");
    addBtn.type = "button";
    addBtn.addEventListener("click", function () {
      incomeStore.fixedCustom.push({
        id: "f-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        source: "새 고정 수입",
        amount: 0,
        day: null,
        status: "scheduled",
        category: "side"
      });
      saveIncomeStore();
      render();
    });
    sec.appendChild(addBtn);
    return sec;
  }

  function incomeAddSection(month) {
    var sec = el("section", "income-add-wrap");
    var head = el("div", "income-sec-head");
    head.appendChild(el("h3", "income-sec-title", "이 달 수입 직접 추가"));
    head.appendChild(el("span", "income-sec-note", month));
    sec.appendChild(head);
    sec.appendChild(el("p", "income-add-desc",
      "장부에 없는 수입(알바비·추가 정산 등)을 입금일과 함께 적으면 타임라인과 합계에 바로 들어갑니다."));

    var form = el("form", "income-add");
    var name = document.createElement("input");
    name.type = "text";
    name.className = "income-add-name";
    name.maxLength = 40;
    name.setAttribute("placeholder", "이름 — 예: 아디다스 알바비");
    name.setAttribute("aria-label", "추가할 수입 이름");
    form.appendChild(name);

    var amount = document.createElement("input");
    amount.type = "number";
    amount.className = "income-add-amount";
    amount.min = "0";
    amount.step = "1";
    amount.inputMode = "numeric";
    amount.setAttribute("placeholder", "금액(원)");
    amount.setAttribute("aria-label", "추가할 수입 금액(원)");
    form.appendChild(amount);

    var date = document.createElement("input");
    date.type = "date";
    date.className = "income-add-date";
    date.value = "";
    date.setAttribute("aria-label", "추가할 수입 입금일");
    form.appendChild(date);

    var status = incomeStatusSelect("scheduled", "income-add-status");
    status.setAttribute("aria-label", "추가할 수입 상태");

    var kind = incomeCategorySelect(incomeFilter() === "all" ? "side" : incomeFilter(), "income-add-kind");
    kind.setAttribute("aria-label", "추가할 수입 구분(월급/월급 외)");

    form.appendChild(kind);
    form.appendChild(status);

    var btn = el("button", "income-add-btn", "추가");
    btn.type = "submit";
    form.appendChild(btn);

    form.addEventListener("submit", function (e) {
      if (e && e.preventDefault) e.preventDefault();
      var source = String(name.value || "").trim();
      if (!source) { if (name.focus) name.focus(); return; }
      var d = String(date.value || "").trim();
      if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) d = "";
      if (!incomeStore.custom[month]) incomeStore.custom[month] = [];
      incomeStore.custom[month].push({
        id: "c-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        source: source.slice(0, 40),
        amount: parseAmount(amount.value),
        date: d || null,
        category: incomeKind(kind.value),
        status: INCOME_STATUS.indexOf(status.value) >= 0 ? status.value : "scheduled"
      });
      saveIncomeStore();
      render();
    });
    sec.appendChild(form);
    return sec;
  }

  function incomeSplitWidth(value, total) {
    if (!(total > 0) || !(value > 0)) return 0;
    return Math.max(0, Math.min(100, Math.round((value / total) * 100)));
  }

  function incomeMainSub(t) {
    var text = "입금 완료 " + won(t.paid) + "원";
    if (t.fixed > 0) text += " · 고정 수입 " + won(t.fixed) + "원 포함";
    return text;
  }

  function paintIncomeSplit(t) {
    if (incomeUi.splitSalary) incomeUi.splitSalary.textContent = won(t.salary) + "원";
    if (incomeUi.splitSalaryCount) incomeUi.splitSalaryCount.textContent = t.salaryCount + "건";
    if (incomeUi.splitSide) incomeUi.splitSide.textContent = won(t.side) + "원";
    if (incomeUi.splitSideCount) incomeUi.splitSideCount.textContent = t.sideCount + "건";
    if (incomeUi.splitBarSalary) {
      incomeUi.splitBarSalary.setAttribute("style", "width:" + incomeSplitWidth(t.salary, t.expected) + "%");
    }
    if (incomeUi.splitBarSide) {
      incomeUi.splitBarSide.setAttribute("style", "width:" + incomeSplitWidth(t.side, t.expected) + "%");
    }
  }

  function paintIncomeBars() {
    if (!incomeUi || !incomeUi.bars) return;
    var list = incomeMonths();
    var totals = [];
    var maxValue = 1;
    list.forEach(function (m) {
      var t = incomeTotals(incomeRows(m.month));
      totals.push(t);
      if (t.expected > maxValue) maxValue = t.expected;
    });
    list.forEach(function (m, idx) {
      var t = totals[idx];
      var h = barHeight(t.expected, maxValue);
      if (incomeUi.bars[m.month]) incomeUi.bars[m.month].setAttribute("style", "height:" + h + "px");
      if (incomeUi.barValues[m.month]) incomeUi.barValues[m.month].textContent = won(t.expected);
      var salH = 0;
      var sideH = 0;
      if (t.expected > 0) {
        salH = Math.round(h * t.salary / t.expected);
        sideH = h - salH;
        if (t.side > 0 && sideH < 3) { sideH = 3; salH = Math.max(0, h - 3); }
        if (t.salary > 0 && salH < 3) { salH = 3; sideH = Math.max(0, h - 3); }
      }
      if (incomeUi.barSalary[m.month]) incomeUi.barSalary[m.month].setAttribute("style", "height:" + salH + "px");
      if (incomeUi.barSide[m.month]) incomeUi.barSide[m.month].setAttribute("style", "height:" + sideH + "px");
    });
  }

  function refreshIncomeSummary() {
    if (!incomeUi || !incomeUi.main) return;
    var rows = incomeRows(state.month);
    var t = incomeTotals(rows);
    incomeUi.main.textContent = won(t.expected) + "원";
    if (incomeUi.sub) incomeUi.sub.textContent = incomeMainSub(t);
    paintIncomeSplit(t);
    INCOME_STATUS.forEach(function (s) {
      if (incomeUi.tiles[s]) incomeUi.tiles[s].textContent = won(t[s]) + "원";
    });
    if (incomeUi.alert) {
      incomeUi.alert.textContent = t.overdue ? "⚠️ 미수·지연 " + won(t.overdue) + "원은 합계에서 빠져 있습니다" : "";
      incomeUi.alert.hidden = !t.overdue;
    }
    if (incomeUi.pending) {
      incomeUi.pending.textContent = t.pending ? "⏳ 금액 미정 " + t.pending + "건은 합계에서 빠져 있습니다" : "";
      incomeUi.pending.hidden = !t.pending;
    }
    paintIncomeBars();
    if (incomeTabCount) incomeTabCount.textContent = String(t.count);
  }

  function refreshIncomeTimeline() {
    if (!incomeUi || !incomeUi.timeline) return;
    // 제목줄·필터는 그대로 두고 목록만 다시 그린다(고정 수입 입력칸의 포커스를 지키기 위해)
    incomeUi.timeline.textContent = "";
    fillIncomeTimeline(incomeUi.timeline, state.month);
  }

  function incomeGroup(kind, rows) {
    var group = el("div", "income-group income-group--" + kind);
    var head = el("div", "income-group-head");
    head.appendChild(el("h4", "income-group-title",
      INCOME_CATEGORY_EMOJI[kind] + " " + INCOME_CATEGORY_LABEL[kind]));
    var sum = 0;
    var paidSum = 0;
    var pending = 0;
    rows.forEach(function (r) {
      if (r.status !== "overdue") sum += r.amount;
      if (r.status === "paid") paidSum += r.amount;
      if (r.amountTbd) pending += 1;
    });
    var note = rows.length + "건 · " + won(sum) + "원";
    if (paidSum > 0 && paidSum !== sum) note += " (입금 " + won(paidSum) + ")";
    if (pending) note += " · 금액 미정 " + pending;
    head.appendChild(el("span", "income-group-note", note));
    group.appendChild(head);
    var ul = el("ul", "income-rows income-rows--" + kind);
    rows.forEach(function (row) { ul.appendChild(incomeRowItem(row)); });
    group.appendChild(ul);
    return group;
  }

  function fillIncomeTimeline(box, month) {
    var rows = incomeRows(month);
    if (!rows.length) {
      box.appendChild(el("p", "income-empty",
        "이 달에 기록된 수입이 없습니다. 아래에서 직접 추가하거나 달을 바꿔 보세요."));
      return;
    }
    var kind = incomeFilter();
    var shown = kind === "all" ? rows : rows.filter(function (r) { return r.category === kind; });
    if (!shown.length) {
      box.appendChild(el("p", "income-empty",
        "이 달에는 " + INCOME_CATEGORY_LABEL[kind] + " 항목이 없습니다. 필터를 '전체'로 바꿔 보세요."));
      return;
    }
    INCOME_CATEGORY.forEach(function (c) {
      if (kind !== "all" && kind !== c) return;
      var sub = shown.filter(function (r) { return r.category === c; });
      if (sub.length) box.appendChild(incomeGroup(c, sub));
    });
  }

  function incomeSplitCard(kind) {
    var card = el("div", "income-split-card income-split-card--" + kind);
    card.appendChild(el("span", "income-split-label",
      INCOME_CATEGORY_EMOJI[kind] + " " + INCOME_CATEGORY_LABEL[kind]));
    var value = el("span", "income-split-value", "0원");
    card.appendChild(value);
    var count = el("span", "income-split-count", "0건");
    card.appendChild(count);
    return { node: card, value: value, count: count };
  }

  function incomeView() {
    ensureIncomeMonth();
    var month = state.month;
    var inc = incomeData();
    var meta = monthMeta(month);
    var rows = incomeRows(month);
    var t = incomeTotals(rows);
    incomeUi = {
      main: null, sub: null, alert: null, pending: null,
      splitSalary: null, splitSalaryCount: null, splitSide: null, splitSideCount: null,
      splitBarSalary: null, splitBarSide: null,
      tiles: {}, bars: {}, barValues: {}, barSalary: {}, barSide: {}, timeline: null
    };

    var view = el("div", "income-view");

    var hero = el("section", "income-hero");
    hero.appendChild(el("p", "income-kicker", "💰 월별 수입·정산"));
    hero.appendChild(el("h2", "income-title", (meta ? meta.label : "월별 수입") + " 들어오는 돈"));
    hero.appendChild(el("p", "income-asof",
      (inc && inc.asOf ? inc.asOf + " 기준 · " : "") + "플랫폼 정산 리포트 원문의 실입금(세후) 기준"));

    var mainCard = el("div", "income-main-card");
    mainCard.appendChild(el("p", "income-main-label", "이번 달 총수입 (예상 포함)"));
    var mainValue = el("p", "income-main-value", won(t.expected) + "원");
    mainCard.appendChild(mainValue);
    incomeUi.main = mainValue;
    var sub = el("p", "income-main-sub", incomeMainSub(t));
    mainCard.appendChild(sub);
    incomeUi.sub = sub;

    var split = el("div", "income-split");
    var salaryCard = incomeSplitCard("salary");
    var sideCard = incomeSplitCard("side");
    incomeUi.splitSalary = salaryCard.value;
    incomeUi.splitSalaryCount = salaryCard.count;
    incomeUi.splitSide = sideCard.value;
    incomeUi.splitSideCount = sideCard.count;
    split.appendChild(salaryCard.node);
    split.appendChild(sideCard.node);
    mainCard.appendChild(split);

    var splitBar = el("div", "income-split-bar");
    splitBar.setAttribute("aria-hidden", "true");
    var splitBarSalary = el("span", "income-split-bar-seg income-split-bar-seg--salary");
    var splitBarSide = el("span", "income-split-bar-seg income-split-bar-seg--side");
    splitBar.appendChild(splitBarSalary);
    splitBar.appendChild(splitBarSide);
    incomeUi.splitBarSalary = splitBarSalary;
    incomeUi.splitBarSide = splitBarSide;
    mainCard.appendChild(splitBar);
    paintIncomeSplit(t);

    var alert = el("p", "income-main-alert",
      t.overdue ? "⚠️ 미수·지연 " + won(t.overdue) + "원은 합계에서 빠져 있습니다" : "");
    alert.hidden = !t.overdue;
    mainCard.appendChild(alert);
    incomeUi.alert = alert;
    var pending = el("p", "income-main-pending",
      t.pending ? "⏳ 금액 미정 " + t.pending + "건은 합계에서 빠져 있습니다" : "");
    pending.hidden = !t.pending;
    mainCard.appendChild(pending);
    incomeUi.pending = pending;
    hero.appendChild(mainCard);

    var tiles = el("div", "income-tiles");
    INCOME_STATUS.forEach(function (s) {
      var tile = el("div", "income-tile income-tile--" + s);
      tile.appendChild(el("span", "income-tile-label", INCOME_STATUS_LABEL[s]));
      var value = el("span", "income-tile-value", won(t[s]) + "원");
      tile.appendChild(value);
      incomeUi.tiles[s] = value;
      tiles.appendChild(tile);
    });
    hero.appendChild(tiles);
    if (meta && meta.note) hero.appendChild(el("p", "income-hero-note", meta.note));
    view.appendChild(hero);

    var chart = el("section", "income-chart");
    var chHead = el("div", "income-sec-head");
    chHead.appendChild(el("h3", "income-sec-title", "월별 흐름"));
    chHead.appendChild(el("span", "income-sec-note", "막대를 눌러 달 이동"));
    chart.appendChild(chHead);

    var chips = el("div", "income-months");
    var months = incomeMonths();
    months.forEach(function (m) {
      var chip = el("button", "income-month-chip");
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(m.month === month));
      chip.setAttribute("data-month", m.month);
      chip.appendChild(el("span", null, m.shortLabel));
      chip.appendChild(el("span", "income-month-year", m.month.slice(0, 4)));
      chip.addEventListener("click", function () { selectIncomeMonth(m.month); });
      chips.appendChild(chip);
    });
    chart.appendChild(chips);

    var bars = el("div", "income-bars");
    var values = [];
    var maxValue = 1;
    months.forEach(function (m) {
      var v = incomeTotals(incomeRows(m.month)).expected;
      values.push(v);
      if (v > maxValue) maxValue = v;
    });
    months.forEach(function (m, idx) {
      var v = values[idx];
      var col = el("button", "income-bar" + (m.month === month ? " is-active" : ""));
      col.type = "button";
      col.setAttribute("data-month", m.month);
      col.setAttribute("aria-pressed", String(m.month === month));
      var mt = incomeTotals(incomeRows(m.month));
      col.setAttribute("aria-label", m.label + " 총수입 " + won(v) + "원"
        + " · 월급 " + won(mt.salary) + "원 · 월급 외 " + won(mt.side) + "원");
      var valueLabel = el("span", "income-bar-value", won(v));
      col.appendChild(valueLabel);
      var track = el("div", "income-bar-track");
      var stack = el("div", "income-bar-stack");
      stack.setAttribute("aria-hidden", "true");
      var sideSeg = el("span", "income-bar-seg income-bar-seg--side");
      var salSeg = el("span", "income-bar-seg income-bar-seg--salary");
      stack.appendChild(sideSeg);
      stack.appendChild(salSeg);
      track.appendChild(stack);
      col.appendChild(track);
      col.appendChild(el("span", "income-bar-label", m.shortLabel));
      col.addEventListener("click", function () { selectIncomeMonth(m.month); });
      incomeUi.bars[m.month] = stack;
      incomeUi.barValues[m.month] = valueLabel;
      incomeUi.barSalary[m.month] = salSeg;
      incomeUi.barSide[m.month] = sideSeg;
      bars.appendChild(col);
    });
    chart.appendChild(bars);
    var legend = el("div", "income-legend");
    legend.appendChild(el("span", "income-legend-item income-legend-item--salary", "💼 월급"));
    legend.appendChild(el("span", "income-legend-item income-legend-item--side", "✨ 월급 외"));
    chart.appendChild(legend);
    paintIncomeBars();
    view.appendChild(chart);

    var timeline = el("section", "income-timeline");
    var tlHead = el("div", "income-sec-head");
    tlHead.appendChild(el("h3", "income-sec-title", "입금일 타임라인"));
    tlHead.appendChild(el("span", "income-sec-note", "입금일 빠른 순"));
    timeline.appendChild(tlHead);

    var filter = el("div", "income-filter");
    filter.setAttribute("role", "group");
    filter.setAttribute("aria-label", "수입 구분 필터");
    INCOME_FILTERS.forEach(function (f) {
      var btn = el("button", "income-filter-btn" + (incomeFilter() === f.key ? " is-active" : ""));
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(incomeFilter() === f.key));
      btn.setAttribute("data-kind", f.key);
      btn.appendChild(el("span", null, f.label));
      var n = f.key === "all" ? t.count : (f.key === "salary" ? t.salaryCount : t.sideCount);
      btn.appendChild(el("span", "count", String(n)));
      btn.addEventListener("click", function () {
        if (incomeFilter() === f.key) return;
        incomeStore.kind = f.key;
        saveIncomeStore();
        render();
      });
      filter.appendChild(btn);
    });
    timeline.appendChild(filter);

    var tlBody = el("div", "income-timeline-body");
    incomeUi.timeline = tlBody;
    fillIncomeTimeline(tlBody, month);
    timeline.appendChild(tlBody);
    view.appendChild(timeline);

    view.appendChild(incomeFixedSection(month));
    view.appendChild(incomeAddSection(month));
    return view;
  }

  /* ---------- chrome (tabs / dates / status) ---------- */
  function viewFromHash() {
    if (typeof location === "undefined" || !location || !location.hash) return "";
    var key = String(location.hash).replace(/^#/, "").trim();
    return VIEW_BY_KEY[key] ? key : "";
  }

  function renderViews(counts) {
    if (!els.tabs) return;
    els.tabs.textContent = "";
    todoTabCount = null;
    incomeTabCount = null;
    var hasTodos = todoItems().length > 0;
    var hasIncome = Boolean(incomeData());
    var hasCal = Boolean(calData());
    var hasBriefs = Boolean(data && data.briefs && data.briefs.length);
    VIEWS.forEach(function (view) {
      if (view.key === "todos" && !hasTodos) return;
      if (view.key === "income" && !hasIncome) return;
      if (view.key === "calendar" && !hasCal) return;
      if (view.key === "briefs" && !hasBriefs) return;
      var on = state.view === view.key;
      var btn = el("button", "view-tab" + (on ? " is-active" : " "));
      btn.type = "button";
      btn.setAttribute("data-view", view.key);
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("title", view.label);
      btn.appendChild(el("span", "view-icon", view.icon));
      btn.appendChild(el("span", "view-label", view.label));
      var n = counts[view.key];
      if (n || view.key === "todos") {
        var badge = el("span", "view-count", String(n || 0));
        btn.appendChild(badge);
        if (view.key === "todos") todoTabCount = badge;
        if (view.key === "income") incomeTabCount = badge;
      }
      btn.addEventListener("click", function () {
        if (state.view === view.key) return;
        state.view = view.key;
        render();
        scrollToResults();
      });
      els.tabs.appendChild(btn);
    });
    refreshTodoTab();
  }

  function renderHub() {
    if (!els.hub) return;
    els.hub.textContent = "";
    HUB_LINKS.forEach(function (link) {
      var a = el("a", "hub-card hub-card--" + link.key);
      a.href = link.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.appendChild(el("span", "hub-icon", link.icon));
      var text = el("span", "hub-text");
      text.appendChild(el("span", "hub-title", link.title));
      text.appendChild(el("span", "hub-desc", link.desc));
      a.appendChild(text);
      a.appendChild(el("span", "hub-arrow", "↗"));
      els.hub.appendChild(a);
    });
  }

  function renderCats(counts) {
    if (!els.cats) return;
    els.cats.textContent = "";
    CATS.forEach(function (cat) {
      var on = state.cat === cat.key;
      var btn = el("button", "cat-chip" + (on ? " is-active" : ""));
      btn.type = "button";
      btn.setAttribute("data-cat", cat.key);
      btn.setAttribute("aria-pressed", String(on));
      btn.appendChild(el("span", null, (cat.emoji ? cat.emoji + " " : "") + cat.label));
      btn.appendChild(el("span", "count", String(counts[cat.key] || 0)));
      btn.addEventListener("click", function () {
        if (state.cat === cat.key) return;
        state.cat = cat.key;
        render();
        scrollToResults();
      });
      els.cats.appendChild(btn);
    });
  }

  function renderDates(terms) {
    els.dates.textContent = "";
    var counts = {};
    (data ? data.briefs : []).forEach(function (day) {
      counts[day.date] = day.items.filter(function (item) { return matchItem(item, terms); }).length;
    });
    var total = 0;
    (data ? data.briefs : []).forEach(function (day) { total += counts[day.date] || 0; });

    var all = el("button", "date-chip");
    all.type = "button";
    all.setAttribute("aria-pressed", String(state.date === "all"));
    all.appendChild(el("span", null, "전체 날짜"));
    all.appendChild(el("span", "count", String(total)));
    all.addEventListener("click", function () {
      if (state.date === "all") return;
      state.date = "all";
      render();
      scrollToResults();
    });
    els.dates.appendChild(all);

    (data ? data.briefs : []).forEach(function (day) {
      var btn = el("button", "date-chip");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(state.date === day.date));
      btn.appendChild(el("span", null, formatDate(day.date) + " " + day.weekday));
      btn.appendChild(el("span", "count", String(counts[day.date] || 0)));
      btn.addEventListener("click", function () {
        if (state.date === day.date) return;
        state.date = day.date;
        render();
        scrollToResults();
      });
      els.dates.appendChild(btn);
    });
    // 선택된 날짜 칩이 가로 스크롤 밖으로 나가 있을 때만 최소한으로 끌어온다
    var active = els.dates.querySelector('[aria-pressed="true"]');
    if (active && typeof active.offsetLeft === "number" && els.dates.clientWidth) {
      var left = active.offsetLeft;
      var right = left + active.offsetWidth;
      if (left < els.dates.scrollLeft) {
        els.dates.scrollLeft = left;
      } else if (right > els.dates.scrollLeft + els.dates.clientWidth) {
        els.dates.scrollLeft = right - els.dates.clientWidth;
      }
    }
  }

  function setStatus(days, terms, expanded) {
    var items = 0;
    days.forEach(function (day) {
      day.items.forEach(function (item) { if (matchItem(item, terms)) items += 1; });
    });
    var cat = state.cat === "all" ? "전체 카테고리" : CAT_BY_KEY[state.cat].emoji + " " + CAT_BY_KEY[state.cat].label;
    var scope;
    if (state.date === "all" || expanded) scope = data.counts.days + "일 전체";
    else scope = formatDate(state.date) + " " + (days[0] ? days[0].weekday : "");
    var label = terms.length ? "검색 결과 " : "이슈 ";
    els.status.textContent = scope + " · " + cat + " · " + label + items + "건";
  }

  function scrollToResults() {
    var bar = els.bar || els.header;
    var offset = bar ? bar.getBoundingClientRect().bottom + window.scrollY : 0;
    if (window.scrollY > offset - 20) {
      window.scrollTo({ top: Math.max(0, offset - 8), behavior: "smooth" });
    }
  }

  function emptyState(terms) {
    var box = el("div", "empty");
    box.appendChild(el("span", "empty-emoji", "🔍"));
    if (terms.length) {
      box.appendChild(el("p", "empty-title", "‘" + state.q.trim() + "’ 검색 결과가 없습니다"));
      box.appendChild(el("p", "empty-body", "다른 키워드로 찾아보거나 날짜·카테고리를 바꿔 보세요."));
      var reset = el("button", null, "검색어 지우기");
      reset.type = "button";
      reset.addEventListener("click", function () {
        state.q = "";
        els.input.value = "";
        els.clear.hidden = true;
        render();
        els.input.focus();
      });
      box.appendChild(reset);
    } else {
      box.appendChild(el("p", "empty-title", "표시할 브리핑이 없습니다"));
      box.appendChild(el("p", "empty-body", "이 날짜·카테고리에 해당하는 내용이 없습니다."));
    }
    return box;
  }

  function errorState(err) {
    var box = el("div", "error");
    var p = el("p");
    var strong = el("strong", null, "브리핑 데이터를 불러오지 못했습니다.");
    p.appendChild(strong);
    p.appendChild(document.createTextNode(" data/briefs.json 경로와 네트워크를 확인해 주세요. (" +
      (err && err.message ? err.message : "알 수 없는 오류") + ")"));
    box.appendChild(p);
    var tip = el("p");
    tip.appendChild(document.createTextNode("로컬에서 파일을 더블클릭해 열었다면 브라우저가 fetch를 막습니다. "));
    tip.appendChild(document.createTextNode("폴더에서 "));
    var code = el("code", null, "python3 -m http.server 8000");
    tip.appendChild(code);
    tip.appendChild(document.createTextNode(" 를 실행한 뒤 http://localhost:8000/ 로 열어보세요."));
    box.appendChild(tip);
    return box;
  }

  function skeleton() {
    var box = el("div", "skeleton");
    for (var i = 0; i < 3; i++) box.appendChild(el("div", "skeleton-card"));
    return box;
  }

  /* ---------- render ---------- */
  function render() {
    if (!data) return;
    ensureIncomeMonth();
    ensureCalState();

    var terms = getTerms();
    var view = state.view;
    if (view === "todos" && !todoItems().length) view = "briefs";
    if (view === "income" && !incomeData()) view = "briefs";
    if (view === "calendar" && !calData()) view = "briefs";
    state.view = view;

    var viewCounts = {
      todos: todoItems().length ? todoCounts().open : 0,
      calendar: calData() ? eventsOn(isoToday()).length : 0,
      income: incomeData() ? incomeRows(state.month).length : 0
    };
    renderViews(viewCounts);
    renderHub();

    if (els.tools) els.tools.hidden = !(view === "briefs" || view === "extras");
    if (els.cats) els.cats.hidden = view === "extras";
    if (els.dates) els.dates.hidden = false;
    els.results.textContent = "";

    if (view === "todos") {
      if (els.dates) els.dates.hidden = true;
      var counts = todoCounts();
      els.status.textContent = "✅ 오늘 업무 · " + shortDate(isoToday()) + " (" +
        CAL_WEEKDAYS[isoWeekday(isoToday())] + ") · 오늘 일정 " +
        (calData() ? eventsOn(isoToday()).length : 0) + "건 · 남은 업무 " + counts.open + "건";
      els.results.appendChild(todayView());
      return;
    }

    if (view === "calendar") {
      if (els.dates) els.dates.hidden = true;
      var cal = calData();
      els.status.textContent = "📅 캘린더 · " + monthLabel(state.calMonth) + " · " + shortDate(state.calDate) +
        " (" + CAL_WEEKDAYS[isoWeekday(state.calDate)] + ") 선택 · 전체 일정 " + cal.counts.events + "건";
      els.results.appendChild(calendarView());
      return;
    }

    if (view === "income") {
      if (els.dates) els.dates.hidden = true;
      var incomeMeta = monthMeta(state.month);
      els.status.textContent = "💰 월별 수입 · " + (incomeMeta ? incomeMeta.label : state.month) +
        " · " + incomeRows(state.month).length + "건 · 입금일 순";
      els.results.appendChild(incomeView());
      return;
    }

    if (view === "extras") {
      if (els.dates) els.dates.hidden = true;
      var exCount = 0, idCount = 0;
      data.briefs.forEach(function (day) {
        exCount += day.extras.filter(function (e) { return hitText(extraHay(e), terms); }).length;
        idCount += day.ideas.filter(function (t) { return hitText(plain(t).toLowerCase(), terms); }).length;
      });
      els.status.textContent = "📰 단신·아이디어 · 최근 " + data.briefs.length + "일" +
        (terms.length ? " · 검색 결과" : "") + " · 단신 " + exCount + "건 · 아이디어 " + idCount + "개";
      els.results.appendChild(extrasView(terms));
      return;
    }

    /* 모닝 브리핑 */
    var expandedNote = false;
    var days = data.briefs;
    if (state.date !== "all") {
      var selected = data.briefs.filter(function (d) { return d.date === state.date; });
      if (terms.length && countIn(selected, terms) === 0 && countIn(data.briefs, terms) > 0) {
        days = data.briefs;
        expandedNote = true;
      } else {
        days = selected;
      }
    }

    var counts = { all: 0, trend: 0, marketing: 0, ai: 0 };
    days.forEach(function (day) {
      day.items.forEach(function (item) {
        if (terms.length && !hitText(itemHay(item), terms)) return;
        counts.all += 1;
        counts[item.category] += 1;
      });
    });

    renderCats(counts);
    renderDates(terms);
    setStatus(days, terms, expandedNote);

    if (expandedNote) {
      var banner = el("div", "banner");
      banner.appendChild(el("span", "banner-text",
        formatDate(state.date) + "에는 ‘" + state.q.trim() + "’ 결과가 없어 전체 날짜에서 찾았습니다."));
      var btn = el("button", null, "전체 날짜로 보기");
      btn.type = "button";
      btn.addEventListener("click", function () {
        state.date = "all";
        render();
      });
      banner.appendChild(btn);
      els.results.appendChild(banner);
    }

    var shown = 0;
    days.forEach(function (day) {
      var sec = daySection(day, terms);
      if (sec) {
        els.results.appendChild(sec);
        shown += 1;
      }
    });

    if (!shown) els.results.appendChild(emptyState(terms));
  }

  /* ---------- init ---------- */
  function init() {
    els.tabs = $("#tabs");
    els.dates = $("#dates");
    els.results = $("#results");
    els.status = $("#status");
    els.input = $("#search-input");
    els.clear = $("#search-clear");
    els.themeToggle = $("#theme-toggle");
    els.header = $("#app-header");
    els.bar = $("#platform-bar");
    els.hub = $("#hub-links");
    els.tools = $("#brief-tools");
    els.cats = $("#cats");
    els.todayChip = $("#today-chip");
    els.footerMeta = $("#footer-meta");
    els.form = $("#search-form");
    if (!els.tabs || !els.results) return;

    initTheme();
    renderHub();

    els.results.appendChild(skeleton());
    els.status.textContent = "브리핑을 불러오는 중…";

    loadData().then(function (json) {
      data = json;
      data.briefs.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      todoDate = (data.todos && data.todos.date) || "";
      loadTodoState();
      loadIncomeStore();
      state.month = incomeStore.month || "";
      ensureIncomeMonth();
      state.date = data.latestDate || (data.briefs[0] && data.briefs[0].date) || "all";
      ensureCalState();
      var hashView = viewFromHash();
      if (hashView) state.view = hashView;
      els.results.textContent = "";
      if (els.todayChip) {
        els.todayChip.textContent = formatDate(isoToday()) + " " + CAL_WEEKDAYS[isoWeekday(isoToday())];
        els.todayChip.setAttribute("title", shortDate(isoToday()) + " (" +
          CAL_WEEKDAYS[isoWeekday(isoToday())] + ")");
      }
      els.footerMeta.textContent = data.counts.days + "일치 · 이슈 " + data.counts.items +
        "건 · 짧은 소식 " + data.counts.extras + "건 · 기획 아이디어 " + data.counts.ideas +
        "개" + (data.counts.calendar ? " · 📅 일정 " + data.counts.calendar + "건" : "") +
        (data.counts.income ? " · 💰 수입 " + data.counts.income + "건" : "") +
        " — " + data.updatedAt;
      render();
    }).catch(function (err) {
      els.results.textContent = "";
      els.results.appendChild(errorState(err));
      els.status.textContent = "데이터 없음";
    });

    els.form.addEventListener("submit", function (e) { e.preventDefault(); });

    var timer = null;
    els.input.addEventListener("input", function () {
      var value = els.input.value;
      els.clear.hidden = !value;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        state.q = value;
        // 업무·캘린더·수입 화면에서 검색을 시작하면 브리핑 화면으로 돌려준다(단신 화면에서는 그대로 검색)
        if (value && state.view !== "briefs" && state.view !== "extras") {
          state.view = "briefs";
          state.cat = "all";
        }
        render();
      }, 130);
    });

    els.clear.addEventListener("click", function () {
      els.input.value = "";
      els.clear.hidden = true;
      state.q = "";
      render();
      els.input.focus();
    });

    els.themeToggle.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* noop */ }
    });

    document.addEventListener("keydown", function (e) {
      var tag = (e.target && e.target.tagName || "").toLowerCase();
      var typing = tag === "input" || tag === "textarea" || (e.target && e.target.isContentEditable);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        els.input.focus();
        els.input.select();
      } else if (e.key === "Escape" && typing) {
        if (els.input.value) {
          els.input.value = "";
          els.clear.hidden = true;
          state.q = "";
          render();
        } else {
          els.input.blur();
        }
      }
    });

    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("hashchange", function () {
        var next = viewFromHash();
        if (next && next !== state.view) {
          state.view = next;
          render();
        }
      });
    }

    window.addEventListener("scroll", function () {
      if (!els.bar) return;
      els.bar.classList.toggle("is-stuck", window.scrollY > 6);
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
