#!/usr/bin/env python3
"""app.js 스모크 테스트 — 실제 브라우저 대신 최소 DOM을 흉내 내 QuickJS에서 앱을 돌린다.

검사 항목
  1) 기본 진입(최신 날짜) · 카드 수 · 탭/날짜 칩 카운트
  2) 전체 날짜 + 카테고리 필터
  3) 키워드 검색 · 선택 날짜에 결과가 없을 때 전체 날짜 자동 확장
  4) 검색어에 HTML/스크립트를 넣어도 텍스트로만 그려지는지(XSS)
  5) 출처 칩 target/rel, '더 보기' 토글, 빈 결과/에러 화면
  6) ✅ 오늘 업무 뷰 — 오늘 일정·TOP 5 체크·직접 추가·저장
  7) 📅 캘린더 뷰 — 월 그리드·오늘 강조·날짜 상세·필터·달 이동
  8) 📰 단신·아이디어 뷰 — 날짜별 접이식·검색
  9) 💰 월별 수입 뷰

기대값은 data/briefs.json 에서 계산한다(브리핑이 하루 늘어도 깨지지 않게).
사용법: python3 site/morning-brief/tools/dom_smoke_test.py
필요: pip install quickjs
"""
import json
import os
import re
import sys

import quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(HERE, ".."))
DATA = json.load(open(os.path.join(SITE, "data", "briefs.json"), encoding="utf-8"))
APP = open(os.path.join(SITE, "app.js"), encoding="utf-8").read()

DOM_STUB = r"""
(function () {
  function TextNode(text) { this.nodeType = 3; this.text = String(text); this.parentNode = null; }
  TextNode.prototype.textContent = function () { return this.text; };

  function Node(tag) {
    this.tagName = String(tag || "").toUpperCase();
    this.childNodes = [];
    this.attributes = {};
    this.listeners = {};
    this.id = "";
    this.hidden = false;
    this.type = "";
    this.value = "";
    this.checked = false;
    this.open = false;
    this.parentNode = null;
  }
  ["href", "target", "rel", "src", "type", "name", "content"].forEach(function (prop) {
    Object.defineProperty(Node.prototype, prop, {
      get: function () { return this.attributes[prop] || ""; },
      set: function (v) { this.attributes[prop] = String(v); }
    });
  });
  Node.prototype.appendChild = function (child) {
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  };
  Node.prototype.removeChild = function (child) {
    var i = this.childNodes.indexOf(child);
    if (i >= 0) {
      this.childNodes.splice(i, 1);
      child.parentNode = null;
    }
    return child;
  };
  Node.prototype._text = function () {
    var out = "";
    for (var i = 0; i < this.childNodes.length; i++) {
      var c = this.childNodes[i];
      out += (c.nodeType === 3) ? c.text : c._text();
    }
    return out;
  };
  Object.defineProperty(Node.prototype, "textContent", {
    get: function () { return this._text(); },
    set: function (v) { this.childNodes = [new TextNode(v)]; }
  });
  Object.defineProperty(Node.prototype, "className", {
    get: function () { return this.attributes["class"] || ""; },
    set: function (v) { this.attributes["class"] = String(v); }
  });
  Object.defineProperty(Node.prototype, "classList", {
    get: function () {
      var self = this;
      function list() { return (self.attributes["class"] || "").split(/\s+/).filter(Boolean); }
      return {
        add: function (c) { var l = list(); if (l.indexOf(c) < 0) l.push(c); self.attributes["class"] = l.join(" "); },
        remove: function (c) { self.attributes["class"] = list().filter(function (x) { return x !== c; }).join(" "); },
        contains: function (c) { return list().indexOf(c) >= 0; },
        toggle: function (c, force) {
          var has = this.contains(c);
          var want = (force === undefined) ? !has : !!force;
          if (want) this.add(c); else this.remove(c);
          return want;
        }
      };
    }
  });
  Node.prototype.setAttribute = function (k, v) {
    if (k === "class") { this.className = v; return; }
    this.attributes[k] = String(v);
  };
  Node.prototype.getAttribute = function (k) {
    if (k === "class") return this.className;
    return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
  };
  Node.prototype.addEventListener = function (type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  };
  Node.prototype.dispatch = function (type, ev) {
    (this.listeners[type] || []).forEach(function (fn) { fn(ev || { type: type, target: this, preventDefault: function () {} }); });
  };
  Node.prototype.getBoundingClientRect = function () { return { top: 0, bottom: 96, left: 0, width: 390 }; };
  Node.prototype.scrollIntoView = function () {};
  Node.prototype.focus = function () {};
  Node.prototype.blur = function () {};
  Node.prototype.querySelector = function (sel) {
    var m = /^\[([\w-]+)="(.*)"\]$/.exec(sel);
    var cls = sel.charAt(0) === "." ? sel.slice(1) : null;
    function hasClass(node, name) {
      return (" " + (node.getAttribute("class") || "") + " ").indexOf(" " + name + " ") >= 0;
    }
    function walk(node) {
      for (var i = 0; i < node.childNodes.length; i++) {
        var c = node.childNodes[i];
        if (c.nodeType === 3) continue;
        if (m && c.getAttribute(m[1]) === m[2]) return c;
        if (cls && hasClass(c, cls)) return c;
        var found = walk(c);
        if (found) return found;
      }
      return null;
    }
    return walk(this);
  };
  Node.prototype.querySelectorAll = function (sel) {
    var tag = sel.toUpperCase();
    var out = [];
    (function walk(node) {
      for (var i = 0; i < node.childNodes.length; i++) {
        var c = node.childNodes[i];
        if (c.nodeType === 3) continue;
        if (c.tagName === tag) out.push(c);
        walk(c);
      }
    })(this);
    return out;
  };

  var ids = {};
  ["tabs", "dates", "results", "status", "search-input", "search-clear",
   "theme-toggle", "app-header", "platform-bar", "hub-links", "brief-tools", "cats",
   "today-chip", "footer-meta", "search-form"].forEach(function (id) {
    var n = new Node(id === "search-input" ? "input" : "div");
    n.id = id;
    ids[id] = n;
  });

  var meta = new Node("meta");
  meta.setAttribute("name", "theme-color");
  meta.setAttribute("content", "#FFFBF9");

  globalThis.document = {
    readyState: "complete",
    documentElement: new Node("html"),
    listeners: {},
    createElement: function (tag) { return new Node(tag); },
    createTextNode: function (t) { return new TextNode(t); },
    querySelector: function (sel) {
      if (sel === 'meta[name="theme-color"]') return meta;
      if (sel.charAt(0) === "#") return ids[sel.slice(1)] || null;
      return null;
    },
    getElementById: function (id) { return ids[id] || null; },
    addEventListener: function (type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  };
  globalThis.__ids = ids;
  globalThis.__meta = meta;

  globalThis.window = {
    scrollY: 0,
    scrollTo: function () {},
    matchMedia: function () { return { matches: false, addEventListener: function () {} }; },
    setTimeout: function (fn) { fn(); return 1; },
    clearTimeout: function () {},
    addEventListener: function () {},
    __BRIEFS__: null
  };
  globalThis.matchMedia = globalThis.window.matchMedia;
  globalThis.localStorage = {
    _d: {},
    getItem: function (k) { return this._d[k] || null; },
    setItem: function (k, v) { this._d[k] = String(v); },
    removeItem: function (k) { delete this._d[k]; }
  };
  globalThis.setTimeout = globalThis.window.setTimeout;
  globalThis.clearTimeout = globalThis.window.clearTimeout;
  globalThis.__text = function (node) { return node.nodeType === 3 ? node.text : node._text(); };
  globalThis.__find = function (node, pred, out) {
    out = out || [];
    for (var i = 0; i < node.childNodes.length; i++) {
      var c = node.childNodes[i];
      if (c.nodeType === 3) continue;
      if (pred(c)) out.push(c);
      globalThis.__find(c, pred, out);
    }
    return out;
  };
  globalThis.__hasClass = function (node, cls) {
    return (" " + (node.getAttribute("class") || "") + " ").indexOf(" " + cls + " ") >= 0;
  };
})();
"""

