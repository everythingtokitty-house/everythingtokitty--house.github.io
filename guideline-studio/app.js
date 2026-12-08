/* 가이드라인 스튜디오 — 브랜드 × 제품 × 인플루언서별 콘텐츠 가이드라인 뷰어 + 프롬프트 생성기
   데이터: ./data/guidelines.json (브랜드 → 제품 → 가이드라인)
   붙여넣은 JSON은 이 브라우저(localStorage)에만 저장되고, 필요하면 합친 JSON을 복사해 데이터 파일에 반영합니다. */
(function () {
  'use strict';

  var LS_KEY = 'gs.custom.v1';
  var $ = function (id) { return document.getElementById(id); };

  var PRESETS = {
    character: {
      label: '🎀 캐릭터/덕후 리뷰',
      category: '캐릭터 굿즈 · 팝업 · 콜라보 리뷰',
      audience: '산리오·캐릭터 굿즈를 모으는 1030 덕후, 팝업 오픈런 층',
      tone: '키치하고 발랄한 덕후 텐션. 빠른 컷 전환, "소리 질러" 같은 호명형 대사, 언박싱·득템 위주. 감정 표현이 크고 이모지를 적극적으로 씀.'
    },
    beauty: {
      label: '💄 뷰티/성분 분석',
      category: '스킨케어 성분 · 진정 리뷰',
      audience: '민감성 피부로 세럼을 고민하는 2030, 성분표를 확인하는 층',
      tone: '성분과 텍스처를 차분히 짚는 분석형. 과장 없이 비포·애프터 비교 컷으로 설득하고, 수치·표기를 근거로 말함.'
    },
    daily: {
      label: '🏡 일상/감성 브이로그',
      category: '건강 루틴 · 간식 · 생활 리뷰',
      audience: '직장인·학생, 건강 간식을 찾지만 맛과 성분을 함께 보는 층',
      tone: '차분한 정보형. 아침·오후 루틴에 제품을 자연스럽게 넣는 생활 밀착 리뷰. 자극적 외침보다 "내 일상에 이미 있다"는 낮은 온도의 화법.'
    },
    meme: {
      label: '😂 밈/시트콤',
      category: '밈 · 상황극 · 숏코미디',
      audience: '짧은 웃음과 공감으로 저장하는 1020, 밈 확산 층',
      tone: '상황극·과장 연기·빠른 자막 개그. 제품을 사건의 도구로 쓰고, 마지막 3초에 정보를 몰아서 전달함.'
    }
  };

  var state = {
    base: null,
    custom: [],
    customBrands: [],
    customProducts: [],
    brandId: null,
    productId: null,
    handle: null,
    toastTimer: null
  };

  /* ---------- 작은 도움 함수 ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function clear(node) { if (node) node.textContent = ''; }
  function setText(id, v, empty) {
    var n = $(id);
    if (n) n.textContent = (v === undefined || v === null || v === '') ? (empty === undefined ? '—' : empty) : String(v);
  }
  function show(id, on) { var n = $(id); if (n) n.hidden = !on; }
  function txt(v) { return (v === undefined || v === null) ? '' : String(v); }
  function arr(v) { return Array.isArray(v) ? v : (v ? [v] : []); }
  function normalizeHandle(h) {
    h = txt(h).trim().replace(/\s+/g, '');
    if (!h) return '';
    if (h.charAt(0) !== '@') h = '@' + h;
    return h;
  }
  /* 계정 입력칸: @아이디 · 아이디 · 인스타그램 링크(또는 다른 프로필 링크)를 모두 받는다. */
  function parseAccountInput(raw) {
    var s = txt(raw).trim();
    if (!s) return { handle: '', url: '', raw: '' };
    var hasProto = /^https?:\/\//i.test(s);
    var ig = s.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]+)/i);
    if (ig) {
      return {
        handle: '@' + ig[1],
        url: hasProto ? s : ('https://' + s.replace(/^\/+/, '')),
        raw: s
      };
    }
    if (hasProto) {
      var trimmed = s.replace(/[?#].*$/, '').replace(/\/+$/, '');
      var m = trimmed.match(/\/(@?[A-Za-z0-9._-]+)$/);
      var seg = m ? m[1].replace(/^@/, '') : '';
      if (/^(p|reel|reels|explore|stories|tv|accounts|profile\.php)$/i.test(seg)) seg = '';
      return { handle: seg ? '@' + seg : '', url: s, raw: s };
    }
    return { handle: normalizeHandle(s), url: '', raw: s };
  }
  function jsonStr(s) {
    return txt(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n');
  }
  function slugify(s, fallback) {
    var base = txt(s).toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-+|-+$/g, '');
    if (!base) base = fallback || 'item';
    return base.slice(0, 40);
  }
  function today() {
    var d = new Date();
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function safeUrl(u) {
    var s = txt(u).trim();
    return /^https?:\/\//i.test(s) ? s : '';
  }
  function toast(msg) {
    var n = $('toast');
    if (!n) return;
    n.textContent = msg;
    n.className = 'toast show';
    if (typeof setTimeout === 'function') {
      if (state.toastTimer && typeof clearTimeout === 'function') clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(function () { n.className = 'toast'; }, 2400);
    }
  }
  function copyText(text, okMsg) {
    var value = txt(text);
    if (!value) { toast('복사할 내용이 없어요'); return false; }
    var done = function () { toast(okMsg || '복사했어요 📋'); };
    var fail = function () { toast('복사가 막혔어요 — 직접 선택해 복사해 주세요'); };
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, fail);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      var ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) { done(); return true; }
    } catch (e2) { /* ignore */ }
    fail();
    return false;
  }

  /* ---------- 데이터 ---------- */
  function allGuidelines() {
    var base = (state.base && state.base.guidelines) ? state.base.guidelines : [];
    var ids = {};
    state.custom.forEach(function (g) { ids[g.id] = 1; });
    return base.filter(function (g) { return !ids[g.id]; }).concat(state.custom);
  }
  function brands() { return (state.base && state.base.brands) ? state.base.brands : []; }
  function productsOf(brandId) {
    return ((state.base && state.base.products) ? state.base.products : []).filter(function (p) {
      return p.brandId === brandId;
    });
  }
  function guidelinesOf(productId) {
    return allGuidelines().filter(function (g) { return g.productId === productId; });
  }
  function findBrand(id) {
    var list = brands();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function findProduct(id) {
    var list = (state.base && state.base.products) ? state.base.products : [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function currentGuideline() {
    var list = guidelinesOf(state.productId);
    for (var i = 0; i < list.length; i++) {
      if (normalizeHandle(list[i].influencer && list[i].influencer.handle) === state.handle) return list[i];
    }
    return list[0] || null;
  }

  /* ---------- 선택기 ---------- */
  function pill(key, main, sub, active, onPick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill' + (active ? ' is-active' : '');
    b.setAttribute('data-key', key);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (main && main.emoji) b.appendChild(el('span', 'pill-emoji', main.emoji));
    var body = el('span', 'pill-body');
    body.appendChild(el('span', 'pill-main', main && main.label !== undefined ? main.label : main));
    if (sub) body.appendChild(el('span', 'pill-sub', sub));
    b.appendChild(body);
    b.addEventListener('click', onPick);
    return b;
  }

  function renderSelectors() {
    var brandBox = $('brand-list');
    var prodBox = $('product-list');
    var handleBox = $('handle-list');
    clear(brandBox); clear(prodBox); clear(handleBox);

    brands().forEach(function (b) {
      brandBox.appendChild(pill(b.id, { emoji: b.emoji || '🏷', label: b.name }, b.category, state.brandId === b.id, function () {
        selectBrand(b.id);
      }));
    });

    productsOf(state.brandId).forEach(function (p) {
      prodBox.appendChild(pill(p.id, { emoji: '📦', label: p.name }, p.line || p.sub, state.productId === p.id, function () {
        selectProduct(p.id);
      }));
    });

    var list = guidelinesOf(state.productId);
    if (!list.length) {
      handleBox.appendChild(el('p', 'pill-empty', '이 제품에 등록된 가이드라인이 아직 없어요.'));
    }
    list.forEach(function (g) {
      var inf = g.influencer || {};
      var h = normalizeHandle(inf.handle);
      handleBox.appendChild(pill(h, { emoji: '👤', label: h || '계정 미지정' }, inf.presetLabel || inf.tone, state.handle === h, function () {
        selectHandle(h);
      }));
    });

    var hint = $('selector-hint');
    if (hint) {
      var g = currentGuideline();
      if (g) {
        hint.textContent = '같은 제품이라도 계정을 바꾸면 인트로 · 레퍼런스 포인트 · 해시태그 · 톤이 달라집니다. 지금은 ' + normalizeHandle(g.influencer && g.influencer.handle) + ' 기준이에요.';
      } else {
        hint.textContent = '브랜드 → 제품 → 인플루언서 순서로 골라주세요.';
      }
    }
  }

  function selectBrand(id) {
    state.brandId = id;
    var ps = productsOf(id);
    state.productId = ps.length ? ps[0].id : null;
    var gs = guidelinesOf(state.productId);
    state.handle = gs.length ? normalizeHandle(gs[0].influencer && gs[0].influencer.handle) : null;
    renderSelectors();
    renderSheet();
  }
  function selectProduct(id) {
    state.productId = id;
    var gs = guidelinesOf(id);
    state.handle = gs.length ? normalizeHandle(gs[0].influencer && gs[0].influencer.handle) : null;
    renderSelectors();
    renderSheet();
  }
  function selectHandle(h) {
    state.handle = h;
    renderSelectors();
    renderSheet();
  }

  function updateHeadNote() {
    var note = $('data-note');
    if (!note) return;
    var total = allGuidelines().length;
    var stamp = '기준일 ' + txt((state.base && state.base.updatedAt) || today());
    if (!total) {
      note.textContent = '아직 등록된 가이드라인이 없어요 · ' + stamp;
      return;
    }
    note.textContent = '가이드라인 ' + total + '건 · ' + brands().length + '개 브랜드 · ' + stamp;
  }

  /* 데이터(기본 JSON · localStorage)가 모두 비었을 때는 선택기·시트 대신 빈 안내를 보여준다. */
  var EMPTY_MSG = '아직 등록된 가이드라인이 없어요. [새 가이드라인 만들기]에서 추가해 주세요.';
  function renderEmptyState() {
    var empty = allGuidelines().length === 0;
    var box = $('empty-state');
    var selector = $('selector');
    var sheet = $('sheet');
    if (box) box.hidden = !empty;
    if (selector) selector.hidden = empty;
    if (empty && sheet) sheet.hidden = true;
    if (empty) {
      var msg = $('empty-text');
      if (msg && !txt(msg.textContent).trim()) msg.textContent = EMPTY_MSG;
    }
    return empty;
  }

  /* ---------- 뷰어 렌더 ---------- */
  function renderSheet() {
    var g = currentGuideline();
    var sheet = $('sheet');
    if (!sheet) return;
    var empty = renderEmptyState();
    if (!g || empty) { sheet.hidden = true; return; }
    sheet.hidden = false;

    var brand = findBrand(g.brandId) || { name: g.brandId, emoji: '🏷', accent: '#8b7cf6' };
    var product = findProduct(g.productId) || { name: g.productId, campaign: {} };
    var inf = g.influencer || {};
    var hook = g.hook || {};
    var camp = product.campaign || {};

    sheet.style.setProperty('--accent', brand.accent || '#ff6f9c');
    setText('g-emoji', brand.emoji || '🏷', '');
    setText('g-brand', brand.name, '');
    setText('g-brand-en', brand.nameEn ? '· ' + brand.nameEn : '', '');
    setText('g-product', product.name, '');
    setText('g-sub', product.sub, '');
    setText('g-line', product.line || brand.category, '');
    show('g-sample', !!product.sample);
    setText('g-sample', product.sample ? '샘플 데이터' : '실데이터', '');

    setText('g-handle', normalizeHandle(inf.handle), '');
    setText('g-name', inf.name || inf.category, '');
    setText('g-tone', inf.tone, '');
    setText('g-audience', inf.audience ? '시청자: ' + inf.audience : '', '');

    var styleBox = $('g-style');
    clear(styleBox);
    arr(inf.style).forEach(function (s) { styleBox.appendChild(el('span', 'chip', s)); });

    /* 클로드가 계정을 보고 분석한 값 — 있는 항목만 깔끔하게 보여준다 */
    var infCat = txt(inf.category);
    var infCaption = txt(inf.captionStyle);
    var infMain = txt(inf.mainContent);
    setText('g-category', infCat, '');
    setText('g-caption-style', infCaption, '');
    setText('g-main-content', infMain, '');
    show('g-fact-category', !!infCat);
    show('g-fact-caption', !!infCaption);
    show('g-fact-main', !!infMain);
    show('g-inf-facts', !!(infCat || infCaption || infMain));

    var accLink = $('g-account-link');
    if (accLink) {
      var accUrl = safeUrl(inf.url);
      accLink.href = accUrl;
      accLink.hidden = !accUrl;
    }

    var mustsBox = $('g-musts');
    clear(mustsBox);
    var musts = arr(g.musts);
    if (!musts.length) { $('g-musts-wrap').hidden = true; }
    else {
      $('g-musts-wrap').hidden = false;
      musts.forEach(function (m) { mustsBox.appendChild(el('li', null, m)); });
    }

    /* 01 후킹 인트로 */
    setText('g-hook-line', hook.line, '');
    setText('g-hook-caption', hook.caption, '');
    setText('g-hook-shot', hook.firstShot, '');
    setText('g-hook-narration', hook.narration, '');
    setText('g-hook-why', hook.why ? '💡 ' + hook.why : '', '');

    /* 02 레퍼런스 */
    var refBox = $('g-refs');
    clear(refBox);
    var refs = arr(g.references);
    if (!refs.length) refBox.appendChild(el('li', 'ref-empty', '등록된 레퍼런스가 없어요.'));
    refs.forEach(function (r, i) {
      var li = el('li', 'ref-item');
      var head = el('div', 'ref-head');
      head.appendChild(el('span', 'ref-no', String(i + 1).padStart(2, '0')));
      var info = el('div', 'ref-info');
      info.appendChild(el('p', 'ref-label', r.label || r.title || '레퍼런스 ' + (i + 1)));
      var url = safeUrl(r.url);
      if (url) {
        var a = document.createElement('a');
        a.className = 'ref-link';
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
        info.appendChild(a);
      } else {
        info.appendChild(el('span', 'ref-link ref-link--none', '링크 없음'));
      }
      if (r.group) info.appendChild(el('span', 'ref-group', r.group));
      head.appendChild(info);
      li.appendChild(head);
      if (r.point) li.appendChild(el('p', 'ref-point', r.point));
      if (r.check) li.appendChild(el('p', 'ref-check', '👀 확인: ' + r.check));
      refBox.appendChild(li);
    });

    /* 03 해시태그 */
    var tags = g.hashtags || {};
    renderTags('g-tags', arr(tags.required), 'tag');
    renderTags('g-accounts', arr(tags.accounts), 'tag tag--account');
    renderTags('g-tags-optional', arr(tags.optional), 'tag tag--soft');
    show('g-tags-optional-wrap', arr(tags.optional).length > 0);

    /* 04 주의사항 */
    var cauBox = $('g-cautions');
    clear(cauBox);
    var TYPE_LABEL = { length: '길이', expression: '표현', typo: '표기', rights: '권리', submit: '제출', schedule: '일정', etc: '기타' };
    arr(g.cautions).forEach(function (c) {
      var li = el('li', 'caution-item caution--' + (c.type || 'etc'));
      var top = el('div', 'caution-top');
      top.appendChild(el('span', 'caution-type', TYPE_LABEL[c.type] || '주의'));
      top.appendChild(el('strong', 'caution-title', c.title || ''));
      li.appendChild(top);
      if (c.detail) li.appendChild(el('p', 'caution-detail', c.detail));
      cauBox.appendChild(li);
    });

    /* 연출 흐름 */
    var flow = g.flow || {};
    var body = arr(flow.body);
    var flowBox = $('g-flow-body');
    clear(flowBox);
    body.forEach(function (s, i) {
      var li = el('li', 'flow-item');
      var left = el('div', 'flow-left');
      left.appendChild(el('span', 'flow-time', s.time || String(i + 1).padStart(2, '0')));
      left.appendChild(el('span', 'flow-index', '장면 ' + (i + 1)));
      li.appendChild(left);
      var right = el('div', 'flow-right');
      right.appendChild(el('p', 'flow-title', s.title || ''));
      var dl = el('dl', 'flow-kv');
      [['화면 연출', s.shot], ['자막', s.caption], ['내레이션', s.narration]].forEach(function (pair) {
        if (!pair[1]) return;
        var row = el('div', 'flow-row');
        row.appendChild(el('dt', null, pair[0]));
        row.appendChild(el('dd', null, pair[1]));
        dl.appendChild(row);
      });
      right.appendChild(dl);
      li.appendChild(right);
      flowBox.appendChild(li);
    });

    var outroBox = $('g-flow-outro');
    clear(outroBox);
    var outro = flow.outro || {};
    if (outro.title || outro.shot || outro.caption || outro.narration) {
      var oh = el('div', 'outro-head');
      oh.appendChild(el('span', 'flow-time', outro.time || 'OUTRO'));
      oh.appendChild(el('p', 'flow-title', outro.title || '아웃트로'));
      outroBox.appendChild(oh);
      var odl = el('dl', 'flow-kv');
      [['화면 연출', outro.shot], ['자막', outro.caption], ['내레이션', outro.narration]].forEach(function (pair) {
        if (!pair[1]) return;
        var row = el('div', 'flow-row');
        row.appendChild(el('dt', null, pair[0]));
        row.appendChild(el('dd', null, pair[1]));
        odl.appendChild(row);
      });
      outroBox.appendChild(odl);
    }
    setText('g-flow-meta', '바디 ' + body.length + '장면' + (outro.title ? ' · 아웃트로' : ''), '');

    /* 캠페인 정보 */
    setText('g-camp-title', camp.title || product.name, '');
    setText('g-camp-offer', camp.offer, '');
    var urlBox = $('g-camp-url');
    clear(urlBox);
    var curl = safeUrl(camp.detailUrl);
    if (curl) {
      var ca = document.createElement('a');
      ca.href = curl;
      ca.target = '_blank';
      ca.rel = 'noopener noreferrer';
      ca.textContent = curl;
      urlBox.appendChild(ca);
    } else {
      urlBox.textContent = '미입력';
    }
    setText('g-camp-window', camp.uploadWindow, '');
    setText('g-camp-draft', camp.draftDue, '');
    setText('g-camp-period', camp.period, '');
    setText('g-camp-place', camp.place, '');
    setText('g-camp-hours', camp.hours, '');

    fillList('g-camp-mission', arr(camp.mission));
    fillList('g-camp-usps', arr(camp.usps));
    renderTags('g-camp-keywords', arr(camp.keywords), 'tag tag--key');
    setText('g-camp-meta', camp.period || '', '');

    setText('g-foot', '기준 계정 ' + (normalizeHandle(inf.handle) || '—') + ' · ' + (brand.name || '') + ' / ' + (product.name || '') + ' · 데이터 기준 ' + txt(state.base.updatedAt), '');
  }

  function fillList(id, items) {
    var box = $(id);
    if (!box) return;
    clear(box);
    items.forEach(function (v) { box.appendChild(el('li', null, v)); });
  }
  function renderTags(id, items, cls) {
    var box = $(id);
    if (!box) return;
    clear(box);
    items.forEach(function (t) {
      box.appendChild(el('span', cls, t));
    });
    if (!items.length) box.appendChild(el('span', 'tag tag--empty', '없음'));
  }

  /* ---------- 복사용 텍스트 ---------- */
  function guidelineText(g) {
    var brand = findBrand(g.brandId) || {};
    var product = findProduct(g.productId) || {};
    var inf = g.influencer || {};
    var hook = g.hook || {};
    var tags = g.hashtags || {};
    var flow = g.flow || {};
    var camp = product.campaign || {};
    var L = [];
    L.push('[' + (brand.name || '') + '] ' + (product.name || '') + ' 콘텐츠 가이드라인');
    L.push('협업 계정: ' + normalizeHandle(inf.handle) + (inf.tone ? ' · ' + inf.tone : ''));
    if (inf.category) L.push('카테고리: ' + inf.category);
    if (inf.captionStyle) L.push('캡션 스타일: ' + inf.captionStyle);
    if (inf.mainContent) L.push('주력 콘텐츠: ' + inf.mainContent);
    if (product.line) L.push('캠페인: ' + product.line);
    L.push('');
    L.push('1. 🎯 후킹이 되는 인트로 (5초 이내)');
    if (hook.line) L.push('  · 훅 멘트: ' + hook.line);
    if (hook.caption) L.push('  · 자막 예시: ' + hook.caption.replace(/\n/g, ' / '));
    if (hook.firstShot) L.push('  · 첫 앵글: ' + hook.firstShot);
    if (hook.narration) L.push('  · 내레이션: ' + hook.narration);
    if (hook.why) L.push('  · 포인트: ' + hook.why);
    L.push('');
    L.push('2. 🎬 참고할 만한 레퍼런스');
    arr(g.references).forEach(function (r, i) {
      L.push('  ' + (i + 1) + ') ' + (r.label || r.title || '') + ' — ' + txt(r.url));
      if (r.point) L.push('     · ' + r.point);
    });
    L.push('');
    L.push('3. #️⃣ 필수 해시태그 & 태그 계정');
    L.push('  ' + arr(tags.required).join(' '));
    if (arr(tags.accounts).length) L.push('  ' + arr(tags.accounts).join(' '));
    if (arr(tags.optional).length) L.push('  (추가 추천: ' + arr(tags.optional).join(' ') + ')');
    L.push('');
    L.push('4. ⚠️ 주의사항');
    arr(g.cautions).forEach(function (c, i) {
      L.push('  ' + (i + 1) + ') ' + txt(c.title) + (c.detail ? ' — ' + c.detail : ''));
    });
    L.push('');
    L.push('🎬 전체 연출 흐름');
    arr(flow.body).forEach(function (s, i) {
      L.push('  ' + (s.time || '') + ' | ' + (s.title || '장면 ' + (i + 1)));
      if (s.shot) L.push('    · 연출: ' + s.shot);
      if (s.caption) L.push('    · 자막: ' + s.caption.replace(/\n/g, ' / '));
      if (s.narration) L.push('    · 내레이션: ' + s.narration);
    });
    if (flow.outro && (flow.outro.title || flow.outro.shot)) {
      L.push('  ' + (flow.outro.time || 'OUTRO') + ' | ' + (flow.outro.title || '아웃트로'));
      if (flow.outro.shot) L.push('    · 연출: ' + flow.outro.shot);
      if (flow.outro.caption) L.push('    · 자막: ' + flow.outro.caption.replace(/\n/g, ' / '));
      if (flow.outro.narration) L.push('    · 내레이션: ' + flow.outro.narration);
    }
    L.push('');
    L.push('📦 캠페인 기본 정보');
    if (camp.title) L.push('  · 캠페인: ' + camp.title);
    if (camp.offer) L.push('  · 제품 제공: ' + camp.offer);
    if (camp.detailUrl) L.push('  · 상세페이지: ' + camp.detailUrl);
    if (camp.uploadWindow) L.push('  · 업로드 기간: ' + camp.uploadWindow);
    if (camp.draftDue) L.push('  · 초안 제출: ' + camp.draftDue);
    if (camp.period) L.push('  · 팝업 기간: ' + camp.period);
    if (camp.place) L.push('  · 장소: ' + camp.place);
    if (camp.hours) L.push('  · 운영 시간: ' + camp.hours);
    arr(camp.mission).forEach(function (m) { L.push('  - 미션: ' + m); });
    arr(camp.usps).forEach(function (u) { L.push('  - USP: ' + u); });
    if (arr(camp.keywords).length) L.push('  · 키워드: ' + arr(camp.keywords).join(', '));
    return L.join('\n');
  }

  /* ---------- 구글 시트(TSV) · CSV 내보내기 ---------- */
  var SHEET_HEAD = ['구분', '항목', '내용'];

  function sheetRows(g) {
    var brand = findBrand(g.brandId) || {};
    var product = findProduct(g.productId) || {};
    var inf = g.influencer || {};
    var hook = g.hook || {};
    var tags = g.hashtags || {};
    var flow = g.flow || {};
    var camp = product.campaign || {};
    var rows = [SHEET_HEAD.slice()];
    function add(group, item, value) {
      var v = txt(value).replace(/\r\n?/g, '\n').trim();
      if (!v) return;
      rows.push([txt(group), txt(item), v]);
    }

    /* 캠페인 정보 */
    add('캠페인 정보', '브랜드명', brand.name);
    add('캠페인 정보', '제품명', product.name);
    add('캠페인 정보', '제품 소구점 (USP)', arr(camp.usps).join('\n'));
    add('캠페인 정보', '상세페이지 URL', camp.detailUrl);

    /* 협업 인플루언서 정보 */
    add('협업 인플루언서 정보', '@핸들', normalizeHandle(inf.handle));
    add('협업 인플루언서 정보', '카테고리', inf.category);
    add('협업 인플루언서 정보', '톤·무드', inf.tone);
    add('협업 인플루언서 정보', '캡션 스타일', inf.captionStyle);
    add('협업 인플루언서 정보', '주력 콘텐츠', inf.mainContent);
    add('협업 인플루언서 정보', '꼭 넣을 것', arr(g.musts).join('\n'));

    /* 캠페인 미션 / 필수 안내 */
    var mission = [];
    if (camp.uploadWindow) mission.push('업로드: ' + camp.uploadWindow);
    if (camp.draftDue) mission.push('초안 제출: ' + camp.draftDue);
    arr(camp.mission).forEach(function (m) { mission.push('- ' + m); });
    add('캠페인 미션 / 필수 안내', '일정·미션', mission.join('\n'));
    add('캠페인 미션 / 필수 안내', '타겟 키워드', arr(camp.keywords).join(', '));

    /* 연출 가이드라인 */
    var intro = '1️⃣ 인트로 (훅, 시작 후 5초 이내)';
    add(intro, '훅 멘트', hook.line);
    add(intro, '자막 예시', hook.caption);
    add(intro, '첫 앵글', hook.firstShot);
    add(intro, '내레이션', hook.narration);
    add(intro, '포인트', hook.why);

    arr(flow.body).forEach(function (s, i) {
      var lines = [];
      if (s.shot) lines.push('연출: ' + s.shot);
      if (s.caption) lines.push('자막: ' + s.caption);
      if (s.narration) lines.push('내레이션: ' + s.narration);
      var label = '장면 ' + (i + 1);
      if (s.time) label += ' · ' + s.time;
      if (s.title) label += ' · ' + s.title;
      add('2️⃣ 바디', label, lines.join('\n'));
    });

    var outro = flow.outro || {};
    add('3️⃣ 아웃트로', '제목', outro.title);
    add('3️⃣ 아웃트로', 'CTA 문구', outro.caption);
    add('3️⃣ 아웃트로', '내레이션', outro.narration);
    add('3️⃣ 아웃트로', '화면 연출', outro.shot);

    /* 캠페인 레퍼런스 */
    arr(g.references).forEach(function (r, i) {
      var n = '레퍼런스 ' + (i + 1);
      add('캠페인 레퍼런스', n + ' 이름', r.label || r.title);
      add('캠페인 레퍼런스', n + ' URL', r.url);
      var point = [r.point, r.check ? '확인: ' + r.check : ''].filter(Boolean).join('\n');
      add('캠페인 레퍼런스', n + ' 참고 포인트', point);
    });

    /* 필수 태그 */
    add('필수 태그', '필수 해시태그', arr(tags.required).join(' '));
    add('필수 태그', '필수 태그 계정', arr(tags.accounts).join(' '));
    add('필수 태그', '추가 추천 태그', arr(tags.optional).join(' '));

    /* 기타 안내 및 주의사항 */
    var TYPE_LABEL = { length: '길이', expression: '표현', typo: '표기', rights: '권리', submit: '제출', schedule: '일정', etc: '기타' };
    var etc = '기타 안내 및 주의사항';
    add(etc, '제품 제공', camp.offer);
    add(etc, '캠페인 기간', camp.period);
    add(etc, '장소', camp.place);
    add(etc, '운영 시간', camp.hours);
    arr(g.cautions).forEach(function (c, i) {
      var label = '주의사항 ' + (i + 1);
      if (c.title) label += ' · ' + c.title;
      add(etc, label, [TYPE_LABEL[c.type] || '', txt(c.detail)].filter(Boolean).join(' — '));
    });
    return rows;
  }

  /* TSV: 구글 시트에 붙여넣으면 A·B·C 열로 나뉜다. 셀 안 줄바꿈·탭·따옴표는 따옴표로 감싼다. */
  function tsvCell(v) {
    var s = txt(v).replace(/\r\n?/g, '\n');
    return /[\t\n"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function sheetTsv(g) {
    if (!g) return '';
    return sheetRows(g).map(function (r) { return r.map(tsvCell).join('\t'); }).join('\n');
  }

  /* CSV: UTF-8 BOM 포함 — 구글 시트 '파일 > 가져오기', 엑셀에서 한글이 깨지지 않는다. */
  function csvCell(v) {
    var s = txt(v).replace(/\r\n?/g, '\n');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function sheetCsv(g) {
    if (!g) return '';
    var body = sheetRows(g).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    return '\uFEFF' + body + '\r\n';
  }
  function sheetFileName(g) {
    var brand = findBrand(g.brandId) || {};
    var product = findProduct(g.productId) || {};
    var parts = ['가이드라인', brand.name, product.name, normalizeHandle(g.influencer && g.influencer.handle)];
    return parts.filter(Boolean).join('_').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 90) + '.csv';
  }
  function downloadSheet() {
    var g = currentGuideline();
    if (!g) { toast('저장할 가이드라인이 없어요'); return false; }
    var csv = sheetCsv(g);
    try {
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = sheetFileName(g);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (typeof setTimeout === 'function') setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('시트 파일(CSV)을 저장했어요 ⬇️');
    } catch (e) {
      copyText(csv, 'CSV를 복사했어요 — 메모장에 붙여 .csv로 저장하세요');
    }
    return true;
  }

  /* ---------- 프롬프트 생성 ---------- */
  function readForm() {
    var account = parseAccountInput($('b-handle') && $('b-handle').value);
    return {
      brand: txt($('b-brand') && $('b-brand').value).trim(),
      product: txt($('b-product') && $('b-product').value).trim(),
      usp: txt($('b-usp') && $('b-usp').value).trim(),
      url: txt($('b-url') && $('b-url').value).trim(),
      period: txt($('b-period') && $('b-period').value).trim(),
      keywords: txt($('b-keywords') && $('b-keywords').value).trim(),
      handleRaw: txt($('b-handle') && $('b-handle').value).trim(),
      handle: account.handle,
      accountUrl: account.url,
      category: txt($('b-category') && $('b-category').value).trim(),
      tone: txt($('b-tone') && $('b-tone').value).trim()
    };
  }

  /* 링크만 넣었을 때 프롬프트에 자동으로 들어가는 지시문 */
  var SCAN_PRODUCT = '먼저 아래 상세페이지 URL을 직접 열어 확인하고, 브랜드명 · 제품명 · 가격/혜택 · 핵심 소구점(USP) 3~4가지 · 검색 수요 기반 타겟 키워드 5개를 직접 추출해 JSON에 채워라.';
  var SCAN_ACCOUNT = '먼저 아래 인플루언서 계정(링크 또는 @아이디)의 프로필과 최근 게시물/릴스를 직접 확인해 ① 계정 카테고리 ② 계정 특징 ③ 캡션 멘트 스타일 및 말투·톤 ④ 주력 콘텐츠 포맷을 분석한 뒤, 이를 JSON의 influencer 필드(category, tone, captionStyle, mainContent, mustInclude 등)와 4단 가이드라인(특히 후킹 인트로·레퍼런스 포인트·해시태그)에 반영하라.';

  function buildPrompt() {
    var f = readForm();
    var missing = [];
    if (!f.url && !(f.brand && f.product)) missing.push('제품 상세페이지 링크(또는 브랜드명·제품명)');
    if (!f.handle && !f.accountUrl) missing.push('인플루언서 계정 링크 또는 @아이디');
    if (missing.length) return { ok: false, message: '다음 칸을 채워주세요: ' + missing.join(' · ') };

    var usp = f.usp ? f.usp.split(/\n+/).map(function (s) { return s.replace(/^[-•*]\s*/, '').trim(); }).filter(Boolean) : [];
    var kw = f.keywords ? f.keywords.split(/[,，\n]+/).map(function (s) { return s.trim(); }).filter(Boolean) : [];

    /* 비어 있는 칸은 클로드가 링크에서 직접 찾아오도록 지시를 넣는다 */
    var scanProduct = !!f.url && (!f.brand || !f.product || !usp.length || !kw.length);
    var scanAccount = !f.category || !f.tone;
    var fallbackProduct = f.url ? '(미입력 → 상세페이지에서 추출)' : '(미입력)';

    var L = [];
    L.push('너는 인스타그램 릴스 콘텐츠 가이드라인을 쓰는 콘텐츠 마케터야.');
    L.push('아래 캠페인 정보와 협업 계정 정보를 읽고, **이 계정에서만 통하는** 릴스 가이드라인 1건을 만들어줘.');
    L.push('같은 제품이라도 계정의 말투·시청자에 따라 인트로와 연출이 달라져야 해. 설명 없이 **JSON 하나만** 출력해.');
    L.push('');
    if (scanProduct || scanAccount) {
      L.push('=== 시작 전에 꼭 할 일 ===');
      if (scanProduct) L.push('- ' + SCAN_PRODUCT);
      if (scanAccount) L.push('- ' + SCAN_ACCOUNT);
      L.push('');
    }
    L.push('=== 캠페인 정보 ===');
    if (f.url) L.push('상세페이지: ' + f.url);
    L.push('브랜드: ' + (f.brand || fallbackProduct));
    L.push('제품: ' + (f.product || fallbackProduct));
    if (usp.length) L.push('제품 소구점(USP):\n' + usp.map(function (u) { return '- ' + u; }).join('\n'));
    else if (f.url) L.push('제품 소구점(USP): (미입력 → 상세페이지에서 추출)');
    if (f.period) L.push('일정/미션: ' + f.period);
    if (kw.length) L.push('타겟 키워드: ' + kw.join(', '));
    else L.push('타겟 키워드: (비어 있음) → 네가 검색 수요를 고려해 5개를 골라 hashtags와 product.campaign.keywords에 넣어줘. 상세페이지가 있으면 그 표현도 반영해.');
    L.push('');
    L.push('=== 협업 인플루언서 ===');
    L.push('계정: ' + (f.handle || '(링크에서 @아이디 확인)'));
    if (f.accountUrl) L.push('계정 링크: ' + f.accountUrl);
    if (f.category) L.push('카테고리: ' + f.category);
    else L.push('카테고리: (미입력 → 계정에서 자동 분석)');
    if (f.tone) L.push('계정 특징/톤: ' + f.tone);
    else L.push('계정 특징/톤/주력 콘텐츠: (미입력 → 계정에서 자동 분석)');
    L.push('');
    L.push('=== 작성 규칙 ===');
    L.push('1. hook.line: 영상 시작 후 5초 안에 말할 수 있는 한 문장(20~30자). 이 계정이 실제로 쓸 법한 말투로. 자극적인 문구를 그대로 베끼지 말고 계정 톤에 맞춰 새로 써줘.');
    L.push('2. hook.caption: 첫 3초에 띄울 자막 1~2줄. hook.firstShot: 첫 프레임에 무엇을 어떻게 찍을지(앵글·움직임·자막 위치). hook.narration: 실제 읽을 내레이션 1~2문장.');
    L.push('3. hook.why: 왜 이 훅이 이 계정에서 먹히는지 2문장. 시청자 심리 + 이탈 방지 관점.');
    L.push('4. influencer: 계정을 보고 분석한 결과로 채워줘. category(계정 카테고리) · tone(특징·톤) · audience(시청자) · style(특징 키워드 3~4개). captionStyle은 캡션 첫 줄·문장 길이·이모지·줄바꿈 습관을 2~3문장으로, mainContent는 주력 콘텐츠 포맷 2~3개(예: 언박싱 릴스, 팝업 오픈런 브이로그), mustInclude는 이 계정 영상에 꼭 들어가야 할 요소 3~4개. url은 계정 프로필 링크.');
    L.push('5. references: 3개. url은 실제로 열리는 인스타그램 게시물 또는 탐색(/explore/tags/...) 링크만. label은 무엇을 참고하는지, point는 이 계정에 어떻게 바꿔 쓸지, check는 열어서 확인할 포인트.');
    L.push('6. hashtags.required: 캠페인 필수 해시태그 + #광고 (한국어 8~10개). accounts: 브랜드 공식 계정. optional: 계정 톤에 맞는 추천 3~5개.');
    L.push('7. cautions: 최소 6개. type은 length/expression/rights/submit/schedule 중 하나. 영상 길이, 오탈자·브랜드명 표기, 부정 리뷰·비교 금지, 과장·효능 표현, 2차 활용·최소 유지기간, 업로드 후 제출물(인사이트·광고코드)을 각각 다뤄줘.');
    L.push('8. flow.body: 3~5개 장면. time은 "00:05~00:15" 형식. shot(화면 연출)·caption(자막)·narration(내레이션)을 구체적으로. outro: time·title·shot·caption·narration.');
    L.push('9. musts: 이 계정에서 반드시 넣어야 할 것 3~4개(한 줄씩). influencer.mustInclude와 같게 써도 돼.');
    L.push('10. 사실만 써. 확인되지 않은 효능·수치·수상은 쓰지 말고, 필요한데 모르면 "브랜드 확인 필요"라고 적어. 브랜드·제품명 표기는 주어진 그대로, 비어 있으면 상세페이지에서 본 표기를 그대로.');
    L.push('11. 문체: 한국어 ~요체. 이모지는 계정 톤에 맞게만. 자막은 짧게 끊어 쓰기.');
    L.push('');
    L.push('=== 출력 JSON 스키마 (키 이름을 그대로 쓸 것) ===');
    L.push('{');
    L.push('  "brand": { "name": "' + jsonStr(f.brand) + '", "nameEn": "", "emoji": "🏷", "accent": "#ff6f9c", "category": "" },');
    L.push('  "product": { "name": "' + jsonStr(f.product) + '", "sub": "", "line": "", "campaign": { "title": "", "offer": "", "detailUrl": "' + jsonStr(f.url) + '", "uploadWindow": "", "draftDue": "", "period": "", "place": "", "hours": "", "mission": [], "usps": [], "keywords": [] } },');
    L.push('  "influencer": { "handle": "' + jsonStr(f.handle) + '", "url": "' + jsonStr(f.accountUrl) + '", "name": "", "category": "", "tone": "", "captionStyle": "", "mainContent": "", "audience": "", "style": [], "mustInclude": [] },');
    L.push('  "musts": [],');
    L.push('  "hook": { "line": "", "caption": "", "firstShot": "", "narration": "", "why": "" },');
    L.push('  "references": [ { "url": "", "label": "", "group": "인트로", "point": "", "check": "" } ],');
    L.push('  "hashtags": { "required": [], "accounts": [], "optional": [] },');
    L.push('  "cautions": [ { "type": "length", "title": "", "detail": "" } ],');
    L.push('  "flow": { "body": [ { "time": "", "title": "", "shot": "", "caption": "", "narration": "" } ], "outro": { "time": "", "title": "", "shot": "", "caption": "", "narration": "" } }');
    L.push('}');
    L.push('');
    L.push('스키마에서 빈 문자열로 둔 칸(brand.name · product.name · product.campaign.usps · keywords · influencer 필드)은 위 시작 전 지시대로 직접 찾아서 채워. 찾을 수 없는 값은 지어내지 말고 빈 문자열로 두고 cautions에 "브랜드 확인 필요"로 남겨.');
    L.push('');
    L.push('지금 바로 JSON만 출력해.');
    return { ok: true, text: L.join('\n') };
  }

  function onGeneratePrompt() {
    var res = buildPrompt();
    var out = $('prompt-out');
    var meta = $('prompt-meta');
    if (!res.ok) {
      if (meta) meta.textContent = res.message;
      if (out) out.textContent = res.message;
      toast(res.message);
      return false;
    }
    if (out) out.textContent = res.text;
    if (meta) meta.textContent = res.text.length.toLocaleString() + '자 · 복사해서 클로드에 붙여넣으세요';
    copyText(res.text);
    return true;
  }

  /* ---------- 붙여넣은 JSON 처리 ---------- */
  function stripFence(s) {
    return txt(s).trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  function pickArray(v) {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return v.split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
    return [];
  }
  function pickText(v) {
    if (v === undefined || v === null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return String(v);
    if (Array.isArray(v)) return v.join('\n');
    return '';
  }

  function normalizeGuideline(raw) {
    var b = raw.brand || {};
    var p = raw.product || {};
    var inf = raw.influencer || {};
    var hook = raw.hook || {};
    var tags = raw.hashtags || {};
    var flow = raw.flow || {};
    var camp = p.campaign || raw.campaign || {};

    var brandName = pickText(b.name || b.brand || raw.brandName).trim();
    var productName = pickText(p.name || p.product || raw.productName).trim();
    var handle = normalizeHandle(inf.handle || inf.account || raw.handle);
    if (!brandName || !productName || !handle) return null;

    var brandId = b.id ? slugify(b.id) : slugify(brandName, 'brand');
    var productId = p.id ? slugify(p.id) : slugify(productName, 'product');

    var g = {
      id: brandId + '__' + productId + '__' + slugify(handle.replace(/^@/, ''), 'account'),
      brandId: brandId,
      productId: productId,
      sample: false,
      custom: true,
      influencer: {
        handle: handle,
        url: safeUrl(inf.url || inf.accountUrl),
        name: pickText(inf.name || inf.nickname),
        preset: pickText(inf.preset),
        presetLabel: pickText(inf.presetLabel) || (PRESETS[pickText(inf.preset)] ? PRESETS[pickText(inf.preset)].label : ''),
        tone: pickText(inf.tone || inf.description),
        category: pickText(inf.category),
        captionStyle: pickText(inf.captionStyle || inf.caption_style),
        mainContent: pickText(inf.mainContent || inf.main_content || inf.contents),
        audience: pickText(inf.audience),
        style: pickArray(inf.style || inf.keywords)
      },
      musts: (function () {
        var m = pickArray(raw.musts);
        return m.length ? m : pickArray(inf.mustInclude || inf.must_include);
      })(),
      hook: {
        line: pickText(hook.line || hook.hook),
        caption: pickText(hook.caption),
        firstShot: pickText(hook.firstShot || hook.first_shot),
        narration: pickText(hook.narration),
        why: pickText(hook.why)
      },
      references: pickArray(raw.references).map(function (r) {
        if (typeof r === 'string') return { url: r, label: '', group: '', point: '', check: '' };
        return {
          url: pickText(r.url || r.link),
          label: pickText(r.label || r.title),
          group: pickText(r.group),
          point: pickText(r.point),
          check: pickText(r.check)
        };
      }),
      hashtags: {
        required: pickArray(tags.required || tags.hashtags),
        accounts: pickArray(tags.accounts || tags.mentions),
        optional: pickArray(tags.optional)
      },
      cautions: pickArray(raw.cautions).map(function (c) {
        if (typeof c === 'string') return { type: 'etc', title: c, detail: '' };
        return { type: pickText(c.type) || 'etc', title: pickText(c.title), detail: pickText(c.detail) };
      }),
      flow: {
        body: pickArray(flow.body).map(function (s) {
          return {
            time: pickText(s.time),
            title: pickText(s.title),
            shot: pickText(s.shot),
            caption: pickText(s.caption),
            narration: pickText(s.narration)
          };
        }),
        outro: {
          time: pickText(flow.outro && flow.outro.time),
          title: pickText(flow.outro && flow.outro.title),
          shot: pickText(flow.outro && flow.outro.shot),
          caption: pickText(flow.outro && flow.outro.caption),
          narration: pickText(flow.outro && flow.outro.narration)
        }
      }
    };

    var brand = {
      id: brandId,
      name: brandName,
      nameEn: pickText(b.nameEn),
      emoji: pickText(b.emoji) || '🏷',
      accent: /^#[0-9a-f]{3,8}$/i.test(pickText(b.accent)) ? pickText(b.accent) : '#8b7cf6',
      category: pickText(b.category),
      officialHandle: pickText(b.officialHandle)
    };
    var product = {
      id: productId,
      brandId: brandId,
      name: productName,
      sub: pickText(p.sub),
      line: pickText(p.line),
      sample: false,
      campaign: {
        title: pickText(camp.title),
        offer: pickText(camp.offer),
        detailUrl: safeUrl(camp.detailUrl || camp.url),
        uploadWindow: pickText(camp.uploadWindow),
        draftDue: pickText(camp.draftDue),
        period: pickText(camp.period),
        place: pickText(camp.place),
        hours: pickText(camp.hours),
        mission: pickArray(camp.mission),
        usps: pickArray(camp.usps),
        keywords: pickArray(camp.keywords)
      }
    };
    return { brand: brand, product: product, guideline: g };
  }

  function ensureEntity(list, item, sink) {
    for (var i = 0; i < list.length; i++) if (list[i].id === item.id) return list[i];
    list.push(item);
    if (sink && !sink.some(function (x) { return x.id === item.id; })) sink.push(item);
    return item;
  }

  function dropEntity(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { list.splice(i, 1); return; }
    }
  }

  function applyJsonInput(raw) {
    var msg = $('json-msg');
    var say = function (t, cls) {
      if (msg) { msg.textContent = t; msg.className = 'json-msg' + (cls ? ' ' + cls : ''); }
      return t;
    };
    var body = stripFence(raw);
    if (!body) return say('붙여넣은 내용이 비어 있어요. 클로드가 만든 JSON을 붙여넣어 주세요.', 'is-err');

    var obj;
    try { obj = JSON.parse(body); }
    catch (e) {
      return say('JSON을 읽지 못했어요. 코드펜스(```)를 빼고 { … } 전체를 다시 붙여넣어 주세요.', 'is-err');
    }

    var raws = [];
    if (obj && Array.isArray(obj.guidelines)) {
      raws = obj.guidelines.map(function (g) { return g; });
    } else {
      raws = [obj];
    }

    var added = 0, skipped = 0, last = null;
    raws.forEach(function (r) {
      var norm = normalizeGuideline(r);
      if (!norm) { skipped++; return; }
      state.base.brands = state.base.brands || [];
      state.base.products = state.base.products || [];
      ensureEntity(state.base.brands, norm.brand, state.customBrands);
      ensureEntity(state.base.products, norm.product, state.customProducts);
      var idx = -1;
      for (var i = 0; i < state.custom.length; i++) if (state.custom[i].id === norm.guideline.id) idx = i;
      if (idx >= 0) state.custom[idx] = norm.guideline; else state.custom.push(norm.guideline);
      added++;
      last = norm.guideline;
    });

    if (!added) {
      return say('제품명 · 브랜드명 · @핸들이 들어있는 JSON이 필요해요. 클로드가 링크에서 못 찾았다면 [세부 정보 직접 입력]에 적고 프롬프트를 다시 만들어 주세요.', 'is-err');
    }
    saveCustom();
    renderSaved();
    updateHeadNote();

    if (last) {
      switchView('viewer');
      state.brandId = last.brandId;
      state.productId = last.productId;
      state.handle = normalizeHandle(last.influencer.handle);
      renderSelectors();
      renderSheet();
      var sheet = $('sheet');
      if (sheet && sheet.scrollIntoView && typeof sheet.scrollIntoView === 'function') {
        try { sheet.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ }
      }
    }
    say(added + '건을 뷰어에 추가했어요' + (skipped ? ' (' + skipped + '건은 형식이 맞지 않아 건너뜀)' : '') + ' · 이 브라우저에 저장했습니다.', 'is-ok');
    toast('가이드라인 ' + added + '건 추가 완료 ✨');
    return 'ok';
  }

  /* ---------- 저장 / 병합 ---------- */
  function saveCustom() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(LS_KEY, JSON.stringify({
        brands: state.customBrands,
        products: state.customProducts,
        guidelines: state.custom
      }));
    } catch (e) { /* 저장 공간이 막혀도 화면은 동작 */ }
  }
  function loadCustom() {
    var empty = { brands: [], products: [], guidelines: [] };
    try {
      if (typeof localStorage === 'undefined') return empty;
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return empty;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return { brands: [], products: [], guidelines: parsed }; // 예전 형식
      return {
        brands: Array.isArray(parsed.brands) ? parsed.brands : [],
        products: Array.isArray(parsed.products) ? parsed.products : [],
        guidelines: Array.isArray(parsed.guidelines) ? parsed.guidelines : []
      };
    } catch (e) { return empty; }
  }
  function mergedJson() {
    return {
      version: (state.base && state.base.version) || '1.0',
      updatedAt: today(),
      note: (state.base && state.base.note) || '',
      brands: brands(),
      products: (state.base && state.base.products) ? state.base.products : [],
      guidelines: allGuidelines()
    };
  }
  function renderSaved() {
    var list = $('saved-list');
    var count = $('saved-count');
    if (!list) return;
    clear(list);
    if (count) count.textContent = String(state.custom.length);
    show('saved-empty', state.custom.length === 0);
    state.custom.forEach(function (g, i) {
      var li = el('li', 'saved-item');
      var info = el('div', 'saved-info');
      info.appendChild(el('p', 'saved-title', normalizeHandle(g.influencer && g.influencer.handle) + ' · ' + (findProduct(g.productId) || {}).name));
      info.appendChild(el('p', 'saved-sub', (findBrand(g.brandId) || {}).name + ' · ' + (g.hook && g.hook.line ? g.hook.line : '')));
      li.appendChild(info);
      var acts = el('div', 'saved-acts');
      var open = el('button', 'btn btn-quiet btn-xs', '보기');
      open.type = 'button';
      open.addEventListener('click', function () {
        switchView('viewer');
        state.brandId = g.brandId;
        state.productId = g.productId;
        state.handle = normalizeHandle(g.influencer && g.influencer.handle);
        renderSelectors();
        renderSheet();
      });
      var del = el('button', 'btn btn-quiet btn-xs btn-danger', '삭제');
      del.type = 'button';
      del.addEventListener('click', function () {
        state.custom = state.custom.filter(function (x) { return x.id !== g.id; });
        pruneOrphans(g);
        saveCustom();
        renderSaved();
        updateHeadNote();
        ensureSelection();
        renderSelectors();
        renderSheet();
        toast('이 브라우저에서 지웠어요');
      });
      acts.appendChild(open);
      acts.appendChild(del);
      li.appendChild(acts);
      list.appendChild(li);
    });
  }
  // 붙여넣기로만 만들어진 브랜드·제품은 남은 가이드라인이 없으면 함께 정리
  function pruneOrphans(g) {
    var seed = state.seed || { productIds: {}, brandIds: {} };
    var stillUsed = allGuidelines().some(function (x) { return x.productId === g.productId; });
    if (!stillUsed && !seed.productIds[g.productId]) {
      state.base.products = (state.base.products || []).filter(function (p) { return p.id !== g.productId; });
      state.customProducts = (state.customProducts || []).filter(function (p) { return p.id !== g.productId; });
    }
    var brandUsed = allGuidelines().some(function (x) { return x.brandId === g.brandId; });
    var brandHasProduct = (state.base.products || []).some(function (p) { return p.brandId === g.brandId; });
    if (!brandUsed && !brandHasProduct && !seed.brandIds[g.brandId]) {
      state.base.brands = (state.base.brands || []).filter(function (b) { return b.id !== g.brandId; });
      state.customBrands = (state.customBrands || []).filter(function (b) { return b.id !== g.brandId; });
    }
  }

  function ensureSelection() {
    if (findBrand(state.brandId) && findProduct(state.productId)) {
      var gs = guidelinesOf(state.productId);
      state.handle = gs.length ? normalizeHandle(gs[0].influencer && gs[0].influencer.handle) : null;
      return;
    }
    var b = brands()[0];
    state.brandId = b ? b.id : null;
    var ps = b ? productsOf(b.id) : [];
    state.productId = ps.length ? ps[0].id : null;
    var list = guidelinesOf(state.productId);
    state.handle = list.length ? normalizeHandle(list[0].influencer && list[0].influencer.handle) : null;
  }

  function downloadMerged() {
    var text = JSON.stringify(mergedJson(), null, 2);
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'guidelines.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (typeof setTimeout === 'function') setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('guidelines.json 파일을 만들었어요');
    } catch (e) {
      copyText(text);
    }
  }

  /* ---------- 화면 전환 / 폼 ---------- */
  function switchView(name) {
    var view = name === 'builder' ? 'builder' : 'viewer';
    ['viewer', 'builder'].forEach(function (v) {
      var sec = $('view-' + v);
      var tab = $('tab-' + v);
      if (sec) { sec.hidden = (v !== view); sec.setAttribute('aria-hidden', v === view ? 'false' : 'true'); }
      if (tab) {
        tab.setAttribute('aria-selected', v === view ? 'true' : 'false');
        tab.className = 'tab' + (v === view ? ' is-active' : '');
      }
    });
    if (view === 'builder') {
      var out = $('prompt-out');
      var meta = $('prompt-meta');
      if (out && meta && !meta.textContent) out.textContent = '왼쪽에서 정보를 채우고 [클로드 프롬프트 생성 및 복사]를 누르면 여기에 프롬프트가 나옵니다.';
    }
  }

  function scrollTop() {
    try { if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  function renderPresets() {
    var box = $('preset-list');
    if (!box) return;
    clear(box);
    Object.keys(PRESETS).forEach(function (key) {
      var p = PRESETS[key];
      var b = el('button', 'pill pill--preset', p.label);
      b.type = 'button';
      b.setAttribute('data-preset', key);
      b.addEventListener('click', function () {
        var tone = $('b-tone');
        var cat = $('b-category');
        if (tone) tone.value = p.tone;
        if (cat && !cat.value) cat.value = p.category;
        Array.prototype.forEach.call(box.childNodes, function (n) {
          if (n.className && n.className.indexOf('pill--preset') === 0) n.className = 'pill pill--preset';
        });
        b.className = 'pill pill--preset is-active';
        toast(p.label + ' 톤을 채웠어요');
      });
      box.appendChild(b);
    });
  }

  function fillDemo() {
    var demo = {
      'b-brand': '예시 브랜드',
      'b-product': '예시 제품',
      'b-usp': '핵심 소구점 하나\n핵심 소구점 둘\n사용감 포인트',
      'b-url': 'https://example.com/product',
      'b-period': '12/15~12/24 중 1회 업로드 · 제품 사용 후기',
      'b-keywords': '예시 키워드, 제품 키워드, 카테고리 키워드',
      'b-handle': '@example_creator',
      'b-category': '일상 · 리뷰',
      'b-tone': PRESETS.daily.tone
    };
    Object.keys(demo).forEach(function (id) {
      var n = $(id);
      if (n) n.value = demo[id];
    });
    ['opt-product', 'opt-account'].forEach(function (id) { var d = $(id); if (d) d.open = true; });
    var meta = $('prompt-meta');
    if (meta) meta.textContent = '예시 값을 채웠어요 — 프롬프트 생성을 눌러보세요.';
    toast('예시 값을 채웠어요');
  }

  /* ---------- 시작 ---------- */
  function initDom() {
    renderPresets();

    var tabViewer = $('tab-viewer');
    var tabBuilder = $('tab-builder');
    if (tabViewer) tabViewer.addEventListener('click', function () { switchView('viewer'); scrollTop(); });
    if (tabBuilder) tabBuilder.addEventListener('click', function () { switchView('builder'); scrollTop(); });

    var byId = function (id, fn) { var n = $(id); if (n) n.addEventListener('click', fn); };
    byId('g-copy-all', function () { var g = currentGuideline(); if (g) copyText(guidelineText(g)); });
    byId('g-copy-sheet', function () {
      var g = currentGuideline();
      if (!g) return;
      copyText(sheetTsv(g), '구글 시트에 붙여넣으세요 — A·B·C 열로 들어가요 📊');
    });
    byId('g-download-csv', function () { downloadSheet(); });
    byId('g-copy-hook', function () {
      var g = currentGuideline(); if (!g) return;
      var h = g.hook || {};
      copyText('[후킹 인트로] ' + normalizeHandle(g.influencer && g.influencer.handle) + '\n훅 멘트: ' + txt(h.line) + '\n자막: ' + txt(h.caption) + '\n첫 앵글: ' + txt(h.firstShot) + '\n내레이션: ' + txt(h.narration));
    });
    byId('g-copy-refs', function () {
      var g = currentGuideline(); if (!g) return;
      var lines = arr(g.references).map(function (r, i) {
        return (i + 1) + '. ' + txt(r.label || r.title) + '\n' + txt(r.url) + (r.point ? '\n   · ' + r.point : '');
      });
      copyText('[' + normalizeHandle(g.influencer && g.influencer.handle) + ' 레퍼런스]\n' + lines.join('\n\n'));
    });
    byId('g-copy-tags', function () {
      var g = currentGuideline(); if (!g) return;
      var t = g.hashtags || {};
      copyText(arr(t.required).join(' ') + '\n' + arr(t.accounts).join(' '));
    });
    byId('g-copy-cautions', function () {
      var g = currentGuideline(); if (!g) return;
      var lines = arr(g.cautions).map(function (c, i) { return (i + 1) + '. ' + txt(c.title) + (c.detail ? '\n   ' + c.detail : ''); });
      copyText('[주의사항]\n' + lines.join('\n'));
    });
    byId('gen-prompt', onGeneratePrompt);
    byId('copy-prompt', function () { var out = $('prompt-out'); copyText(out ? out.textContent : ''); });
    byId('apply-json', function () { applyJsonInput($('json-in') ? $('json-in').value : ''); });
    byId('clear-json', function () {
      var j = $('json-in'); if (j) j.value = '';
      var m = $('json-msg'); if (m) { m.textContent = ''; m.className = 'json-msg'; }
    });
    byId('copy-merged', function () { copyText(JSON.stringify(mergedJson(), null, 2)); });
    byId('download-merged', downloadMerged);
    byId('fill-demo', fillDemo);
    byId('empty-cta', function () { switchView('builder'); scrollTop(); });

    var form = $('build-form');
    if (form) form.addEventListener('reset', function () {
      var meta = $('prompt-meta'); if (meta) meta.textContent = '';
      var out = $('prompt-out'); if (out) out.textContent = '왼쪽에서 정보를 채우고 [클로드 프롬프트 생성 및 복사]를 누르면 여기에 프롬프트가 나옵니다.';
      var msg = $('json-msg'); if (msg) { msg.textContent = ''; msg.className = 'json-msg'; }
    });
  }

  function boot(dataset) {
    // 같은 객체를 반복해서 넘겨도 안전하도록 복사해서 쓴다 (테스트·재부팅 대비)
    state.base = dataset ? JSON.parse(JSON.stringify(dataset)) : { brands: [], products: [], guidelines: [] };
    state.base.brands = state.base.brands || [];
    state.base.products = state.base.products || [];
    state.base.guidelines = state.base.guidelines || [];
    state.seed = { brandIds: {}, productIds: {} };
    state.base.brands.forEach(function (b) { state.seed.brandIds[b.id] = 1; });
    state.base.products.forEach(function (p) { state.seed.productIds[p.id] = 1; });

    var saved = loadCustom();
    state.custom = saved.guidelines;
    state.customBrands = saved.brands;
    state.customProducts = saved.products;

    // 붙여넣기로 만든 브랜드·제품도 선택기에 나오게 (예전 저장 형식 보완 포함)
    state.customBrands.forEach(function (b) { if (!findBrand(b.id)) state.base.brands.push(b); });
    state.customProducts.forEach(function (p) { if (!findProduct(p.id)) state.base.products.push(p); });
    state.custom.forEach(function (g) {
      if (!findBrand(g.brandId)) {
        state.base.brands.push({ id: g.brandId, name: g.brandId, emoji: '🏷', accent: '#8b7cf6', category: '', officialHandle: '' });
      }
      if (!findProduct(g.productId)) {
        state.base.products.push({ id: g.productId, brandId: g.brandId, name: (g.productName || g.productId), campaign: {} });
      }
    });

    updateHeadNote();
    var foot = $('foot-date');
    if (foot) foot.textContent = '데이터 기준 ' + txt(state.base.updatedAt || today());

    if (brands().length) {
      var b0 = brands()[0];
      state.brandId = b0.id;
      var ps = productsOf(b0.id);
      state.productId = ps.length ? ps[0].id : null;
      var gs = guidelinesOf(state.productId);
      state.handle = gs.length ? normalizeHandle(gs[0].influencer && gs[0].influencer.handle) : null;
    }
    renderSelectors();
    renderSheet();
    renderSaved();
    switchView('viewer');
    return true;
  }

  function fetchData() {
    var fail = function () {
      var note = $('data-note');
      if (note) note.textContent = '데이터를 불러오지 못했어요 — 새로고침해 주세요';
      var hint = $('selector-hint');
      if (hint) hint.textContent = 'data/guidelines.json 을 읽지 못했습니다. 잠시 뒤 새로고침해 주세요.';
    };
    try {
      fetch('./data/guidelines.json', { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(boot)
        .catch(fail);
    } catch (e) { fail(); }
  }

  var GS = {
    PRESETS: PRESETS,
    state: state,
    init: function (dataset) { initDom(); return boot(dataset); },
    boot: boot,
    buildPrompt: buildPrompt,
    applyJsonInput: applyJsonInput,
    mergedJson: function () { return mergedJson(); },
    selectBrand: selectBrand,
    selectProduct: selectProduct,
    selectHandle: selectHandle,
    switchView: switchView,
    currentGuideline: currentGuideline,
    guidelineText: function () { var g = currentGuideline(); return g ? guidelineText(g) : ''; },
    sheetRows: function () { var g = currentGuideline(); return g ? sheetRows(g) : []; },
    sheetTsv: function () { return sheetTsv(currentGuideline()); },
    sheetCsv: function () { return sheetCsv(currentGuideline()); },
    sheetFileName: function () { var g = currentGuideline(); return g ? sheetFileName(g) : ''; },
    downloadSheet: downloadSheet,
    onGeneratePrompt: onGeneratePrompt
  };
  window.GS = GS;

  if (!window.__GS_MANUAL__) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initDom(); fetchData(); });
    else { initDom(); fetchData(); }
  }
})();
