/* 캐릭터모음집 공동 대시보드 — 글 생성 엔진
   입력: /characters/ 아카이브의 콜라보 1건 (또는 자유 주제)
   출력: ① 예디터 블로그 글 초안(제목 3안 + 6단계 공식) ② 은빈 인스타(@characters_zip) 릴스 대본·캡션 ③ AI 리라이팅 프롬프트
   원칙: 데이터에 있는 값만 씁니다. 없는 가격·증정은 '미확인'으로 남기고 만들지 않습니다. */
(function (global) {
  "use strict";

  var DIV = "─────────────";
  var CHAR_EMOJI = {
    sanrio: "🎀", disney: "🏰", pokemon: "⚡", miffy: "🐰",
    shinchan: "🍠", monchhichi: "🐵", rilakkuma: "🐻", snoopy: "🐶"
  };
  var CHAR_LABEL = {
    sanrio: "산리오", disney: "디즈니", pokemon: "포켓몬", miffy: "미피",
    shinchan: "짱구", monchhichi: "몬치치", rilakkuma: "리락쿠마", snoopy: "스누피"
  };
  var FOCUS_NAMES = [
    "헬로키티", "쿠로미", "시나모롤", "포차코", "마이멜로디", "리틀트윈스타", "폼폼푸린",
    "춘식이", "미니마우스", "미키", "스티치", "도라에몽", "피카츄", "이브이", "뚜레쥬르"
  ];
  var REGION_LABEL = { KR: "국내", JP: "일본 한정" };

  /* ---------- 작은 도구 ---------- */
  function s(v) { return v === null || v === undefined ? "" : String(v); }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function trim(v, n) { v = s(v).trim(); return v.length > n ? v.slice(0, n - 1).trim() + "…" : v; }
  function uniq(list) { var out = [], seen = {}; list.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x); } }); return out; }

  function hasBatchim(word) {
    var t = s(word).replace(/[\s)\]}>'"”’]+$/g, "");
    if (!t) return null;
    var ch = t.charCodeAt(t.length - 1);
    if (ch >= 0xac00 && ch <= 0xd7a3) return (ch - 0xac00) % 28 !== 0;
    return null;
  }
  function josa(word, withB, withoutB) {
    var b = hasBatchim(word);
    return b === null ? withoutB : (b ? withB : withoutB);
  }

  function dateKo(v) {
    return s(v).trim()
      .replace(/(\d{4})-(\d{2})-(\d{2})T[\d:.+\-]+/g, function (_, y, m, d) { return (+m) + "/" + (+d); })
      .replace(/(\d{4})-(\d{2})-(\d{2})/g, function (_, y, m, d) { return (+m) + "/" + (+d); });
  }
  // '2026-11-19 ~ 2026-12-31' 같은 범위 문자열도 11/19 ~ 12/31 로
  function dateKoRange(v) {
    var parts = s(v).split(/\s*[~–—]\s*/);
    if (parts.length === 2) return dateKo(parts[0]) + " ~ " + dateKo(parts[1]);
    return dateKo(v).trim();
  }
  function startDateOf(it) {
    var p = it.period || {};
    var v = p.start || p.promotion || p.phase1 || p.release || p.open || p.presale || "";
    var m = /(\d{4}-\d{2}-\d{2})/.exec(String(v));
    return m ? m[1] : String(v);
  }

  function money(p) {
    if (p && p.krw !== null && p.krw !== undefined && p.krw !== "") return comma(p.krw) + "원";
    if (p && p.jpy !== null && p.jpy !== undefined && p.jpy !== "") return comma(p.jpy) + "엔";
    return "미확인";
  }
  function priceLine(p) {
    var line = "가격: " + money(p);
    var note = trim(p.note, 46);
    if (note && note.indexOf("미확인") !== 0) line += " (" + note + ")";
    return line;
  }
  function isPlaceholderPrice(p) {
    var name = s(p.item);
    if (/전체\s*$/.test(name)) return true;
    if (/^입장$/.test(name) && !(typeof p.krw === "number" && p.krw > 0)) return true;
    return false;
  }
  function usablePrices(it) {
    return (it.prices || []).filter(function (p) {
      var num = (typeof p.krw === "number" && isFinite(p.krw)) || (typeof p.jpy === "number" && isFinite(p.jpy));
      return num && !isPlaceholderPrice(p);
    });
  }
  function priceNums(it, key) {
    return usablePrices(it).map(function (p) { return p[key]; })
      .filter(function (v) { return typeof v === "number" && isFinite(v); });
  }
  function rangeText(it) {
    var parts = [];
    [["krw", "원"], ["jpy", "엔"]].forEach(function (pair) {
      var nums = priceNums(it, pair[0]);
      if (!nums.length) return;
      var min = Math.min.apply(null, nums), max = Math.max.apply(null, nums);
      parts.push(min === max ? comma(min) + pair[1] : comma(min) + pair[1] + " ~ " + comma(max) + pair[1]);
    });
    return parts.length ? parts.join(" / ") : "가격 미확인";
  }
  function priceSummary(it) {
    var usable = usablePrices(it);
    if (usable.length) return rangeText(it);
    var free = (it.prices || []).some(function (p) { return p.krw === 0 || p.jpy === 0; });
    return free ? "입장 무료 (상품 가격 미확인)" : "가격 미확인";
  }
  function priceSpread(it) {
    var nums = priceNums(it, "krw").concat(priceNums(it, "jpy"));
    if (nums.length < 2) return 1;
    return Math.max.apply(null, nums) / Math.max(1, Math.min.apply(null, nums));
  }

  function channels(it) { return (it.sales_channels || []).filter(Boolean); }
  function channelText(it, max) {
    max = max || 3;
    var list = channels(it);
    if (!list.length) return "공식 페이지 확인";
    if (list.length <= max) return list.join(" · ");
    return list.slice(0, max).join(" · ") + " 외 " + (list.length - max) + "곳";
  }
  function channelShort(it) { return trim(channels(it)[0] || "", 20); }
  // 특정 지점·매장만 방문 정보로 보여 준다 (전국·지점별·온라인은 생략)
  function visitDetails(it) {
    var off = it.offline || {};
    var v = s(off.venue);
    if (!off.visitable || !v) return null;
    if (/전국|지점별|매장별|온라인|취급점|양판점|편의점/.test(v)) return null;
    return off;
  }

  function countOf(it) {
    var m = /(\d{1,3})\s*종/.exec(s(it.collab_name));
    if (m) return +m[1];
    var f = /(?:총|전)\s*(\d{1,3})\s*종/.exec((it.features || []).join(" "));
    if (f) return +f[1];
    var n = Math.max((it.lineup || []).length, usablePrices(it).length);
    return n || 1;
  }

  function brandOf(it) { return s(it.brand) || s(it.collab_name).split("×")[0].trim() || "브랜드"; }
  function brandShort(it) { return trim(brandOf(it).split("×")[0].replace(/\s*\([^)]*\)\s*$/, "").trim(), 20); }
  function charName(it) { return it.charName || CHAR_LABEL[it.charId] || "캐릭터"; }
  function charFocus(it) {
    var name = s(it.collab_name) + " " + s(it.brand);
    for (var i = 0; i < FOCUS_NAMES.length; i++) {
      if (name.indexOf(FOCUS_NAMES[i]) >= 0) return FOCUS_NAMES[i];
    }
    return charName(it);
  }
  function emojiOf(it) { return CHAR_EMOJI[it.charId] || "🧩"; }
  function regionOf(it) { return REGION_LABEL[it.region] || ""; }

  function keywordOf(it, max) {
    var name = s(it.collab_name);
    var q = name.match(/[‘'\"「]([^’”'\"」]{2,44})[’”'\"」]/);
    var k = q ? q[1] : name.split(/\s*[—–]\s*/)[0];
    k = k.replace(/\s*\([^)]*\)\s*$/, "").trim();
    var b = brandOf(it);
    if (k.indexOf(b) === 0 && k.length > b.length + 3) {
      k = k.slice(b.length).replace(/^[\s×xX:·\-]+/, "");
    }
    if (!k) k = name;
    return trim(k, max || 40);
  }
  // 제목용 — 길면 단어 단위로 끊어 말줄임표 없이
  function titleKeyword(k) {
    k = s(k);
    if (k.length <= 28) return k;
    var words = k.split(/\s+/), out = "";
    for (var i = 0; i < words.length; i++) {
      var next = out ? out + " " + words[i] : words[i];
      if (next.length > 26) break;
      out = next;
    }
    return out || trim(k, 26);
  }

  function isEnded(it) { return /종료/.test(s(it.status)) && !/일부 종료/.test(s(it.status)); }
  function isLimited(it) {
    var t = s(it.status) + " " + s((it.period || {}).note) + " " + s(it.verification_note);
    return /한정|수량|소진|선착순|단독/.test(t);
  }

  /* 기간 — start/end가 없으면 promotion·phase 같은 키를 읽어 사람 말로 만든다 */
  var PERIOD_LABELS = {
    promotion: "프로모션", phase1: "1차", phase2: "2차", camp_mug: "캠프컵",
    popup_gangnam: "강남 팝업", popup_busan: "부산 팝업", open: "오픈",
    release: "출시", presale: "사전예약", store: "매장", launch: "출시",
    pickup: "픽업", first: "1차", second: "2차", jamsil: "잠실", seongsu: "성수", online: "온라인",
    goods: "굿즈", cake_reservation: "케이크 예약", cake_pickup: "케이크 픽업", cake_store: "케이크 판매",
    kakao: "카카오 선물하기", oliveyoung: "올리브영", apply: "응모", apply_end: "응모 마감",
    announce: "발표", reservation: "예약", collab_start: "협업 시작", basket_reservation: "바구니 예약",
    grand_open: "그랜드 오픈", hanbok_first_sale: "한복 1차", waitlist: "위시리스트", store_sale: "매장 판매",
    app_reservation: "앱 예약", bag_reservation: "가방 예약", bag_sale: "가방 판매",
    pouch_reservation: "파우치 예약", pouch_pickup: "파우치 수령", event_end: "이벤트 종료"
  };
  function periodLabel(it) {
    var p = it.period || {};
    if (p.start && p.end) return dateKo(p.start) + " ~ " + dateKoRange(p.end);
    if (p.start) return dateKo(p.start) + " ~";
    if (p.promotion) return dateKoRange(p.promotion);
    var keys = Object.keys(p).filter(function (k) { return k !== "note" && p[k]; });
    if (!keys.length) return "공식 페이지 확인";
    return keys.slice(0, 3).map(function (k) {
      return (PERIOD_LABELS[k] || k) + " " + dateKoRange(p[k]);
    }).join(" · ");
  }
  function periodSpan(it) { return periodLabel(it); }
  function periodSentence(it) {
    var p = it.period || {};
    if (isEnded(it)) return "이번 소식은 판매가 끝난 항목이라 기록으로만 남겨 둘게요.";
    if (p.start && p.end) {
      var e = dateKo(p.end);
      if (/상시/.test(e)) return dateKo(p.start) + "부터 상시 운영해요.";
      if (/^\d+\/\d+$/.test(e)) return dateKo(p.start) + "부터 " + e + "까지 만나볼 수 있어요.";
      return dateKo(p.start) + "부터 " + e + "까지예요.";
    }
    if (p.start) return dateKo(p.start) + "부터 만나볼 수 있어요.";
    if (p.promotion) {
      var tail = p.phase2 ? " 2차는 " + dateKo(p.phase2) + "에 추가돼요." : "";
      return dateKoRange(p.promotion) + "까지 이어지는 프로모션이에요." + tail;
    }
    var keys = Object.keys(p).filter(function (k) { return k !== "note" && p[k]; });
    if (keys.length) return keys.slice(0, 2).map(function (k) { return (PERIOD_LABELS[k] || k) + " " + dateKoRange(p[k]); }).join(", ") + " 일정이에요.";
    return "판매 일정은 공식 페이지에서 확인할 수 있어요.";
  }

  /* ---------- 선물 타깃 ---------- */
  function personaOf(text) {
    var t = s(text);
    if (/인형|누이구루미|봉제|마스코트|쿠시|피규어|키링|키체인|키참|아크릴 스탠드/.test(t)) return "인형·키링 모으는 친구";
    if (/텀블러|머그|컵|글라스|보틀|콜드컵/.test(t)) return "카페 다니며 텀블러 모으는 친구";
    if (/파우치|가방|백|토트|백팩|슬링/.test(t)) return "가방 꾸미기 좋아하는 친구";
    if (/노트|스티커|펜|문구|다이어리|파일|씰|테이프|바인더/.test(t)) return "문구·스티커 덕후 친구";
    if (/파자마|슬리퍼|로브|잠옷|양말|원피스|셋업|플리스|니트|머플러|아우터|브라|팬티|쇼츠|라운지/.test(t)) return "집에서 포근하게 입는 걸 좋아하는 친구";
    if (/케이크|디저트|쿠키|마카롱|빵|음료|라떼|피자|굴뚝|티라미수|쿠헨/.test(t)) return "디저트·카페 도장깨기하는 친구";
    if (/교통카드|티머니/.test(t)) return "카드·소품 수집하는 친구";
    if (/케이스|액세서리|키캡|거울|헤어|폰/.test(t)) return "폰·소품 꾸미는 친구";
    return "캐릭터 굿즈 좋아하는 친구";
  }

  function productNames(it) {
    var prices = usablePrices(it).map(function (p) { return p.item; }).filter(Boolean);
    if (prices.length >= 2) return prices;
    var lineup = (it.lineup || []).map(function (x) { return s(x); }).filter(Boolean);
    return lineup.length ? lineup : prices;
  }

  function giftLines(it) {
    var names = productNames(it);
    var out = [], seen = {};
    for (var i = 0; i < names.length && out.length < 4; i++) {
      var p = personaOf(names[i]);
      if (seen[p]) continue;
      seen[p] = 1;
      out.push(p + " : " + trim(names[i], 34));
    }
    var off = it.offline || {};
    if (out.length < 4 && off.visitable) {
      if (!seen["주말에 팝업 투어 다니는 친구"]) out.push("주말에 팝업 투어 다니는 친구 : " + trim(off.venue || "현장 방문", 28));
      if (!seen["사진 찍는 걸 좋아하는 친구"]) out.push("사진 찍는 걸 좋아하는 친구 : 포토존·현장 연출");
    }
    if (!out.length) out.push("캐릭터 굿즈 좋아하는 친구 : " + keywordOf(it, 24));
    return out;
  }

  /* ---------- 블로그 ---------- */
  function titlesOf(it) {
    var k = titleKeyword(keywordOf(it));
    var b = brandShort(it), c = charFocus(it), n = countOf(it);
    var start = startDateOf(it);
    if (it.isFree) {
      return [
        k + ", 지금 확인해야 하는 이유",
        k + " 구성·가격 한 번에 정리",
        "“" + k + "” 어디서 사면 좋을까?"
      ];
    }
    return [
      b + josa(b, "과", "와") + " " + c + josa(c, "이", "가") + " 만났다고? " + k + " " + n + "종",
      (start ? dateKoRange(start) + " 출시, " : "") + k + " " + n + "종 가격·구성 총정리",
      "“" + k + "” " + n + "종, 어디서 사면 좋을까?"
    ];
  }

  function productDesc(it, name, idx, lastIdx) {
    var price = null;
    usablePrices(it).some(function (p) { if (p.item === name) { price = p.krw || p.jpy; return true; } return false; });
    var c = charFocus(it);
    var lines = [];
    var t = s(name);
    if (idx === 0) lines.push("이번 라인업에서 가장 먼저 눈에 들어오는 구성이에요.");
    else if (/텀블러|머그|컵|글라스|보틀|콜드컵/.test(t)) lines.push(idx % 2 ? "텀블러를 모은다면 컬러별로 비교해 보기 좋은 구성이에요." : "매일 손에 드는 컵이라 용량과 재질을 함께 보면 좋아요.");
    else if (/파우치|가방|백|토트|백팩/.test(t)) lines.push(idx % 2 ? "매일 드는 가방에 포인트로 달기 좋아요." : "가방 안 소품을 정리하기에도 잘 어울리는 사이즈예요.");
    else if (/인형|키링|키체인|피규어|마스코트|아크릴/.test(t)) lines.push(idx % 2 ? "가방이나 파우치에 달아도 잘 어울려요." : "선반에 두고 보는 재미가 있는 구성이에요.");
    else if (/모자|머플러|니트|파자마|슬리퍼|원피스|셋업|플리스|아우터/.test(t)) lines.push("입고 나가기 좋은 데일리 아이템으로 잘 어울려요.");
    else if (/케이크|디저트|쿠키|마카롱|빵|음료|라떼/.test(t)) lines.push("이번 시즌에만 맛볼 수 있는 메뉴라 기간을 확인해 두세요.");
    else if (/노트|스티커|펜|문구|파일|씰|테이프/.test(t)) lines.push("문구를 모으는 분이라면 눈길이 갈 구성이에요.");
    else lines.push(c + "의 표정과 색을 그대로 살린 구성이에요.");

    if (price !== null) {
      if (price <= 20000) lines.push("가격 부담이 적어서 하나쯤 들이기 좋아요.");
      else if (price <= 45000) lines.push("선물용으로도 무리 없는 가격대예요.");
      else lines.push("제대로 된 소장용으로 어울리는 구성이에요.");
    }
    if ((idx === 0 || idx === lastIdx) && channelShort(it)) {
      lines.push(channelShort(it) + "에서 만나볼 수 있어요.");
    }
    return lines.slice(0, 3);
  }

  function blogOf(it, opt) {
    opt = opt || {};
    var k = titleKeyword(keywordOf(it, 60));
    var b = brandOf(it), bs = brandShort(it), c = charFocus(it), n = countOf(it), em = emojiOf(it);
    var titles = titlesOf(it);
    var range = priceSummary(it);
    var p = it.period || {};
    var off = it.offline || {};
    var lines = [];

    /* 제목 3안 */
    lines.push("■ 제목 3안 (마음에 드는 걸 골라 쓰세요)");
    titles.forEach(function (t, i) { lines.push((i + 1) + "안) " + t); });
    lines.push("");

    /* 도입부 */
    lines.push("혹시 " + k + " " + n + "종, 벌써 보셨어요? " + em);
    lines.push("");
    if (it.isFree) {
      lines.push("직접 모아 본 " + k + " 소식이에요.");
    } else {
      lines.push(bs + "에서 " + c + josa(c, "과", "와") + " 함께한 " + n + "종 콜라보를 준비했어요.");
    }
    lines.push(periodSentence(it));
    if (range === "가격 미확인") {
      lines.push("가격은 아직 공식 공지에 없어서, 현장 표기로 확인해야 해요.");
    } else if (/^입장 무료/.test(range)) {
      lines.push("입장은 무료이고, 상품 가격은 현장에서 확인할 수 있어요.");
    } else {
      lines.push("가격대는 " + range + "이에요.");
    }
    lines.push(channelText(it) + "에서 만나볼 수 있답니다.");
    lines.push("");
    lines.push("이번 " + s(it.collab_name).split(/\s*[—–]\s*/)[0] + " 콜라보는 어떤 상품들로");
    lines.push("구성되어 있는지 예디터와 함께 살펴볼게요!");
    if (isEnded(it)) {
      lines.push("");
      lines.push("※ 이미 종료된 소식이에요. 다음 라인업을 기다리며 구성만 정리해 두었어요.");
    }
    lines.push("");
    lines.push("📷 사진은 공식 페이지·보도자료 이미지를 사용하고, 대표 컷 1장 + 상품별 컷 순서로 넣어 주세요.");
    lines.push("");

    /* 기본 정보 */
    lines.push(DIV);
    lines.push("> 📌 한눈에 보는 기본 정보");
    lines.push("");
    lines.push("· 콜라보 : " + s(it.collab_name));
    if (it.region) lines.push("· 지역 : " + regionOf(it) + (it.region === "JP" ? " (일본에서만 판매)" : ""));
    lines.push("· 기간 : " + periodLabel(it));
    if (p.note) lines.push("· 참고 : " + p.note);
    lines.push("· 판매처 : " + channelText(it, 4));
    lines.push("· 가격대 : " + range);
    lines.push("· 구성 : " + n + "종");
    lines.push("");

    /* 컬렉션 포인트 */
    var feats = (it.features || []).slice(0, 4);
    if (feats.length) {
      lines.push(DIV);
      lines.push("> ✨ 이번 라인업 포인트");
      lines.push("");
      feats.forEach(function (f) { lines.push("· " + f); });
      lines.push("");
    }

    /* 상품 블록 */
    var prices = usablePrices(it);
    if (prices.length >= 2) {
      var shown = prices.slice(0, 8);
      lines.push(DIV);
      lines.push("> 🛍️ 라인업 " + n + "종, 하나씩 볼까요?");
      lines.push("");
      shown.forEach(function (prod, i) {
        lines.push(s(prod.item) || ("구성 " + (i + 1)));
        lines.push(priceLine(prod));
        lines.push("");
        productDesc(it, prod.item, i, shown.length - 1).forEach(function (d) { lines.push(d); });
        lines.push("");
      });
      if (prices.length > shown.length) { lines.push("… 그리고 " + (prices.length - shown.length) + "종이 더 있어요."); lines.push(""); }
      lines.push("※ 가격·구성은 공식 공지 기준이고, 매장별 판매 여부는 달라질 수 있어요.");
      lines.push("");
    } else if ((it.lineup || []).length) {
      lines.push(DIV);
      lines.push("> 🛍️ 라인업 " + n + "종");
      lines.push("");
      if (prices.length === 1) lines.push("가격 : " + (prices[0].item ? prices[0].item + " " : "") + money(prices[0]));
      (it.lineup || []).slice(0, 12).forEach(function (x) { lines.push("· " + x); });
      lines.push("");
      lines.push(prices.length === 1
        ? "※ 가격은 1회 구매 기준이고, 구성별 가격은 공식 페이지에서 확인해 주세요."
        : "※ 상품 가격은 공식 공지에 아직 없어서, 현장 표기로 확인해 주세요.");
      lines.push("");
    } else if (prices.length === 1) {
      lines.push(DIV);
      lines.push("> 🛍️ 가격");
      lines.push("");
      lines.push(priceLine(prices[0]));
      lines.push("");
    }

    /* 방문 정보 (팝업·매장) */
    var visit = visitDetails(it);
    if (visit) {
      lines.push(DIV);
      lines.push("> 📍 가보고 싶다면");
      lines.push("");
      if (visit.venue) lines.push("· 장소 : " + visit.venue);
      if (visit.address) lines.push("· 주소 : " + visit.address);
      if (visit.period) lines.push("· 기간 : " + visit.period);
      if (visit.hours) lines.push("· 운영시간 : " + visit.hours);
      if (visit.reservation) lines.push("· 예약 : " + visit.reservation);
      lines.push("");
    }

    /* 선물 */
    lines.push(DIV);
    lines.push("> 🎁 어떤 사람에게 선물하면 좋을까?");
    lines.push("");
    giftLines(it).forEach(function (g) { lines.push(g); });
    lines.push("");

    /* 분석 */
    lines.push(DIV);
    lines.push("> 💡 예디터의 콜라보 분석");
    lines.push("");
    if (!it.isFree) {
      lines.push("이번 콜라보에서 가장 눈에 띄는 건 " + bs + josa(bs, "과", "와") + " " + c + "의 조합이에요.");
    } else {
      lines.push(k + "에서 가장 먼저 볼 건 구성과 가격의 균형이에요.");
    }
    if (it.region === "JP") {
      lines.push("일본에서만 만나는 한정 라인이라, 국내에서는 정보부터 챙겨야 하는 소식이에요.");
    }
    var names3 = productNames(it).slice(0, 2).map(function (x) { return trim(x, 34); });
    if (names3.length) {
      lines.push("라인업은 " + names3.join(", ") + (productNames(it).length > 2 ? " 등" : "") + " " + n + "종으로 구성되어 있어요.");
    }
    if (priceSpread(it) >= 2.5) {
      lines.push("가격대가 " + range + "까지 폭이 넓어서, 가볍게 하나 집기 좋은 구성부터 제대로 된 소장품까지 고를 수 있는 점이 매력이에요.");
    } else if (range !== "가격 미확인") {
      lines.push("가격대는 " + range + " 안에서 큰 차이가 없어서 부담 없이 하나씩 골라 담기 좋아요.");
    }
    if (isLimited(it)) {
      lines.push("재고가 소진되면 끝나는 물량이라, 마음에 드는 구성이 있다면 일정을 먼저 확인해 두는 게 좋겠어요.");
    }
    if (off.visitable && visit) {
      lines.push("직접 눈으로 보고 싶다면 " + trim(visit.venue, 32) + "에서 만나볼 수 있어요.");
    }
    lines.push("");

    /* 한마디 */
    lines.push(DIV);
    lines.push("> 💗 예디터의 한마디");
    lines.push("");
    var priceRows = usablePrices(it);
    var first = priceRows.length >= 2 ? priceRows[0] : null;
    if (first && first.item) {
      lines.push("저는 이번 라인업에서 " + trim(first.item, 34) + "(" + money(first) + ")을 가장 먼저 담고 싶어요.");
    } else if (productNames(it).length) {
      lines.push("저는 이번 라인업에서 " + trim(productNames(it)[0], 32) + "을 가장 먼저 담고 싶어요.");
    } else {
      lines.push("저는 이번 라인업에서 " + trim(k, 24) + "을 가장 먼저 담고 싶어요.");
    }
    if (feats.length) lines.push(trim(feats[0], 60) + " — 이 한 줄이 이번 콜라보의 성격을 가장 잘 보여주는 것 같아요.");
    lines.push(isEnded(it)
      ? "이미 끝난 소식이라 아쉽지만, 다음 라인업도 기대해 볼게요!"
      : (p.end && /^\d{4}-\d{2}-\d{2}$/.test(s(p.end))
        ? dateKo(p.end) + "까지만 만날 수 있으니, 마음에 드는 구성이 있다면 미리 확인해 보세요!"
        : "마음에 드는 구성이 있다면 공식 페이지에서 재고와 판매처를 먼저 확인해 보세요!"));
    lines.push("");

    /* 구매 정보 */
    lines.push(DIV);
    lines.push("> 🛍️ 구매 정보");
    lines.push("");
    lines.push("출시일 : " + periodLabel(it));
    lines.push("판매처 : " + (channels(it).length ? channels(it).join(" · ") : "공식 페이지 확인"));
    var urls = (it.official_urls || []).filter(Boolean);
    if (urls.length) lines.push("공식 링크 : " + urls[0]);
    if (urls.length > 1) lines.push("참고 링크 : " + urls[1]);
    if (visit) {
      lines.push("방문 정보 : " + [visit.venue, visit.address, visit.hours, visit.reservation].filter(Boolean).join(" / "));
    }
    lines.push("※ 가격·구성·기간·증정은 변동될 수 있어요. 구매 전에 공식 페이지에서 다시 확인해 주세요.");
    if (it.verification_note) lines.push("※ 확인 메모 : " + it.verification_note);

    var body = lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
    return {
      titles: titles,
      body: body,
      keyword: k,
      count: n,
      chars: body.length,
      lengthNote: body.length < 1200 ? "상품 설명을 2~3줄 더 붙이면 좋아요" : "길이 적정"
    };
  }

  /* ---------- 인스타그램 (@characters_zip) ---------- */
  function ctaKeyword(it) {
    var focus = charFocus(it);
    if (focus && focus !== charName(it)) return focus;
    var map = { sanrio: "산리오", disney: "디즈니", pokemon: "포켓몬", miffy: "미피", shinchan: "짱구", monchhichi: "몬치치", rilakkuma: "리락쿠마", snoopy: "스누피" };
    return map[it.charId] || "캐릭터";
  }
  function tagsOf(it) {
    var tags = ["#캐릭터모음집"];
    var c = charFocus(it);
    if (c) tags.push("#" + c.replace(/\s.*$/, ""));
    var b = brandShort(it).replace(/\s*\(.*$/, "").replace(/\s.*$/, "");
    if (b && tags.indexOf("#" + b) < 0) tags.push("#" + b);
    ["#콜라보", "#캐릭터굿즈", "#신상"].forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); });
    return tags.slice(0, 6).join(" ");
  }

  function igList(it) {
    var out = [];
    var prices = usablePrices(it);
    if (prices.length) {
      prices.slice(0, 8).forEach(function (p) { out.push("· " + trim(p.item, 40) + " — " + money(p)); });
      if (prices.length > 8) out.push("· …외 " + (prices.length - 8) + "종");
    } else {
      (it.lineup || []).slice(0, 8).forEach(function (x) { out.push("· " + trim(x, 40)); });
      if (!out.length && it.collab_name) out.push("· " + trim(it.collab_name, 40));
    }
    return out;
  }

  function coverHeadline(it) {
    var car = it.carousel || {};
    if (car.cover_headline) return trim(car.cover_headline, 60);
    return trim(keywordOf(it, 26) + " " + countOf(it) + "종", 60);
  }

  function instaOf(it) {
    var k = keywordOf(it, 24);
    var c = charFocus(it), em = emojiOf(it), n = countOf(it);
    var hook = coverHeadline(it);
    var range = priceSummary(it);
    var cta = ctaKeyword(it);
    var p = it.period || {};

    var caption = [];
    caption.push(em + " " + hook);
    caption.push("");
    caption.push("콜라보 라인업과 제품별 특징까지 싹- 정리했습니다!");
    caption.push("마지막 장까지 넘겨보세요!");
    caption.push("");
    var list = igList(it);
    list.forEach(function (x) { caption.push(x); });
    caption.push("");
    caption.push("📣 콜라보 정보");
    caption.push("📌 " + trim(s(it.collab_name), 70));
    caption.push("🛍️ 구매처 — " + channelText(it, 2));
    caption.push("💰 금액·구성 — " + range + " · " + n + "종");
    var feats = it.features || [];
    if (feats.length) caption.push("🎁 포인트 — " + trim(feats[0], 52));
    caption.push("📅 기간 — " + periodLabel(it));
    caption.push("👉 @characters_zip 팔로우 후 댓글에 「" + cta + "」 남겨주시면 구매 링크를 전달드릴게요! 💌");
    caption.push("");
    caption.push("※ 가격과 출시 일정은 보내주신 자료 기준이며, 매장별 재고와 판매 여부는 달라질 수 있어요.");
    caption.push("");
    caption.push(tagsOf(it));

    var prices = usablePrices(it);
    var p1 = prices[0] || null, p2 = prices[1] || null, p3 = prices[2] || null;
    var lineNames = (it.lineup || []).filter(Boolean);
    var script = [];
    script.push("■ 릴스 대본 (25~45초)");
    script.push("");
    script.push("[0~3초] 표지 · 훅");
    script.push("화면 : " + hook + " / 기준일 " + (it.asof || "2026-12-01"));
    script.push("자막 : " + trim(hook, 34));
    script.push("나레이션 : \"" + c + " 좋아하시는 분들, 이건 그냥 지나칠 수 없어요!\"");
    script.push("");
    script.push("[3~8초] 정리 선언");
    script.push("화면 : 라인업 그리드 3컷 (3초 이상 고정)");
    script.push("자막 : \"라인업·금액 싹- 정리했습니다\"");
    script.push("나레이션 : \"" + n + "종 구성과 가격까지 한 번에 정리했어요.\"");
    script.push("");
    script.push("[8~18초] 라인업 ①");
    var first = p1 || (lineNames[0] ? { item: lineNames[0] } : null);
    if (first) {
      script.push("화면 : " + trim(first.item, 30) + " 클로즈업");
      script.push("자막 : \"" + trim(first.item, 30) + (p1 ? " — " + money(p1) : "") + "\"");
      script.push("나레이션 : \"먼저 " + trim(first.item, 26) + (p1 ? ", " + money(p1) : "") + "예요.\"");
    } else {
      script.push("화면 : 대표 구성 컷");
      script.push("자막 : \"" + trim(k, 30) + "\"");
    }
    script.push("");
    script.push("[18~28초] 라인업 ②");
    if (p2) {
      script.push("화면 : " + trim(p2.item, 30) + " 컷 + 가격 자막");
      script.push("자막 : \"" + trim(p2.item, 30) + " — " + money(p2) + "\"");
    } else if (lineNames[1]) {
      script.push("화면 : " + trim(lineNames[1], 30) + " 컷");
      script.push("자막 : \"" + trim(lineNames[1], 30) + "\"");
    } else {
      script.push("화면 : 라인업 전체 그리드");
      script.push("자막 : \"" + n + "종 한눈에 보기\"");
    }
    script.push("나레이션 : \"" + (p3 ? trim(p3.item, 24) + "까지, 취향대로 고르는 재미가 있어요." : "취향대로 골라 담는 재미가 있어요.") + "\"");
    script.push("");
    script.push("[28~36초] 정보 블록");
    script.push("화면 : 📣 정보 카드 (구매처·가격대·기간)");
    script.push("자막 : \"" + range + " · " + channelText(it, 1) + "\"");
    script.push("나레이션 : \"" + periodSentence(it).replace(/\.$/, "") + "\"");
    script.push("");
    script.push("[36~42초] CTA");
    script.push("화면 : 댓글 키워드 + 팔로우 버튼");
    script.push("자막 : \"댓글에 「" + cta + "」 남겨주세요\"");
    script.push("나레이션 : \"댓글에 키워드 남겨주시면 구매 링크 보내드릴게요!\"");
    script.push("");
    script.push("BGM : 밝은 벨·신스 계열 · 정보 카드는 3초 이상 고정 · 사진은 1.08배 느린 줌만");

    return {
      caption: caption.join("\n").replace(/[ \t]{2,}/g, " ").trim(),
      script: script.join("\n").replace(/[ \t]{2,}/g, " ").trim(),
      hashtags: tagsOf(it),
      cover: hook,
      chars: caption.join("\n").length
    };
  }

  /* ---------- AI 프롬프트 ---------- */
  function promptOf(it, profile) {
    profile = profile || {};
    var facts = [];
    facts.push("콜라보명: " + s(it.collab_name));
    facts.push("브랜드: " + brandOf(it) + " / 캐릭터: " + charFocus(it) + (it.region ? " / 지역: " + regionOf(it) : ""));
    facts.push("상태: " + s(it.status));
    facts.push("기간: " + (it.period ? JSON.stringify(it.period) : "미확인"));
    facts.push("판매처: " + (it.sales_channels || []).join(" · "));
    facts.push("가격: " + ((it.prices || []).map(function (p) { return p.item + " = " + money(p); }).join(" / ") || "미확인"));
    facts.push("구성: " + (it.lineup || []).join(" / "));
    facts.push("특징: " + (it.features || []).join(" / "));
    if (it.offline && it.offline.visitable) facts.push("방문 정보: " + JSON.stringify(it.offline));
    facts.push("공식 링크: " + (it.official_urls || []).join(" , "));

    var out = [];
    out.push("너는 네이버 블로그 '너의 최애는 누구야?'를 쓰는 예디터야. 아래 규칙과 자료만 써서 블로그 글을 완성해줘.");
    out.push("");
    out.push("[블로그 정체성]");
    out.push("- 독자: 산리오·디즈니·포켓몬·미피·짱구·몬치치·리락쿠마·스누피를 함께 좋아하는 덕후");
    out.push("- 목적: 이번 주 어디서 뭘 살 수 있는지 — 라인업·가격·구매 동선 정리");
    out.push("- 화자: 예디터 1인칭. 인스타 @characters_zip(은빈)과 같은 소식을 더 길게 풀어냄");
    out.push("");
    out.push("[제목]");
    out.push("- 궁금증 유발 질문형 + 숫자/한정 키워드. 3안을 제시할 것");
    var ex = ((profile.title_formula || {}).examples || []);
    if (ex.length) out.push("- 예: \"" + ex.join("\" / \"") + "\"");
    out.push("");
    out.push("[도입부]");
    out.push("- 질문형 훅 1문장 + 이모지 → 배경 2~3줄 → \"" + (((profile.intro || {}).bridge) || "이번 ○○ 콜라보는 어떤 상품들로 구성되어 있는지 예디터와 함께 살펴볼게요!") + "\"");
    out.push("");
    out.push("[본문]");
    out.push("- 15~25자 단위로 줄을 끊고, '~어요 / ~랍니다 / ~인데요' 말투");
    out.push("- 구분선 + 인용구 소제목을 반복");
    out.push("- 상품 블록: 상품명 / 가격: XX,000원 / 2~4줄 매력 설명");
    out.push("- 없는 가격·증정·할인을 만들지 말고, 확인되지 않은 값은 '미확인'으로 쓸 것");
    out.push("");
    out.push("[하단 4단 고정 섹션]");
    out.push("1) 🎁 어떤 사람에게 선물하면 좋을까? — '누구 : 어떤 상품' 매칭");
    out.push("2) 💡 예디터의 콜라보 분석 — 브랜드×캐릭터 시너지와 라인업 분석");
    out.push("3) 💗 예디터의 한마디 — 개인 픽 1개 + 마무리 독려");
    out.push("4) 🛍️ 구매 정보 — 출시일 / 판매처 / 공식 링크 / ※ 변동 안내");
    out.push("");
    out.push("[금지]");
    out.push("- 종료된 팝업·판매를 '진행 중'으로 쓰기, 출처 없는 소문, '품절 임박·오늘만' 같은 희소성 표현");
    out.push("- 인스타 캡션 말투('싹- 정리했습니다')를 블로그에 그대로 쓰기");
    out.push("");
    out.push("[자료]");
    out.push(facts.join("\n"));
    out.push("");
    out.push("[요청] 위 자료로 블로그 글을 1,800~2,500자로 완성해줘. 제목 3안 → 도입부 → 기본 정보 → 라인업 → 하단 4단 순서를 지키고, 마지막에 사진을 넣을 위치를 [사진: ○○]로 표시해줘.");
    return out.join("\n");
  }

  global.CZGen = {
    blog: blogOf,
    insta: instaOf,
    prompt: promptOf,
    titles: titlesOf,
    helpers: {
      keywordOf: keywordOf,
      countOf: countOf,
      rangeText: rangeText,
      priceSummary: priceSummary,
      channelText: channelText,
      money: money,
      personaOf: personaOf,
      dateKo: dateKo,
      periodLabel: periodLabel,
      DIV: DIV
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