HELPERS = r"""
function drain() {}
globalThis.__cards = function () {
  return globalThis.__find(document.getElementById("results"), function (n) {
    return globalThis.__hasClass(n, "card");
  });
};
globalThis.__chips = function () {
  return globalThis.__find(document.getElementById("results"), function (n) {
    return grand(n, "chip");
  });
};
function grand(n, cls) { return globalThis.__hasClass(n, cls); }
globalThis.__tabs = function () {
  return globalThis.__find(document.getElementById("tabs"), function (n) { return n.tagName === "BUTTON"; });
};
globalThis.__dateChips = function () {
  return globalThis.__find(document.getElementById("dates"), function (n) { return n.tagName === "BUTTON"; });
};
globalThis.__textOf = function (id) {
  return globalThis.__text(document.getElementById(id));
};
globalThis.__byClass = function (cls) {
  return globalThis.__find(document.getElementById("results"), function (n) { return globalThis.__hasClass(n, cls); });
};
globalThis.__views = function () {
  return globalThis.__find(document.getElementById("tabs"), function (n) { return n.tagName === "BUTTON"; });
};
globalThis.__cats = function () {
  return globalThis.__find(document.getElementById("cats"), function (n) { return n.tagName === "BUTTON"; });
};
"""


def new_context(fetch_mode, data_obj=None, storage=None):
    ctx = quickjs.Context()
    ctx.eval(DOM_STUB)
    ctx.eval(HELPERS)
    if storage:
        for key, value in storage.items():
            ctx.eval("localStorage.setItem(%s, %s);" % (
                json.dumps(key, ensure_ascii=False),
                json.dumps(json.dumps(value, ensure_ascii=False), ensure_ascii=False)))
    payload = json.dumps(data_obj if data_obj is not None else DATA, ensure_ascii=False)
    if fetch_mode == "ok":
        ctx.eval("globalThis.fetch = function(){ return Promise.resolve({ ok:true, json:function(){ return Promise.resolve(%s); } }); };" % payload)
    elif fetch_mode == "fallback":
        ctx.eval("globalThis.window.__BRIEFS__ = %s;" % payload)
        ctx.eval("globalThis.fetch = function(){ return Promise.reject(new Error('file:// blocked')); };")
    else:
        ctx.eval("globalThis.fetch = function(){ return Promise.reject(new Error('network down')); };")
    ctx.eval(APP)
    # 마이크로태스크 처리
    for _ in range(60):
        if not ctx.execute_pending_job():
            break
    return ctx


results = []


def check(name, got, want):
    ok = got == want
    results.append(ok)
    print(("  ✓ " if ok else "  ✗ ") + name + ("" if ok else f"  (got {got!r}, want {want!r})"))


def plain(text):
    return str(text or "").replace("**", "")


def tab_text(el):
    return el


def view_i(ctx, label):
    """뷰 탭(오늘 업무·캘린더·모닝 브리핑·단신·아이디어·월별 수입) 위치."""
    idx = ctx.eval("__views().findIndex(function(t){ return __text(t).indexOf(%s) >= 0; })"
                   % json.dumps(label, ensure_ascii=False))
    if idx < 0:
        raise SystemExit("뷰 탭을 찾지 못했습니다: " + label)
    return idx


def cat_i(ctx, label):
    """브리핑 카테고리 칩 위치."""
    idx = ctx.eval("__cats().findIndex(function(t){ return __text(t).indexOf(%s) >= 0; })"
                   % json.dumps(label, ensure_ascii=False))
    if idx < 0:
        raise SystemExit("카테고리 칩을 찾지 못했습니다: " + label)
    return idx


# ---- 기대값은 실제 데이터에서 계산한다 ----
import calendar as _calendar
import datetime as _dt

BRIEFS = DATA["briefs"]                      # 최신순
LATEST_DATE = DATA["latestDate"]
LATEST = next(b for b in BRIEFS if b["date"] == LATEST_DATE)
TODOS = DATA.get("todos")
TODOS_ITEMS = (TODOS or {}).get("items") or []
INCOME = DATA.get("income")
INCOME_MONTHS = (INCOME or {}).get("months") or []
CAL = DATA.get("calendar")
CAL_EVENTS = (CAL or {}).get("events") or []
CAL_CATS = (CAL or {}).get("categories") or []


def fmt_date(date):
    return date[5:].replace("-", ".")


def py_month_key():
    return _dt.date.today().strftime("%Y-%m")


def py_today():
    return _dt.date.today().isoformat()


def iso_add(iso, days):
    return (_dt.date.fromisoformat(iso) + _dt.timedelta(days=days)).isoformat()


def iso_wd(iso):
    return _dt.date.fromisoformat(iso).weekday()      # 0=월


WEEK = ["월", "화", "수", "목", "금", "토", "일"]


def month_label(key):
    y, m = key.split("-")
    return f"{int(y)}년 {int(m)}월"


def cal_last(ev):
    return iso_add(ev["end"], -1) if ev["end"] > ev["start"] else ev["start"]


def cal_covers(ev, iso):
    return ev["start"] <= iso <= cal_last(ev)


def cal_on(iso):
    out = [ev for ev in CAL_EVENTS if cal_covers(ev, iso)]
    out.sort(key=lambda e: (0 if e["allDay"] else 1, e.get("startTime") or "", e["title"]))
    return out


def cal_upcoming(key):
    today = py_today()
    wd = iso_wd(today)
    week_from, week_to = iso_add(today, -wd), iso_add(today, -wd + 6)
    picks = []
    for ev in CAL_EVENTS:
        last = cal_last(ev)
        if key == "today":
            if cal_covers(ev, today):
                picks.append(ev)
        elif key == "week":
            if last >= week_from and ev["start"] <= week_to:
                picks.append(ev)
        else:
            if last < today:
                continue
            if key in ("deadline", "settlement", "payment") and ev["category"] != key:
                continue
            picks.append(ev)
    picks.sort(key=lambda e: (e["start"], 0 if e["allDay"] else 1, e.get("startTime") or "", e["title"]))
    return picks[:14] if key == "upcoming" else picks


if INCOME_MONTHS:
    DEFAULT_MONTH = next((m["month"] for m in INCOME_MONTHS if m["month"] == py_month_key()), None) \
        or INCOME_MONTHS[-1]["month"]
else:
    DEFAULT_MONTH = ""


def month_obj(key):
    return next((m for m in INCOME_MONTHS if m["month"] == key), None)


def income_row_count(key):
    meta = month_obj(key)
    return len(meta["items"]) if meta else 0


INCOME_ROWS = income_row_count(DEFAULT_MONTH)
TODOS_OPEN = len(TODOS_ITEMS)
TODAY_CAL = cal_on(py_today())


def view_text(counts, todos_open, income_count, cal_today):
    parts = []
    if TODOS:
        parts.append("✅오늘 업무%d" % todos_open)
    if CAL_EVENTS:
        parts.append("📅캘린더" + (str(cal_today) if cal_today else ""))
    parts.append("☀️모닝 브리핑")
    parts.append("📰단신·아이디어")
    if INCOME_MONTHS:
        parts.append("💰월별 수입%d" % income_count)
    return "|".join(parts)


def count_cat(days, cat):
    return sum(1 for d in days for i in d["items"] if i["category"] == cat)


def month_key_of(iso):
    return iso[:7]


CAL_MONTH = month_key_of(py_today()) if CAL_EVENTS and \
    (CAL.get("range") or {}).get("from", "0000") <= py_today() <= iso_add((CAL.get("range") or {}).get("to", "9999"), -1) \
    else ((CAL.get("range") or {}).get("from", "2026-11-01")[:7])


def pg_cells(key):
    y, m = key.split("-")
    y, m = int(y), int(m)
    off = _dt.date(y, m, 1).weekday()
    days = _calendar.monthrange(y, m)[1]
    total = off + days
    while total % 7:
        total += 1
    return total


print("[1] 브랜딩 · 플랫폼 허브 · 기본 진입(모닝 브리핑)")
INDEX = open(os.path.join(SITE, "index.html"), encoding="utf-8").read()
check("title 브랜드", "<title>은빈 아카이브 · 내 전용 업무 플랫폼</title>" in INDEX, True)
check("header 브랜드", "은빈 아카이브" in INDEX and "내 전용 업무 플랫폼" in INDEX, True)
check("accounts 링크", "everythingtokitty--house.github.io/accounts/" in APP, True)
MANIFEST = json.load(open(os.path.join(SITE, "manifest.webmanifest"), encoding="utf-8"))
check("manifest 이름", MANIFEST["name"], "은빈 아카이브")
check("manifest 짧은 이름", MANIFEST["short_name"], "은빈 아카이브")

ctx = new_context("ok")
latest_items = LATEST["items"]
check("latest view cards", ctx.eval("__cards().length"), len(latest_items))
check("status", ctx.eval("__textOf('status')"),
      f"{fmt_date(LATEST_DATE)} {LATEST['weekday']} · 전체 카테고리 · 이슈 {len(latest_items)}건")
check("headline rendered",
      ctx.eval("__textOf('results').indexOf(%s) >= 0" % json.dumps(plain(LATEST["headline"])[:12], ensure_ascii=False)),
      True)
