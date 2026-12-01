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
      .replace(/(\d{4})-(\d{2})-(\d{2})/g, function (_, y, m, d) { return (+m) + "/" + (+d); })
      .replace(/(\d{4})-(\d{2})(?!-?\d)/g, function (_, y, m) { return (+m) + "월"; });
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
    var b = s(it.brand);
    for (var i = 0; i < FOCUS_NAMES.length; i++) {
      if (name.indexOf(FOCUS_NAMES[i]) < 0) continue;
      if (b && b.indexOf(FOCUS_NAMES[i]) >= 0) continue; // 브랜드명 안의 낱말은 캐릭터로 안 본다
      return FOCUS_NAMES[i];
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
  /* 2026-12-01 실제 @characters_zip 피드(베리시·케이스티파이·스타벅스·세븐일레븐) 기준 공식
     ① 훅 1줄 — 이모지 + '?!' + 브랜드 X 캐릭터
     ② 덕후 공감 2줄 ("~덕후들이라면 눈여겨봐야 할")
     ③ 라인업 불릿 + 일정 + "... 싹- 정리했습니다!"
     ④ "마지막 장까지 넘겨보세요!"
     ⑤ 원픽 질문 + 팔로우·댓글 CTA
     ⑥ 저장 유도 + 핵심 해시태그 5개
     데이터에 없는 가격·기간·증정은 만들지 않는다. */
  var BRAND_DISPLAY = {
    "코리아세븐": "세븐일레븐",
    "아성다이소": "다이소",
    "월트디즈니 컴퍼니 코리아": "디즈니",
    "서울머천다이징컴퍼니": "미피스토어",
    "CJ푸드빌 뚜레쥬르": "뚜레쥬르",
    "스트라이프인터내셔널 Green Parks": "그린파크스",
    "세키구치": "몬치치",
    "SMG STORE": "산엑스",
    "CJ ENM": "Mnet",
    "CASETiFY": "케이스티파이",
    "miffy style": "미피스타일"
  };
  var CHAR_TAIL = {
    sanrio: "사랑스러운 콜라보!", miffy: "사랑스러운 콜라보!", monchhichi: "사랑스러운 콜라보!",
    rilakkuma: "포근한 콜라보!", pokemon: "역대급 콜라보!", shinchan: "웃음 나는 콜라보!",
    disney: "기다리던 콜라보!", snoopy: "기다리던 콜라보!"
  };
  var ITEM_EMOJI = [
    [/텀블러|머그|글라스|보틀|콜드컵|캠프컵|데미|컵/, "☕️"],
    [/인형|봉제|마스코트|로브/, "🧸"],
    [/키링|키체인|키참|스트랩|참/, "🔑"],
    [/파우치|가방|토트|백팩|슬링|워크백|백/, "👜"],
    [/케이스|이어버드|폰|충전|테크/, "📱"],
    [/다이어리|노트|스티커|문구|파일|씰|테이프|펜/, "✏️"],
    [/케이크|티라미수|디저트|쿠키|마카롱|빵|초콜릿|음료|라떼/, "🍰"],
    [/브라|팬티|파자마|슬립|라운지|쇼츠|언더웨어/, "🎀"],
    [/원피스|셋업|플리스|니트|머플러|아우터|의류|후드/, "👕"],
    [/교통카드|티머니/, "💳"],
    [/오너먼트|트리|스노우볼|굿즈/, "🎁"]
  ];

  /* 회사명이 아니라 소비자가 부르는 이름으로 (예: 코리아세븐 → 세븐일레븐) */
  function brandName(it) {
    var raw = s(it.brand).split(/\s*×\s*/)[0] || "";
    var key = raw.replace(/\s*\([^)]*\)\s*/g, " ").replace(/[#@]/g, "").replace(/\s+/g, " ").trim();
    if (BRAND_DISPLAY[key]) return BRAND_DISPLAY[key];
    var out = key.replace(/\s*코리아$/, "").trim();
    return trim(out || brandShort(it), 16);
  }
  function hashToken(v) { return s(v).replace(/[^0-9A-Za-z가-힣]/g, ""); }

  function ctaKeyword(it) {
    var focus = charFocus(it);
    if (focus && focus !== charName(it)) return focus;
    var map = { sanrio: "산리오", disney: "디즈니", pokemon: "포켓몬", miffy: "미피", shinchan: "짱구", monchhichi: "몬치치", rilakkuma: "리락쿠마", snoopy: "스누피" };
    return map[it.charId] || "캐릭터";
  }

  /* 해시태그 5개 — 브랜드 / 브랜드+캐릭터 / 캐릭터 / 브랜드콜라보 / 캐릭터콜라보 */
  function tagsOf(it) {
    var b = hashToken(brandName(it));
    var c = hashToken(charFocus(it));
    var tags = [];
    function add(t) { if (t && t !== "#" && tags.indexOf(t) < 0) tags.push(t); }
    add("#" + b);
    if (c && c !== b) add("#" + b + c);
    if (c && c !== b) add("#" + c);
    add("#" + b + "콜라보");
    if (c && c !== b) add("#" + c + "콜라보");
    ["#캐릭터모음집", "#캐릭터굿즈", "#캐릭터콜라보", "#신상소식"].forEach(function (t) {
      if (tags.length < 5) add(t);
    });
    return tags.slice(0, 5).join(" ");
  }

  function isUpcoming(it) {
    if (isEnded(it)) return false;
    if (/예정|예고/.test(s(it.status))) return true;
    var m = /^(\d{4}-\d{2}-\d{2})/.exec(startDateOf(it));
    if (!m) return false;
    return m[1] > (s(it.asof) || "2026-12-01");
  }

  function coverHeadline(it) {
    var car = it.carousel || {};
    if (car.cover_headline) return trim(car.cover_headline, 60);
    return trim(keywordOf(it, 26) + " " + countOf(it) + "종", 60);
  }

  /* ① 훅 1줄 */
  function sameParty(it) {
    var b = brandName(it), c = charFocus(it);
    return !!b && !!c && (b === c || b.indexOf(c) >= 0);
  }
  function meetPhrase(b, c) {
    if (/[A-Za-z0-9]$/.test(b)) return b + " X " + c + "의 만남?!";
    return b + josa(b, "과", "와") + " " + c + "의 만남?!";
  }
  function hookLine(it) {
    var em = emojiOf(it), b = brandName(it), c = charFocus(it), n = countOf(it);
    var tail = CHAR_TAIL[it.charId] || "새로운 콜라보!";
    if (sameParty(it)) return em + " " + b + "의 새 소식이 왔다?! " + n + "가지로 준비된 라인업!";
    if (isEnded(it)) return em + " " + meetPhrase(b, c) + " 지금은 종료된 " + n + "종 콜라보!";
    if (it.region === "JP") return em + " 일본에서만 만날 수 있다?! " + b + " X " + c + " " + n + "종 라인업!";
    if (isUpcoming(it)) return em + " " + meetPhrase(b, c) + " 곧 공개되는 " + n + "종 라인업!";
    return em + " " + meetPhrase(b, c) + " " + n + "종 라인업으로 찾아온 " + tail;
  }

  /* ② 덕후 공감 2줄 */
  function eventLabel(it) {
    var k = keywordOf(it, 60).replace(/\s*\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    if (k.length <= 34) return k;
    var words = k.split(" "), out = "";
    for (var i = 0; i < words.length; i++) {
      var nx = out ? out + " " + words[i] : words[i];
      if (nx.length > 34) break;
      out = nx;
    }
    return out || k.slice(0, 34);
  }
  function appetiteLine(it) {
    var c = charFocus(it), ro = josa(c, "으로", "로");
    var text = productNames(it).join(" ") + " " + s(it.collab_name);
    if (/브라|팬티|파자마|슬립|로브|라운지|쇼츠|언더웨어/.test(text)) return "속옷부터 잠옷까지 " + c + ro + " 맞추고 싶은 분들의 소장 욕구를 제대로 자극하는데요!";
    if (/텀블러|머그|글라스|보틀|콜드컵/.test(text)) return "매일 드는 컵까지 " + c + ro + " 채우고 싶은 분들께 딱이에요!";
    if (/케이스|이어버드|폰|키링|키체인|스트랩/.test(text)) return "폰부터 가방까지 " + c + ro + " 맞추고 싶은 분들의 마음을 제대로 저격하는데요!";
    if (/케이크|티라미수|디저트|쿠키|마카롱|빵|음료/.test(text)) return "이번 시즌에만 만날 수 있는 구성이라 더 반가운데요!";
    if (/파우치|가방|토트|백팩|워크백/.test(text)) return "가방에 하나쯤 달아 두고 싶은 구성들로 가득한데요!";
    return "이번 콜라보는 " + c + " 덕후들의 소장 욕구를 제대로 자극하는데요!";
  }
  function empathyLines(it) {
    var b = brandName(it), c = charFocus(it);
    var name = b + " X " + c;
    if (sameParty(it)) return [
      c + " 덕후들이라면 눈여겨봐야 할 " + eventLabel(it) + " 소식이 찾아왔어요.",
      appetiteLine(it)
    ];
    if (isEnded(it)) return [
      c + " 덕후들이라면 눈여겨봤을 " + name + " 콜라보, 아쉽지만 지금은 종료됐어요.",
      "그래도 라인업은 기록으로 남겨 둘게요!"
    ];
    if (isUpcoming(it)) return [
      c + " 덕후들이라면 눈여겨봐야 할 " + name + " 컬렉션이 곧 찾아와요.",
      appetiteLine(it)
    ];
    return [
      c + " 덕후들이라면 눈여겨봐야 할 " + name + " 컬렉션이 찾아왔어요.",
      appetiteLine(it)
    ];
  }

  /* ③ 라인업 불릿 — 가격이 있으면 '— 00,000원', 없으면 만들지 않는다 */
  function bulletEmojiFor(name, fallback) {
    var t = s(name);
    for (var i = 0; i < ITEM_EMOJI.length; i++) if (ITEM_EMOJI[i][0].test(t)) return ITEM_EMOJI[i][1];
    return fallback;
  }
  function cleanItemName(v) {
    return s(v).replace(/\s*\((?:10% 할인가|10% 할인|일본 표시가|국내 표시가)\)\s*$/, "").trim();
  }
  /* 불릿용 짧은 이름 — 긴 괄호 설명은 떼고, 12자 이하 괄호(색·맛)만 남긴다 */
  function shortItemName(v) {
    var t = cleanItemName(v);
    var noParen = t.replace(/\s*\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    if (noParen.length >= 4 && noParen !== t) {
      var keep = t.match(/\(([^)]{2,12})\)/);
      var cand = keep ? noParen + " (" + keep[1] + ")" : noParen;
      t = cand.length <= 32 ? cand : noParen;
    }
    if (t.length <= 32) return t;
    var words = t.split(" "), out = "";
    for (var i = 0; i < words.length; i++) {
      var nx = out ? out + " " + words[i] : words[i];
      if (nx.length > 30) break;
      out = nx;
    }
    return out || t.slice(0, 30);
  }
  /* 라인업 목록에 설명문이 섞여 있으면 불릿에서 뺀다 */
  function looksProse(v) {
    var t = s(v);
    if (/(디자인|필링|맛|구성|이미지|컨셉|스타일)$/.test(t)) return true;
    if (/(하는|되는|쓴|담은|들어간)\s/.test(t)) return true;
    return false;
  }
  /* 같은 상품이 불릿과 라인업에 두 번 들어가지 않도록 — 캐릭터·브랜드명은 빼고 낱말 겹침으로 본다 */
  function nameTokens(v, it) {
    var stop = {};
    [charFocus(it), charName(it), brandName(it), hashToken(charFocus(it))].forEach(function (x) { if (x) stop[x] = 1; });
    return s(v).replace(/[()]/g, " ").replace(/[0-9,]+원|[0-9,]+엔/g, " ")
      .split(/[\s/·,+.()\-—]+/).filter(function (t) { return t.length >= 2 && !stop[t]; });
  }
  function sameItem(a, b, it) {
    var ta = nameTokens(a, it), tb = nameTokens(b, it), hit = 0;
    ta.forEach(function (t) { if (tb.indexOf(t) >= 0) hit += 1; });
    return hit >= 2;
  }
  function priceSuffix(p) {
    var out = "";
    if (typeof p.krw === "number" && isFinite(p.krw)) out = comma(p.krw) + "원";
    else if (typeof p.jpy === "number" && isFinite(p.jpy)) out = comma(p.jpy) + "엔";
    if (typeof p.sale_krw === "number" && isFinite(p.sale_krw)) out += " (예약 " + comma(p.sale_krw) + "원)";
    return out ? " — " + out : "";
  }
  function igLineup(it) {
    var out = [], used = {}, acc = ["✨", "🫧", "🩷", "🎀"], accAt = 0, generic = 0;
    var fallback = emojiOf(it);
    function pickEmoji(name) {
      var e = bulletEmojiFor(name, fallback);
      if ((used[e] || 0) >= 2) {
        while (accAt < acc.length && used[acc[accAt]]) accAt += 1;
        if (accAt < acc.length) e = acc[accAt];
      }
      used[e] = (used[e] || 0) + 1;
      return e;
    }
    /* 가격표에 광범위 분류('스마트폰 케이스', '테크 액세서리')만 있으면 불릿으로 쓰지 않고 가격대 한 줄로 */
    function isGeneric(v) {
      var t = cleanItemName(v).replace(/[\s(].*$/, "").trim();
      return /^(스마트폰|테크|상품|제품|전체|기타|액세서리|입장)$/.test(t) || isPlaceholderPrice({ item: cleanItemName(v) });
    }
    usablePrices(it).slice(0, 4).forEach(function (p) {
      if (isGeneric(p.item) || usablePrices(it).length < 2) { generic += 1; return; }
      var name = shortItemName(p.item);
      if (!name) return;
      out.push(pickEmoji(p.item) + " " + name + priceSuffix(p));
    });
    (it.lineup || []).forEach(function (x) {
      if (out.length >= 4) return;
      if (looksProse(x)) return;
      var name = shortItemName(x);
      if (!name) return;
      if (out.some(function (line) { return sameItem(line, name, it); })) return;
      out.push(pickEmoji(name) + " " + name);
    });
    if (generic && out.length) {
      var nums = priceNums(it, "krw").concat(priceNums(it, "jpy"));
      var shown = nums.some(function (n) {
        return out.some(function (line) { return line.indexOf(comma(n)) >= 0; });
      });
      if (!shown) out.push("가격은 " + priceSummary(it) + "이에요.");
    }
    return out;
  }

  /* 출시·진행 일정 한 줄 (알려진 경우만) */
  function scheduleLine(it) {
    var p = it.period || {};
    if (isEnded(it)) return "";
    if (p.start && p.end) {
      var e = dateKo(p.end);
      if (/상시/.test(e)) return dateKo(p.start) + "부터 상시 만나볼 수 있어요.";
      return dateKo(p.start) + "부터 " + e + "까지 만나볼 수 있어요.";
    }
    if (p.start) return dateKo(p.start) + "부터 만나볼 수 있어요.";
    if (p.promotion) {
      var tail = p.phase2 ? " 2차는 " + dateKo(p.phase2) + "에 추가돼요." : "";
      return dateKoRange(p.promotion) + " 진행돼요." + tail;
    }
    if (p.goods && (p.cake_reservation || p.cake_pickup)) {
      var cake = [];
      if (p.cake_reservation) cake.push(dateKoRange(p.cake_reservation) + " 예약");
      if (p.cake_pickup) cake.push(dateKoRange(p.cake_pickup) + " 수령");
      return dateKo(p.goods) + " 굿즈 출시 · 케이크는 " + cake.join(", ") + "이에요.";
    }
    if (p.release) return dateKo(p.release) + " 출시돼요.";
    if (p.open) return dateKo(p.open) + " 오픈해요.";
    var keys = Object.keys(p).filter(function (k) { return k !== "note" && p[k]; });
    if (keys.length) {
      return "일정은 " + keys.slice(0, 2).map(function (k) {
        return (PERIOD_LABELS[k] || k) + " " + dateKoRange(p[k]);
      }).join(" · ") + "이에요.";
    }
    return "";
  }
  function hasBenefit(it) {
    return (it.features || []).some(function (f) { return /할인|증정|쿠폰|사은|무료/.test(s(f)); });
  }
  function summaryLine(it) {
    if (usablePrices(it).length) {
      return hasBenefit(it)
        ? "콜라보 라인업부터 제품별 금액, 구매 혜택까지 싹- 정리했습니다!"
        : "콜라보 라인업부터 제품별 금액까지 싹- 정리했습니다!";
    }
    if (scheduleLine(it)) return "콜라보 라인업과 일정까지 싹- 정리했습니다!";
    return "콜라보 라인업까지 싹- 정리했습니다!";
  }

  /* ⑤ CTA · ⑥ 저장 유도 */
  function ctaLine(it, kw) {
    var ro = josa(kw, "을", "를");
    var visit = !!visitDetails(it);
    var head = "@characters_zip 팔로우 후 댓글에 ‘" + kw + "’" + ro + " 남겨주시면 ";
    if (isEnded(it)) return head + "다음 캐릭터 콜라보 소식을 가장 먼저 전달드리겠습니다!";
    if (isUpcoming(it)) return head + "출시 일정에 맞춰 " + (visit ? "방문·구매 정보" : "구매 링크") + "를 전달드리겠습니다! 💛";
    return head + "콜라보 " + (visit ? "구매 페이지와 방문 정보" : "구매 페이지") + "를 전달드리겠습니다!";
  }
  function saveLine(it) {
    return isUpcoming(it)
      ? "좋아하는 친구에게 공유하고, 출시일을 놓치지 않도록 저장해 두세요!"
      : "놓치고 싶지 않은 캐릭터 콜라보 소식은 저장해 두세요!";
  }

  function instaOf(it) {
    var k = keywordOf(it, 24);
    var c = charFocus(it), n = countOf(it);
    var cover = coverHeadline(it);
    var cta = ctaKeyword(it);
    var range = priceSummary(it);

    var caption = [];
    caption.push(hookLine(it));
    caption.push("");
    empathyLines(it).forEach(function (l) { caption.push(l); });
    caption.push("");
    igLineup(it).forEach(function (l) { caption.push(l); });
    var sched = scheduleLine(it);
    if (sched) caption.push(sched);
    caption.push(summaryLine(it));
    caption.push("");
    caption.push("어떤 아이템이 있는지 궁금하다면 마지막 장까지 넘겨보세요!");
    caption.push("");
    caption.push("여러분의 원픽은 어떤 아이템인가요? 💗");
    caption.push(ctaLine(it, cta));
    caption.push("");
    caption.push(saveLine(it));
    caption.push("");
    caption.push(tagsOf(it));

    var prices = usablePrices(it);
    var p1 = prices[0] || null, p2 = prices[1] || null, p3 = prices[2] || null;
    var lineNames = (it.lineup || []).filter(Boolean);
    var script = [];
    script.push("■ 릴스 대본 (25~45초)");
    script.push("");
    script.push("[0~3초] 표지 · 훅");
    script.push("화면 : " + cover + " / 기준일 " + (it.asof || "2026-12-01"));
    script.push("자막 : " + trim(cover, 34));
    script.push("나레이션 : \"" + c + " 좋아하시는 분들, 이건 그냥 지나칠 수 없어요!\"");
    script.push("");
    script.push("[3~8초] 정리 선언");
    script.push("화면 : 라인업 그리드 3컷 (3초 이상 고정)");
    script.push("자막 : \"라인업·금액 싹- 정리했습니다\"");
    script.push("나레이션 : \"" + n + "종 구성과 가격까지 한 번에 정리했어요.\"");
    script.push("");
    script.push("[8~18초] 라인업 ①");
    var first = p1 ? { item: shortItemName(p1.item) } : (lineNames[0] ? { item: shortItemName(lineNames[0]) } : null);
    if (first) {
      script.push("화면 : " + first.item + " 클로즈업");
      script.push("자막 : \"" + first.item + (p1 ? " — " + money(p1) : "") + "\"");
      script.push("나레이션 : \"먼저 " + first.item + (p1 ? ", " + money(p1) : "") + "예요.\"");
    } else {
      script.push("화면 : 대표 구성 컷");
      script.push("자막 : \"" + trim(k, 30) + "\"");
    }
    script.push("");
    script.push("[18~28초] 라인업 ②");
    if (p2) {
      script.push("화면 : " + shortItemName(p2.item) + " 컷 + 가격 자막");
      script.push("자막 : \"" + shortItemName(p2.item) + " — " + money(p2) + "\"");
    } else if (lineNames[1]) {
      script.push("화면 : " + shortItemName(lineNames[1]) + " 컷");
      script.push("자막 : \"" + shortItemName(lineNames[1]) + "\"");
    } else {
      script.push("화면 : 라인업 전체 그리드");
      script.push("자막 : \"" + n + "종 한눈에 보기\"");
    }
    script.push("나레이션 : \"" + (p3 ? shortItemName(p3.item) + "까지, 취향대로 고르는 재미가 있어요." : "취향대로 골라 담는 재미가 있어요.") + "\"");
    script.push("");
    script.push("[28~36초] 정보 블록");
    script.push("화면 : 정보 카드 (구매처·가격대·기간)");
    script.push("자막 : \"" + range + " · " + channelText(it, 1) + "\"");
    script.push("나레이션 : \"" + periodSentence(it).replace(/\.$/, "") + "\"");
    script.push("");
    script.push("[36~42초] CTA");
    script.push("화면 : 댓글 키워드 + 팔로우 버튼");
    script.push("자막 : \"댓글에 ‘" + cta + "’ 남겨주세요\"");
    script.push("나레이션 : \"댓글에 키워드 남겨주시면 구매 링크 보내드릴게요!\"");
    script.push("");
    script.push("BGM : 밝은 벨·신스 계열 · 정보 카드는 3초 이상 고정 · 사진은 1.08배 느린 줌만");

    var captionText = caption.map(function (l) { return s(l).replace(/[ \t]{2,}/g, " ").trim(); })
      .join("\n").replace(/\n{3,}/g, "\n\n").trim();
    var scriptText = script.map(function (l) { return s(l).replace(/[ \t]{2,}/g, " ").trim(); })
      .join("\n").replace(/\n{3,}/g, "\n\n").trim();

    return {
      caption: captionText,
      script: scriptText,
      hashtags: tagsOf(it),
      cover: cover,
      chars: captionText.length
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
    out.push("[인스타 @characters_zip 캡션 — 릴스·카드뉴스에 올릴 때는 이 6단 그대로]");
    out.push("1) 훅 1줄 — 이모지 + '?!' + 브랜드 X 캐릭터. 예: \"🎀 베리시와 헬로키티의 만남?! 속옷까지 키티로 맞출 수 있는 사랑스러운 콜라보!\"");
    out.push("2) 공감 2줄 — \"헬로키티 덕후들이라면 눈여겨봐야 할 베리시(Verish) X 헬로키티 컬렉션이 찾아왔어요.\" / \"이번 콜라보는 포켓몬 덕후들의 소장 욕구를 제대로 자극하는데요!\"");
    out.push("3) 라인업 불릿 3~4줄(이모지 + 제품명, 가격이 있으면 ' — 29,900원') + 알려진 일정 한 줄 + \"콜라보 라인업부터 제품별 금액, 구매 혜택까지 싹- 정리했습니다!\" (가격이 없으면 '금액'을 빼고 '콜라보 라인업과 일정까지 싹- 정리했습니다!')");
    out.push("4) \"어떤 아이템이 있는지 궁금하다면 마지막 장까지 넘겨보세요!\" + \"여러분의 원픽은 어떤 아이템인가요? 💗\"");
    out.push("5) CTA — \"@characters_zip 팔로우 후 댓글에 ‘베리시’를 남겨주시면 콜라보 구매 페이지를 전달드리겠습니다!\" (출시 예정이면 '출시 일정에 맞춰 구매 링크를 전달드리겠습니다! 💛')");
    out.push("6) 저장 유도 — \"놓치고 싶지 않은 캐릭터 콜라보 소식은 저장해 두세요!\" + 해시태그 5개(#{브랜드} #{브랜드}{캐릭터} #{캐릭터} #{브랜드}콜라보 #{캐릭터}콜라보). 예: #스타벅스 #스타벅스헬로키티 #헬로키티 #스타벅스콜라보 #헬로키티콜라보");
    out.push("- 블록 사이는 빈 줄 하나. 인스타 캡션에는 📣 📌 🛍️ 💰 🎁 👉 정보표 나열(10월 구버전 포맷)을 쓰지 않는다.");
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
