/* 크리에이터 3계정 콘텐츠 생성기 — 순수 계산 모듈 (DOM 없음).
   입력: 계정·플랫폼·링크·가이드라인  →  파싱 결과 + 프롬프트 + 대본 + 캡션.
   accounts.json 의 generator·analysis 블록을 근거로 쓰고, 없는 숫자는 만들지 않는다. */
(function (global) {
  "use strict";

  var FACT_KEYS = [
    ["가격", "price"], ["할인", "discount"], ["증정", "gift"], ["기간", "period"],
    ["한정·재고", "limit"], ["배송", "shipping"], ["위치", "place"],
    ["예약", "reserve"], ["주의", "caution"]
  ];

  function clip(s, n) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }

  function decodeSafe(s) {
    try { return decodeURIComponent(String(s).replace(/\+/g, " ")); } catch (e) { return String(s); }
  }

  function hostOf(url) {
    var m = /^https?:\/\/([^\/?#\s]+)/i.exec(String(url || "").trim());
    if (!m) return "";
    return m[1].replace(/^www\./i, "").toLowerCase();
  }

  function matchAll(text, re, max) {
    var out = [], m;
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      var v = m[0].replace(/\s+/g, " ").trim();
      if (out.indexOf(v) < 0) out.push(v);
      if (out.length >= max) break;
    }
    return out;
  }

  function findSource(g, host) {
    var list = (g && g.sources) || [];
    for (var i = 0; i < list.length; i++) {
      var ms = list[i].match || [];
      for (var j = 0; j < ms.length; j++) {
        if (host && host.indexOf(ms[j]) >= 0) {
          return { label: list[i].label, type: list[i].type, hint: list[i].hint, matched: ms[j] };
        }
      }
    }
    return { label: host || "링크", type: "참고 링크", hint: "공식 판매처인지 확인한 뒤 가격·조건을 적는다.", matched: "" };
  }

  function titleFromUrl(url) {
    var u = String(url || "");
    var q = /[?&](?:query|q|keyword|searchWord|goodsName)=([^&]+)/i.exec(u);
    if (q) {
      var v = decodeSafe(q[1]).replace(/\s+/g, " ").trim();
      if (v) return clip(v, 48);
    }
    var path = u.replace(/^https?:\/\/[^\/]+/i, "").split(/[?#]/)[0];
    var segs = path.split("/").filter(Boolean).map(function (s) {
      return decodeSafe(s).replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[-_+]+/g, " ").trim();
    }).filter(function (s) {
      if (!s) return false;
      if (/^(p|reel|reels|store|goods|vp|products|product|item|items|search|index|main|home|shop|category|detail)$/i.test(s)) return false;
      if (/^\d+$/.test(s)) return false;
      return true;
    });
    segs.sort(function (a, b) { return b.length - a.length; });
    return segs.length ? clip(segs[0], 48) : "";
  }

  function firstLineWith(lines, words) {
    for (var i = 0; i < lines.length; i++) {
      for (var j = 0; j < words.length; j++) {
        if (lines[i].indexOf(words[j]) >= 0) return lines[i];
      }
    }
    return "";
  }

  function stripItem(line) {
    return line.replace(/^\s*(?:[-•·*▪◦]|\d{1,2}[.)])\s*/, "").replace(/\s+/g, " ").trim();
  }

  function parse(input, g) {
    input = input || {};
    var url = String(input.url || "").trim();
    var memo = String(input.memo || "").trim();
    var host = hostOf(url);
    var source = findSource(g, host);
    var lines = memo.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);

    var title = "";
    if (lines.length && lines[0].length <= 52 && !/^https?:/i.test(lines[0]) && !/^[-•·*]/.test(lines[0])) {
      title = clip(stripItem(lines[0]), 52);
    }
    if (!title) title = titleFromUrl(url);
    if (!title) title = source.label;

    var text = memo.replace(/\n/g, " \n ");
    var prices = matchAll(text, /(?:\d{1,3}(?:,\d{3})+|\d{2,7})\s*원|¥\s*\d[\d,]*|\d[\d,]*(?:\.\d+)?\s*엔/g, 4);
    var discounts = matchAll(text, /\d{1,2}\s*%/g, 3);
    var periods = matchAll(text, /\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}|\d{1,2}\/\d{1,2}\s*[~〜-]\s*\d{1,2}\/\d{1,2}|\d{1,2}월\s*\d{1,2}일\s*(?:부터|~)[^\n,]{0,18}|D-\d+/g, 4);
    var hashtags = matchAll(text, /#[^\s#,。"'!?]+/g, 10).map(function (t) { return t.replace(/[.,]+$/, ""); });
    var items = [];
    lines.slice(1).forEach(function (line) {
      if (/^[-•·*▪◦]/.test(line) || /^\d{1,2}[.)]/.test(line)) items.push(clip(stripItem(line), 90));
    });

    var facts = [], flags = {};
    FACT_KEYS.forEach(function (pair) {
      var hit = firstLineWith(lines, (g.keywords || {})[pair[1]] || []);
      var value = hit ? clip(stripItem(hit).replace(/^[^:：]{1,8}[:：]\s*/, ""), 110) : "";
      facts.push({ key: pair[0], value: value, hit: hit });
      flags[pair[1]] = !!hit;
    });
    if (prices.length) {
      for (var i = 0; i < facts.length; i++) if (facts[i].key === "가격" && !facts[i].value) facts[i].value = prices.join(" / ");
    }
    if (discounts.length) {
      for (var k = 0; k < facts.length; k++) if (facts[k].key === "할인" && !facts[k].value) facts[k].value = discounts.join(" / ");
    }
    if (periods.length) {
      for (var p = 0; p < facts.length; p++) if (facts[p].key === "기간" && !facts[p].value) facts[p].value = periods.join(" / ");
    }
    flags.sponsor = !!(g.keywords && findLine(lines, g.keywords.sponsor));
    flags.exclusive = !!(g.keywords && findLine(lines, g.keywords.exclusive));

    var keyword = commentKeyword(memo, title, hashtags);

    var jp = [];
    var terms = (g && g.jp_terms) || {};
    Object.keys(terms).forEach(function (kr) {
      if ((memo + " " + title).indexOf(kr) >= 0) jp.push({ kr: kr, ja: terms[kr] });
    });

    var chips = [];
    if (source.label) chips.push(source.label + " · " + source.type);
    facts.forEach(function (f) { if (f.value) chips.push(f.key + " " + clip(f.value, 28)); });
    if (hashtags.length) chips.push("해시태그 " + hashtags.length + "개");

    return {
      url: url, host: host, source: source, title: title,
      prices: prices, discounts: discounts, periods: periods,
      hashtags: hashtags, items: items, lines: lines,
      facts: facts, flags: flags, keyword: keyword, jp: jp,
      chips: chips, empty: !url && !memo
    };
  }

  function findLine(lines, words) {
    for (var i = 0; i < lines.length; i++) {
      for (var j = 0; j < words.length; j++) if (lines[i].indexOf(words[j]) >= 0) return lines[i];
    }
    return "";
  }

  function commentKeyword(memo, title, hashtags) {
    var q = /[「'‘"“]([가-힣A-Za-z0-9]{1,10})[」'’”"]/.exec(memo);
    if (q) return q[1];
    var r = /댓글[^\n]{0,16}?([가-힣]{2,6})\s*(?:남겨|라고|을|를)/.exec(memo);
    if (r) return r[1];
    if (hashtags.length) return hashtags[0].replace(/^#/, "").slice(0, 10);
    var words = String(title || "").replace(/[\[\](){}·,.\/!?~]/g, " ").split(/\s+/)
      .filter(function (w) { return w.length >= 2 && !/^(에디션|버전|세트|컬렉션|신상|정보|총정리|리뷰|출시|하우스|팝업|매장|소품샵|스토어)$/.test(w); });
    if (words.length) return words[words.length - 1].slice(0, 10);
    return "키티";
  }

  /* 코스형 캡션용 제목 정리 — '일본 오사카 …'의 '일본 '을 떼고 문장부호를 정리한다. */
  function tripTitle(t) {
    return String(t == null ? "" : t)
      .replace(/^\s*\[?\s*일본\s+/, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function factValue(b, key) {
    for (var i = 0; i < b.facts.length; i++) if (b.facts[i].key === key && b.facts[i].value) return b.facts[i].value;
    return "";
  }

  function placeValue(b, acc) {
    var v = factValue(b, "위치");
    if (v) return clip(v.replace(/^위치\s*[:：]\s*/, ""), 40);
    if (!acc || !acc.jp) return "";
    for (var i = 0; i < b.jp.length; i++) {
      if (!/예약|입장권|매장|영업시간|무료|공항/.test(b.jp[i].kr)) return b.jp[i].kr;
    }
    return "";
  }

  /* ---------------- 애플트립: 여행·코스형 / 제품·아이템형 구분 ----------------
     같은 애플트립 입력이라도 (1) 여행 동선·스팟·꿀팁 글이면 코스형 템플릿,
     (2) 실제 상품(쇼핑몰 링크·굿즈·가격·아이템 중심)이면 기존 제품형 템플릿을 쓴다.
     코스형에서는 '구매처·재고·구매 링크' 문구가 절대 나오지 않게 한다. */

  var TRAVEL_STRONG = /(코스|일정|동선|루트|투어|테마파크|유니버설|유니버셜|디즈니랜드|디즈니씨|퓨로랜드|퓨어랜드|어트랙션|퍼레이드|패스트패스|1박|2박|3박|당일치기|여행\s?코스|여행\s?루트|지도)/;
  var TRAVEL_WEAK = /(여행|스팟|맛집|숙소|호텔|가는\s?법|입장권)/;
  var SHOP_SIGNAL = /(굿즈|구매|가격|가격표|아이템|재고|발매|출시|한정판|쇼핑|면세|돈키호테|ドンキ|증정|할인|쿠폰|구매처)/;
  var STORE_TAIL = /(소품샵|샵|스토어|카페|마트|백화점|아울렛|몰|하우스|랜드|파크|프라자|플라자|타워|지점|호점|점)$/;
  var SHOP_SOURCE = /(제품|판매|쇼핑몰)/;

  function isTravelContent(b) {
    var srcType = (b && b.source && b.source.type) || "";
    if (SHOP_SOURCE.test(srcType)) return false;          // 판매처 링크 = 제품형
    var text = (b.title || "") + " " + (b.lines || []).join(" ");
    if (TRAVEL_STRONG.test(text)) return true;            // 코스·동선·테마파크 등
    if (SHOP_SIGNAL.test(text)) return false;             // 굿즈·가격·아이템 = 제품형
    if (STORE_TAIL.test(String(b.title || "").trim())) return false;  // 단일 매장 소개
    if (cleanPlace(factValue(b, "위치")) || cleanPlace(placeValue(b, null))) return false;
    if (!b.host && !b.prices.length) return true;         // 링크·가격 정보가 없으면 여행 글
    return false;
  }

  function travelCfg(acc) { return capCfg(acc).travel || {}; }

  function travelSpots(b) {
    return (b.items || []).filter(function (x) {
      return !/(구매처|구매 ?링크|재고|가격|할인|쿠폰|배송|증정|협찬|제공|광고|링크)/.test(x);
    }).slice(0, 4);
  }

  function travelTips(acc, ctx) {
    return (travelCfg(acc).tips || []).map(function (t) { return fill(t, ctx); }).filter(Boolean).slice(0, 3);
  }

  function travelCta(b, acc, ctx) {
    var tt = travelCfg(acc);
    var tpl = isDomestic(b) ? (tt.cta_domestic || tt.cta_dm) : (tt.cta_dm || tt.cta_domestic);
    return fill(tpl, ctx).replace(/\[\s*키티\s*혹은\s*키티\s*\]/g, "[ 키티 ]");
  }

  function travelJp(acc, kind, ctx, domestic) {
    var tt = travelCfg(acc);
    var map = {
      hook: tt.jp_hook, main: tt.jp_main, route: tt.jp_main, spot: tt.jp_main,
      tip: tt.jp_tip,
      cta: domestic ? (tt.jp_cta_domestic || tt.jp_cta) : tt.jp_cta,
      save: domestic ? (tt.jp_save_domestic || tt.jp_save) : tt.jp_save
    };
    var tpl = map[kind] || "";
    return tpl ? fill(tpl, ctx || {}) : "";
  }

  function seasonNow() {
    var m = new Date().getMonth() + 1;
    if (m >= 3 && m <= 5) return "봄";
    if (m >= 6 && m <= 8) return "여름";
    if (m >= 9 && m <= 11) return "가을";
    return "겨울";
  }

  function ctxFor(b, acc) {
    var price = b.prices[0] || "";
    var place = shortPlace(b, acc) || (acc.id === "appletrip" ? "현지" : "매장");
    return {
      title: b.title || "이 제품",
      title_short: tripTitle(b.title) || b.title || "이 여행",
      place_ja: jpPlaceOf(b),
      place: place,
      price: price || "이 가격",
      season: seasonNow(),
      category: acc.id === "appletrip" ? "여행템" : (acc.id === "characters" ? "캐릭터 굿즈" : "키티템"),
      keyword: b.keyword,
      feature: ""
    };
  }

  function fill(tpl, ctx) {
    return String(tpl).replace(/\{(\w+)\}/g, function (_, k) {
      return ctx[k] !== undefined && ctx[k] !== null && ctx[k] !== "" ? ctx[k] : "";
    }).replace(/\s{2,}/g, " ").trim();
  }

  var FACT_LINE = /(단독|출시|할인|무료배송|쿠폰|기간|까지|수량|품절|조기|\d+\/\d+|\d+:\d+|층|앱에서|품번|재고|입장|예약)/;

  function featuresOf(b, acc) {
    var out = [];
    b.items.forEach(function (it) {
      var t = it.replace(/^(구성|혜택|특징|정보|가격|기간|위치|영업|출시|재고|품번|쿠폰|주의)[\s:：]+/, "").trim();
      if (t.length < 4) return;
      if (acc.id !== "characters" && FACT_LINE.test(t)) return;
      if (out.indexOf(t) < 0 && out.length < 4) out.push(t);
    });
    if (!out.length) out = (acc.features || []).slice();
    return out;
  }

  function shortPlace(b, acc) {
    var p = placeValue(b, acc);
    if (!p) return "";
    var parts = p.split(/[\s,]+/).filter(Boolean).slice(0, 2).join(" ");
    return clip(parts || p, 16);
  }

  /* ---------------- 캡션 말투 — 실제 인스타 원문 구조 ----------------
     방구석키티: 감탄 첫 줄 → '키티공주님들!' → 완전·놓치면 안 되겠죠 → 🍎/1️⃣ 불릿 →
                댓글 키워드 DM → ⸻ 고정 푸터.
     애플트립: 장소 훅 → 사실·갓성비 → 👉 구매처 / 💸 금액 → 댓글 [키티 혹은 ○○] →
              ⸻ 푸터(일본/국내 분기) → 자연스러운 일본어 블록. */

  var KEYCAP = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"];
  var BRAND_STOP = /^(헬로키티|키티|산리오|에디션|세트|신상|추천|추천템|정보|총정리|한정|콜라보|출시|리뷰)$/;
  var DOMESTIC_RE = /(서울|부산|대구|인천|광주|대전|울산|제주|국내|한국|이마트|롯데|신세계|현대백화점|올리브영|다이소|샤로수길|성수|홍대|강남|명동|해운대|광안리)/;
  var OVERSEAS_RE = /(도쿄|오사카|교토|후쿠오카|삿포로|나고야|오다이바|하라주쿠|신주쿠|시부야|긴자|이케부쿠로|일본|돈키호테|엔화|\d[\d,]*\s*엔|¥|ドンキ|東京|大阪|お台場)/;

  function capCfg(acc) { return (acc && acc.caption) || {}; }

  function cleanPlace(v) {
    v = String(v == null ? "" : v).replace(/^\s*위치\s*[:：]\s*/, "").trim();
    if (!v) return "";
    if (/(출시|재고|앱|기간|까지|가격|문의|배송|할인|쿠폰|무료|원|엔|\d{1,2}\/\d{1,2})/.test(v)) return "";
    return v;
  }

  function isPriceLine(s) { return /(\d[\d,]*\s*원|¥\s*\d|\d[\d,]*\s*엔|품번)/.test(String(s || "")); }

  function brandOf(b) {
    var w = String(b.title || "").replace(/[\[\](){}·,.\/]/g, " ").split(/\s+/).filter(Boolean);
    for (var i = 0; i < w.length; i++) {
      var t = w[i].replace(/[^0-9A-Za-z가-힣]/g, "");
      if (t.length >= 2 && !BRAND_STOP.test(t)) return t;
    }
    return "";
  }

  function capCtx(b, acc) {
    var place = shortPlace(b, acc) || "";
    if (!cleanPlace(place)) place = "";
    var raw = tripTitle(b.title);
    if (!raw || raw === "링크") raw = "";
    var title = raw || (acc.id === "appletrip" ? "이 코스" : "이 제품");
    var kw = String(b.keyword || "").replace(/[!?~.,。\s]+$/g, "");
    if (!kw || kw === "링크") kw = acc.cta_keyword || "키티";
    return {
      title: title,
      title_short: (title.replace(/\s*(정보\s*총정리|총정리|정보|리스트|모음)$/, "") || title),
      place: place,
      price: b.prices[0] || "",
      discount: b.discounts[0] || "",
      gift: factValue(b, "증정"),
      source: (b.source && b.source.type !== "참고 링크") ? b.source.label : "",
      brand: brandOf(b),
      keyword: kw,
      benefit: /공동구매/.test(b.lines.join(" ")) ? "공동구매 특별가로 구매할 수 있는" : "바로 구매할 수 있는",
      season: seasonNow(),
      category: acc.id === "appletrip" ? "여행템" : "키티템",
      place_ja: jpPlaceOf(b)
    };
  }

  function kittyMode(b) {
    if (b.flags.sponsor) return "sponsor";
    if (/품번/.test(b.lines.join(" ")) && b.items.length >= 3) return "info";
    if (b.flags.exclusive) return "exclusive";
    return "default";
  }

  function isDomestic(b) {
    var t = b.title + " " + b.lines.join(" ") + " " + b.url;
    return DOMESTIC_RE.test(t) && !OVERSEAS_RE.test(t);
  }

  function isSpot(b) {
    if (cleanPlace(factValue(b, "위치"))) return true;
    return /(하우스|소품샵|팝업|카페|스토어|마트|랜드|파크|상점|샵)$/.test(b.title);
  }

  function kittyCta(b, acc, mode, ctx) {
    var c = capCfg(acc);
    if (mode === "exclusive") return fill(c.cta_store || acc.cta_store || acc.cta_link, ctx);
    if (mode === "info" && c.cta_info) return fill(c.cta_info, ctx);
    if (mode === "sponsor" && ctx.brand && c.cta_dm_sponsor) return fill(c.cta_dm_sponsor, ctx);
    return fill(c.cta_dm || acc.cta_caption || acc.cta_link, ctx).replace(/\[키티 혹은 키티\]/g, "[키티]");
  }

  function captionCta(b, acc) {
    var ctx = capCtx(b, acc);
    if (acc.id === "kitty") return kittyCta(b, acc, kittyMode(b), ctx);
    return fill(b.flags.sponsor || b.flags.exclusive ? (acc.cta_store || acc.cta_link) : (acc.cta_caption || acc.cta_link), ctx)
      .replace(/\[키티 혹은 키티\]/g, "[키티]");
  }

  function kittyCaption(b, acc) {
    var c = capCfg(acc), ctx = capCtx(b, acc), mode = kittyMode(b);
    var out = [];

    var hook = (mode === "info" && c.hook_info) ? (/총정리|정리/.test(b.title) && c.hook_info_plain ? fill(c.hook_info_plain, ctx) : fill(c.hook_info, ctx))
      : (mode === "sponsor" && c.hook_sponsor) ? fill(c.hook_sponsor, ctx)
      : (ctx.price && ctx.discount && c.hook_price) ? fill(c.hook_price, ctx)
      : fill(c.hook_default, ctx);
    out.push(hook);

    var q = (mode === "info" && c.question_info) ? (ctx.place ? c.question_info : (c.question_info_plain || c.question)) : c.question;
    if (c.greeting && q) out.push(fill(c.greeting, ctx) + " " + fill(q, ctx));
    out.push("");

    var intro = [];
    if (c.intro_default) intro.push(fill(c.intro_default, ctx));
    if (intro.length) { out.push(intro.join(" ")); out.push(""); }
    var intro2 = [];
    if (ctx.source && c.intro_source) intro2.push(fill(c.intro_source, ctx));
    if (mode === "exclusive" && c.intro_exclusive) intro2.push(fill(c.intro_exclusive, ctx));
    if (ctx.price && ctx.discount && c.intro_price) intro2.push(fill(c.intro_price, ctx));
    else if (ctx.price && c.intro_only_price) intro2.push(fill(c.intro_only_price, ctx));
    if (intro2.length) { out.push(intro2.join(" ")); out.push(""); }

    var items = b.items.slice().filter(function (x) {
      return !/(협찬|제공|광고|무가|댓글|DM|링크)/.test(x);
    });
    if (!items.length) {
      if (ctx.price) items.push(ctx.price + (ctx.discount ? " → " + ctx.discount + " 할인" : ""));
      if (ctx.gift) items.push(ctx.gift);
      if ((acc.features || [])[0]) items.push(acc.features[0]);
    }
    var meta = "";
    if (mode === "info") {
      meta = items.filter(function (x) { return !isPriceLine(x); })[0] || "";
      items = items.filter(isPriceLine);
    }
    if (meta) { out.push(meta); out.push(""); }
    if (items.length) {
      items.slice(0, 6).forEach(function (it, i) {
        out.push((mode === "info" ? (KEYCAP[i] || "•") : "🍎 ") + it);
      });
      out.push("");
    }

    if (mode === "info") {
      if (c.tip_head) out.push(fill(c.tip_head, ctx));
      var tip = [];
      if (c.tip_default) tip.push(fill(c.tip_default, ctx));
      if (/앱/.test(b.lines.join(" ")) && c.tip_app) tip.push(fill(c.tip_app, ctx));
      if (tip.length) { out.push(tip.join(" ")); out.push(""); }
    }

    var aff = mode === "sponsor" ? (c.affection_sponsor || c.affection) : c.affection;
    if (aff) out.push(fill(aff, ctx));
    if (c.urgency) out.push(fill(c.urgency, ctx));
    out.push(kittyCta(b, acc, mode, ctx));
    out.push("");
    out.push(fill(c.footer || acc.signature, ctx));
    return out.join("\n");
  }

  function appletripCaption(b, acc) {
    if (isTravelContent(b)) return appletripTravelCaption(b, acc);
    var c = capCfg(acc), ctx = capCtx(b, acc), domestic = isDomestic(b);
    var out = [];

    out.push(fill((domestic ? c.hook_domestic : c.hook_japan) || c.hook_japan, ctx));
    out.push("");

    var body = [];
    if (c.body_main) body.push(fill(c.body_main, ctx));
    if (ctx.price && ctx.place && c.body_price) body.push(fill(c.body_price, ctx));
    else if (ctx.place && isSpot(b) && c.body_spot) body.push(fill(c.body_spot, ctx));
    else if (ctx.place && c.body_no_price) body.push(fill(c.body_no_price, ctx));
    if (ctx.gift && c.body_gift) body.push(fill(c.body_gift, ctx));
    if (!isSpot(b) && b.items.length && c.body_praise) body.push(fill(c.body_praise, ctx));
    body.forEach(function (line, i) {
      if (i) out.push("");
      out.push(line);
    });
    if (body.length) out.push("");

    var facts = [];
    if (ctx.place && c.info_place) facts.push(fill(isSpot(b) ? (c.info_spot || c.info_place) : c.info_place, ctx));
    if (ctx.price && c.info_price) facts.push(fill(c.info_price, ctx));
    if (facts.length) { out.push(facts.join("\n")); out.push(""); }

    if (c.caution && !domestic) out.push(fill(c.caution, ctx));
    var cta = domestic ? (c.cta_domestic || c.cta_dm) : (c.cta_dm || acc.cta_caption);
    out.push(fill(cta, ctx).replace(/\[\s*키티\s*혹은\s*키티\s*\]/g, "[ 키티 ]"));
    out.push("");
    out.push(fill((domestic ? c.footer_domestic : c.footer_japan) || acc.signature, ctx));
    out.push("");

    ctx.place_ja = jpPlaceOf(b);
    ctx.price_ja = jpPrice(ctx.price);
    var jp = [];
    if (c.jp_hook) jp.push(fill(c.jp_hook, ctx));
    if (c.jp_main) jp.push(fill(c.jp_main, ctx));
    if (ctx.price && c.jp_price) jp.push(fill(c.jp_price, ctx));
    if (ctx.gift && c.jp_gift) jp.push(fill(c.jp_gift, ctx));
    if (c.jp_caution && !domestic) jp.push(fill(c.jp_caution, ctx));
    if (c.jp_cta) jp.push(fill(isSpot(b) && c.jp_cta_spot ? c.jp_cta_spot : c.jp_cta, ctx));
    jp.push(fill((domestic ? c.jp_save_domestic : c.jp_save) || c.jp_save, ctx));
    if (!domestic) out = out.concat(jp);
    while (out.length && out[out.length - 1] === "") out.pop();
    return out.join("\n");
  }

  /* 여행·코스·스팟형 캡션 — 동선·필수 스팟·현실 꿀팁 → 저장·DM CTA.
     제품 판매 안내(구매처·재고·구매 링크) 문구는 쓰지 않는다. */
  function appletripTravelCaption(b, acc) {
    var tt = travelCfg(acc), ctx = capCtx(b, acc), domestic = isDomestic(b);
    var spots = travelSpots(b), tips = travelTips(acc, ctx), out = [];

    out.push(fill(domestic ? (tt.hook_domestic || tt.hook_japan) : tt.hook_japan, ctx));
    out.push("");

    var body = [];
    if (tt.body_main) body.push(fill(tt.body_main, ctx));
    if (tt.body_tip) body.push(fill(tt.body_tip, ctx));
    body.forEach(function (line, i) {
      if (i) out.push("");
      out.push(line);
    });
    if (body.length) out.push("");

    if (spots.length) {
      if (tt.spots_head) out.push(fill(tt.spots_head, ctx));
      spots.forEach(function (s) { out.push("✔️ " + s); });
      out.push("");
    }

    if (ctx.place && tt.info_place) { out.push(fill(tt.info_place, ctx)); out.push(""); }

    if (tips.length) {
      if (tt.tip_head) out.push(fill(tt.tip_head, ctx));
      tips.slice(0, spots.length ? 2 : 3).forEach(function (t) { out.push("✔️ " + t); });
      out.push("");
    }

    if (tt.caution && !domestic) { out.push(fill(tt.caution, ctx)); out.push(""); }

    out.push(travelCta(b, acc, ctx));
    out.push("");
    out.push(fill((domestic ? (tt.footer_domestic || tt.footer_japan) : tt.footer_japan) || acc.signature, ctx));

    if (!domestic) {
      out.push("");
      ["hook", "main", "tip", "cta", "save"].forEach(function (kind) {
        var line = travelJp(acc, kind, ctx, domestic);
        if (line) out.push(line);
      });
    }

    while (out.length && out[out.length - 1] === "") out.pop();
    return out.join("\n");
  }

  function benefitParts(b) {
    var parts = [];
    if (b.prices[0]) parts.push(b.prices[0]);
    b.discounts.slice(0, 1).forEach(function (d) { parts.push(d + " 할인"); });
    if (b.flags.shipping) parts.push("무료배송");
    if (factValue(b, "증정")) {
      var gift = factValue(b, "증정");
      parts.push(/증정|사은품/.test(gift) ? clip(gift, 34) : "증정 " + clip(gift, 30));
    }
    if (b.flags.limit && /수량|선착순|품절|조기/.test(factValue(b, "한정·재고") + " " + b.lines.join(" "))) parts.push("한정 수량");
    if (b.flags.exclusive) parts.push("단독");
    return parts;
  }

  function benefitLine(b) {
    var parts = benefitParts(b);
    return parts.length ? parts.join(" · ") : "가격·혜택은 확인한 값만 자막에 적어주세요";
  }

  function ctaText(b, acc) {
    if (acc.id === "appletrip") {
      var ac = capCfg(acc), actx = capCtx(b, acc);
      if (isTravelContent(b)) return travelCta(b, acc, actx);
      var atpl = isDomestic(b) ? (ac.cta_domestic || ac.cta_dm) : (ac.cta_dm || acc.cta_caption);
      return fill(atpl, actx).replace(/\[\s*키티\s*혹은\s*키티\s*\]/g, "[ 키티 ]");
    }
    if (b.flags.sponsor || b.flags.exclusive) {
      return fill(acc.cta_store, ctxFor(b, acc));
    }
    return fill(acc.cta_link, ctxFor(b, acc)).replace(/\[키티 혹은 키티\]/g, "[키티]");
  }

  function platformFor(acc, g, id) {
    var p = platformOf(g, id);
    var out = { id: id, label: p.label, ratio: p.ratio, length: p.length, cuts: p.cuts, note: p.note };
    if (acc && acc.lengths && acc.lengths[id]) out.length = acc.lengths[id];
    return out;
  }

  function jpPrice(p) {
    if (!p) return "価格は店舗で確認";
    var n = String(p).replace(/[^\d,]/g, "");
    if (/엔|¥/.test(p)) return n + "円";
    if (/원/.test(p)) return n + "ウォン";
    return p;
  }

  function jpPeriod(p) {
    if (!p) return "期間は店舗で確認";
    return String(p).replace(/~/g, "〜").replace(/까지/g, "まで");
  }

  function jpPlaceOf(b) {
    var best = "";
    for (var i = 0; i < b.jp.length; i++) {
      if (/예약|입장권|매장|영업시간|무료|공항/.test(b.jp[i].kr)) continue;
      if (b.jp[i].kr.length > best.length) best = b.jp[i].kr;
    }
    if (!best) return "現地";
    for (var j = 0; j < b.jp.length; j++) if (b.jp[j].kr === best) return b.jp[j].ja;
    return "現地";
  }

  function jpLine(kind, b, acc) {
    if (!acc.jp) return "";
    var place = jpPlaceOf(b);
    switch (kind) {
      case "hook": return place + "で見つけた！気になる新作🎀";
      case "place": return place + "にあるよ！";
      case "price": return "お値段は約" + jpPrice(b.prices[0]) + "！";
      case "period": return jpPeriod(b.periods[0]) + "まで開催中！";
      case "feature": return "ディテールも可愛い！実物がおすすめ✨";
      case "reserve": return "予約・在庫はお早めに！";
      case "caution": return "在庫・営業時間は店舗によって異なります";
      case "cta": return isSpot(b)
        ? "コメントを残していただければDMで場所をお送りします！❤️"
        : "コメントを残していただければDMでリンクをお送りします！❤️";
      case "save": return "日本旅行の前に保存しておいてください🎀";
      default: return "";
    }
  }

  function accountOf(g, id) {
    var raw = (g.accounts || {})[id];
    if (!raw) return null;
    var out = {};
    Object.keys(raw).forEach(function (k) { out[k] = raw[k]; });
    out.id = id;
    return out;
  }

  function platformOf(g, id) {
    return (g.platforms || {})[id] || { label: id, ratio: "9:16", length: "", cuts: 6, note: "" };
  }

  function hookLines(b, acc) {
    var ctx = ctxFor(b, acc);
    var travel = acc.id === "appletrip" && isTravelContent(b);
    var list = [];
    ((travel ? acc.travel_opening : acc.opening) || []).forEach(function (t) {
      var line = fill(t, ctx);
      if (line && list.indexOf(line) < 0) list.push(line);
    });
    var fallback = travel ? [
      "일본 여행 계획 있다면 " + ctx.title_short + " 이 코스는 저장해두세요",
      ctx.place + " 하루 코스, 이 순서로만 도세요",
      "키티 좋아하면 " + ctx.title_short + " 은 그냥 지나칠 수 없죠"
    ] : [
      "여러분! " + ctx.title + " 이거 하나 보려고 왔어요",
      "여러분! " + ctx.title + " 실물 먼저 보여드릴게요",
      ctx.place + "에서 " + ctx.title + " 발견했어요"
    ];
    for (var i = 0; i < fallback.length && list.length < 3; i++) if (list.indexOf(fallback[i]) < 0) list.push(fallback[i]);
    // 애플트립 고정 공식: 첫 훅에서 반드시 팔로우를 요청한다.
    if (acc.id === "appletrip") {
      var tail = acc.follow_hook || "팔로우해두면 다음 키티 코스도 놓치지 않아요!";
      list = list.map(function (h) { return /팔로우/.test(h) ? h : h + " " + tail; });
    }
    return list.slice(0, 3);
  }

  function cutRows(b, acc, pf, g) {
    var ctx = ctxFor(b, acc);
    var feats = featuresOf(b, acc);
    var hook = hookLines(b, acc)[0];
    var call = fill(acc.call, ctx);
    var cta = ctaText(b, acc);
    var rows = [];

    if (acc.id === "kitty") {
      if (pf.id === "longform") {
        rows = [
          { t: "오프닝 0~30초", shot: "제품 전체를 먼저 보여주고 이 영상에서 볼 것 3가지를 말한다", kr: hook, jp: "", sound: "현장음 + 낮은 BGM" },
          { t: "CH1 1~3분", shot: "개봉·구성품 나열", kr: call + " 구성부터 볼게요", jp: "", sound: "개봉 원음" },
          { t: "CH2 3~6분", shot: "디테일·실사용", kr: "이것 보세요! " + feats[0], jp: "", sound: "BGM -18dB" },
          { t: "CH3 6~9분", shot: "비교·장단점", kr: (feats[1] || "장단점을 솔직하게 비교해볼게요"), jp: "", sound: "내레이션 중심" },
          { t: "엔딩 5초", shot: "다음 편 예고 1컷 + 저장 안내", kr: cta, jp: "", sound: "BGM 살짝 올림" }
        ];
      } else if (pf.id === "feed") {
        rows = [
          { t: "표지", shot: "제품 떼샷 + 큰 제목", kr: hook, jp: "", sound: "" },
          { t: "내지 1", shot: "구성품 나열", kr: call, jp: "", sound: "" },
          { t: "내지 2", shot: "디테일 클로즈업", kr: feats[0] || "디테일", jp: "", sound: "" },
          { t: "내지 3", shot: "가격·혜택 화면", kr: benefitLine(b), jp: "", sound: "" },
          { t: "마지막", shot: "댓글 키워드 안내 + 기준일", kr: cta, jp: "", sound: "" }
        ];
      } else {
        rows = [
          { t: "0~3초", shot: "제품을 손에 들고 흔드는 클로즈업 (결과 먼저)", kr: hook, jp: "", sound: "원음(비닐·상자) + BGM -18dB" },
          { t: "3~7초", shot: "패키지 전체 → 구성품 나열", kr: call, jp: "", sound: "개봉 원음" },
          { t: "7~12초", shot: "디테일 클로즈업 (로고·질감·봉제)", kr: "이것 보세요! " + (feats[0] || "디테일이 살아 있어요"), jp: "", sound: "효과음 1개" },
          { t: "12~18초", shot: "실사용 장면 (손에 들고 / 매장에서)", kr: feats[1] || "직접 써보니 손이 자주 가요", jp: "", sound: "BGM -18dB" },
          { t: "18~25초", shot: "가격표·혜택 화면 클로즈업 + 자막", kr: benefitLine(b), jp: "", sound: "자막 읽기 구간, BGM 낮춤" },
          { t: "25~32초", shot: "첫 컷으로 루프 + 프로필·댓글 안내", kr: cta, jp: "", sound: "원음 복귀" }
        ];
      }
      return rows;
    }

    if (acc.id === "appletrip") {
      if (isTravelContent(b)) return travelCutRows(b, acc, pf, g);
      if (pf.id === "longform") {
        rows = [
          { t: "오프닝 0~30초", shot: "가장 예쁜 장면 → 이번 여행 동선 지도", kr: hook, jp: jpLine("hook", b, acc), sound: "현장음" },
          { t: "CH1", shot: "이동 → 도착", kr: "이동은 " + (placeValue(b, acc) || "현지") + "까지", jp: jpLine("place", b, acc), sound: "개찰구·안내방송" },
          { t: "CH2", shot: "매장 입구 → 제품", kr: call, jp: jpLine("price", b, acc), sound: "매장 입장음" },
          { t: "CH3", shot: "가격·비교·꿀팁", kr: feats[0] || "가격 비교", jp: jpLine("feature", b, acc), sound: "BGM 이동 구간만" },
          { t: "엔딩", shot: "다음 여행지 티저 1컷", kr: cta, jp: jpLine("save", b, acc), sound: "BGM 살짝" }
        ];
      } else if (pf.id === "feed") {
        rows = [
          { t: "표지", shot: "현지 사진 + 장소명", kr: hook, jp: jpLine("hook", b, acc), sound: "" },
          { t: "내지 1", shot: "위치·가는 법", kr: "위치는 " + (placeValue(b, acc) || "현지"), jp: jpLine("place", b, acc), sound: "" },
          { t: "내지 2", shot: "가격·구성", kr: b.prices[0] ? "가격은 " + b.prices[0] : "가격은 사진 참고", jp: jpLine("price", b, acc), sound: "" },
          { t: "내지 3", shot: "예약·주의", kr: factValue(b, "예약") || factValue(b, "주의") || "예약·재고는 현장 확인", jp: jpLine("reserve", b, acc), sound: "" },
          { t: "마지막", shot: "댓글 키워드 + 기준일", kr: cta, jp: jpLine("cta", b, acc), sound: "" }
        ];
      } else {
        rows = [
          { t: "0~3초", shot: "가장 눈에 띄는 장면(뷰·굿즈) 1.5초 → 간판", kr: hook, jp: jpLine("hook", b, acc), sound: "현장음 우선" },
          { t: "3~8초", shot: "이동 컷 타임랩스 → 매장 입구", kr: "위치는 " + (placeValue(b, acc) || "현지"), jp: jpLine("place", b, acc), sound: "개찰구·안내방송" },
          { t: "8~15초", shot: "제품 클로즈업 → 가격표", kr: call + (b.prices[0] ? " 가격은 " + b.prices[0] : ""), jp: jpLine("price", b, acc), sound: "매장 입장음" },
          { t: "15~22초", shot: "실사용·비교 컷", kr: "이것 보세요! " + (feats[0] || "실용성까지 좋아요"), jp: jpLine("feature", b, acc), sound: "BGM 이동 구간만" },
          { t: "22~30초", shot: "예약·재고 화면", kr: factValue(b, "예약") || factValue(b, "한정·재고") || "예약·재고는 매장마다 달라요", jp: jpLine("reserve", b, acc), sound: "현장음" },
          { t: "30~38초", shot: "CTA + 저장 안내", kr: cta, jp: jpLine("cta", b, acc), sound: "BGM 살짝" }
        ];
      }
      return rows;
    }

    // characters
    var items = b.items.length ? b.items.slice(0, 6) : [b.title];
    if (pf.id === "feed") {
      rows = [{ t: "표지", shot: "뉴스 배지 + 메인 헤드 + 라인업", kr: hook, jp: "", sound: "" }];
      items.forEach(function (it, i) {
        rows.push({ t: "내지 " + (i + 1), shot: "제품 컷 + 금액", kr: it, jp: "", sound: "" });
      });
      rows.push({ t: "마지막", shot: "기준일·출처 + 저장 안내", kr: cta, jp: "", sound: "" });
      return rows;
    }
    rows = [
      { t: "0~3초", shot: "표지 카드 + 라인업 빠른 몽타주", kr: hook, jp: "", sound: "효과음 1개" },
      { t: "3~12초", shot: "항목 1·2 (제품 컷 + 금액 자막)", kr: items.slice(0, 2).join(" / "), jp: "", sound: "BGM -20dB" },
      { t: "12~22초", shot: "항목 3·4", kr: items.slice(2, 4).join(" / ") || "라인업 이어서", jp: "", sound: "항목 전환음" },
      { t: "22~32초", shot: "항목 5·6", kr: items.slice(4, 6).join(" / ") || "마지막 항목", jp: "", sound: "BGM -20dB" },
      { t: "32~40초", shot: "정보 요약 (가격·기간·구매처)", kr: benefitLine(b), jp: "", sound: "자막 읽기" },
      { t: "40~45초", shot: "CTA + 기준일", kr: cta, jp: "", sound: "BGM 살짝 올림" }
    ];
    return rows;
  }

  /* 코스형 컷 구성 — 동선 → 필수 스팟 → 현실 꿀팁 → 저장/댓글 CTA */
  function travelCutRows(b, acc, pf, g) {
    var ctx = capCtx(b, acc), domestic = isDomestic(b);
    var hook = hookLines(b, acc)[0], cta = travelCta(b, acc, ctx);
    var spots = travelSpots(b), tips = travelTips(acc, ctx);
    var place = ctx.place || "현지";
    var tip1 = tips[0] || "사람 몰리는 시간만 피해서 도는 게 제일 편해요";
    var tip2 = tips[1] || "이동은 붙여서, 중간에 한 번 쉬어가기";
    var tip3 = tips[2] || "사진은 낮에, 먹거리는 사람 빠지는 시간에";

    // 중간 카드 2장 — 스팟을 적어 줬으면 스팟, 아니면 꿀팁·현장 컷으로 채운다.
    var cards = [];
    if (spots.length) {
      cards.push({ shot: "필수 스팟 1 (제일 예쁜 앵글)", kr: spots[0], jp: travelJp(acc, "main", ctx, domestic) });
      cards.push({ shot: "필수 스팟 2 (이동 12초 이내)", kr: spots[1] || tip3, jp: spots[1] ? travelJp(acc, "main", ctx, domestic) : travelJp(acc, "tip", ctx, domestic) });
    } else {
      cards.push({ shot: "현장 컷 + 꿀팁 자막", kr: tip1, jp: travelJp(acc, "tip", ctx, domestic) });
      cards.push({ shot: "이동·대기 컷 + 꿀팁 자막", kr: tip2, jp: travelJp(acc, "main", ctx, domestic) });
    }

    var rows = [];
    if (pf.id === "longform") {
      rows = [
        { t: "오프닝 0~30초", shot: "가장 예쁜 장면 → 이번 코스 전체 지도", kr: hook, jp: travelJp(acc, "hook", ctx, domestic), sound: "현장음" },
        { t: "CH1", shot: "이동 → 첫 스팟 도착", kr: "동선은 " + place + "에서 시작해요", jp: travelJp(acc, "main", ctx, domestic), sound: "개찰구·안내방송" },
        { t: "CH2", shot: cards[0].shot, kr: cards[0].kr, jp: cards[0].jp, sound: "현장음 + 낮은 BGM" },
        { t: "CH3", shot: cards[1].shot, kr: cards[1].kr, jp: cards[1].jp, sound: "BGM 이동 구간만" },
        { t: "엔딩", shot: "다음 코스 티저 1컷 + 저장 안내", kr: cta, jp: travelJp(acc, "save", ctx, domestic), sound: "BGM 살짝" }
      ];
    } else if (pf.id === "feed") {
      rows = [
        { t: "표지", shot: "동선 지도 + 대표 장면 한 컷", kr: hook, jp: travelJp(acc, "hook", ctx, domestic), sound: "" },
        { t: "내지 1", shot: "코스 순서를 번호로 한 장에", kr: "오늘 코스는 이 순서로 ① → ② → ③", jp: travelJp(acc, "main", ctx, domestic), sound: "" },
        { t: "내지 2", shot: cards[0].shot, kr: cards[0].kr, jp: cards[0].jp, sound: "" },
        { t: "내지 3", shot: cards[1].shot, kr: cards[1].kr, jp: cards[1].jp, sound: "" },
        { t: "마지막", shot: "댓글 키워드 + 기준일", kr: cta, jp: travelJp(acc, "cta", ctx, domestic), sound: "" }
      ];
    } else {
      rows = [
        { t: "0~3초", shot: "가장 예쁜 컷 1.5초 → 코스 지도", kr: hook, jp: travelJp(acc, "hook", ctx, domestic), sound: "현장음 우선" },
        { t: "3~8초", shot: "이동 컷(지도 화살표) → 첫 스팟 입구", kr: "동선은 " + place + " 기준, 이 순서로만", jp: travelJp(acc, "main", ctx, domestic), sound: "개찰구·안내방송" },
        { t: "8~16초", shot: cards[0].shot, kr: cards[0].kr, jp: cards[0].jp, sound: "현장음" },
        { t: "16~24초", shot: cards[1].shot, kr: cards[1].kr, jp: cards[1].jp, sound: "BGM 이동 구간만" },
        { t: "24~32초", shot: "혼잡·시간 꿀팁 자막", kr: tip3, jp: travelJp(acc, "tip", ctx, domestic), sound: "현장음" },
        { t: "32~40초", shot: "CTA + 저장 안내", kr: cta, jp: travelJp(acc, "save", ctx, domestic), sound: "BGM 살짝" }
      ];
    }
    return rows;
  }

  function travelNarration(b, acc, pf) {
    var na = (acc.travel_narration || {}), ctx = capCtx(b, acc), domestic = isDomestic(b);
    var hook = hookLines(b, acc)[0];
    var cta = travelCta(b, acc, ctx);
    var spots = travelSpots(b), tips = travelTips(acc, ctx);
    var place = ctx.place || "";
    var s1 = spots[0] || "";
    var s2 = spots[1] || "";
    var tip = tips[0] || "";

    var nctx = {};
    Object.keys(ctx).forEach(function (key) { nctx[key] = ctx[key]; });
    nctx.place_line = place ? place + "에서 " : "";
    nctx.spot1 = s1 || "첫 스팟";
    nctx.spot2 = s2 || "다음 스팟";
    nctx.tip = tip || "사람 몰리는 시간만 피해서 도는 것";

    var k = [];
    k.push(hook);
    k.push(fill(na.open || "동선부터 볼게요. 이 순서로만 돌면 하루가 남아요.", nctx));
    if (s1) k.push(fill(na.first || "첫 스팟은 {spot1} — 여기서 제일 오래 노는 걸 추천해요.", nctx));
    if (s2) k.push(fill(na.second || "다음은 {spot2} — 이동 시간 아끼려면 바로 붙어서 도세요.", nctx));
    if (tip) k.push(fill(na.tip || "꿀팁은 {tip}", nctx));
    k.push(cta);

    if (domestic) return [{ head: "나레이션 대본 (한국어)", lines: k }];
    var j = [
      travelJp(acc, "hook", ctx, false),
      fill(na.jp_open || "", nctx),
      travelJp(acc, "tip", ctx, false),
      travelJp(acc, "cta", ctx, false)
    ].filter(Boolean);
    return [
      { head: "나레이션 대본 (한국어)", lines: k },
      { head: "ナレーション台本（日本語） — 자막·나레이션 병기 필수", lines: j }
    ];
  }

  function narrationBlocks(b, acc, pf) {
    var ctx = ctxFor(b, acc);
    var hooks = hookLines(b, acc);
    var feats = featuresOf(b, acc);
    var call = fill(acc.call, ctx);
    var cta = ctaText(b, acc);

    if (acc.id === "kitty") {
      var p = [];
      p.push(hooks[0]);
      p.push(call);
      p.push("이것 보세요! " + (feats[0] || "실물이 훨씬 예뻐요") + (feats[1] ? " " + feats[1] : ""));
      var priceLine = "";
      if (b.prices[0] && b.discounts[0]) priceLine = "가격은 " + b.prices[0] + "인데 " + b.discounts[0] + " 할인까지 들어가니까 부담이 없어요.";
      else if (b.prices[0]) priceLine = "가격은 " + b.prices[0] + "예요.";
      else if (factValue(b, "증정")) priceLine = "게다가 " + factValue(b, "증정") + "까지 챙겨줘요.";
      if (priceLine) p.push(priceLine);
      var bl = benefitLine(b);
      if (bl) p.push("혜택은 " + bl + "!");
      p.push(cta);
      if (acc.extra_line) p.push(acc.extra_line);
      return [{ head: "나레이션 대본 (실제 방구석키티 말투)", lines: p }];
    }

    if (acc.id === "appletrip") {
      if (isTravelContent(b)) return travelNarration(b, acc, pf);
      var k = [];
      k.push(hooks[0]);
      k.push(call);
      k.push("위치는 " + (placeValue(b, acc) || "현지") + (b.prices[0] ? ", 가격은 " + b.prices[0] + "이에요." : "예요."));
      k.push("이것 보세요! " + (feats[0] || "현지에서 바로 쓸 수 있어요"));
      k.push(factValue(b, "예약") || factValue(b, "한정·재고") || "예약·재고는 매장마다 달라요.");
      k.push(cta);
      var j = [
        jpLine("hook", b, acc),
        "ハローキティの新作です！",
        jpLine("place", b, acc) + (b.prices[0] ? "／" + jpLine("price", b, acc) : ""),
        jpLine("feature", b, acc),
        jpLine("reserve", b, acc),
        jpLine("cta", b, acc)
      ];
      return [
        { head: "나레이션 대본 (한국어)", lines: k },
        { head: "ナレーション台本（日本語） — 자막·나레이션 병기 필수", lines: j }
      ];
    }

    // characters
    var c = [];
    c.push(hooks[0]);
    c.push("라인업부터 금액까지 한 번에 볼게요. 마지막 장까지 넘겨보세요!");
    (b.items.length ? b.items.slice(0, 8) : [b.title]).forEach(function (it, i) {
      c.push((i + 1) + ". " + it);
    });
    c.push("📣 콜라보 정보");
    c.push("📌 " + b.title);
    c.push("🛍️ " + b.source.label);
    c.push("💰 " + (b.prices.length ? b.prices.join(" / ") : "금액·구성은 게시물에서 확인"));
    if (factValue(b, "증정")) c.push("🎁 " + factValue(b, "증정"));
    if (b.periods.length) c.push("📅 " + b.periods.join(" / "));
    c.push("👉 " + cta);
    return [{ head: "나레이션 대본 (리스트형)", lines: c }];
  }

  function tagsFor(b, acc, pf, g) {
    var tags = (acc.tags_base || []).slice(0, 4);
    var pfTag = (acc.tags_platform || {})[pf.id];
    if (pfTag) tags.push(pfTag);
    if (acc.id === "appletrip" && isDomestic(b)) {
      var map = { "#일본여행꿀팁": "#국내여행꿀팁", "#일본여행": "#국내여행", "#일본쇼핑리스트": "#국내쇼핑리스트", "#도쿄여행": "#서울여행" };
      tags = tags.map(function (t) { return map[t] || t; });
    }
    if (acc.jp) {
      var hasJa = tags.some(function (t) { return /[ぁ-んァ-ヶ]/.test(t); });
      var jpTag = "";
      for (var i = 0; i < b.jp.length; i++) {
        if (b.jp[i].ja === "ドンキホーテ") jpTag = "#ドンキホーテ";
      }
      if (!hasJa && jpTag) tags[tags.length - 1] = jpTag;
    }
    var seen = {};
    return tags.filter(function (t) {
      if (seen[t]) return false;
      seen[t] = 1;
      return true;
    }).slice(0, 5);
  }

  function buildCaption(b, acc, pf, g) {
    var hooks = hookLines(b, acc);
    var feats = featuresOf(b, acc);
    var cta = ctaText(b, acc);
    var tags = tagsFor(b, acc, pf, g).join(" ");
    var out = [];

    if (acc.id === "kitty") {
      var ktext = kittyCaption(b, acc);
      if (b.flags.sponsor && ktext.indexOf("#광고") < 0) ktext = "#광고\n" + ktext;
      return { text: ktext + "\n\n" + tags, tags: tags };
    }

    if (acc.id === "appletrip") {
      return { text: appletripCaption(b, acc) + "\n\n" + tags, tags: tags };
    }

    // characters
    out.push(hooks[0]);
    out.push("");
    out.push("라인업과 금액까지 싹- 정리했습니다!");
    out.push("");
    (b.items.length ? b.items : [b.title]).slice(0, 8).forEach(function (it) { out.push("• " + it); });
    out.push("");
    out.push("📣 콜라보 정보");
    out.push("📌 " + b.title);
    out.push("🛍️ " + b.source.label);
    out.push("💰 " + (b.prices.length ? b.prices.join(" / ") : "금액·구성은 게시물에서 확인하세요!"));
    if (factValue(b, "증정")) out.push("🎁 " + factValue(b, "증정"));
    if (b.periods.length) out.push("📅 " + b.periods.join(" / "));
    out.push("👉 " + cta);
    out.push("");
    if (b.flags.sponsor) out.push("#광고");
    out.push(tags);
    out.push(acc.signature);
    return { text: out.join("\n"), tags: tags };
  }

  function buildScript(b, acc, pf, g) {
    var hooks = hookLines(b, acc);
    var rows = cutRows(b, acc, pf, g);
    var blocks = [];
    blocks.push({ head: "■ 훅 3안 — 하나 고르기", lines: hooks.map(function (h, i) { return (i + 1) + "안. " + h; }) });
    var narr = narrationBlocks(b, acc, pf);
    narr.forEach(function (nb) { blocks.push({ head: "■ " + nb.head, lines: nb.lines }); });
    blocks.push({ head: "■ 업로드 메모", lines: uploadNotes(b, acc, pf) });

    var pl = platformFor(acc, g, pf.id);
    var out = [];
    out.push("[" + acc.name + " · " + pl.label + "] " + b.title);
    out.push(pl.ratio + " · " + pl.length + " · " + (pf.id === "feed" ? "카드 " + rows.length + "장" : "컷 " + rows.length + "개"));
    out.push("");
    blocks.forEach(function (bl) {
      out.push(bl.head);
      bl.lines.forEach(function (l) { out.push(l); });
      out.push("");
    });
    out.push("■ 컷 구성");
    rows.forEach(function (r, i) {
      out.push((i + 1) + ") " + r.t + " | " + r.shot);
      out.push("   [한글 자막] " + r.kr);
      if (r.jp) out.push("   [일본어 자막] " + r.jp);
      if (r.sound) out.push("   [사운드] " + r.sound);
    });
    if (acc.jp) {
      out.push("");
      out.push("※ 일본어 자막은 표준 문형 + 고유명사 사전으로 만든 초안입니다. 방송 전에 일본어 표기를 한 번 확인하세요.");
    }
    return { blocks: blocks, rows: rows, text: out.join("\n"), hooks: hooks };
  }

  function uploadNotes(b, acc, pf) {
    var notes = [];
    if (pf.id === "feed") {
      notes.push("첫 장에 기준일(" + ((g_asof()) || "") + ")을 넣고, 마지막 장에 출처를 적는다.");
      notes.push("캡션 첫 줄은 훅, 3줄 안에 핵심 정보, 마지막에 댓글 키워드.");
    } else {
      notes.push("첫 3초 안에 결과를 보여준다. 인사말로 시작하지 않는다.");
      notes.push("자막 위치: 훅 위쪽 15~22%, 본문 아래 72~82%. 한 줄 7~12자.");
      notes.push("마지막 컷은 첫 컷으로 루프되게 이어 붙인다.");
    }
    if (acc.jp) notes.push("일본어 자막은 모든 컷에 병기한다(한국어 아래 같은 의미).");
    if (b.flags.sponsor) notes.push("협찬·제공 편은 캡션 첫 줄과 영상 내 자막에 #광고를 표시한다.");
    if (acc.id === "appletrip" && isTravelContent(b)) {
      notes.push("동선은 지도 화면으로 한 번 더 확인하고, 순서가 바뀌었으면 자막도 고친다.");
      notes.push("운영 시간·입장 조건은 촬영일 기준으로 다시 확인한다.");
    } else {
      notes.push("가격·재고·기간은 촬영일 기준으로 다시 확인하고, 바뀌었으면 자막도 고친다.");
    }
    return notes;
  }

  var ASOF = "";
  function g_asof() { return ASOF; }

  function buildPrompt(b, acc, pf, g, script) {
    var p = platformFor(acc, g, pf.id);
    var out = [];
    out.push("---");
    out.push("description: " + acc.name + "(" + acc.handle + ") " + p.label + " 편집 — 대본·컷·자막을 이 규칙으로 만든다. 스토리보드 승인 전에는 드래프트를 만들지 않는다.");
    out.push("argument-hint: <원본 영상 경로> [" + p.ratio + " · " + p.length + "]");
    out.push("allowed-tools: Read Write Edit Bash");
    out.push("---");
    out.push("<!-- 저장: .claude/commands/" + acc.id + ".md · 실행: /" + acc.id + " -->");
    out.push("");
    out.push("인자: `$ARGUMENTS` — 원본 영상 경로·요청. 비어 있으면 무엇을 편집할지 먼저 묻는다.");
    out.push("");
    out.push("[가이드: " + acc.name + "] " + acc.guide_file + " 규칙과 아래 대본으로 스토리보드 시각화 → 승인 → CapCut 드래프트 생성까지 진행한다.");
    out.push("");
    out.push("■ 계정: " + acc.name + " (" + acc.handle + ") · " + acc.audience + " · 톤: " + acc.tone);
    out.push("■ 플랫폼: " + p.label + " · " + p.ratio + " · " + p.length + (p.cuts ? " · 컷 " + p.cuts + "개" : "") + (p.note ? " · " + p.note : ""));
    out.push("■ 소재 링크: " + (b.url || "(없음)") + " — 도메인 판독: " + b.source.label + " (" + b.source.type + ")");
    if (b.source.hint) out.push("   · " + b.source.hint);
    out.push("");
    out.push("■ 가이드라인 원문 (그대로 붙여넣음)");
    out.push(b.lines.length ? b.lines.join("\n") : "(입력 없음 — 링크 도메인만 참고)");
    out.push("");
    out.push("■ 파싱한 사실 — 여기 없는 숫자는 만들지 말고 '미확인'으로 표시");
    out.push("- 제목: " + b.title);
    b.facts.forEach(function (f) { if (f.value) out.push("- " + f.key + ": " + f.value); });
    if (!b.facts.some(function (f) { return !!f.value; })) out.push("- (확인된 수치 없음)");
    out.push("");
    out.push("■ 이 계정 규칙 (반드시 지킬 것)");
    (acc.prompt_rules || []).forEach(function (r, i) { out.push((i + 1) + ". " + r); });
    if (acc.id === "appletrip" && isTravelContent(b)) {
      out.push("");
      out.push("■ 이번 입력은 여행·코스·스팟형 — 지킬 것");
      out.push("- 동선 → 필수 스팟 → 현실 꿀팁 순서로 쓴다. 상품을 소개하거나 판매를 안내하는 문장은 쓰지 않는다.");
      out.push("- 일본어도 같은 내용으로: 商品紹介ではなく、コース・スポット・混雑情報として書く。");
      out.push("- 모르는 곳은 '미확인'으로 두고, 가지 않은 곳을 다녀온 것처럼 쓰지 않는다.");
    }
    if (acc.jp) {
      out.push("");
      out.push("■ 일본어 자막 병기 필수");
      out.push("- 모든 자막 아래에 같은 의미의 일본어 자막을 함께 넣는다.");
      out.push("- 나레이션도 한국어·일본어 두 벌을 만든다.");
      out.push("- 지명·금액은 일본어 표기(東京·大阪·3,400円), 매장명은 현장 표기를 따른다.");
    }
    out.push("");
    out.push("■ 아래 대본·자막을 그대로 쓸 것 (톤·문장 유지, 다듬기만 허용)");
    out.push(script.text);
    out.push("");
    out.push("■ 진행 순서 (이 순서를 지켜)");
    out.push("1) plan JSON으로 저장하고 `python3 \"_shared/scripts/storyboard.py\" --plan \"...\" --mode both --open` 으로 **1차 스토리보드** HTML을 만들어 브라우저로 연다. 숏폼·롱폼 모두 이 단계 없이 진행하지 않는다.");
    out.push("2) 내가 A/B와 문구를 고르거나 '이대로 진행'이라고 하면 `capcut_build.py --approve`로 승인을 기록하고, `--print`로 명령을 보여준 뒤 `--run`으로 CapCut 드래프트를 만든다.");
    out.push("3) 자막 위치·크기·색은 `_shared/스타일스펙/" + acc.name + ".json` 수치만 쓰고, 서체는 `--style-ref`로 복사한다. 임의로 바꾸지 않는다.");
    out.push("4) `capcut lint`·`capcut info`와 체크리스트(컷 순서·자막 오탈자·금액·기간)를 확인해 보고한다. 불일치가 있으면 완료라고 말하지 않는다.");
    out.push("");
    out.push("■ 금지");
    out.push("- 확인되지 않은 " + (acc.id === "appletrip" && isTravelContent(b) ? "가격·발매일·운영 정보" : "가격·재고·발매일") + " 단정, 근거 없는 최상급 표현('완판·최저가·1위·역대급').");
    out.push("- 브랜드 공식 계정처럼 보이는 톤·로고, 다른 계정 영상 무단 재편집.");
    if (acc.jp) out.push("- 일본어 자막 생략, 임의 번역으로 지명·금액 표기 틀리기.");
    out.push("");
    out.push("※ 정적 페이지에서 만든 커맨드라 링크를 열 수 없다. 위에 적힌 사실만 근거로 하고, 모르는 값은 '미확인'으로 표시한다.");
    return out.join("\n");
  }

  function generate(input, data) {
    input = input || {};
    var g = (data && data.generator) || {};
    ASOF = g.asof || "";
    var acc = accountOf(g, input.account || "kitty");
    if (!acc) return null;
    acc.cta_keyword = acc.cta_keyword || "키티";
    acc.cta_caption = acc.cta_caption || acc.cta_link;
    var pfId = input.platform || (acc.platforms || [])[0] || "reels";
    if ((acc.platforms || []).indexOf(pfId) < 0) pfId = (acc.platforms || [])[0];
    var pf = { id: pfId, label: platformFor(acc, g, pfId).label };
    var b = parse({ url: input.url, memo: input.memo }, g);

    var script = buildScript(b, acc, pf, g);
    var caption = buildCaption(b, acc, pf, g);
    var prompt = buildPrompt(b, acc, pf, g, script);

    return {
      account: { id: acc.id, name: acc.name, handle: acc.handle, emoji: acc.emoji, tone: acc.tone },
      platform: { id: pfId, label: pf.label, ratio: platformFor(acc, g, pfId).ratio, length: platformFor(acc, g, pfId).length },
      brief: b,
      results: [
        {
          key: "prompt",
          kicker: "🟣 Claude Code 슬래시 커맨드 (.claude/commands/" + acc.id + ".md)",
          title: "복사 → .claude/commands/" + acc.id + ".md 로 저장 → Claude Code에서 /" + acc.id,
          text: prompt
        },
        {
          key: "script",
          kicker: "🎬 대본 & 컷 구성",
          title: acc.name + " · " + pf.label + " · " + platformFor(acc, g, pfId).length,
          text: script.text,
          blocks: script.blocks,
          rows: script.rows
        },
        {
          key: "caption",
          kicker: "✍️ 업로드용 캡션 & 해시태그",
          title: acc.handle + " · " + (caption.tags || ""),
          text: caption.text
        }
      ]
    };
  }


  /* ---------------- 브랜드 협업 모드 ---------------- */

  function brandkitOf(g, id) {
    var ks = (g && g.brandkits) || [];
    for (var i = 0; i < ks.length; i++) if (ks[i].id === id) return ks[i];
    return null;
  }

  function kitScheduleText(kit) {
    return (kit.schedule || []).map(function (s) {
      var parts = [];
      if (s.feed) parts.push("피드 " + s.feed);
      if (s.reels) parts.push("릴스 " + s.reels);
      return s.label + " " + parts.join("·");
    }).join(" / ");
  }

  function mergeKitRules(kit, rules) {
    if (!rules.brand) rules.brand = kit.brand || "";
    if (!rules.product) rules.product = kit.product || "";
    if (!rules.deadline) rules.deadline = kitScheduleText(kit);
    if (!rules.tags.length) rules.tags = (kit.required_hashtags || []).concat(kit.required_mentions || []);
    if (!rules.required.length) rules.required = (kit.required_hashtags || []).slice(0, 1).concat([kit.product || ""]).filter(Boolean);
    if (!rules.forbidden.length) rules.forbidden = (kit.forbidden || []).slice();
    rules.kit = kit.id;
    return rules;
  }

  /* 브랜드가 캡션에 그대로 넣으라고 한 소구문·이벤트 블록 */
  function kitCaptionBlock(kit) {
    var pts = (kit.caption_points || []).slice();
    var evs = (kit.events || []).slice();
    if (!pts.length && !evs.length) return "";
    var lines = ["■ 브랜드 필수 소구 (캡션에 그대로 넣기)"];
    pts.forEach(function (c) { lines.push(c); });
    evs.forEach(function (e) { lines.push("· " + e); });
    if (kit.caption_caution) lines.push("※ " + kit.caption_caution);
    return lines.join("\n");
  }

  /* 브랜드 필수 태그·계정 태그로 캡션 태그 줄을 바꾸고 광고 표기를 보장한다. */
  function applyKitTags(text, caption, kit) {
    if (!kit) return text;
    var tags = (kit.required_hashtags || []).join(" ");
    var ment = (kit.required_mentions || []).join(" ");
    var line = (tags + (ment ? " " + ment : "")).trim();
    var block = kitCaptionBlock(kit);
    if (line) {
      var rep = (block ? "\n" + block + "\n" : "") + line;
      if (caption.tags && text.indexOf(caption.tags) >= 0) text = text.replace(caption.tags, rep);
      else text += "\n" + rep;
      caption.tags = line;
    }
    var ad = kit.ad_disclosure || "#광고";
    if (ad && text.indexOf(ad) < 0) {
      if (line && text.indexOf(line) >= 0) text = text.replace(line, ad + "\n" + line);
      else text += "\n" + ad;
    }
    return text;
  }

  function collabPrompt(kit, acc, pf, rules, b, g) {
    var out = [];
    out.push("[브랜드 협업 — /collab] " + kit.brand + " · " + kit.product);
    out.push("계정: " + acc.name + " " + acc.handle + " · " + pf.label + " " + platformFor(acc, g, pf.id).ratio);
    out.push("가이드 원문: _shared/브랜드/" + (kit.guide_md || kit.id + ".md"));
    out.push("일정: " + kitScheduleText(kit));
    if (kit.fee) out.push("총 협업비: " + kit.fee);
    out.push("");
    out.push("■ 필수 해시태그: " + (kit.required_hashtags || []).join(" "));
    out.push("■ 공식 계정 태그(마지막 캡션): " + (kit.required_mentions || []).join(" "));
    out.push("■ 광고 표기: " + (kit.ad_disclosure || "#광고") + " + 메디큐브 협찬 광고 레이블");
    out.push("■ 캡션 필수 소구: ");
    (kit.caption_points || []).forEach(function (c) { out.push("  - " + c); });
    out.push("■ 필수 앵글: ");
    (kit.must_include || []).forEach(function (c) { out.push("  - " + c); });
    out.push("■ 금지: " + (kit.forbidden || []).join(", "));
    (kit.forbidden_notes || []).forEach(function (c) { out.push("  - " + c); });
    out.push("■ 촬영: ");
    (kit.shooting_rules || []).slice(0, 4).forEach(function (c) { out.push("  - " + c); });
    out.push("■ 편집: ");
    (kit.edit_rules || []).forEach(function (c) { out.push("  - " + c); });
    out.push("");
    out.push("지시: 이 가이드를 그대로 적용해 ①기획 3안(택 1) ②컷별 대본 ③1차 스토리보드(A/B·'선택 결과 복사') 순서로 진행해줘. "
      + "승인 전에는 캡컷 드래프트를 만들지 말고, 캡션은 필수 태그·광고 표기를 넣어 1차본과 함께 사전 컨펌용으로 내줘. "
      + "무편집 원본도 같이 준비해줘(BCA 대비). 가이드에 없는 값은 '미확인'으로 표시해.");
    return out.join("\n");
  }

  function parseBrandRules(memo) {
    var r = { brand: "", product: "", required: [], forbidden: [], tags: [], deadline: "", lines: [] };
    String(memo || "").split(/\r?\n/).forEach(function (line) {
      var t = line.trim();
      if (!t) return;
      r.lines.push(t);
      var m = /^(브랜드|제품|필수|금지|태그|마감|가이드)\s*[:：]\s*(.+)$/.exec(t);
      if (!m) return;
      var k = m[1], v = m[2].trim();
      if (k === "브랜드") r.brand = v;
      else if (k === "제품") r.product = v;
      else if (k === "마감") r.deadline = v;
      else if (k === "가이드") r.guide = v;
      else {
        var items = v.split(/[,·\/]/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (k === "필수") r.required = r.required.concat(items);
        else if (k === "금지") r.forbidden = r.forbidden.concat(items);
        else if (k === "태그") r.tags = r.tags.concat(items);
      }
    });
    return r;
  }

  function brandCheck(rules, text) {
    var pass = [], fail = [];
    (rules.required || []).forEach(function (w) {
      if (w && text.indexOf(w) >= 0) pass.push("필수 문구 ✓ " + w);
      else if (w) fail.push("필수 문구 누락: " + w);
    });
    (rules.forbidden || []).forEach(function (w) {
      if (w && text.indexOf(w) >= 0) fail.push("금지어 사용: " + w);
    });
    (rules.tags || []).forEach(function (t) {
      if (t && text.indexOf(t) >= 0) pass.push("필수 태그 ✓ " + t);
      else if (t) fail.push("필수 태그 누락: " + t);
    });
    if (!rules.deadline) fail.push("업로드 마감일 미확인 — 유저에게 확인");
    else pass.push("마감: " + rules.deadline);
    return { pass: pass, fail: fail };
  }

  function concepts(b, acc, pf, rules) {
    var ctx = ctxFor(b, acc);
    var hooks = hookLines(b, acc);
    var title = (rules.product || ctx.title);
    var brand = rules.brand || "브랜드";
    var list = [
      {
        no: "1안", name: "정보형 — 가격·구성 먼저",
        line: "“" + title + " 이거 실화예요?”",
        scene: "제품 전체 1.5초 → 가격·구성 자막 → 실사용",
        target: acc.audience,
        diff: "브랜드 공식 이미지 대신 직접 써본 컷 + 확인된 가격만",
        risk: "가격 미확인 상태에서 숫자를 쓰면 위반"
      },
      {
        no: "2안", name: "결과 먼저 — 사용 장면 훅",
        line: hooks[0] || "“이거 하나 때문에 오늘 바꿨어요”",
        scene: "결과(사용 장면) 1.5초 → 제품 → 이유 설명",
        target: acc.audience,
        diff: "첫 3초에 결과를 던져 이탈을 줄임",
        risk: "결과가 실제 사용 장면이어야 함(연출 금지)"
      },
      {
        no: "3안", name: "비교형 — 대안과 나란히",
        line: "“이거 vs 저거, 뭐가 다를까”",
        scene: "두 제품 나란히 → 차이 3개 → 결론",
        target: acc.audience,
        diff: "타 브랜드를 깎지 않고 선택지로 비교",
        risk: "비교 대상 브랜드 비방으로 읽히면 광고 심의 리스크"
      }
    ];
    return list;
  }

  function generateCollab(input, data) {
    input = input || {};
    var g = (data && data.generator) || {};
    ASOF = g.asof || "";
    var acc = accountOf(g, input.account || "kitty");
    if (!acc) return null;
    acc.cta_keyword = acc.cta_keyword || "키티";
    acc.cta_caption = acc.cta_caption || acc.cta_link;
    var pfId = input.platform || (acc.platforms || [])[0] || "reels";
    if ((acc.platforms || []).indexOf(pfId) < 0) pfId = (acc.platforms || [])[0];
    var pf = { id: pfId, label: platformFor(acc, g, pfId).label };
    var kit = brandkitOf(g, input.brandkit || "");
    var rules = parseBrandRules(input.memo);
    if (kit) rules = mergeKitRules(kit, rules);
    // 브랜드 규칙 줄(브랜드:·필수: 등)은 본문 파싱에서 제외 — 제목·훅에 새지 않게
    var cleaned = String(input.memo || "").split(/\r?\n/).filter(function (line) {
      return !/^(브랜드|제품|필수|금지|태그|마감|가이드)\s*[:：]/.test(line.trim());
    }).join("\n");
    var b = parse({ url: input.url, memo: cleaned }, g);
    if (rules.product) b.title = rules.product;
    if (kit && kit.ad_disclosure) b.flags.sponsor = true;

    var cs = concepts(b, acc, pf, rules);
    var planLines = [];
    var brand = rules.brand || "브랜드";
    planLines.push("[브랜드 협업 기획안] " + brand + (rules.product ? " · " + rules.product : "") + " — " + acc.name + " " + pf.label);
    planLines.push("마감: " + (rules.deadline || "미확인"));
    if (kit) {
      planLines.push("필수 태그: " + (kit.required_hashtags || []).join(" ") + " · " + (kit.required_mentions || []).join(" "));
      planLines.push("금지: " + (kit.forbidden || []).slice(0, 8).join(", "));
    }
    planLines.push("");
    cs.forEach(function (c) {
      planLines.push("■ " + c.no + " · " + c.name);
      planLines.push("  훅: " + c.line);
      planLines.push("  첫 장면: " + c.scene);
      planLines.push("  타깃: " + c.target);
      planLines.push("  차별점: " + c.diff);
      planLines.push("  리스크: " + c.risk);
      planLines.push("");
    });
    planLines.push("→ 번호 하나를 고르면 그 안으로 대본·스토리보드를 만듭니다.");
    planLines.push("→ 스토리보드 승인 전에는 캡컷 드래프트를 만들지 않습니다.");

    var script = buildScript(b, acc, pf, g);
    var caption = buildCaption(b, acc, pf, g);
    var capText = applyKitTags(caption.text, caption, kit);
    var chk = brandCheck(rules, capText + "\n" + script.text);
    capText += "\n\n■ 가이드 점검 (" + (chk.fail.length ? chk.fail.length + "건 위반" : "통과") + ")";
    chk.pass.forEach(function (x) { capText += "\n✓ " + x; });
    chk.fail.forEach(function (x) { capText += "\n✗ " + x; });
    if (chk.fail.length) capText += "\n→ 위반을 고친 뒤에 업로드하세요.";

    return {
      mode: "collab",
      account: { id: acc.id, name: acc.name, handle: acc.handle, emoji: acc.emoji, tone: acc.tone },
      platform: { id: pfId, label: pf.label, ratio: platformFor(acc, g, pfId).ratio, length: platformFor(acc, g, pfId).length },
      brandRules: rules,
      brief: b,
      results: (function () {
        var list = [
          { key: "concept", kicker: "🧭 기획안 3안", title: brand + " × " + acc.name + " · " + pf.label, text: planLines.join("\n") }
        ];
        if (kit) {
          list.push({ key: "collab", kicker: "📋 /collab 프롬프트", title: kit.brand + " · " + kit.product, text: collabPrompt(kit, acc, pf, rules, b, g) });
        }
        list.push({ key: "script", kicker: "🎬 대본 & 컷 구성", title: acc.name + " · " + pf.label, text: script.text, blocks: script.blocks, rows: script.rows });
        list.push({ key: "caption", kicker: "✍️ 캡션·해시태그 + 가이드 점검", title: acc.handle, text: capText });
        return list;
      })()
    };
  }

  global.CreatorGen = {
    parse: parse,
    generate: generate,
    generateCollab: generateCollab,
    parseBrandRules: parseBrandRules,
    brandkitOf: brandkitOf,
    hookLines: hookLines,
    cutRows: cutRows,
    platformOf: platformOf,
    accountOf: accountOf
  };
})(typeof window !== "undefined" ? window : this);