check("뷰 탭 5개", ctx.eval("__views().map(function(t){return __text(t)}).join('|')"),
      view_text({"all": len(latest_items)}, TODOS_OPEN, INCOME_ROWS, len(TODAY_CAL)))
check("브리핑 뷰 선택", ctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(ctx, "모닝 브리핑")), "true")
check("카테고리 칩 4개", ctx.eval("__cats().map(function(t){return __text(t)}).join('|')"),
      "전체%d|🔥 국내 화제%d|📊 마케터 뉴스%d|🤖 AI 정보%d"
      % (len(latest_items), count_cat([LATEST], "trend"), count_cat([LATEST], "marketing"), count_cat([LATEST], "ai")))
check("date chips", ctx.eval("__dateChips().length"), len(BRIEFS) + 1)
check("date chips visible", ctx.eval("document.getElementById('dates').hidden"), False)
check("tools visible", ctx.eval("document.getElementById('brief-tools').hidden"), False)
check("today chip", ctx.eval("__textOf('today-chip')"), fmt_date(py_today()) + " " + WEEK[iso_wd(py_today())])
check("hub 카드 2개", ctx.eval("__find(document.getElementById('hub-links'), function(n){return n.tagName==='A'}).length"), 2)
check("hub 계정 링크", ctx.eval(
    "__find(document.getElementById('hub-links'), function(n){return n.tagName==='A'})[0].getAttribute('href')"),
    "https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/accounts/")
check("hub 비더레인보우 링크", ctx.eval(
    "__find(document.getElementById('hub-links'), function(n){return n.tagName==='A'})[1].getAttribute('href')"),
    "https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/berainbow/")
check("hub 새 탭", ctx.eval("__find(document.getElementById('hub-links'), function(n){return n.tagName==='A'})"
                            ".every(function(a){return a.getAttribute('target')==='_blank' && "
                            "a.getAttribute('rel').indexOf('noopener')===0;})"), True)
check("hub 라벨", ctx.eval("__textOf('hub-links').indexOf('계정 대시보드') >= 0 && "
                           "__textOf('hub-links').indexOf('비더레인보우') >= 0"), True)
check("first card title",
      ctx.eval("__text(__find(__cards()[0], function(n){return __hasClass(n,'card-title')})[0])"),
      plain(latest_items[0]["title"]))
check("chips target blank", ctx.eval("__chips().every(function(c){return c.getAttribute('target')==='_blank' && c.getAttribute('rel').indexOf('noopener')===0;})"), True)
check("chips have href", ctx.eval("__chips().every(function(c){return /^https:\\/\\//.test(c.getAttribute('href')||'');})"), True)
check("insight box present", ctx.eval("__byClass('insight').length"),
      sum(1 for i in latest_items if i.get("insight")))
check("why box present", ctx.eval("__byClass('why').length"),
      sum(1 for i in latest_items if i.get("whyHot")))
check("clamped summary", ctx.eval("__byClass('is-clamped').length > 0"), True)
check("브리핑 뷰에 업무 패널 없음", ctx.eval("__byClass('todos').length"), 0)

print("[2] '전체 날짜' · 카테고리 칩")
ALL_ITEMS = sum(len(b["items"]) for b in BRIEFS)
ctx.eval("__dateChips()[0].dispatch('click')")
check("all dates cards", ctx.eval("__cards().length"), ALL_ITEMS)
check("all dates status", ctx.eval("__textOf('status')"),
      f"{len(BRIEFS)}일 전체 · 전체 카테고리 · 이슈 {ALL_ITEMS}건")
check("day sections", ctx.eval("__byClass('day').length"), len(BRIEFS))
ctx.eval("__cats()[%d].dispatch('click')" % cat_i(ctx, "AI 정보"))
check("AI chip cards", ctx.eval("__cards().length"), count_cat(BRIEFS, "ai"))
check("AI chip status", ctx.eval("__textOf('status')"),
      f"{len(BRIEFS)}일 전체 · 🤖 AI 정보 · 이슈 {count_cat(BRIEFS, 'ai')}건")
check("AI chip hides extras/ideas", ctx.eval("__byClass('extras').length + __byClass('ideas').length"), 0)
ctx.eval("__cats()[%d].dispatch('click')" % cat_i(ctx, "국내 화제"))
check("trend chip cards", ctx.eval("__cards().length"), count_cat(BRIEFS, "trend"))

print("[3] 검색 · 날짜 자동 확장")
ctx.eval("__cats()[%d].dispatch('click')" % cat_i(ctx, "전체"))
ctx.eval("__dateChips()[1].dispatch('click')")  # 최신 날짜
check("back to latest", ctx.eval("__cards().length"), len(latest_items))

latest_blob = plain(json.dumps(LATEST, ensure_ascii=False)).lower()
kw_in_latest = next(
    tok for item in latest_items
    for tok in re.findall(r"[가-힣]{2,}", item["title"])
    if tok.lower() in latest_blob)
ctx.eval("var i=document.getElementById('search-input'); i.value=%s; i.dispatch('input');"
         % json.dumps(kw_in_latest, ensure_ascii=False))
check("search cards > 0", ctx.eval("__cards().length") > 0, True)
check("search has mark", ctx.eval("__find(document.getElementById('results'), function(n){return n.tagName==='MARK'}).length > 0"), True)
check("search status", ctx.eval("__textOf('status')"),
      f"{fmt_date(LATEST_DATE)} {LATEST['weekday']} · 전체 카테고리 · 검색 결과 {ctx.eval('__cards().length')}건")
check("clear button shown", ctx.eval("document.getElementById('search-clear').hidden"), False)

kw_elsewhere = None
for brief in BRIEFS[1:]:
    for item in brief["items"]:
        for tok in re.findall(r"[가-힣]{3,}", item["title"]):
            if tok not in latest_blob:
                kw_elsewhere = tok
                break
        if kw_elsewhere:
            break
    if kw_elsewhere:
        break
if kw_elsewhere:
    ctx.eval("var i=document.getElementById('search-input'); i.value=%s; i.dispatch('input');"
             % json.dumps(kw_elsewhere, ensure_ascii=False))
    check("auto expand banner", ctx.eval("__byClass('banner').length"), 1)
    check("auto expand finds items", ctx.eval("__cards().length") > 0, True)
    check("expanded status scope", ctx.eval("__textOf('status')").startswith(f"{len(BRIEFS)}일 전체"), True)
else:
    print("  - 자동 확장 검사 건너뜀(다른 날짜에만 있는 키워드 없음)")

ctx.eval("var i=document.getElementById('search-input'); i.value='없는키워드zzz'; i.dispatch('input');")
check("empty state", ctx.eval("__byClass('empty').length"), 1)
check("empty state text", ctx.eval("__textOf('results').indexOf('검색 결과가 없습니다') >= 0"), True)

print("[4] XSS — 검색어/데이터가 텍스트로만 렌더")
payload = "<img src=x onerror=alert(1)><script>window.__pwned=1</script>"
ctx.eval("var i=document.getElementById('search-input'); i.value=%s; i.dispatch('input');" % json.dumps(payload))
check("no img element", ctx.eval("__find(document.getElementById('results'), function(n){return n.tagName==='IMG'}).length"), 0)
check("no script element", ctx.eval("__find(document.getElementById('results'), function(n){return n.tagName==='SCRIPT'}).length"), 0)
check("no pwn", ctx.eval("typeof window.__pwned"), "undefined")
check("payload kept as text", ctx.eval("__textOf('results').indexOf('onerror=alert(1)') >= 0"), True)

print("[5] '더 보기' 토글 · fallback · 에러 화면")
ctx.eval("var i=document.getElementById('search-input'); i.value=''; i.dispatch('input');")
ctx.eval("__dateChips()[1].dispatch('click')")
before = ctx.eval("__byClass('is-clamped').length")
check("clamped before", before > 0, True)
ctx.eval("var b=__byClass('more-btn')[0]; b.dispatch('click');")
after = ctx.eval("__byClass('is-clamped').length")
check("clamp toggles one card open", after, before - 1)
check("button label flipped", ctx.eval("__text(__byClass('more-btn')[0]).indexOf('접기') >= 0"), True)
ctx.eval("var b=__byClass('more-btn')[0]; b.dispatch('click');")
check("clamp toggles back", ctx.eval("__byClass('is-clamped').length"), before)

ctx2 = new_context("fallback")
check("fallback cards", ctx2.eval("__cards().length"), len(latest_items))
check("fallback footer",
      ctx2.eval("__textOf('footer-meta')").startswith(f"{len(BRIEFS)}일치 · 이슈 {ALL_ITEMS}건"), True)
check("footer 캘린더 건수", ("📅 일정 %d건" % len(CAL_EVENTS)) in ctx2.eval("__textOf('footer-meta')"), True)

