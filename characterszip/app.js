/* 🤝 캐릭터모음집 공동 대시보드 — 화면 로직
   · /characters/ 아카이브(collabs.json) 54건 읽기 · 주제 선택 · 글 생성
   · 공동 업로드 현황(localStorage + data/board.json 병합) 등록·수정·필터
   · 카톡 공유 코드(압축 base64) · 구글 시트(Apps Script 웹앱) 동기화
   사용자 데이터는 전부 textNode 로만 그립니다(innerHTML 미사용). */
(function () {
  "use strict";

  var CHAR_META = {
    sanrio: { label: "산리오", emoji: "🎀" },
    disney: { label: "디즈니", emoji: "🏰" },
    pokemon: { label: "포켓몬", emoji: "⚡" },
    miffy: { label: "미피", emoji: "🐰" },
    shinchan: { label: "짱구", emoji: "🍠" },
    monchhichi: { label: "몬치치", emoji: "🐵" },
    rilakkuma: { label: "리락쿠마", emoji: "🐻" },
    snoopy: { label: "스누피", emoji: "🐶" }
  };
  var CHAR_ORDER = ["sanrio", "disney", "pokemon", "miffy", "shinchan", "monchhichi", "rilakkuma", "snoopy"];
  var REGIONS = [
    { key: "all", label: "🌏 전체" },
    { key: "KR", label: "🇰🇷 국내" },
    { key: "JP", label: "🇯🇵 일본 한정" }
  ];
  var STATUSES = ["예정", "작성중", "발행완료"];
  var STATUS_RANK = { "발행완료": 3, "작성중": 2, "예정": 1 };
  var CHANNEL_LABEL = { blog: "친구 · 블로그", insta: "은빈 · 인스타" };

  var DATA_URL = "../characters/data/collabs.json";
  var BOARD_URL = "./data/board.json";
  var PROFILE_URL = "./data/blog-profile.json";
  var STORE_KEY = "czip.board.v1";
  var SHEET_KEY = "czip.sheets.url";
  /* 공동 보드 기본 연결 — 구글 시트 '캐릭터모음집 공동 업로드 현황'
     (Apps Script 웹 앱, 실행: everythingtokitty@gmail.com / 액세스: 모든 사용자)
     이 URL 은 개인정보가 아니라 공동 현황판용 주소라서 친구와 나눠 쓰는 데 문제가 없습니다. */
  var DEFAULT_SHEET_URL = "https://script.google.com/macros/s/AKfycbwpLUHOVtXszGN5zlgWm-4wlUEJONMhgbWrrdVygQAFpQcc2ubmhVHlUatL9foOjygJog/exec";

  var collabs = [];
  var byId = {};
  var profile = {};
  var store = { entries: [], deleted: [] };
  var meta = {};
  var els = {};
  var toastTimer = null;
  var lastCode = "";

  var state = {
    tab: "archive",
    char: "all",
    region: "all",
    q: "",
    unwritten: false,
    selected: "",
    free: false,
    outTab: "blog",
    out: null,
    boardWho: "all",
    boardStatus: "all",
    boardQ: "",
    editing: ""
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.appendChild(document.createTextNode(String(text)));
    return n;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setText(node, text) {
    if (!node) return;
    clear(node);
    node.appendChild(document.createTextNode(String(text)));
  }

  function show(node, on) { if (node) node.hidden = !on; }

  function toast(msg) {
    if (!els.toast) return;
    setText(els.toast, msg);
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 2200);
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function fmtDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ""));
    if (!m) return String(v || "");
    return (+m[2]) + "/" + (+m[3]);
  }
  function isoStart(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ""));
    return m ? m[0] : "";
  }
  function addDays(iso, days) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return iso;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function highlight(text, q) {
    var frag = document.createDocumentFragment();
    var s = String(text || "");
    if (!q) { frag.appendChild(document.createTextNode(s)); return frag; }
    var lower = s.toLowerCase(), needle = q.toLowerCase(), idx = 0, found = false;
    while (idx < s.length) {
      var at = lower.indexOf(needle, idx);
      if (at < 0) break;
      found = true;
      if (at > idx) frag.appendChild(document.createTextNode(s.slice(idx, at)));
      var mk = document.createElement("mark");
      mk.appendChild(document.createTextNode(s.slice(at, at + needle.length)));
      frag.appendChild(mk);
      idx = at + needle.length;
    }
    if (!found) { frag.appendChild(document.createTextNode(s)); return frag; }
    if (idx < s.length) frag.appendChild(document.createTextNode(s.slice(idx)));
    return frag;
  }

  /* ---------- 데이터 ---------- */
  function flatten(doc) {
    var chars = (doc && doc.characters) || [];
    var out = [], asof = ((doc && doc.meta) || {}).as_of || "";
    chars.forEach(function (c) {
      var label = String(c.name_ko || c.id).split(" (")[0];
      (c.items || []).forEach(function (raw) {
        var it = {};
        Object.keys(raw).forEach(function (k) { it[k] = raw[k]; });
        it.charId = c.id;
        it.charName = label;
        it.asof = asof;
        out.push(it);
      });
    });
    return out;
  }

  function itemPeriodStart(it) {
    var p = it.period || {};
    var v = p.start || p.promotion || p.phase1 || p.release || p.open || p.presale || "";
    var m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    return m ? m[0] : "";
  }

  function hasChannel(it, channel) {
    return store.entries.some(function (e) { return e.collabId === it.id && e.channel === channel; });
  }
  function channelState(it, channel) {
    var best = "";
    store.entries.forEach(function (e) {
      if (e.collabId !== it.id || e.channel !== channel) return;
      if (!best || (STATUS_RANK[e.status] || 0) > (STATUS_RANK[best] || 0)) best = e.status;
    });
    return best;
  }

  function haystack(it) {
    return [
      it.collab_name, it.brand, it.status,
      (it.lineup || []).join(" "),
      (it.features || []).join(" "),
      (it.sales_channels || []).join(" "),
      (it.prices || []).map(function (p) { return p.item; }).join(" "),
      (it.offline || {}).venue, (it.offline || {}).address
    ].join(" ").toLowerCase();
  }

  function filteredItems() {
    var q = state.q.trim().toLowerCase();
    var list = collabs.filter(function (it) {
      if (state.char !== "all" && it.charId !== state.char) return false;
      if (state.region !== "all" && it.region !== state.region) return false;
      if (state.unwritten && (hasChannel(it, "blog") || hasChannel(it, "insta"))) return false;
      if (q && haystack(it).indexOf(q) < 0) return false;
      return true;
    });
    return list.sort(function (a, b) {
      var ka = sortKey(a), kb = sortKey(b);
      if (ka.p !== kb.p) return ka.p - kb.p;
      if (ka.d !== kb.d) return ka.d < kb.d ? 1 : -1;
      return 0;
    });
  }
  function sortKey(it) {
    var st = String(it.status || "");
    var p = /종료/.test(st) ? 2 : (/진행|판매|예정|오픈/.test(st) ? 0 : 1);
    return { p: p, d: itemPeriodStart(it) || "0000-00-00" };
  }

  function statusClass(it) {
    var st = String(it.status || "");
    if (/종료/.test(st)) return "badge--ended";
    if (/예정|오픈 예정|출시 예정/.test(st)) return "badge--soon";
    return "badge--status";
  }

  /* ---------- 저장 ---------- */
  function loadStore() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var doc = JSON.parse(raw);
      if (!doc || !Array.isArray(doc.entries)) return null;
      return { entries: doc.entries, deleted: Array.isArray(doc.deleted) ? doc.deleted : [] };
    } catch (e) { return null; }
  }
  function saveStore() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({
        v: 1,
        updated: new Date().toISOString(),
        entries: store.entries,
        deleted: store.deleted
      }));
    } catch (e) { /* 저장 불가(사생활 모드) — 화면은 계속 동작 */ }
  }

  function mergeSeed(local, seed) {
    var byIdMap = {};
    local.entries.forEach(function (e) { byIdMap[e.id] = e; });
    (seed.entries || []).forEach(function (e) {
      if (local.deleted.indexOf(e.id) >= 0) return;
      if (!byIdMap[e.id]) { local.entries.push(e); byIdMap[e.id] = e; }
    });
    return local;
  }

  /* 시트에서 날짜가 Date 로 와 “Tue Dec 01 2026 …” 같은 문자열이 되어도 YYYY-MM-DD 로 맞춤 */
  function normDate(v) {
    var s = String(v == null ? "" : v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      var m = d.getMonth() + 1, day = d.getDate();
      return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
    }
    return s.slice(0, 10);
  }

  function normalizeEntry(e) {
    return {
      id: String(e.id || ""),
      channel: e.channel === "insta" ? "insta" : "blog",
      collabId: String(e.collabId || ""),
      topic: String(e.topic || "").trim(),
      date: normDate(e.date),
      status: STATUSES.indexOf(e.status) >= 0 ? e.status : "예정",
      url: String(e.url || ""),
      memo: String(e.memo || ""),
      updated: String(e.updated || new Date().toISOString())
    };
  }

  function mergeEntries(a, b) {
    var map = {};
    a.concat(b).forEach(function (raw) {
      var e = normalizeEntry(raw);
      if (!e.id || !e.topic) return;
      var cur = map[e.id];
      if (!cur || String(e.updated) >= String(cur.updated)) map[e.id] = e;
    });
    return Object.keys(map).map(function (k) { return map[k]; });
  }

  /* ---------- 부팅 ---------- */
  function init() {
    ["asof", "tabs", "q", "q-clear", "char-chips", "region-chips", "unwritten", "archive-status",
     "cards", "archive-empty", "write-title", "topic-card", "free-box", "pick-other",
     "fb-topic", "fb-brand", "fb-price", "fb-period", "fb-channel", "fb-url", "fb-lineup", "fb-feature",
     "gen-run", "gen-clear", "gen-hint", "out", "out-tabs", "out-title", "out-text", "out-meta",
     "out-extra", "out-copy", "out-board", "board-note", "board-tiles", "entry-form", "entry-id",
     "f-channel", "f-date", "f-status", "f-topic", "topic-list", "f-url", "f-memo", "f-save",
     "f-cancel", "f-hint", "board-who", "board-status-chips", "board-q", "board-list", "board-empty",
     "profile-body", "sync-status", "export-code", "export-copy", "export-download", "export-out",
     "import-in", "import-merge", "import-replace", "import-hint", "sheets-url", "sheets-save",
     "sheets-pull", "sheets-push", "sheets-state", "script-open", "script-modal", "script-code",
     "script-copy", "script-close", "footer-meta", "toast"
    ].forEach(function (id) { els[id] = $(id); });

    wire();

    if (window.__CZ_BOOT__) {
      applyData(window.__CZ_BOOT__.collabs, window.__CZ_BOOT__.board, window.__CZ_BOOT__.profile);
      return;
    }
    loadRemote();
  }

  function loadRemote() {
    if (!window.fetch) { bootError("이 브라우저에서는 데이터를 불러올 수 없어요."); return; }
    Promise.all([
      fetch(DATA_URL, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
      fetch(BOARD_URL, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : { entries: [] }; }).catch(function () { return { entries: [] }; }),
      fetch(PROFILE_URL, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]).then(function (res) {
      applyData(res[0], res[1], res[2]);
    }).catch(function (err) {
      bootError("콜라보 데이터를 불러오지 못했어요 (" + err.message + "). /characters/ 아카이브 배포를 확인해 주세요.");
    });
  }

  function bootError(msg) {
    setText(els.asof, "데이터 오류");
    setText(els["archive-status"], msg);
    show(els["archive-empty"], true);
    setText(els["archive-empty"], msg);
    setText(els["footer-meta"], msg);
  }

  function applyData(collabsDoc, boardDoc, profileDoc) {
    collabs = flatten(collabsDoc);
    byId = {};
    collabs.forEach(function (it) { byId[it.id] = it; });
    profile = profileDoc || {};
    meta = {
      asof: ((collabsDoc && collabsDoc.meta) || {}).as_of || todayISO(),
      total: collabs.length,
      profile: profile.meta || {}
    };

    var local = loadStore();
    if (!local) {
      local = { entries: (boardDoc.entries || []).map(normalizeEntry), deleted: [] };
    } else {
      local = mergeSeed(local, boardDoc || { entries: [] });
    }
    local.entries = local.entries.map(normalizeEntry).filter(function (e) { return e.id && e.topic; });
    store = local;
    saveStore();

    if (!state.selected && collabs.length) state.selected = collabs[0].id;

    setText(els.asof, "기준일 " + meta.asof + " · 콜라보 " + meta.total + "건");
    setText(els["footer-meta"], "콜라보 " + meta.total + "건 · 현황 " + store.entries.length +
      "건 · 기준일 " + meta.asof + " · 데이터 " + DATA_URL);
    setText(els["board-note"], "브라우저 저장 · 현황 " + store.entries.length + "건");

    els["f-date"].value = todayISO();
    els["sheets-url"].value = sheetUrl();
    setText(els["sync-status"], sheetUrl()
      ? "이 기기 저장 + 구글 시트 자동 동기화 중"
      : "이 기기 저장(localStorage)만 사용 중");
    setText(els["sheets-state"], sheetUrl()
      ? "현황을 저장하면 바로 시트로 보내고, 화면을 열 때·현황 탭을 열 때·1분마다 시트에서 최신 내용을 가져옵니다."
      : "아직 연결된 시트가 없어요. 위에 웹 앱 URL을 넣고 저장하면 자동으로 맞춰집니다.");

    renderArchive();
    renderTopic();
    renderBoard();
    renderProfile();
    renderDatalist();
    setTab("archive");
    startAutoSync();
  }

  /* 자동 동기화: 첫 로드 · 현황 탭 진입 · 창 포커스 · 1분마다 시트에서 pull */
  function startAutoSync() {
    if (!sheetUrl() || !window.fetch) return;
    pullFromSheet({ silent: true, minGap: 0 });
    if (window.addEventListener) {
      window.addEventListener("focus", function () { pullFromSheet({ silent: true, minGap: 30000 }); });
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) pullFromSheet({ silent: true, minGap: 30000 });
      });
    }
    if (typeof setInterval === "function") {
      setInterval(function () {
        if (document.hidden) return;
        pullFromSheet({ silent: true, minGap: 55000 });
      }, 60000);
    }
  }

  /* ---------- 탭 ---------- */
  function setTab(key) {
    state.tab = key;
    var tabs = els.tabs.querySelectorAll("button[data-tab]");
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute("data-tab") === key;
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    ["archive", "write", "board", "profile", "sync"].forEach(function (k) {
      var node = $("view-" + k);
      if (node) node.hidden = k !== key;
    });
    if (window.scrollTo) window.scrollTo(0, 0);
    if (key === "board") pullFromSheet({ silent: true, minGap: 8000 });
  }

  /* ---------- 아카이브 ---------- */
  function countBy(pred) { return collabs.filter(pred).length; }

  function renderChips() {
    var box = els["char-chips"];
    clear(box);
    var all = chip("전체", countBy(function () { return true; }), state.char === "all");
    all.setAttribute("data-char", "all");
    box.appendChild(all);
    CHAR_ORDER.forEach(function (key) {
      var n = countBy(function (it) { return it.charId === key; });
      if (!n) return;
      var c = chip(CHAR_META[key].emoji + " " + CHAR_META[key].label, n, state.char === key);
      c.setAttribute("data-char", key);
      box.appendChild(c);
    });
    var rbox = els["region-chips"];
    clear(rbox);
    REGIONS.forEach(function (r) {
      var n = r.key === "all" ? collabs.length : countBy(function (it) { return it.region === r.key; });
      var c = chip(r.label, n, state.region === r.key);
      c.setAttribute("data-region", r.key);
      rbox.appendChild(c);
    });
  }

  function chip(label, n, on) {
    var b = el("button", "chip");
    b.type = "button";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.appendChild(document.createTextNode(label));
    if (typeof n === "number") {
      var s = el("span", "n", "(" + n + ")");
      b.appendChild(s);
    }
    return b;
  }

  function renderArchive() {
    renderChips();
    var list = filteredItems();
    var box = els.cards;
    clear(box);
    list.forEach(function (it) { box.appendChild(cardEl(it)); });

    var bits = ["콜라보 " + list.length + "건"];
    if (state.char !== "all") bits.push(CHAR_META[state.char].label + "만");
    if (state.region !== "all") bits.push(state.region === "JP" ? "일본 한정만" : "국내만");
    if (state.unwritten) bits.push("두 채널 모두 미작성만");
    if (state.q.trim()) bits.push("'" + state.q.trim() + "' 검색");
    setText(els["archive-status"], bits.join(" · "));

    var empty = els["archive-empty"];
    show(empty, list.length === 0);
    if (!list.length) setText(empty, "조건에 맞는 콜라보가 없어요. 필터를 풀거나 검색어를 지워 보세요.");
    show(els["q-clear"], !!state.q);
  }

  function cardEl(it) {
    var ch = CHAR_META[it.charId] || { label: "캐릭터", emoji: "🧩" };
    var card = el("article", "card ch-" + it.charId);
    card.setAttribute("data-id", it.id);

    var head = el("div", "card-head");
    head.appendChild(el("span", "badge", ch.emoji + " " + ch.label));
    head.appendChild(el("span", "badge badge--region" + (it.region === "JP" ? " badge--jp" : ""), it.region === "JP" ? "🇯🇵 일본 한정" : "🇰🇷 국내"));
    head.appendChild(el("span", "badge " + statusClass(it), it.status || "미확인"));
    card.appendChild(head);

    var title = el("h3", "card-title");
    title.appendChild(highlight(it.collab_name, state.q.trim()));
    title.setAttribute("data-act", "write");
    title.setAttribute("role", "button");
    title.setAttribute("tabindex", "0");
    card.appendChild(title);

    var period = G.helpers.periodLabel(it);
    card.appendChild(el("p", "card-meta", (it.brand || "") + " · " + period));

    card.appendChild(el("p", "card-price", "💰 " + G.helpers.priceSummary(it)));

    var line = (it.lineup || []).slice(0, 3).join(" · ");
    if (line) card.appendChild(el("p", "card-line", "구성 " + line));

    var badges = el("div", "card-badges");
    badges.appendChild(channelBadge(it, "blog"));
    badges.appendChild(channelBadge(it, "insta"));
    card.appendChild(badges);

    var acts = el("div", "card-acts");
    var w = el("button", "btn btn--accent btn--sm", "✍️ 이 소식으로 글쓰기");
    w.type = "button";
    w.setAttribute("data-act", "write");
    var b = el("button", "btn btn--ghost btn--sm", "📒 현황 등록");
    b.type = "button";
    b.setAttribute("data-act", "board");
    acts.appendChild(w);
    acts.appendChild(b);
    card.appendChild(acts);

    card.addEventListener("click", function (ev) {
      var act = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-act");
      if (act === "write") { selectItem(it.id); setTab("write"); runGenerate(); }
      else if (act === "board") { selectItem(it.id); prefillFromSelection(); setTab("board"); }
    });
    title.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectItem(it.id); setTab("write"); runGenerate(); }
    });

    return card;
  }

  function channelBadge(it, channel) {
    var st = channelState(it, channel);
    var label = (channel === "blog" ? "블로그" : "인스타") + " ";
    if (!st) {
      var b = el("span", "chip-status", label + "· 미작성");
      return b;
    }
    var cls = "chip-status " + (st === "발행완료" ? "is-done" : (st === "작성중" ? "is-doing" : ""));
    return el("span", cls, label + (st === "발행완료" ? "✓ 완료" : "· " + st));
  }

  /* ---------- 글 생성 ---------- */
  function selectItem(id) {
    if (!byId[id]) return;
    state.selected = id;
    state.free = false;
    if (els["free-box"]) els["free-box"].open = false;
    renderTopic();
  }

  function currentItem() {
    if (state.free) return freeItem();
    return byId[state.selected] || null;
  }

  function freeValue(id) {
    var node = els[id];
    return node && node.value ? String(node.value).trim() : "";
  }

  function parsePrice(text) {
    var t = String(text || "");
    if (!t) return null;
    var num = t.replace(/[^\d.]/g, "");
    if (!num) return null;
    var n = Math.round(parseFloat(num));
    if (/엔|円|yen|¥/i.test(t)) return { item: "가격", jpy: n };
    return { item: "가격", krw: n };
  }

  function freeItem() {
    var topic = freeValue("fb-topic") || "자유 주제";
    var periodRaw = freeValue("fb-period");
    var period = {};
    if (periodRaw) {
      var parts = periodRaw.split(/\s*[~–-]\s*/);
      if (parts.length >= 2) { period.start = parts[0]; period.end = parts[1]; }
      else period.start = periodRaw;
    }
    var price = parsePrice(freeValue("fb-price"));
    var lineup = freeValue("fb-lineup").split(/\n|,/).map(function (x) { return x.trim(); }).filter(Boolean);
    var prices = [];
    if (price && lineup.length) {
      lineup.forEach(function (name) {
        prices.push({ item: name, krw: price.krw, jpy: price.jpy, note: "가격은 예시 — 실제 표기로 바꿔 주세요" });
      });
    } else if (price) {
      prices.push(price);
    }
    return {
      id: "free",
      isFree: true,
      collab_name: topic,
      brand: freeValue("fb-brand"),
      charName: "자유 주제",
      status: "",
      period: period,
      prices: prices,
      lineup: lineup,
      features: freeValue("fb-feature").split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean),
      sales_channels: freeValue("fb-channel").split(/,|\n/).map(function (x) { return x.trim(); }).filter(Boolean),
      official_urls: freeValue("fb-url") ? [freeValue("fb-url")] : [],
      offline: {},
      asof: meta.asof || todayISO()
    };
  }

  function renderTopic() {
    var box = els["topic-card"];
    clear(box);
    var it = currentItem();
    if (!it) {
      box.appendChild(el("div", "topic-empty", "위 아카이브 탭에서 소식을 하나 고르거나, 아래에 자유 주제를 입력해 주세요."));
      setText(els["write-title"], "아카이브에서 소식을 선택하세요");
      return;
    }
    if (state.free) {
      setText(els["write-title"], "자유 주제로 만들기");
      var fe = el("div", "topic-card");
      fe.appendChild(el("div", "topic-thumb", "🧩"));
      var fb = el("div", "topic-body");
      fb.appendChild(el("p", "topic-title", it.collab_name));
      fb.appendChild(el("p", "topic-meta", (it.brand ? it.brand + " · " : "") + (it.period.start ? it.period.start + " ~ " + (it.period.end || "") : "기간 미입력")));
      fe.appendChild(fb);
      box.appendChild(fe);
      return;
    }

    var ch = CHAR_META[it.charId] || { label: "캐릭터", emoji: "🧩" };
    setText(els["write-title"], G.helpers.keywordOf(it, 46));
    var card = el("div", "topic-card ch-" + it.charId);
    var thumb = el("div", "topic-thumb", ch.emoji);
    var img = (it.image_urls || [])[0];
    if (img) {
      var im = el("img");
      im.src = img;
      im.alt = "";
      im.loading = "lazy";
      im.referrerPolicy = "no-referrer";
      im.addEventListener("error", function () { clear(thumb); thumb.appendChild(document.createTextNode(ch.emoji)); });
      clear(thumb);
      thumb.appendChild(im);
    }
    card.appendChild(thumb);
    var body = el("div", "topic-body");
    body.appendChild(el("p", "topic-title", it.collab_name));
    body.appendChild(el("p", "topic-meta", (it.brand || "") + " · " + G.helpers.periodLabel(it) + " · " + G.helpers.priceSummary(it)));
    var bg = el("div", "card-badges");
    bg.appendChild(channelBadge(it, "blog"));
    bg.appendChild(channelBadge(it, "insta"));
    body.appendChild(bg);
    card.appendChild(body);
    box.appendChild(card);
  }

  function runGenerate() {
    var it = currentItem();
    if (!it) {
      toast("먼저 아카이브에서 소식을 골라 주세요");
      setTab("archive");
      return;
    }
    if (state.free && !freeValue("fb-topic")) {
      toast("자유 주제는 주제/제목을 먼저 적어 주세요");
      if (els["fb-topic"] && els["fb-topic"].focus) els["fb-topic"].focus();
      return;
    }
    var blog = G.blog(it);
    var insta = G.insta(it);
    var prompt = G.prompt(it, profile);
    state.out = { item: it, blog: blog, insta: insta, prompt: prompt };
    state.outTab = "blog";
    show(els.out, true);
    renderOutput();
    setText(els["gen-hint"], "만들었어요 — 블로그 " + blog.chars + "자 · 인스타 캡션 " + insta.chars + "자. 필요하면 아래 글상자에서 바로 고쳐 쓰세요.");
  }

  function renderOutput() {
    if (!state.out) return;
    var tabs = [
      { key: "blog", label: "📝 예디터 블로그 글" },
      { key: "insta", label: "🎬 인스타 릴스·캡션" },
      { key: "prompt", label: "🤖 AI 프롬프트" }
    ];
    var box = els["out-tabs"];
    clear(box);
    tabs.forEach(function (t) {
      var b = el("button", "subtab", t.label);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", state.outTab === t.key ? "true" : "false");
      b.setAttribute("data-out", t.key);
      b.addEventListener("click", function () { state.outTab = t.key; renderOutput(); });
      box.appendChild(b);
    });

    var blog = state.out.blog, insta = state.out.insta, prompt = state.out.prompt;
    if (state.outTab === "blog") {
      setText(els["out-title"], "📝 예디터 블로그 글 초안");
      setText(els["out-copy"], "📋 블로그 글 전체 복사");
      els["out-text"].value = blog.body;
      els["out-text"].readOnly = false;
      setText(els["out-meta"], "제목 3안 포함 · " + blog.chars + "자 · " + blog.lengthNote + " · 가격·기간은 발행 전 공식 페이지에서 확인");
      var ex = els["out-extra"];
      clear(ex);
      ex.appendChild(el("h4", null, "제목 한 줄 복사"));
      var tc = el("div", "title-chips");
      blog.titles.forEach(function (t, i) {
        var b = el("button", "title-chip", (i + 1) + "안 · " + t);
        b.type = "button";
        b.addEventListener("click", function () { copyText(t, "제목 " + (i + 1) + "안을 복사했어요"); });
        tc.appendChild(b);
      });
      ex.appendChild(tc);
    } else if (state.outTab === "insta") {
      setText(els["out-title"], "🎬 @characters_zip 릴스 캡션");
      setText(els["out-copy"], "📋 캡션 전체 복사");
      els["out-text"].value = insta.caption;
      els["out-text"].readOnly = false;
      setText(els["out-meta"], "캡션 " + insta.chars + "자 · 해시태그 " + insta.hashtags.split(" ").length + "개 · 릴스 대본은 아래에서 따로 복사");
      var ex2 = els["out-extra"];
      clear(ex2);
      ex2.appendChild(el("h4", null, "릴스 대본 (25~45초)"));
      var pre = el("pre", "out-pre", insta.script);
      ex2.appendChild(pre);
      var btn = el("button", "btn btn--ghost btn--sm", "📋 대본 복사");
      btn.type = "button";
      btn.addEventListener("click", function () { copyText(insta.script, "릴스 대본을 복사했어요"); });
      ex2.appendChild(btn);
    } else {
      setText(els["out-title"], "🤖 클로드 · GPT용 리라이팅 프롬프트");
      setText(els["out-copy"], "📋 예디터 스타일 AI 프롬프트 복사");
      els["out-text"].value = prompt;
      els["out-text"].readOnly = false;
      setText(els["out-meta"], "복사해서 클로드·GPT에 붙여넣으면 더 풍성한 글로 다시 써 줍니다. 자료는 선택한 콜라보 값 그대로 들어 있어요.");
      clear(els["out-extra"]);
    }
  }

  function copyText(text, msg) {
    var done = function () { toast(msg || "복사했어요"); };
    var fail = function () {
      try {
        var ta = document.createElement("textarea");
        ta.value = String(text);
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand && document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) done(); else toast("복사가 막혔어요 — 글상자에서 직접 선택해 주세요");
      } catch (e) { toast("복사가 막혔어요 — 글상자에서 직접 선택해 주세요"); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        var p = navigator.clipboard.writeText(String(text));
        if (p && p.then) { p.then(done, fail); return; }
        done();
      } catch (e) { fail(); }
    } else { fail(); }
  }

  /* ---------- 현황판 ---------- */
  function renderTiles() {
    var box = els["board-tiles"];
    clear(box);
    var total = store.entries.length;
    var blogDone = store.entries.filter(function (e) { return e.channel === "blog" && e.status === "발행완료"; }).length;
    var instaDone = store.entries.filter(function (e) { return e.channel === "insta" && e.status === "발행완료"; }).length;
    var weekEnd = addDays(todayISO(), 7);
    var soon = store.entries.filter(function (e) { return e.status !== "발행완료" && e.date >= todayISO() && e.date <= weekEnd; }).length;
    var missing = collabs.filter(function (it) { return !hasChannel(it, "blog") && !hasChannel(it, "insta"); }).length;

    [
      { n: total, label: "현황 전체", cls: "" },
      { n: blogDone, label: "블로그 발행", cls: "" },
      { n: instaDone, label: "인스타 발행", cls: "" },
      { n: soon, label: "이번 주 예정·작성중", cls: "" },
      { n: missing, label: "아카이브 미작성", cls: "tile--accent" }
    ].forEach(function (t) {
      var d = el("div", "tile " + t.cls);
      d.appendChild(el("b", null, t.n));
      d.appendChild(el("span", null, t.label));
      box.appendChild(d);
    });
  }

  function renderBoardFilters() {
    var who = els["board-who"];
    clear(who);
    [{ key: "all", label: "전체" }, { key: "insta", label: "은빈 · 인스타" }, { key: "blog", label: "친구 · 블로그" }].forEach(function (o) {
      var b = chip(o.label, null, state.boardWho === o.key);
      b.setAttribute("data-who", o.key);
      who.appendChild(b);
    });
    var st = els["board-status-chips"];
    clear(st);
    [{ key: "all", label: "상태 전체" }].concat(STATUSES.map(function (s) { return { key: s, label: s }; })).forEach(function (o) {
      var b = chip(o.label, null, state.boardStatus === o.key);
      b.setAttribute("data-status", o.key);
      st.appendChild(b);
    });
  }

  function renderBoard() {
    renderTiles();
    renderBoardFilters();
    var box = els["board-list"];
    clear(box);
    var q = state.boardQ.trim().toLowerCase();
    var list = store.entries.filter(function (e) {
      if (state.boardWho !== "all" && e.channel !== state.boardWho) return false;
      if (state.boardStatus !== "all" && e.status !== state.boardStatus) return false;
      if (q && (e.topic + " " + e.memo).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(a.updated) < String(b.updated) ? 1 : -1;
    });

    list.forEach(function (e) {
      var row = el("div", "brow");
      row.setAttribute("data-channel", e.channel);
      row.setAttribute("data-entry", e.id);
      var top = el("div", "brow-top");
      top.appendChild(el("span", "who" + (e.channel === "insta" ? " who--insta" : ""), CHANNEL_LABEL[e.channel]));
      var cls = "chip-status " + (e.status === "발행완료" ? "is-done" : (e.status === "작성중" ? "is-doing" : ""));
      top.appendChild(el("span", cls, e.status));
      top.appendChild(el("span", "brow-date", fmtDate(e.date)));
      row.appendChild(top);
      row.appendChild(el("p", "brow-topic", e.topic));
      var linked = e.collabId && byId[e.collabId];
      if (linked) {
        var lp = el("p", "brow-link");
        var a = el("a", null, "🎀 아카이브: " + G.helpers.keywordOf(linked, 30));
        a.href = "../characters/";
        a.target = "_blank";
        a.rel = "noopener";
        lp.appendChild(a);
        row.appendChild(lp);
      }
      if (e.memo) row.appendChild(el("p", "brow-memo", e.memo));
      var acts = el("div", "brow-acts");
      if (e.url) {
        var u = el("a", "btn", "글 열기 ↗");
        u.href = e.url;
        u.target = "_blank";
        u.rel = "noopener";
        acts.appendChild(u);
      }
      var ed = el("button", "btn", "수정");
      ed.type = "button";
      ed.setAttribute("data-edit", e.id);
      acts.appendChild(ed);
      var del = el("button", "btn", "삭제");
      del.type = "button";
      del.setAttribute("data-del", e.id);
      acts.appendChild(del);
      row.appendChild(acts);
      box.appendChild(row);
    });

    var empty = els["board-empty"];
    show(empty, list.length === 0);
    setText(els["board-note"], "브라우저 저장 · 현황 " + store.entries.length + "건");
  }

  function resetForm() {
    state.editing = "";
    els["entry-id"].value = "";
    els["f-topic"].value = "";
    els["f-url"].value = "";
    els["f-memo"].value = "";
    els["f-status"].value = "발행완료";
    els["f-date"].value = todayISO();
    els["f-channel"].value = "blog";
    els["f-save"].textContent = "➕ 현황 등록";
    show(els["f-cancel"], false);
    setText(els["f-hint"], "");
  }

  function fillForm(e) {
    state.editing = e.id;
    els["entry-id"].value = e.id;
    els["f-topic"].value = e.topic;
    els["f-url"].value = e.url || "";
    els["f-memo"].value = e.memo || "";
    els["f-status"].value = e.status;
    els["f-date"].value = e.date || todayISO();
    els["f-channel"].value = e.channel;
    els["f-save"].textContent = "💾 수정 저장";
    show(els["f-cancel"], true);
    setText(els["f-hint"], "수정 중 — 저장하면 이 기기의 현황이 바뀌어요.");
    if (els["f-topic"].focus) els["f-topic"].focus();
  }

  function prefillFromSelection() {
    var it = currentItem();
    resetForm();
    if (!it) { setTab("board"); return; }
    setTab("board");
    if (state.free) {
      els["f-channel"].value = "insta";
      els["f-topic"].value = it.collab_name;
    } else {
      var blogDone = channelState(it, "blog");
      var instaDone = channelState(it, "insta");
      els["f-channel"].value = (instaDone && !blogDone) ? "blog" : "insta";
      els["f-topic"].value = it.collab_name;
      els["f-url"].value = "";
      setText(els["f-hint"], "선택한 콜라보를 채웠어요. 채널·날짜·상태만 고르고 저장하세요.");
    }
    if (els["f-topic"].focus) els["f-topic"].focus();
  }

  function saveEntryFromForm() {
    var topic = String(els["f-topic"].value || "").trim();
    if (!topic) { toast("주제를 먼저 적어 주세요"); els["f-topic"].focus(); return; }
    var date = String(els["f-date"].value || todayISO()).slice(0, 10);
    var channel = els["f-channel"].value === "insta" ? "insta" : "blog";
    var status = STATUSES.indexOf(els["f-status"].value) >= 0 ? els["f-status"].value : "예정";
    var id = state.editing || ("e-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));

    var existing = findEntry(state.editing);
    var collabId = existing ? existing.collabId : "";
    if (!collabId) {
      var cur = currentItem();
      if (cur && !state.free && cur.id) collabId = cur.id;
      else {
        var found = collabs.filter(function (it) { return it.collab_name === topic || G.helpers.keywordOf(it, 40) === topic; })[0];
        if (found) collabId = found.id;
      }
    }

    var entry = normalizeEntry({
      id: id,
      channel: channel,
      collabId: collabId || "",
      topic: topic,
      date: date,
      status: status,
      url: String(els["f-url"].value || "").trim(),
      memo: String(els["f-memo"].value || "").trim(),
      updated: new Date().toISOString()
    });

    var idx = -1;
    store.entries.forEach(function (e, i) { if (e.id === id) idx = i; });
    if (idx >= 0) store.entries[idx] = entry;
    else store.entries.push(entry);

    var dIdx = store.deleted.indexOf(id);
    if (dIdx >= 0) store.deleted.splice(dIdx, 1);

    saveStore();
    resetForm();
    renderBoard();
    renderArchive();
    renderTopic();
    toast("현황을 저장했어요");
    if (sheetUrl()) pushToSheet(true);
  }

  function findEntry(id) {
    if (!id) return null;
    return store.entries.filter(function (e) { return e.id === id; })[0] || null;
  }

  function deleteEntry(id) {
    var e = findEntry(id);
    if (!e) return;
    if (window.confirm && !window.confirm("'" + e.topic + "' 현황을 삭제할까요?")) return;
    store.entries = store.entries.filter(function (x) { return x.id !== id; });
    if (store.deleted.indexOf(id) < 0) store.deleted.push(id);
    saveStore();
    if (state.editing === id) resetForm();
    renderBoard();
    renderArchive();
    setText(els["footer-meta"], "콜라보 " + collabs.length + "건 · 현황 " + store.entries.length + "건 · 기준일 " + meta.asof + " · 데이터 " + DATA_URL);
    toast("삭제했어요");
    if (sheetUrl()) pushToSheet(true);
  }

  function renderDatalist() {
    var box = els["topic-list"];
    clear(box);
    collabs.forEach(function (it) {
      var o = document.createElement("option");
      o.value = it.collab_name;
      box.appendChild(o);
    });
  }

  /* ---------- 블로그 분석 ---------- */
  function renderProfile() {
    var box = els["profile-body"];
    if (!box) return;
    clear(box);
    var m = profile.meta || {};
    var p1 = el("section", "pcard");
    p1.appendChild(el("h2", null, "📊 예디터 블로그 분석"));
    var metaRow = el("div", "pmeta");
    [m.blog_name, m.editor + " 화자", m.owner, m.cadence].filter(Boolean).forEach(function (t) {
      metaRow.appendChild(el("span", "badge", t));
    });
    p1.appendChild(metaRow);
    var ul = el("ul");
    (profile.identity || []).forEach(function (t) { ul.appendChild(el("li", null, t)); });
    p1.appendChild(ul);
    var link = el("p");
    var a = el("a", null, "blog.naver.com/characterszip ↗");
    a.href = "https://blog.naver.com/characterszip";
    a.target = "_blank";
    a.rel = "noopener";
    link.appendChild(a);
    link.appendChild(document.createTextNode(" · " + (m.verified || "")));
    p1.appendChild(link);
    box.appendChild(p1);

    var tf = profile.title_formula || {};
    if (tf.summary) {
      var p2 = el("section", "pcard");
      p2.appendChild(el("h2", null, "🔖 제목 공식"));
      p2.appendChild(el("p", null, tf.summary));
      (tf.patterns || []).forEach(function (t) { p2.appendChild(el("div", "quote", t)); });
      if ((tf.examples || []).length) {
        p2.appendChild(el("h3", null, "실제 발행 제목"));
        (tf.examples || []).forEach(function (t) { p2.appendChild(el("p", null, "· " + t)); });
      }
      box.appendChild(p2);
    }

    var intro = profile.intro || {}, body = profile.body || {}, prod = profile.product_block || {};
    var p3 = el("section", "pcard");
    p3.appendChild(el("h2", null, "✍️ 글쓰기 공식"));
    if (intro.summary) {
      p3.appendChild(el("h3", null, "도입부"));
      p3.appendChild(el("p", null, intro.summary));
      ["hook", "background", "bridge"].forEach(function (k) {
        if (intro[k]) p3.appendChild(el("div", "quote", intro[k]));
      });
    }
    if (body.tone || body.line_length) {
      p3.appendChild(el("h3", null, "본문 호흡"));
      var ul2 = el("ul");
      [body.line_length, body.tone, body.divider].filter(Boolean).forEach(function (t) { ul2.appendChild(el("li", null, t)); });
      p3.appendChild(ul2);
      if ((body.flow || []).length) {
        p3.appendChild(el("p", null, "순서: " + body.flow.join(" → ")));
      }
    }
    if ((prod.format || []).length) {
      p3.appendChild(el("h3", null, "상품 블록"));
      (prod.format || []).forEach(function (t) { p3.appendChild(el("div", "quote", t)); });
      if (prod.note) p3.appendChild(el("p", null, prod.note));
    }
    box.appendChild(p3);

    var p4 = el("section", "pcard");
    p4.appendChild(el("h2", null, "🧩 하단 4단 고정 섹션"));
    (profile.footer || []).forEach(function (f) {
      p4.appendChild(el("h3", null, f.title));
      p4.appendChild(el("p", null, f.desc));
      if (f.example) p4.appendChild(el("div", "quote", "예: " + f.example));
    });
    if ((profile.dont || []).length) {
      p4.appendChild(el("h3", null, "⛔ 쓰지 않는 것"));
      var ul3 = el("ul");
      profile.dont.forEach(function (t) { ul3.appendChild(el("li", null, t)); });
      p4.appendChild(ul3);
    }
    box.appendChild(p4);

    var p5 = el("section", "pcard");
    p5.appendChild(el("h2", null, "🗓️ 최근 발행 글"));
    var list = el("ul", "publish");
    (profile.published || []).forEach(function (p) {
      var li = document.createElement("li");
      var t = el("time", null, fmtDate(p.date));
      li.appendChild(t);
      var a2 = el("a", null, p.title);
      a2.href = p.url;
      a2.target = "_blank";
      a2.rel = "noopener";
      li.appendChild(a2);
      if (p.collabId && byId[p.collabId]) {
        var badge = el("span", "chip-status is-done", "아카이브 연결");
        li.appendChild(badge);
      }
      list.appendChild(li);
    });
    p5.appendChild(list);
    box.appendChild(p5);
  }

  /* ---------- 동기화 ---------- */
  function b64encode(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64decode(str) {
    var bin = atob(str);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  function utf8encode(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    var out = unescape(encodeURIComponent(str));
    var arr = new Uint8Array(out.length);
    for (var i = 0; i < out.length; i++) arr[i] = out.charCodeAt(i);
    return arr;
  }
  function utf8decode(bytes) {
    if (window.TextDecoder) return new TextDecoder("utf-8").decode(bytes);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }
  function deflate(bytes) {
    if (!window.CompressionStream) return Promise.resolve(null);
    try {
      var cs = new CompressionStream("deflate-raw");
      var stream = new Blob([bytes]).stream().pipeThrough(cs);
      return new Response(stream).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
    } catch (e) { return Promise.resolve(null); }
  }
  function inflate(bytes) {
    if (!window.DecompressionStream) return Promise.reject(new Error("이 브라우저는 압축 해제를 지원하지 않아요"));
    var ds = new DecompressionStream("deflate-raw");
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  function payload() {
    return { v: 1, app: "characterszip", updated: new Date().toISOString(), entries: store.entries };
  }

  function exportCode() {
    var json = JSON.stringify(payload());
    deflate(utf8encode(json)).then(function (packed) {
      lastCode = packed ? "CZ2:" + b64encode(packed) : "CZ1:" + b64encode(utf8encode(json));
      els["export-out"].value = lastCode;
      setText(els["import-hint"], "코드 길이 " + lastCode.length + "자 · 현황 " + store.entries.length + "건");
      toast("현황 코드를 만들었어요 — 복사해서 카톡으로 보내세요");
    }).catch(function () {
      lastCode = "CZ1:" + b64encode(utf8encode(json));
      els["export-out"].value = lastCode;
      toast("현황 코드를 만들었어요");
    });
  }

  function parseCode(text) {
    var t = String(text || "").trim();
    if (!t) return Promise.reject(new Error("코드가 비어 있어요"));
    if (t.charAt(0) === "{") {
      try { return Promise.resolve(JSON.parse(t)); } catch (e) { return Promise.reject(new Error("JSON 형식이 아니에요")); }
    }
    if (t.indexOf("CZ2:") === 0) {
      return inflate(b64decode(t.slice(4))).then(function (bytes) {
        return JSON.parse(utf8decode(bytes));
      });
    }
    if (t.indexOf("CZ1:") === 0) {
      try { return Promise.resolve(JSON.parse(utf8decode(b64decode(t.slice(4))))); }
      catch (e) { return Promise.reject(new Error("코드를 읽지 못했어요")); }
    }
    return Promise.reject(new Error("‘CZ1:’·‘CZ2:’ 또는 JSON으로 시작하는 코드가 아니에요"));
  }

  function importCode(mode) {
    parseCode(els["import-in"].value).then(function (doc) {
      var incoming = (doc && doc.entries) || [];
      if (!incoming.length) throw new Error("가져올 현황이 없어요");
      if (mode === "replace") {
        store.entries = incoming.map(normalizeEntry);
        store.deleted = [];
      } else {
        store.entries = mergeEntries(store.entries, incoming);
      }
      saveStore();
      renderBoard();
      renderArchive();
      renderTopic();
      setText(els["import-hint"], (mode === "replace" ? "덮어쓰기" : "합치기") + " 완료 — 현황 " + store.entries.length + "건");
      setText(els["footer-meta"], "콜라보 " + collabs.length + "건 · 현황 " + store.entries.length + "건 · 기준일 " + meta.asof + " · 데이터 " + DATA_URL);
      toast("현황을 불러왔어요 (" + store.entries.length + "건)");
      if (sheetUrl() && mode !== "replace") pushToSheet(true);
    }).catch(function (err) {
      setText(els["import-hint"], "불러오기 실패: " + err.message);
      toast("코드를 읽지 못했어요");
    });
  }

  function sheetUrl() {
    var saved = null;
    try { saved = window.localStorage.getItem(SHEET_KEY); } catch (e) { saved = null; }
    if (saved === null || typeof saved === "undefined") return DEFAULT_SHEET_URL;
    saved = String(saved);
    return saved === "off" ? "" : saved;
  }
  function setSheetUrl(url) {
    try {
      if (url) window.localStorage.setItem(SHEET_KEY, url);
      else window.localStorage.setItem(SHEET_KEY, "off");
    } catch (e) { /* ignore */ }
  }

  function fetchSheet(body) {
    var url = sheetUrl();
    if (!url) return Promise.reject(new Error("먼저 웹 앱 URL을 저장해 주세요"));
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  /* 시트에서 온 항목 합치기 — 지운 항목(tombstone)은 되살리지 않음. 새로 더해진 건수를 돌려줌. */
  function applyIncoming(incoming) {
    var before = {};
    store.entries.forEach(function (e) { before[e.id] = true; });
    var clean = (incoming || []).map(normalizeEntry).filter(function (e) {
      return e.id && e.topic && store.deleted.indexOf(e.id) < 0;
    });
    store.entries = mergeEntries(store.entries, clean).filter(function (e) {
      return store.deleted.indexOf(e.id) < 0;
    });
    saveStore();
    renderBoard();
    renderArchive();
    var added = 0;
    store.entries.forEach(function (e) { if (!before[e.id]) added++; });
    return added;
  }

  function pushToSheet(auto) {
    var url = sheetUrl();
    if (!url) { if (!auto) toast("먼저 웹 앱 URL을 저장해 주세요"); return; }
    if (!window.fetch) { if (!auto) toast("이 브라우저에서는 시트 동기화를 쓸 수 없어요"); return; }
    setText(els["sheets-state"], "시트로 보내는 중…");
    fetchSheet({ action: "sync", entries: store.entries, deleted: store.deleted }).then(function (res) {
      if (res && Array.isArray(res.entries)) {
        applyIncoming(res.entries);
      }
      setText(els["sheets-state"], "✅ 시트 동기화 완료 · " + new Date().toLocaleTimeString("ko-KR") + " · 현황 " + store.entries.length + "건");
      if (!auto) toast("시트에 보냈어요");
    }).catch(function (err) {
      setText(els["sheets-state"], "⚠️ 시트 연결 실패: " + err.message + " — 배포 설정(액세스: 모든 사용자)을 확인해 주세요.");
      if (!auto) toast("시트 연결에 실패했어요");
    });
  }

  var lastPull = 0;
  var pulling = false;

  /* opts.silent: 자동 동기화(토스트·‘가져오는 중’ 표시 없이 반영)
     opts.minGap: 이 간격 안에서 다시 부르면 건너뜀(자동 호출 남발 방지) */
  function pullFromSheet(opts) {
    var o = opts || {};
    var silent = !!o.silent;
    var gap = typeof o.minGap === "number" ? o.minGap : (silent ? 15000 : 0);
    if (!sheetUrl()) { if (!silent) setText(els["sheets-state"], "먼저 웹 앱 URL을 저장해 주세요."); return; }
    if (!window.fetch || pulling) return;
    var now = new Date().getTime();
    if (now - lastPull < gap) return;
    pulling = true;
    if (!silent) setText(els["sheets-state"], "시트에서 가져오는 중…");
    fetchSheet({ action: "pull" }).then(function (res) {
      pulling = false;
      lastPull = new Date().getTime();
      var incoming = (res && res.entries) || [];
      var added = applyIncoming(incoming);
      var stamp = new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
      setText(els["sheets-state"], "✅ 시트 연결됨 · " + stamp + " 기준 시트 " + incoming.length + "건 · 이 기기 " +
        store.entries.length + "건" + (added ? " (새 항목 " + added + "건 반영)" : ""));
      if (!silent) toast("시트에서 가져왔어요");
    }).catch(function (err) {
      pulling = false;
      setText(els["sheets-state"], "⚠️ 가져오기 실패: " + err.message + " — 배포 설정(액세스: 모든 사용자)을 확인해 주세요.");
      if (!silent) toast("시트 연결에 실패했어요");
    });
  }

  /* ---------- Apps Script 코드 ---------- */
  var APPS_SCRIPT = [
    "/* 캐릭터모음집 공동 현황 — 구글 시트 동기화 웹앱",
    "   ① 구글 시트 새로 만들기 → 확장 프로그램 → Apps Script → 이 코드 붙여넣기 → 저장",
    "   ② 배포 → 새 배포 → 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포",
    "   ③ 나온 웹 앱 URL을 대시보드 '동기화' 탭에 붙여넣기 */",
    "",
    "var SHEET_NAME = 'board';",
    "",
    "function getSheet_() {",
    "  var ss = SpreadsheetApp.getActiveSpreadsheet();",
    "  var sh = ss.getSheetByName(SHEET_NAME);",
    "  if (!sh) {",
    "    sh = ss.insertSheet(SHEET_NAME);",
    "    sh.appendRow(['id','channel','collabId','topic','date','status','url','memo','updated']);",
    "  }",
    "  return sh;",
    "}",
    "",
    "function fmt_(v) {",
    "  if (v === null || v === undefined) return '';",
    "  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');",
    "  var s = String(v).trim();",
    "  if (!s) return '';",
    "  var m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})/);",
    "  if (m) return m[1] + '-' + m[2] + '-' + m[3];",
    "  var d = new Date(s);",
    "  if (!isNaN(d.getTime())) return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');",
    "  return s;",
    "}",
    "",
    "function readAll_() {",
    "  var sh = getSheet_();",
    "  var values = sh.getDataRange().getValues();",
    "  var out = [];",
    "  for (var i = 1; i < values.length; i++) {",
    "    var r = values[i];",
    "    if (!r[0]) continue;",
    "    out.push({",
    "      id: String(r[0]), channel: String(r[1] || 'blog'), collabId: String(r[2] || ''),",
    "      topic: String(r[3] || ''), date: fmt_(r[4]), status: String(r[5] || '예정'),",
    "      url: String(r[6] || ''), memo: String(r[7] || ''), updated: String(r[8] || '')",
    "    });",
    "  }",
    "  return out;",
    "}",
    "",
    "function writeAll_(entries) {",
    "  var sh = getSheet_();",
    "  sh.clearContents();",
    "  sh.appendRow(['id','channel','collabId','topic','date','status','url','memo','updated']);",
    "  for (var i = 0; i < entries.length; i++) {",
    "    var e = entries[i];",
    "    sh.appendRow([e.id, e.channel, e.collabId || '', e.topic, e.date, e.status, e.url || '', e.memo || '', e.updated || '']);",
    "  }",
    "}",
    "",
    "function json_(obj) {",
    "  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);",
    "}",
    "",
    "function doGet(e) {",
    "  return json_({ ok: true, entries: readAll_() });",
    "}",
    "",
    "function doPost(e) {",
    "  var body = {};",
    "  try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { body = {}; }",
    "  if (body.action === 'pull') return json_({ ok: true, entries: readAll_() });",
    "",
    "  var lock = LockService.getScriptLock();",
    "  try { lock.waitLock(20000); } catch (err) { /* 잠금을 못 잡아도 이번 쓰기는 진행 */ }",
    "  try {",
    "    var map = {};",
    "    readAll_().forEach(function (r) { map[r.id] = r; });",
    "    (body.deleted || []).forEach(function (id) { if (id) delete map[String(id)]; });",
    "    (body.entries || []).forEach(function (e2) {",
    "      if (!e2 || !e2.id) return;",
    "      var cur = map[e2.id];",
    "      if (!cur || String(e2.updated || '') >= String(cur.updated || '')) map[e2.id] = e2;",
    "    });",
    "    var merged = Object.keys(map).map(function (k) { return map[k]; });",
    "    merged.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });",
    "    writeAll_(merged);",
    "    return json_({ ok: true, count: merged.length, entries: merged });",
    "  } finally {",
    "    try { lock.releaseLock(); } catch (err2) { /* ignore */ }",
    "  }",
    "}"
  ].join("\n");

  function openScript() {
    setText(els["script-code"], APPS_SCRIPT);
    show(els["script-modal"], true);
  }

  /* ---------- 이벤트 ---------- */
  function wire() {
    els.tabs.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest("button[data-tab]") : null;
      if (t) setTab(t.getAttribute("data-tab"));
    });

    els.q.addEventListener("input", function () { state.q = els.q.value; renderArchive(); });
    els["q-clear"].addEventListener("click", function () {
      state.q = ""; els.q.value = ""; renderArchive();
      if (els.q.focus) els.q.focus();
    });
    els["char-chips"].addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-char]") : null;
      if (!b) return;
      state.char = b.getAttribute("data-char");
      renderArchive();
    });
    els["region-chips"].addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-region]") : null;
      if (!b) return;
      state.region = b.getAttribute("data-region");
      renderArchive();
    });
    els.unwritten.addEventListener("click", function () {
      state.unwritten = !state.unwritten;
      els.unwritten.setAttribute("aria-pressed", state.unwritten ? "true" : "false");
      renderArchive();
    });

    els["pick-other"].addEventListener("click", function () { setTab("archive"); });
    els["free-box"].addEventListener("toggle", function () {
      state.free = els["free-box"].open;
      renderTopic();
    });
    els["gen-run"].addEventListener("click", runGenerate);
    els["gen-clear"].addEventListener("click", function () {
      ["fb-topic", "fb-brand", "fb-price", "fb-period", "fb-channel", "fb-url", "fb-lineup", "fb-feature"].forEach(function (id) {
        if (els[id]) els[id].value = "";
      });
      state.out = null;
      show(els.out, false);
      setText(els["gen-hint"], "비웠어요. 아카이브에서 소식을 고르거나 자유 주제를 적어 주세요.");
    });
    els["out-copy"].addEventListener("click", function () {
      copyText(els["out-text"].value, "글 전체를 복사했어요");
    });
    els["out-board"].addEventListener("click", prefillFromSelection);

    els["entry-form"].addEventListener("submit", function (ev) {
      ev.preventDefault();
      saveEntryFromForm();
    });
    els["f-cancel"].addEventListener("click", function () { resetForm(); });
    els["board-list"].addEventListener("click", function (ev) {
      var ed = ev.target && ev.target.closest ? ev.target.closest("button[data-edit]") : null;
      var del = ev.target && ev.target.closest ? ev.target.closest("button[data-del]") : null;
      if (ed) { var e1 = findEntry(ed.getAttribute("data-edit")); if (e1) fillForm(e1); return; }
      if (del) { deleteEntry(del.getAttribute("data-del")); return; }
    });
    els["board-who"].addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-who]") : null;
      if (!b) return;
      state.boardWho = b.getAttribute("data-who");
      renderBoard();
    });
    els["board-status-chips"].addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-status]") : null;
      if (!b) return;
      state.boardStatus = b.getAttribute("data-status");
      renderBoard();
    });
    els["board-q"].addEventListener("input", function () { state.boardQ = els["board-q"].value; renderBoard(); });

    els["export-code"].addEventListener("click", exportCode);
    els["export-copy"].addEventListener("click", function () {
      if (!els["export-out"].value) { exportCode(); return; }
      copyText(els["export-out"].value, "현황 코드를 복사했어요");
    });
    els["export-download"].addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(payload(), null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "characterszip-board-" + todayISO() + ".json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast("JSON 파일을 내려받았어요");
    });
    els["import-merge"].addEventListener("click", function () { importCode("merge"); });
    els["import-replace"].addEventListener("click", function () { importCode("replace"); });

    els["sheets-save"].addEventListener("click", function () {
      var url = String(els["sheets-url"].value || "").trim();
      if (url && !/^https:\/\/script\.google\.com\//.test(url)) {
        setText(els["sheets-state"], "웹 앱 URL은 https://script.google.com/macros/s/…/exec 형식이어야 해요.");
        return;
      }
      setSheetUrl(url);
      setText(els["sync-status"], url ? "이 기기 저장 + 구글 시트 자동 동기화 중" : "이 기기 저장(localStorage)만 사용 중");
      setText(els["sheets-state"], url ? "저장했어요. 이제 현황을 저장하면 시트로도 보냅니다." : "연결을 해제했어요 — 이 기기에만 저장됩니다.");
      toast(url ? "시트 URL을 저장했어요" : "시트 연결을 해제했어요");
      if (url) pullFromSheet({ silent: false, minGap: 0 });
    });
    els["sheets-pull"].addEventListener("click", function () { pullFromSheet({ minGap: 0 }); });
    els["sheets-push"].addEventListener("click", function () { pushToSheet(false); });
    els["script-open"].addEventListener("click", openScript);
    els["script-close"].addEventListener("click", function () { show(els["script-modal"], false); });
    els["script-modal"].addEventListener("click", function (ev) {
      if (ev.target === els["script-modal"]) show(els["script-modal"], false);
    });
    els["script-copy"].addEventListener("click", function () { copyText(APPS_SCRIPT, "Apps Script 코드를 복사했어요"); });
  }

  /* ---------- 테스트 훅 ---------- */
  var G = window.CZGen;
  window.__CHARACTERSZIP__ = {
    getState: function () { return state; },
    getItems: function () { return collabs; },
    getBoard: function () { return store; },
    getProfile: function () { return profile; },
    selectItem: selectItem,
    generate: runGenerate,
    outValue: function () { return els["out-text"] ? els["out-text"].value : ""; },
    setTab: setTab,
    renderArchive: renderArchive,
    filtered: filteredItems,
    appsScript: function () { return APPS_SCRIPT; },
    exportPayload: payload
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