ctx3 = new_context("fail")
check("error state", ctx3.eval("__byClass('error').length"), 1)
check("error mentions path", ctx3.eval("__textOf('results').indexOf('briefs.json') >= 0"), True)
check("error status", ctx3.eval("__textOf('status')"), "데이터 없음")

print("[6] ✅ 오늘 업무 뷰 — 오늘 일정 · TOP 5 체크 · 직접 추가 · 저장")
TODOS_KEY = "morningBrief.todos.v1"
if TODOS_ITEMS:
    n = len(TODOS_ITEMS)
    tctx = new_context("ok")
    tctx.eval("__views()[%d].dispatch('click')" % view_i(tctx, "오늘 업무"))
    check("todos view pressed", tctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(tctx, "오늘 업무")), "true")
    check("todos hides tools/dates", tctx.eval("document.getElementById('brief-tools').hidden && "
                                               "document.getElementById('dates').hidden"), True)
    check("todos status", tctx.eval("__textOf('status')"),
          "✅ 오늘 업무 · %d월 %d일 (%s) · 오늘 일정 %d건 · 남은 업무 %d건"
          % (_dt.date.today().month, _dt.date.today().day, WEEK[iso_wd(py_today())], len(TODAY_CAL), n))
    check("today title", tctx.eval("__text(__byClass('today-title')[0])"), "오늘 할 일과 일정")
    check("today stats", tctx.eval("__byClass('today-stat').length"), 3)
    check("today stats 일정", ("%d건" % len(TODAY_CAL)) in tctx.eval("__text(__byClass('today-stat')[0])"), True)
    check("today schedule items", tctx.eval("__byClass('cal-item').length"), len(TODAY_CAL))
    if TODAY_CAL:
        check("today schedule titles", tctx.eval("__byClass('cal-item-title').map(function(n){return __text(n)}).join('|')"),
              "|".join(e["title"] for e in TODAY_CAL))
    check("panel on today view", tctx.eval("__byClass('todos').length"), 1)
    check("panel id", tctx.eval("__byClass('todos')[0].id"), "todos-panel")
    check("panel kicker", tctx.eval("__text(__byClass('todos-kicker')[0])"), "✅ 은빈 님 오늘의 핵심 업무")
    check("panel title", tctx.eval("__text(__byClass('todos-title')[0])"), "오늘의 핵심 업무 TOP 5")
    check("panel meta has date",
          TODOS["date"][5:].replace("-", ".") in tctx.eval("__text(__byClass('todos-meta')[0])"), True)
    check("panel items", tctx.eval("__byClass('todo-item').length"), n)
    check("item titles", tctx.eval("__byClass('todo-title').map(function(n){return __text(n)}).join('|')"),
          "|".join(plain(i["title"]) for i in TODOS_ITEMS))
    check("item details", tctx.eval("__byClass('todo-detail').map(function(n){return __text(n)}).join('|')"),
          "|".join(plain(i["detail"]) for i in TODOS_ITEMS))
    check("item badges", tctx.eval("__byClass('todo-badge').map(function(n){return __text(n)}).join('|')"),
          "|".join(i["badge"] for i in TODOS_ITEMS))
    check("badge tones", tctx.eval("__byClass('todo-badge').map(function(n){return n.getAttribute('class')}).join('|')"),
          "|".join("todo-badge tone-" + i["tone"] for i in TODOS_ITEMS))
    check("checkbox per item", tctx.eval("__byClass('todo-box').length"), n)
    check("checkboxes start empty",
          tctx.eval("__byClass('todo-box').every(function(b){return b.type==='checkbox' && b.checked===false;})"), True)
    check("progress starts 0", tctx.eval("__text(__byClass('todo-progress-text')[0])"), "0 / %d 완료" % n)
    check("bar starts 0%", tctx.eval("__byClass('todo-bar-fill')[0].getAttribute('style')"), "width:0%")
    check("bar aria max", tctx.eval("__byClass('todo-bar')[0].getAttribute('aria-valuemax')"), str(n))
    check("add input present", tctx.eval("__byClass('todo-add-input').length"), 1)
    check("add button present", tctx.eval("__text(__byClass('todo-add-btn')[0])"), "추가")

    tctx.eval("var b=__byClass('todo-box')[0]; b.checked=true; b.dispatch('change');")
    check("check -> is-done", tctx.eval("__hasClass(__byClass('todo-item')[0],'is-done')"), True)
    check("check -> progress", tctx.eval("__text(__byClass('todo-progress-text')[0])"), "1 / %d 완료" % n)
    check("check -> bar width", tctx.eval("__byClass('todo-bar-fill')[0].getAttribute('style')"),
          "width:%d%%" % round(100 / n))
    check("check -> view badge", tctx.eval("__text(__views()[0])"), "✅오늘 업무%d" % (n - 1))
    saved = json.loads(tctx.eval("localStorage.getItem(%s)" % json.dumps(TODOS_KEY)))
    check("saved under date key", list(saved.keys()), [TODOS["date"]])
    check("saved done ids", ",".join(saved[TODOS["date"]]["done"]), TODOS_ITEMS[0]["id"])
    check("saved custom empty", saved[TODOS["date"]]["custom"], [])

    tctx.eval("__views()[%d].dispatch('click')" % view_i(tctx, "모닝 브리핑"))
    check("briefs view: panel hidden", tctx.eval("__byClass('todos').length"), 0)
    check("briefs view: cards", tctx.eval("__cards().length"), len(latest_items))
    tctx.eval("__views()[%d].dispatch('click')" % view_i(tctx, "오늘 업무"))
    check("check kept after view switch", tctx.eval("__hasClass(__byClass('todo-item')[0],'is-done')"), True)
    check("progress kept after view switch", tctx.eval("__text(__byClass('todo-progress-text')[0])"), "1 / %d 완료" % n)

    add_js = ("var i=__byClass('todo-add-input')[0]; i.value='올리브영 리뷰 3건'; "
              "__byClass('todo-add')[0].dispatch('submit', {preventDefault:function(){}});")
    tctx.eval(add_js)
    check("custom added", tctx.eval("__byClass('todo-item').length"), n + 1)
    check("custom badge", tctx.eval("__text(__byClass('todo-badge')[%d])" % n), "직접 추가")
    check("custom title", tctx.eval("__text(__byClass('todo-title')[%d])" % n), "올리브영 리뷰 3건")
    check("custom delete button", tctx.eval("__byClass('todo-del').length"), 1)
    check("custom progress total", tctx.eval("__text(__byClass('todo-progress-text')[0])"), "1 / %d 완료" % (n + 1))
    check("input cleared", tctx.eval("__byClass('todo-add-input')[0].value"), "")
    saved = json.loads(tctx.eval("localStorage.getItem(%s)" % json.dumps(TODOS_KEY)))
    check("custom saved", [c["title"] for c in saved[TODOS["date"]]["custom"]], ["올리브영 리뷰 3건"])

    tctx.eval("var i=__byClass('todo-add-input')[0]; i.value='   '; "
              "__byClass('todo-add')[0].dispatch('submit', {preventDefault:function(){}});")
    check("blank input ignored", tctx.eval("__byClass('todo-item').length"), n + 1)

    tctx.eval("__byClass('todo-del')[0].dispatch('click')")
    check("custom removed", tctx.eval("__byClass('todo-item').length"), n)
    saved = json.loads(tctx.eval("localStorage.getItem(%s)" % json.dumps(TODOS_KEY)))
    check("custom removed from storage", saved[TODOS["date"]]["custom"], [])

    xss = "<img src=x onerror=alert(1)>"
    tctx.eval("var i=__byClass('todo-add-input')[0]; i.value=%s; "
              "__byClass('todo-add')[0].dispatch('submit', {preventDefault:function(){}});"
              % json.dumps(xss, ensure_ascii=False))
    check("custom xss no img node",
          tctx.eval("__find(document.getElementById('results'), function(n){return n.tagName==='IMG'}).length"), 0)
    check("custom xss kept as text", tctx.eval("__textOf('results').indexOf('onerror=alert(1)') >= 0"), True)
    tctx.eval("__byClass('todo-del')[0].dispatch('click')")
    check("xss row removed", tctx.eval("__byClass('todo-item').length"), n)

    tctx.eval("__byClass('todo-box').forEach(function(b){ if(!b.checked){ b.checked=true; b.dispatch('change'); } });")
    check("all done progress", tctx.eval("__text(__byClass('todo-progress-text')[0])"), "%d / %d 완료 🎉" % (n, n))
    check("all done section class", tctx.eval("__hasClass(__byClass('todos')[0],'is-complete')"), True)
    check("all done view badge", tctx.eval("__text(__views()[0])"), "✅오늘 업무0")
    saved = json.loads(tctx.eval("localStorage.getItem(%s)" % json.dumps(TODOS_KEY)))

    reloaded = new_context("ok", storage={TODOS_KEY: saved})
    reloaded.eval("__views()[%d].dispatch('click')" % view_i(reloaded, "오늘 업무"))
    check("reload keeps progress",
          reloaded.eval("__text(__byClass('todo-progress-text')[0])"), "%d / %d 완료 🎉" % (n, n))
    check("reload keeps done style",
          reloaded.eval("__byClass('todo-item').every(function(li){return __hasClass(li,'is-done');})"), True)
    other = new_context("ok", storage={TODOS_KEY: {"2020-01-01": {"done": [TODOS_ITEMS[0]["id"]],
                                                                  "custom": [{"id": "c-old", "badge": "직접 추가",
                                                                               "title": "지난날 할 일", "detail": ""}]}}})
    other.eval("__views()[%d].dispatch('click')" % view_i(other, "오늘 업무"))
    check("other date ignored (progress)", other.eval("__text(__byClass('todo-progress-text')[0])"), "0 / %d 완료" % n)
    check("other date ignored (rows)", other.eval("__byClass('todo-item').length"), n)

    no_todos = json.loads(json.dumps(DATA))
    no_todos.pop("todos", None)
    no_todos["counts"].pop("todos", None)
    plain_ctx = new_context("ok", data_obj=no_todos)
    check("no todos -> no 업무 탭",
          plain_ctx.eval("__views().some(function(t){return __text(t).indexOf('오늘 업무') >= 0;})"), False)
    check("no todos -> 브리핑 탭 유지",
          plain_ctx.eval("__views().some(function(t){return __text(t).indexOf('모닝 브리핑') >= 0;})"), True)
    check("no todos -> cards intact", plain_ctx.eval("__cards().length"), len(latest_items))
    check("no todos -> no storage write",
          plain_ctx.eval("localStorage.getItem(%s)" % json.dumps(TODOS_KEY)), None)
else:
    print("  - todos 데이터가 없어 건너뜀")

print("[7] 📅 캘린더 뷰 — 월 그리드 · 오늘 강조 · 날짜 상세 · 필터")
if CAL_EVENTS:
    cctx = new_context("ok")
    cctx.eval("__views()[%d].dispatch('click')" % view_i(cctx, "캘린더"))
    check("calendar pressed", cctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(cctx, "캘린더")), "true")
    check("calendar hides tools/dates",
          cctx.eval("document.getElementById('brief-tools').hidden && document.getElementById('dates').hidden"), True)
    check("calendar status", cctx.eval("__textOf('status')"),
          "📅 캘린더 · %s · %d월 %d일 (%s) 선택 · 전체 일정 %d건"
          % (month_label(CAL_MONTH), _dt.date.today().month, _dt.date.today().day,
             WEEK[iso_wd(py_today())], len(CAL_EVENTS)))
    check("calendar hero title", cctx.eval("__text(__byClass('cal-hero-title')[0])"), month_label(CAL_MONTH) + " 일정")
    check("calendar stats", cctx.eval("__byClass('cal-stat').length"), 4)
    check("calendar stat 전체", cctx.eval("__text(__byClass('cal-stat')[3])"), "전체%d건" % len(CAL_EVENTS))
    check("calendar stat 오늘", cctx.eval("__text(__byClass('cal-stat')[2])"), "오늘%d건" % len(TODAY_CAL))
    check("월 제목", cctx.eval("__text(__byClass('cal-title')[0])"), month_label(CAL_MONTH))
    check("요일 머리글", cctx.eval("__byClass('cal-weekday').map(function(n){return __text(n)}).join('')"), "월화수목금토일")
    check("월 그리드 칸 수", cctx.eval("__byClass('cal-cell').length"), pg_cells(CAL_MONTH))
    check("오늘 칸 강조", cctx.eval("__byClass('cal-cell').filter(function(c){return __hasClass(c,'is-today')}).length"), 1)
    check("오늘 칸 날짜", cctx.eval("__byClass('cal-cell').filter(function(c){return __hasClass(c,'is-today')})[0].getAttribute('data-date')"),
          py_today())
    check("기본 선택 = 오늘",
          cctx.eval("__byClass('cal-cell').filter(function(c){return c.getAttribute('aria-pressed')==='true'})[0].getAttribute('data-date')"),
          py_today())
    check("날짜 상세 제목", cctx.eval("__text(__byClass('cal-day-title')[0])"),
          "%d월 %d일 (%s)" % (_dt.date.today().month, _dt.date.today().day, WEEK[iso_wd(py_today())]))
    check("날짜 상세 건수", cctx.eval("__text(__byClass('cal-day-count')[0])"), "%d건" % len(TODAY_CAL))
    check("날짜 상세 일정 수", cctx.eval("__byClass('cal-day-panel')[0].childNodes.length > 1"), True)
    if TODAY_CAL:
        check("오늘 일정 제목", cctx.eval("__byClass('cal-day-panel')[0].textContent.indexOf(%s) >= 0"
                                       % json.dumps(TODAY_CAL[0]["title"][:12], ensure_ascii=False)), True)

    # 일정이 2건인 날짜를 눌러 상세 확인 (그리드에 그려진 달 안에서 고른다 — 달이 바뀌면
    # 다른 달 날짜 셀이 없어 실패하므로 CAL_MONTH 범위로 제한한다)
    multi = None
    _my, _mm = CAL_MONTH.split("-")
    for _d in range(1, _calendar.monthrange(int(_my), int(_mm))[1] + 1):
        _iso = "%s-%02d" % (CAL_MONTH, _d)
        if len(cal_on(_iso)) >= 2:
            multi = _iso
            break
    if multi:
        cctx.eval("__byClass('cal-cell').filter(function(c){return c.getAttribute('data-date')==%s})[0].dispatch('click')"
                  % json.dumps(multi))
        expected = cal_on(multi)
        check("날짜 클릭 -> 선택", cctx.eval(
            "__byClass('cal-cell').filter(function(c){return c.getAttribute('aria-pressed')==='true'}).length"), 1)
        check("날짜 클릭 -> 상세 제목", cctx.eval("__text(__byClass('cal-day-title')[0])"),
              "%d월 %d일 (%s)" % (_dt.date.fromisoformat(multi).month, _dt.date.fromisoformat(multi).day,
                                  WEEK[iso_wd(multi)]))
        check("날짜 클릭 -> 상세 건수", cctx.eval("__text(__byClass('cal-day-count')[0])"), "%d건" % len(expected))
        check("날짜 클릭 -> 일정 제목",
              cctx.eval("__find(__byClass('cal-day-panel')[0], function(n){return __hasClass(n,'cal-item-title')})"
                        ".map(function(n){return __text(n)}).join('|')"),
              "|".join(e["title"] for e in expected))
        check("일정 배지",
              cctx.eval("__find(__byClass('cal-day-panel')[0], function(n){return __hasClass(n,'cal-badge')}).length"),
              len(expected))
        check("일정 카테고리 색", cctx.eval("__byClass('cal-item')[0].getAttribute('class').indexOf('cal-item--') >= 0"), True)
    # 일정 없는 날
    empty_day = None
    y, m = CAL_MONTH.split("-")
    for d in range(1, _calendar.monthrange(int(y), int(m))[1] + 1):
        iso = "%s-%02d" % (CAL_MONTH, d)
        if not cal_on(iso):
            empty_day = iso
            break
    if empty_day:
        cctx.eval("__byClass('cal-cell').filter(function(c){return c.getAttribute('data-date')==%s})[0].dispatch('click')"
                  % json.dumps(empty_day))
        check("일정 없는 날 안내", cctx.eval("__byClass('cal-day-panel')[0].textContent.indexOf('등록된 일정이 없습니다') >= 0"), True)

    # 다가오는 일정 목록 + 필터
    check("일정 필터 6개", cctx.eval("__byClass('cal-filter-btn').length"), 6)
    check("기본 필터 다가오는 일정", cctx.eval("__byClass('cal-filter-btn')[0].getAttribute('aria-pressed')"), "true")
    up = cal_upcoming("upcoming")
    check("다가오는 일정 수", cctx.eval("__byClass('cal-up-row').length"), len(up))
    if up:
        check("다가오는 첫 일정", up[0]["title"][:10] in cctx.eval("__text(__byClass('cal-up-row')[0])"), True)
        check("D-day 표시", cctx.eval("__byClass('cal-dday').length"), len(up))
    for label, key in (("오늘", "today"), ("이번 주", "week"), ("협업 마감", "deadline"),
                       ("정산", "settlement"), ("결제일", "payment")):
        idx = cctx.eval("__byClass('cal-filter-btn').findIndex(function(b){return __text(b)===%s})"
                        % json.dumps(label, ensure_ascii=False))
        cctx.eval("__byClass('cal-filter-btn')[%d].dispatch('click')" % idx)
        want = cal_upcoming(key)
        got = cctx.eval("__byClass('cal-up-row').length")
        if want:
            check("필터 %s 행 수" % label, got, len(want))
        else:
            check("필터 %s 빈 안내" % label, cctx.eval("__byClass('cal-upcoming')[0].textContent.indexOf('이 조건에 맞는 일정이 없습니다') >= 0"), True)
    check("필터 선택 표시", cctx.eval("__byClass('cal-filter-btn').filter(function(b){return b.getAttribute('aria-pressed')==='true'}).length"), 1)
    check("결제일 일정", [e["title"] for e in cal_upcoming("payment")],
          [e["title"] for e in CAL_EVENTS if e["category"] == "payment" and cal_last(e) >= py_today()])

    # 달 이동
    cctx.eval("__byClass('cal-filter-btn')[0].dispatch('click')")
    next_key = CAL_MONTH
    next_key = month_label(next_key)
    cctx.eval("__byClass('cal-nav')[1].dispatch('click')")
    if CAL_MONTH < ((CAL.get("range") or {}).get("to", "2027-02-01")[:7]):
        y2, m2 = CAL_MONTH.split("-")
        nm = int(m2) + 1
        ny = int(y2) + (1 if nm > 12 else 0)
        nm = 1 if nm > 12 else nm
        check("다음 달 제목", cctx.eval("__text(__byClass('cal-title')[0])"), f"{ny}년 {nm}월")
        cctx.eval("__byClass('cal-nav')[0].dispatch('click')")
        check("이전 달 복귀", cctx.eval("__text(__byClass('cal-title')[0])"), month_label(CAL_MONTH))
    # 범위 시작 달에서는 이전 달 버튼 비활성
    cctx.eval("__byClass('cal-today-btn')[0].dispatch('click')")
    check("오늘 버튼 -> 오늘 선택",
          cctx.eval("__byClass('cal-cell').filter(function(c){return c.getAttribute('aria-pressed')==='true'})[0].getAttribute('data-date')"),
          py_today())
    check("점 표시", cctx.eval("__byClass('cal-dot').length > 0"), True)

    # 다른 뷰로 이동하면 날짜 칩이 돌아온다
    cctx.eval("__views()[%d].dispatch('click')" % view_i(cctx, "모닝 브리핑"))
    check("leave calendar -> dates visible", cctx.eval("document.getElementById('dates').hidden"), False)
    check("leave calendar -> cards", cctx.eval("__cards().length"), len(latest_items))
    # 업무 뷰의 '캘린더에서 이번 주 보기' 버튼
    cctx.eval("__views()[0].dispatch('click')")
    cctx.eval("__byClass('today-jump')[0].dispatch('click')")
    check("today jump -> calendar", cctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(cctx, "캘린더")), "true")

    no_cal = json.loads(json.dumps(DATA))
    no_cal.pop("calendar", None)
    no_cal["counts"].pop("calendar", None)
    nctx = new_context("ok", data_obj=no_cal)
    check("no calendar -> no 캘린더 탭",
          nctx.eval("__views().some(function(t){return __text(t).indexOf('캘린더') >= 0;})"), False)
    check("no calendar -> cards intact", nctx.eval("__cards().length"), len(latest_items))
else:
    print("  - calendar 데이터가 없어 건너뜀")

print("[8] 📰 단신·아이디어 뷰")
ALL_EXTRAS = sum(len(b["extras"]) for b in BRIEFS)
ALL_IDEAS = sum(len(b["ideas"]) for b in BRIEFS)
ecctx = new_context("ok")
ecctx.eval("__views()[%d].dispatch('click')" % view_i(ecctx, "단신·아이디어"))
check("extras pressed", ecctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(ecctx, "단신·아이디어")), "true")
check("extras status", ecctx.eval("__textOf('status')"),
      "📰 단신·아이디어 · 최근 %d일 · 단신 %d건 · 아이디어 %d개" % (len(BRIEFS), ALL_EXTRAS, ALL_IDEAS))
check("extras hero count", ecctx.eval("__text(__byClass('extras-count')[0])"),
      "최근 %d일 · 단신 %d건 · 아이디어 %d개" % (len(BRIEFS), ALL_EXTRAS, ALL_IDEAS))
check("extras day groups", ecctx.eval("__byClass('extras-day').length"), len(BRIEFS))
check("최근 2일 펼침", ecctx.eval("__byClass('extras-day').filter(function(d){return d.open}).length"), 2)
check("extras blocks", ecctx.eval("__byClass('extra').length"), ALL_EXTRAS)
check("ideas lists", ecctx.eval("__byClass('ideas-list').length"),
      len([b for b in BRIEFS if b["ideas"]]))
check("extras view hides dates", ecctx.eval("document.getElementById('dates').hidden"), True)
check("extras view keeps search", ecctx.eval("document.getElementById('brief-tools').hidden"), False)
check("extras view hides cats", ecctx.eval("document.getElementById('cats').hidden"), True)
kw = None
for day in BRIEFS:
    for extra in day["extras"]:
        words = re.findall(r"[가-힣]{3,}", (extra.get("title") or "") + " " + (extra.get("body") or ""))
        if words:
            kw = words[0]
            break
    if kw:
        break
if kw:
    ecctx.eval("var i=document.getElementById('search-input'); i.value=%s; i.dispatch('input');"
               % json.dumps(kw, ensure_ascii=False))
    matched = sum(1 for d in BRIEFS for e in d["extras"]
                  if kw.lower() in plain((e.get("title") or "") + " " + (e.get("body") or "")).lower())
    check("extras 검색 -> 뷰 유지", ecctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(ecctx, "단신·아이디어")), "true")
    check("extras 검색 결과", ecctx.eval("__byClass('extra').length"), matched)
    check("extras 검색 시 모두 펼침",
          ecctx.eval("__byClass('extras-day').every(function(d){return d.open;})"), True)
    ecctx.eval("var i=document.getElementById('search-input'); i.value=''; i.dispatch('input');")

print("[9] 💰 월별 수입·정산 — 월급/월급 외 분리·구간 필터·입금일 타임라인")
INCOME_KEY = "morningBrief.income.v1"


def kind_items(month, cat):
    return [it for it in month["items"] if it["category"] == cat]


def kind_dates(month, cat):
    return "|".join(it["date"][5:7] + "/" + it["date"][8:10] if it["date"] else "날짜"
                    for it in kind_items(month, cat))


def comma(n):
    return format(n, ",")


def group_dates_js(cat):
    return ("__find(__byClass('income-group--%s')[0], function(n){"
            "return __hasClass(n,'income-date-md')}).map(function(n){return __text(n)}).join('|')" % cat)


if INCOME_MONTHS:
    meta = month_obj(DEFAULT_MONTH)
    totals = meta["totals"]
    salary_items = kind_items(meta, "salary")
    side_items = kind_items(meta, "side")
    ictx = new_context("ok")
    inc_idx = view_i(ictx, "월별 수입")
    check("income view index", inc_idx, 4)
    check("income tab label", ictx.eval("__text(__views()[%d])" % inc_idx),
          "💰월별 수입%d" % INCOME_ROWS)
    ictx.eval("__views()[%d].dispatch('click')" % inc_idx)
    check("income hides dates", ictx.eval("document.getElementById('dates').hidden"), True)
    check("income no briefing cards", ictx.eval("__cards().length"), 0)
    check("income status", ictx.eval("__textOf('status')"),
          "💰 월별 수입 · %s · %d건 · 입금일 순" % (meta["label"], INCOME_ROWS))
    check("income rows", ictx.eval("__byClass('income-row').length"), INCOME_ROWS)
    check("income title", ictx.eval("__text(__byClass('income-title')[0])"),
          meta["label"] + " 들어오는 돈")
    check("income main label", ictx.eval("__text(__byClass('income-main-label')[0])"),
          "이번 달 총수입 (예상 포함)")
    check("income main total", ictx.eval("__text(__byClass('income-main-value')[0])"),
          "%s원" % comma(totals["expectedTotal"]))

    check("income split cards", ictx.eval("__byClass('income-split-card').length"), 2)
    check("income split salary label", ictx.eval("__text(__byClass('income-split-card--salary')[0])"),
          "💼 월급%s원%s건" % (comma(totals["salaryTotal"]), totals["salaryCount"]))
    check("income split side label", ictx.eval("__text(__byClass('income-split-card--side')[0])"),
          "✨ 월급 외%s원%s건" % (comma(totals["sideTotal"]), totals["sideCount"]))
    check("income split salary value", ictx.eval("__text(__byClass('income-split-value')[0])"),
          "%s원" % comma(totals["salaryTotal"]))
    check("income split side value", ictx.eval("__text(__byClass('income-split-value')[1])"),
          "%s원" % comma(totals["sideTotal"]))
    check("income split bar segments", ictx.eval("__byClass('income-split-bar-seg').length"), 2)
    check("income split bar width",
          ictx.eval("__byClass('income-split-bar-seg--salary')[0].getAttribute('style').indexOf('width:') == 0"), True)

    check("income tiles", ictx.eval("__byClass('income-tile').length"), 4)
    check("income tile paid", ictx.eval("__text(__byClass('income-tile--paid')[0])"),
          "입금 완료%s원" % comma(totals["paidTotal"]))
    check("income tile overdue", ictx.eval("__text(__byClass('income-tile--overdue')[0])"),
          "미수·지연%s원" % comma(totals["overdueTotal"]))
    check("income pending alert", ictx.eval("__byClass('income-main-pending')[0].hidden"),
          totals.get("pending", 0) == 0)

    check("income bars", ictx.eval("__byClass('income-bar').length"), len(INCOME_MONTHS))
    check("income bar active", ictx.eval("__byClass('income-bar').filter(function(b){return __hasClass(b,'is-active')}).length"), 1)
    check("income bar salary segments", ictx.eval("__byClass('income-bar-seg--salary').length"), len(INCOME_MONTHS))
    check("income bar side segments", ictx.eval("__byClass('income-bar-seg--side').length"), len(INCOME_MONTHS))
    check("income bar legend", ictx.eval("__byClass('income-legend-item').length"), 2)
    check("income month chips pressed",
          ictx.eval("__byClass('income-month-chip').filter(function(b){return b.getAttribute('aria-pressed')==='true'}).length"), 1)

    check("income filter buttons", ictx.eval("__byClass('income-filter-btn').length"), 3)
    check("income filter all pressed",
          ictx.eval("__byClass('income-filter-btn')[0].getAttribute('aria-pressed')"), "true")
    expected_groups = sum(1 for cat in ("salary", "side") if kind_items(meta, cat))
    check("income groups", ictx.eval("__byClass('income-group').length"), expected_groups)
    if salary_items:
        check("income salary group title", ictx.eval("__text(__byClass('income-group-title')[0])"), "💼 월급")
        check("income salary group dates", ictx.eval(group_dates_js("salary")), kind_dates(meta, "salary"))
        check("income salary group note",
              ictx.eval("__text(__find(__byClass('income-group--salary')[0], function(n){"
                        "return __hasClass(n,'income-group-note')})[0])"),
              "%d건 · %s원" % (len(salary_items), comma(totals["salaryTotal"])))
    if side_items:
        check("income side group dates", ictx.eval(group_dates_js("side")), kind_dates(meta, "side"))
    check("income kind badges salary", ictx.eval("__byClass('income-kind--salary').length"), len(salary_items))
    check("income kind badges side", ictx.eval("__byClass('income-kind--side').length"), len(side_items))

    check("income date badges", ictx.eval("__byClass('income-date').length"), INCOME_ROWS)
    first_dated = next(it for it in (salary_items + side_items) if it["date"])
    check("income first date weekday", ictx.eval("__text(__byClass('income-date-week')[0])"),
          WEEK[_dt.date(int(first_dated["date"][:4]), int(first_dated["date"][5:7]),
                        int(first_dated["date"][8:10])).weekday()])
    check("income badges per status",
          ictx.eval("__byClass('income-badge--paid').length"),
          sum(1 for it in meta["items"] if it["status"] == "paid"))
    check("income amounts", ictx.eval("__byClass('income-amount-value').length"),
          sum(1 for it in meta["items"] if not it.get("amountTbd")))
    check("income tbd badge", ictx.eval("__byClass('income-amount-tbd').length"),
          sum(1 for it in meta["items"] if it.get("amountTbd")))
    check("income check buttons", ictx.eval("__byClass('income-check').length"),
          sum(1 for it in meta["items"] if it["status"] != "paid"))
    check("income fixed slots", ictx.eval("__byClass('income-fixed-row').length"), len(INCOME.get("fixed") or []))
    check("income fixed slot source", ictx.eval("__byClass('income-fixed-source')[0].value"),
          (INCOME.get("fixed") or [{}])[0].get("source", ""))
    check("income no storage write yet", ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY)), None)

    ictx.eval("__byClass('income-filter-btn')[1].dispatch('click')")
    check("filter salary rows", ictx.eval("__byClass('income-row').length"), len(salary_items))
    check("filter salary single group", ictx.eval("__byClass('income-group').length"), 1 if salary_items else 0)
    check("filter salary pressed",
          ictx.eval("__byClass('income-filter-btn')[1].getAttribute('aria-pressed')"), "true")
    check("filter saved", json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY))).get("kind"), "salary")
    ictx.eval("__byClass('income-filter-btn')[2].dispatch('click')")
    check("filter side rows", ictx.eval("__byClass('income-row').length"), len(side_items))
    check("filter side kind badges", ictx.eval("__byClass('income-kind--side').length"), len(side_items))
    ictx.eval("__byClass('income-filter-btn')[0].dispatch('click')")
    check("filter all rows", ictx.eval("__byClass('income-row').length"), INCOME_ROWS)

    dec = INCOME_MONTHS[1]["month"]
    dec_meta = INCOME_MONTHS[1]
    dec_totals = dec_meta["totals"]
    # 기본 선택 달이 이미 두 번째 달이면(오늘이 INCOME_MONTHS[1]의 달일 때) 한 번 다른 달로
    # 옮겼다가 돌아와서 실제 '달 전환 → 저장' 경로를 타게 한다.
    if INCOME_MONTHS[1]["month"] == DEFAULT_MONTH:
        ictx.eval("__byClass('income-month-chip')[0].dispatch('click')")
    ictx.eval("__byClass('income-month-chip')[1].dispatch('click')")
    check("month switch rows", ictx.eval("__byClass('income-row').length"), income_row_count(dec))
    check("month switch total", ictx.eval("__text(__byClass('income-main-value')[0])"),
          "%s원" % comma(dec_totals["expectedTotal"]))
    check("month switch split salary", ictx.eval("__text(__byClass('income-split-value')[0])"),
          "%s원" % comma(dec_totals["salaryTotal"]))
    check("month switch split side", ictx.eval("__text(__byClass('income-split-value')[1])"),
          "%s원" % comma(dec_totals["sideTotal"]))
    check("month switch status", ictx.eval("__textOf('status')"),
          "💰 월별 수입 · %s · %d건 · 입금일 순" % (dec_meta["label"], income_row_count(dec)))
    dec_side = kind_items(dec_meta, "side")
    check("month switch undated last",
          ictx.eval("__text(__find(__byClass('income-group--side')[0], function(n){return __hasClass(n,'income-date-md')})"
                    "[__find(__byClass('income-group--side')[0], function(n){return __hasClass(n,'income-date-md')}).length-1])"),
          "날짜" if any(not it["date"] for it in dec_side) else
          dec_side[-1]["date"][5:7] + "/" + dec_side[-1]["date"][8:10])
    check("month switch saved", json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY))).get("month"), dec)

    ictx.eval("var a=__byClass('income-fixed-amount')[0]; a.value='2000000'; a.dispatch('input');")
    check("fixed input updates total", ictx.eval("__text(__byClass('income-main-value')[0])"),
          "%s원" % comma(dec_totals["expectedTotal"] + 2000000))
    check("fixed input updates side split", ictx.eval("__text(__byClass('income-split-value')[1])"),
          "%s원" % comma(dec_totals["sideTotal"] + 2000000))
    check("fixed input keeps focus value", ictx.eval("__byClass('income-fixed-amount')[0].value"), "2000000")
    ictx.eval("var a=__byClass('income-fixed-amount')[0]; a.value='2000000'; a.dispatch('change');")
    check("fixed change adds timeline row", ictx.eval("__byClass('income-row').length"), income_row_count(dec) + 1)
    check("fixed row tagged", ictx.eval("__byClass('income-tag').length > 0"), True)
    ictx.eval("var d=__byClass('income-fixed-day')[0]; d.value='25'; d.dispatch('change');")
    check("fixed day saved",
          json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY)))["fixedOverrides"]["fixed-noteum"]["day"], 25)
    check("fixed row has date",
          ictx.eval("__byClass('income-row--fixed').length > 0 && __text(__find(__byClass('income-row--fixed')[0], "
                    "function(n){return __hasClass(n,'income-date-md')})[0]).indexOf('/') === 2"), True)

    ictx.eval("var k=__byClass('income-fixed-kind')[0]; k.value='salary'; k.dispatch('change');")
    check("fixed category saved",
          json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY)))["fixedOverrides"]["fixed-noteum"]["category"], "salary")
    check("fixed category moves to salary split", ictx.eval("__text(__byClass('income-split-value')[0])"),
          "%s원" % comma(dec_totals["salaryTotal"] + 2000000))
    check("fixed category empties side split", ictx.eval("__text(__byClass('income-split-value')[1])"),
          "%s원" % comma(dec_totals["sideTotal"]))
    ictx.eval("var k=__byClass('income-fixed-kind')[0]; k.value='side'; k.dispatch('change');")

    before_total = dec_totals["expectedTotal"] + 2000000
    ictx.eval("var n=__byClass('income-add-name')[0]; n.value='아디다스 알바비';"
              "var a=__byClass('income-add-amount')[0]; a.value='150000';"
              "var d=__byClass('income-add-date')[0]; d.value='2026-12-20';"
              "var k=__byClass('income-add-kind')[0]; k.value='side';"
              "var s=__byClass('income-add-status')[0]; s.value='scheduled';"
              "__byClass('income-add')[0].dispatch('submit', {preventDefault:function(){}});")
    check("custom row added", ictx.eval("__byClass('income-row').length"), income_row_count(dec) + 2)
    rows_text = ictx.eval("__textOf('results')")
    check("custom row text", "아디다스 알바비" in rows_text and "150,000" in rows_text, True)
    check("custom row in side group",
          "아디다스 알바비" in ictx.eval("__byClass('income-group--side')[0].textContent"), True)
    check("custom total updated", ictx.eval("__text(__byClass('income-main-value')[0])"),
          "%s원" % comma(before_total + 150000))
    check("custom side split updated", ictx.eval("__text(__byClass('income-split-value')[1])"),
          "%s원" % comma(dec_totals["sideTotal"] + 2000000 + 150000))
    saved = json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY)))
    check("custom saved month", [c["source"] for c in saved["custom"][dec]], ["아디다스 알바비"])
    check("custom saved date", saved["custom"][dec][0]["date"], "2026-12-20")
    check("custom saved category", saved["custom"][dec][0]["category"], "side")
    check("custom sorted by date",
          ictx.eval("__find(__byClass('income-group--side')[0], function(n){return __hasClass(n,'income-date-md')})"
                    ".map(function(n){return __text(n)}).indexOf('12/20')") >= 0, True)

    ictx.eval("__byClass('income-check')[0].dispatch('click')")
    check("check sets paid", ictx.eval("__byClass('income-badge--paid').length") >= 1, True)
    check("check adds paid total",
          ictx.eval("__text(__byClass('income-tile--paid')[0]).indexOf('원') > 0"), True)
    saved = json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY)))
    check("check saved override", bool([k for k, v in saved["itemOverrides"].items() if v.get("status") == "paid"]), True)

    ictx.eval("__byClass('income-edit')[0].dispatch('click')")
    check("editor opens", ictx.eval("__byClass('income-editor').length"), 1)
    check("editor fields", ictx.eval("__byClass('income-editor-amount').length + __byClass('income-editor-date').length"
                                     " + __byClass('income-editor-kind').length + __byClass('income-editor-status').length"), 4)
    ictx.eval("var a=__byClass('income-editor-amount')[0]; a.value='111111';"
              "var d=__byClass('income-editor-date')[0]; d.value='2026-12-09';"
              "var k=__byClass('income-editor-kind')[0]; k.value='salary';"
              "__byClass('income-editor-form')[0].dispatch('submit', {preventDefault:function(){}});")
    check("editor saved amount", ictx.eval("__textOf('results').indexOf('111,111') >= 0"), True)
    check("editor closed after save", ictx.eval("__byClass('income-editor').length"), 0)
    check("editor moved kind",
          any(v.get("category") == "salary" for v in
              json.loads(ictx.eval("localStorage.getItem(%s)" % json.dumps(INCOME_KEY)))["itemOverrides"].values()),
          True)

    reloaded = new_context("ok", storage={INCOME_KEY: saved})
    reloaded.eval("__views()[%d].dispatch('click')" % view_i(reloaded, "월별 수입"))
    check("reload keeps month", reloaded.eval("__textOf('status')").find(INCOME_MONTHS[1]["label"]) >= 0, True)
    check("reload keeps fixed amount", reloaded.eval("__byClass('income-fixed-amount')[0].value"), "2000000")
    check("reload keeps fixed category", reloaded.eval("__byClass('income-fixed-kind')[0].value"), "side")
    check("reload keeps custom row", "아디다스 알바비" in reloaded.eval("__textOf('results')"), True)

    xss = "<img src=x onerror=alert(1)><script>window.__pwned=1</script>"
    ictx.eval("var n=__byClass('income-add-name')[0]; n.value=%s;"
              "var a=__byClass('income-add-amount')[0]; a.value='1000';"
              "__byClass('income-add')[0].dispatch('submit', {preventDefault:function(){}});" % json.dumps(xss))
    check("income xss no img", ictx.eval("__find(document.getElementById('results'), function(n){return n.tagName==='IMG'}).length"), 0)
    check("income xss no script", ictx.eval("__find(document.getElementById('results'), function(n){return n.tagName==='SCRIPT'}).length"), 0)
    check("income xss as text", ictx.eval("__textOf('results').indexOf('onerror=alert(1)') >= 0"), True)
    check("income xss no pwn", ictx.eval("typeof window.__pwned"), "undefined")

    count_before = ictx.eval("__byClass('income-row').length")
    ictx.eval("var n=__byClass('income-add-name')[0]; n.value='   ';"
              "__byClass('income-add')[0].dispatch('submit', {preventDefault:function(){}});")
    check("blank add ignored", ictx.eval("__byClass('income-row').length"), count_before)

    mar = next((m for m in INCOME_MONTHS if any(it.get("amountTbd") for it in m["items"]) and
                all(it["category"] == "salary" for it in m["items"]) and m["totals"]["expectedTotal"] == 0), None)
    if mar:
        mctx = new_context("ok")
        mctx.eval("__views()[%d].dispatch('click')" % view_i(mctx, "월별 수입"))
        mctx.eval("__byClass('income-month-chip').filter(function(b){return b.getAttribute('data-month')==%s})[0].dispatch('click')"
                  % json.dumps(mar["month"]))
        check("pending month total", mctx.eval("__text(__byClass('income-main-value')[0])"), "0원")
        check("pending month alert visible", mctx.eval("__byClass('income-main-pending')[0].hidden"), False)
        check("pending month alert text", mctx.eval("__text(__byClass('income-main-pending')[0])"),
              "⏳ 금액 미정 1건은 합계에서 빠져 있습니다")
        check("pending month row", mctx.eval("__byClass('income-amount-tbd').length"), 1)

    ictx.eval("__views()[%d].dispatch('click')" % view_i(ictx, "모닝 브리핑"))
    check("leave income -> cards back", ictx.eval("__cards().length"), len(latest_items))
    check("leave income -> dates visible", ictx.eval("document.getElementById('dates').hidden"), False)

    no_income = json.loads(json.dumps(DATA))
    no_income.pop("income", None)
    no_income["counts"].pop("income", None)
    ni = new_context("ok", data_obj=no_income)
    check("no income -> tab count", ni.eval("__views().length"), 4)
    check("no income -> no tab", ni.eval("__views().some(function(t){return __text(t).indexOf('월별 수입') >= 0;})"), False)
    check("no income -> cards intact", ni.eval("__cards().length"), len(latest_items))
else:
    print("  - income 데이터가 없어 건너뜀")

print("[10] 새 화면에서 검색을 시작하면 브리핑으로 이동")
sctx = new_context("ok")
sctx.eval("__views()[%d].dispatch('click')" % view_i(sctx, "캘린더"))
sctx.eval("var i=document.getElementById('search-input'); i.value='청룡'; i.dispatch('input');")
check("calendar에서 검색 -> 브리핑", sctx.eval("__views()[%d].getAttribute('aria-pressed')" % view_i(sctx, "모닝 브리핑")), "true")
check("calendar에서 검색 -> 도구 보임", sctx.eval("document.getElementById('brief-tools').hidden"), False)
check("calendar에서 검색 -> 결과", sctx.eval("__cards().length > 0"), True)

print()
if all(results):
    print(f"✅ 스모크 테스트 통과 ({len(results)}개 검사)")
else:
    print(f"❌ 실패 {results.count(False)}건 / {len(results)}")
    sys.exit(1)
