#!/usr/bin/env python3
"""모닝 트렌드 브리핑 마크다운(work/trend-brief-YYYY-MM-DD.md)을
사이트용 JSON(data/briefs.json)과 로컬 미리보기용 data/briefs.js로 변환한다.

원문의 사실·수치·URL을 그대로 옮기는 것이 목적이므로, 문장을 새로 쓰지 않고
블록 구조만 해석한다.

사용법:
  python3 site/morning-brief/tools/build_briefs.py                 # 기본 경로
  python3 site/morning-brief/tools/build_briefs.py --src-dir work --out-dir site/morning-brief/data
"""
import argparse
import glob
import json
import os
import re
import sys

CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩"
CATEGORY_BY_SECTION = {1: ("trend", "국내 화제"), 2: ("marketing", "마케터 뉴스"), 3: ("ai", "AI 정보")}

CONTENT_KEYS = {
    "확인된 내용", "확인된 수치·내용", "확인된 수치", "확인된 집계",
    "확인된 수치·사양", "확인된 사양", "확인된 내용·수치", "핵심", "미확인",
}
KNOWN_KEYS = CONTENT_KEYS | {
    "출처", "URL", "확인된 게시", "확인된 시각", "왜 터졌나",
    "숏폼/SNS 응용", "숏폼 응용", "인사이트", "실무 활용", "같은 날짜 클리핑",
    "비고", "참고",
}
INSIGHT_KEYS = ["숏폼/SNS 응용", "숏폼 응용", "인사이트", "실무 활용"]

# 도메인 → 출처 표기 (모르는 도메인은 호스트명을 그대로 쓴다)
DOMAIN_LABELS = {
    "yna.co.kr": "연합뉴스", "hankyung.com": "한국경제", "etnews.com": "전자신문",
    "zdnet.co.kr": "ZDNet코리아", "news1.kr": "뉴스1", "fnnews.com": "파이낸셜뉴스",
    "madtimes.co.kr": "매드타임스", "i-boss.co.kr": "아이보스", "aitimes.com": "AI타임스",
    "edaily.co.kr": "이데일리", "chosun.com": "조선닷컴", "mk.co.kr": "매일경제",
    "osen.co.kr": "OSEN", "dima.tools": "디마툴즈", "trafficscent.com": "TrafficScent",
    "shortsmith.kr": "쇼츠스미스", "igeotteum.com": "이거뜸", "rallyt.kr": "랠릿 스탯",
    "namu.wiki": "나무위키", "x.com": "X", "newsis.com": "뉴시스", "ytn.co.kr": "YTN",
    "acrc.go.kr": "국민권익위원회", "kakaocorp.com": "카카오", "seoul.co.kr": "서울신문",
    "segye.com": "세계일보", "kstyleseoul.co.kr": "K-STYLE SEOUL",
    "tamagotchi-official.com": "다마고치 공식", "theviewers.co.kr": "뷰어스",
    "fntoday.co.kr": "파이낸스투데이", "mhns.co.kr": "더쎈뉴스",
    "stardailynews.co.kr": "스타데일리뉴스", "support.google.com": "Google 고객센터",
    "searchengineland.com": "Search Engine Land", "dpg.danawa.com": "다나와 DPG",
    "claude.com": "앤트로픽", "support.claude.com": "앤트로픽 지원센터",
    "thedefiant.io": "The Defiant", "alphasignal.ai": "AlphaSignal",
    "youtube.com": "YouTube", "topstarnews.net": "톱스타뉴스", "inven.co.kr": "인벤",
    "marvel.com": "Marvel.com", "banronbodo.com": "반론보도닷컴", "newspim.com": "뉴스핌",
    "businessinsider.com": "Business Insider", "techcrunch.com": "TechCrunch",
    "blog.google": "Google 블로그", "theverge.com": "The Verge", "euronews.com": "Euronews",
    "watch.impress.co.jp": "Impress Watch", "prtimes.jp": "PR TIMES",
    "newsroom.tiktok.com": "TikTok 뉴스룸", "xportsnews.com": "엑스포츠뉴스",
    "popply.co.kr": "팝플리", "ifai.io": "IFAI", "k-ainews.com": "한국인공지능신문",
    "tokenpost.kr": "토큰포스트", "aitimes.kr": "인공지능신문", "oossa.com": "Oossa",
    "marktechpost.com": "MarkTechPost", "developers.openai.com": "OpenAI 개발자 문서",
    "engadget.com": "Engadget", "digitalfocus.news": "디지털포커스", "ithome.com": "IT之家",
    "zerowiz.com": "제로위즈", "investor.nvidia.com": "엔비디아 IR",
    "star.ytn.co.kr": "YTN star", "cineplay.co.kr": "씨네플레이", "kppost.com": "케이팝포스트",
    "dailysecu.com": "데일리시큐", "isplus.com": "일간스포츠", "mydaily.co.kr": "마이데일리",
    "businessplus.kr": "비즈니스플러스", "digitalchosun.dizzo.com": "디지털조선일보",
    "slist.kr": "슬리스트", "partnerlounge.kakaostyle.com": "카카오스타일 파트너라운지",
    "marketingtimes.co.kr": "마케팅타임즈", "vigtiger.com": "vigtiger",
    "blog.nasmedia.co.kr": "나스미디어", "ainewswave.com": "AI 뉴스웨이브",
    "it.chosun.com": "IT조선", "asiae.co.kr": "아시아경제", "cosmorning.com": "코스모닝",
    "shinsegaegroupnewsroom.com": "신세계그룹 뉴스룸", "theguardian.com": "The Guardian",
    "bbc.com": "BBC News 코리아", "leanprover-community.github.io": "Lean 커뮤니티",
    "math.mit.edu": "MIT", "theverge.com": "The Verge", "ft.com": "FT",
    "diarypoint.com": "다이어리포인트", "betanews.net": "베타뉴스", "cnet.co.kr": "씨넷코리아",
    "cjonstyle.com": "CJ온스타일", "cjnews.cj.net": "CJ 뉴스룸", "cjonstyle.co.kr": "CJ온스타일",
}

URL_RE = re.compile(r"https?://[^\s,]+")
TRAIL = ".,;:)]}'\","  # URL 끝에 붙은 문장부호 제거용

# 🎀 키티·콜라보 탭 — work/character-collabs-YYYY-MM-DD.json 의 산리오(헬로키티 중심) 항목을 옮긴다.
CHARACTERS_URL = "https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/characters/"
KITTY_CHARACTER_ID = "sanrio"
REGION_LABELS = {"KR": "🇰🇷 국내", "JP": "🇯🇵 일본 한정"}
PERIOD_LABELS = {
    "promotion": "행사 기간", "start": "시작", "end": "종료",
    "phase1": "1차 출시", "camp_mug": "캠프컵 출시", "phase2": "2차 출시",
    "popup_gangnam": "강남 팝업", "popup_busan": "부산 팝업",
    "collab_start": "협업 시작", "release": "출시", "store": "매장 판매",
    "note": "비고",
}


def host_label(url: str) -> str:
    host = re.sub(r"^https?://", "", url).split("/")[0].lower()
    host = host[3:] if host.startswith("www.") else host
    for domain, label in DOMAIN_LABELS.items():
        if host == domain or host.endswith("." + domain):
            return label
    return host


def take_urls(text: str):
    """텍스트에서 URL을 뽑아 (남은 텍스트, [url...])로 돌려준다."""
    urls = [u.rstrip(TRAIL) for u in URL_RE.findall(text)]
    cleaned = URL_RE.sub("", text)
    cleaned = re.sub(r"\(\s*\)", "", cleaned)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned)
    cleaned = re.sub(r"[ \t]+,", ",", cleaned)   # URL을 걷어낸 자리의 " ," 정리
    return cleaned.strip(), urls


def sources_of(urls):
    out, seen = [], set()
    for u in urls:
        if u in seen:
            continue
        seen.add(u)
        out.append({"label": host_label(u), "url": u})
    return out


def tidy(value: str) -> str:
    value = value.strip()
    value = re.sub(r"[ \t]+\n", "\n", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


def split_sections(lines):
    """[{no, title, lines}] — '## 1.' 형태의 섹션으로 나눈다."""
    sections, cur = [], None
    for line in lines:
        m = re.match(r"^##\s+(\d)\.\s*(.*)$", line)
        if m:
            cur = {"no": int(m.group(1)), "title": m.group(2).strip(), "lines": []}
            sections.append(cur)
        elif cur is not None:
            cur["lines"].append(line)
    return sections


def split_blocks(section_lines):
    """섹션을 '### ' 블록들로 나눈다. '>' 인용 줄은 블록 밖 단신으로 분리한다."""
    pre, blocks, quotes, cur = [], [], [], None
    for line in section_lines:
        if line.startswith("### "):
            if cur:
                blocks.append(cur)
            cur = {"heading": line[4:].strip(), "lines": []}
        elif line.lstrip().startswith(">"):
            quotes.append(line)
        elif cur is not None:
            cur["lines"].append(line)
        else:
            pre.append(line)
    if cur:
        blocks.append(cur)
    return pre, blocks, quotes


def parse_fields(block_lines):
    """아이템 블록의 '- 키: 값' 필드와 들여쓴 하위 불릿을 순서대로 모은다."""
    fields, order, cur = {}, [], None
    for raw in block_lines:
        line = raw.rstrip()
        if not line.strip() or line.strip() in {"---", "***", "___"}:
            continue
        m = re.match(r"^-\s*([^:：]{1,25})[:：]\s*(.*)$", line)
        if m and m.group(1).strip() in KNOWN_KEYS:
            cur = m.group(1).strip()
            if cur not in fields:
                fields[cur] = []
                order.append(cur)
            if m.group(2).strip():
                fields[cur].append(m.group(2).strip())
            continue
        if cur is None:
            continue
        sub = re.match(r"^\s+-\s*(.*)$", line)
        if sub:
            fields[cur].append(sub.group(1).strip())
        elif line.startswith("  "):            # 들여쓴 이어지는 줄
            fields[cur].append(line.strip())
        else:                                   # 필드 사이의 예외적 최상위 줄
            fields[cur].append(line.strip())
    return {k: tidy("\n".join(v)) for k, v in fields.items()}, order


def parse_item(block, category, label, date, no):
    heading = block["heading"]
    title = heading
    if title[:1] in CIRCLED:
        title = title[1:].strip()
    title = re.sub(r"^\(짧게\)\s*", "", title)
    fields, order = parse_fields(block["lines"])

    summary_parts = [fields[k] for k in order if k in CONTENT_KEYS and fields.get(k)]
    summary = "\n".join(summary_parts)
    summary = re.sub(r"^미확인[:：]\s*", "미확인 — ", summary, flags=re.M)

    insight = ""
    for key in INSIGHT_KEYS:
        if fields.get(key):
            insight = fields[key]
            break

    note = fields.get("같은 날짜 클리핑") or fields.get("비고") or fields.get("참고") or ""
    urls = [u.rstrip(TRAIL) for u in URL_RE.findall(fields.get("URL", ""))]

    return {
        "id": f"{date}-{category}-{no}",
        "no": no,
        "category": category,
        "categoryLabel": label,
        "title": title,
        "checked": fields.get("확인된 게시") or fields.get("확인된 시각") or "",
        "summary": summary,
        "whyHot": fields.get("왜 터졌나", ""),
        "insight": insight,
        "note": note,
        "sourceText": tidy(fields.get("출처", "")),
        "sources": sources_of(urls),
    }


def parse_extras(block, block_index):
    """'(짧게)·(참고)' 묶음의 최상위 불릿을 각각 하나의 단신으로 만든다."""
    entries, cur = [], None
    for raw in block["lines"]:
        line = raw.rstrip()
        if not line.strip() or line.startswith(">") or line.strip() in {"---", "***", "___"}:
            continue
        if re.match(r"^-\s+", line):
            if cur:
                entries.append(cur)
            cur = [line]
        elif cur is not None:
            cur.append(line)
    if cur:
        entries.append(cur)

    heading = re.sub(r"^\((짧게|참고)\)\s*", "", block["heading"]).strip()
    heading = re.sub(r"\s*—.*$", "", heading).strip()
    out = []
    for idx, chunk in enumerate(entries):
        text = "\n".join(part.strip() for part in chunk)
        text = re.sub(r"^-\s+", "", text)
        text = re.sub(r"^\s+-\s*", "- ", text, flags=re.M)
        title, body = "", text
        m = re.match(r"^\*\*(.+?)\*\*\s*(?:[:：]\s*)?(.*)$", text, re.S)
        if m:
            title = m.group(1).strip()
            body = re.sub(r"^[—–-]\s*", "", m.group(2).strip())
        body, urls = take_urls(body)
        out.append({
            "id": f"{block_index}-{idx}",
            "title": title,
            "body": tidy(body),
            "sources": sources_of(urls),
        })
    return heading, out


def parse_blockquote_extras(lines):
    out = []
    for line in lines:
        if line.startswith(">"):
            text = line.lstrip("> ").strip()
            title = ""
            m = re.match(r"^(참고|비고|주의)(\([^)]*\))?\s*[:：]\s*(.*)$", text)
            if m:
                title = (m.group(1) + (m.group(2) or "")).strip()
                text = m.group(3)
            body, urls = take_urls(text)
            out.append({"id": "q%d" % len(out), "title": title, "body": tidy(body),
                        "sources": sources_of(urls)})
    return out


def parse_list(lines, ordered=True):
    items, cur = [], None
    for raw in lines:
        line = raw.rstrip()
        if not line.strip():
            continue
        m = re.match(r"^(\d+)\.\s+(.*)$", line) if ordered else re.match(r"^-\s+(.*)$", line)
        if m:
            if cur:
                items.append(cur)
            cur = [m.group(2) if ordered else m.group(1)]
        elif cur is not None:
            cur.append(line.strip())
    if cur:
        items.append(cur)
    return [tidy("\n".join(chunk)) for chunk in items]


def parse_file(path):
    text = open(path, encoding="utf-8").read()
    lines = text.split("\n")
    head = lines[0]
    m = re.search(r"(\d{4})\.(\d{2})\.(\d{2})\((\S)\)", head)
    date = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    weekday = m.group(4)

    meta, headline = [], ""
    for i, line in enumerate(lines):
        if line.startswith("**오늘의 한 줄:**"):
            chunk = [line]
            for nxt in lines[i + 1:]:
                if not nxt.strip() or nxt.startswith("---") or nxt.startswith("##"):
                    break
                chunk.append(nxt)
            headline = re.sub(r"^\*\*오늘의 한 줄:\*\*\s*", "", "\n".join(chunk)).strip()
            break
        mm = re.match(r"^-\s*([^:：]{1,60})[:：]\s*(.*)$", line)
        if mm:
            label, extra = mm.group(1).strip(), ""
            pm = re.match(r"^([^(]+?)\s*\((.*)\)$", label)
            if pm:
                label, extra = pm.group(1).strip(), pm.group(2).strip()
            meta.append({"label": label, "extra": extra, "value": tidy(mm.group(2))})

    sections = split_sections(lines)
    items, extras, ideas, caveats = [], [], [], []
    for section in sections:
        if section["no"] in CATEGORY_BY_SECTION:
            category, label = CATEGORY_BY_SECTION[section["no"]]
            pre, blocks, quotes = split_blocks(section["lines"])
            no = 0
            for block in blocks:
                if block["heading"][:1] in CIRCLED:
                    no += 1
                    items.append(parse_item(block, category, label, date, no))
                else:
                    heading, entries = parse_extras(block, f"{date}-{category}")
                    for entry in entries:
                        entry["group"] = heading
                    extras.extend(entries)
            for entry in parse_blockquote_extras(quotes):
                entry["group"] = "참고"
                extras.append(entry)
        elif section["no"] == 4:
            ideas = parse_list(section["lines"], ordered=True)
        elif section["no"] == 5:
            caveats = parse_list(section["lines"], ordered=False)

    for idx, entry in enumerate(extras):
        entry["id"] = f"{date}-extra-{idx + 1}"

    return {
        "date": date,
        "weekday": weekday,
        "headline": headline,
        "meta": meta,
        "items": items,
        "extras": extras,
        "ideas": ideas,
        "caveats": caveats,
    }


def pretty_dt(value):
    """'2026-11-12T10:00:00+09:00' → '2026-11-12 10:00'."""
    text = str(value)
    if "T" in text:
        text = text.replace("T", " ")[:16]
    return text.replace("+09:00", "").strip()


def kitty_schedule(period):
    """period 딕셔너리를 카드에 그대로 읽을 수 있는 짧은 줄 목록으로 바꾼다(최대 4줄)."""
    if not isinstance(period, dict):
        return []
    lines, used = [], set()
    start, end = period.get("start"), period.get("end")
    if start and end:
        lines.append(f"{pretty_dt(start)} ~ {pretty_dt(end)}")
        used.update({"start", "end"})
    for key, value in period.items():
        if key in used or key == "note" or value in (None, ""):
            continue
        label = PERIOD_LABELS.get(key, key)
        text = pretty_dt(value)
        lines.append(f"{label} {text}" if text.lower() != "none" else label)
    return lines[:4]


def kitty_price(prices):
    """가격 목록을 '최저~최고원 · n개 품목' 형태의 한 줄과 비고로 요약한다.

    일본 한정 항목은 원화로 환산하지 않고 엔화(税込) 그대로 '¥880' 형태로 보여준다.
    """
    prices = prices or []
    if not prices:
        return "미확인", ""
    values = [p.get("krw") for p in prices if isinstance(p.get("krw"), int)]
    jpys = [p.get("jpy") for p in prices if isinstance(p.get("jpy"), int)]
    notes = []
    for p in prices:
        note = (p.get("note") or "").strip()
        if note and note not in notes:
            notes.append(note)
    price_note = " / ".join(notes)

    if not values:
        if jpys:
            low, high = min(jpys), max(jpys)
            line = f"¥{high:,}" if low == high else f"¥{low:,}~{high:,}"
            if len(prices) > 1:
                line += f" · {len(prices)}개 품목"
            if len(jpys) < len(prices):
                line += " · 일부 미확인"
            return line, price_note
        return "미확인", price_note
    if max(values) == 0:
        return "입장 무료", price_note
    paid = [v for v in values if v > 0]
    low, high = min(paid), max(paid)
    line = f"{high:,}원" if low == high else f"{low:,}~{high:,}원"
    if len(prices) > 1:
        line += f" · {len(prices)}개 품목"
    if len(values) < len(prices):
        line += " · 일부 미확인"
    return line, price_note


def kitty_item(item):
    schedule = kitty_schedule(item.get("period"))
    price_line, price_note = kitty_price(item.get("prices"))
    offline = item.get("offline") or {}
    visit = None
    if offline.get("visitable"):
        fields = {k: offline.get(k) for k in ("venue", "address", "period", "hours")}
        fields = {k: v for k, v in fields.items()
                  if v and v != "지점별 상이" and not (k == "hours" and str(v).startswith("미확인"))}
        if fields:
            visit = fields
    carousel = item.get("carousel") or {}
    return {
        "id": item.get("id", ""),
        "title": item.get("collab_name", ""),
        "brand": item.get("brand", ""),
        "status": item.get("status", ""),
        "region": item.get("region", "KR"),
        "regionLabel": REGION_LABELS.get(item.get("region", "KR"), ""),
        "schedule": schedule,
        "priceLine": price_line,
        "priceNote": price_note,
        "headline": carousel.get("cover_headline", ""),
        "points": [p for p in (carousel.get("body_points") or []) if p],
        "visit": visit,
        "links": sources_of(item.get("official_urls") or []),
    }


def load_kitty_collabs(src_dir):
    """work/character-collabs-*.json 중 최신 파일의 산리오(헬로키티) 항목을 카드 데이터로 만든다."""
    paths = sorted(glob.glob(os.path.join(src_dir, "character-collabs-*.json")))
    for path in reversed(paths):
        try:
            payload = json.load(open(path, encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as err:
            print(f"경고: 콜라보 원본을 읽지 못했습니다 {path} ({err})", file=sys.stderr)
            continue
        sanrio = next((c for c in payload.get("characters", [])
                       if c.get("id") == KITTY_CHARACTER_ID), None)
        if not sanrio or not sanrio.get("items"):
            continue
        meta = payload.get("meta", {})
        items = [kitty_item(it) for it in sanrio["items"]]
        # 종료된 건은 목록 맨 뒤로(그 외 순서는 원본 유지)
        items.sort(key=lambda it: 1 if it["status"].strip().startswith("종료") else 0)
        return {
            "asOf": meta.get("as_of", ""),
            "title": "산리오(헬로키티) 국내·일본 콜라보 최신 소식",
            "characterName": sanrio.get("name_ko", "산리오"),
            "sourceFile": os.path.relpath(path, src_dir),
            "siteUrl": CHARACTERS_URL,
            "siteTitle": "🎀 8대 캐릭터 콜라보 전체 사이트 보기 →",
            "items": items,
        }
    return None


# ✅ 오늘의 핵심 업무 TOP 5 — work/morning-todos-YYYY-MM-DD.json (또는 morning-todos-latest.json)
# 항목이 없는 날에도 기존 빌드는 그대로 동작해야 하므로, 읽지 못하면 todos 키를 넣지 않는다.
TODOS_DATE_RE = re.compile(r"morning-todos-(\d{4}-\d{2}-\d{2})\.json$")
TODOS_TONE_BY_BADGE = {
    "긴급": "urgent", "긴급·연체": "urgent", "연체": "urgent",
    "오늘 마감": "due", "마감": "due",
    "협업 회신": "reply", "회신": "reply",
    "주말 촬영": "content", "콘텐츠": "content", "촬영": "content",
    "스토어": "store", "출고": "store",
}
TODOS_TONES = {"urgent", "due", "reply", "content", "store", "etc"}
TODOS_MAX = 5


def todos_tone(item):
    tone = str(item.get("tone") or "").strip()
    if tone in TODOS_TONES:
        return tone
    return TODOS_TONE_BY_BADGE.get(str(item.get("badge") or "").strip(), "etc")


def pick_todos_path(src_dir, latest_date):
    """오늘 날짜 파일 → morning-todos-latest.json → 오늘 이전 날짜 중 최신 파일 순으로 고른다."""
    exact = os.path.join(src_dir, f"morning-todos-{latest_date}.json")
    if os.path.isfile(exact):
        return exact
    alias = os.path.join(src_dir, "morning-todos-latest.json")
    if os.path.isfile(alias):
        return alias
    dated = []
    for path in glob.glob(os.path.join(src_dir, "morning-todos-*.json")):
        m = TODOS_DATE_RE.search(path)
        if m and m.group(1) <= latest_date:
            dated.append((m.group(1), path))
    if not dated:
        return None
    return sorted(dated)[-1][1]


def load_todos(src_dir, latest_date):
    """오늘의 핵심 업무(최대 5건)를 사이트 데이터로 만든다. 없거나 형식이 깨지면 None."""
    path = pick_todos_path(src_dir, latest_date)
    if not path:
        return None
    try:
        payload = json.load(open(path, encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as err:
        print(f"경고: 오늘 업무 원본을 읽지 못했습니다 {path} ({err})", file=sys.stderr)
        return None
    if not isinstance(payload, dict):
        print(f"경고: 오늘 업무 원본 형식이 올바르지 않습니다 {path}", file=sys.stderr)
        return None

    m = TODOS_DATE_RE.search(path)
    date = str(payload.get("date") or (m.group(1) if m else "")).strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", date):
        date = latest_date

    raw_items = payload.get("items") or []
    items, seen = [], set()
    for raw in raw_items:
        if not isinstance(raw, dict):
            continue
        title = tidy(str(raw.get("title") or ""))
        if not title:
            continue
        item_id = str(raw.get("id") or f"t{len(items) + 1}").strip()
        if item_id in seen:
            item_id = f"{item_id}-{len(items) + 1}"
        seen.add(item_id)
        badge = str(raw.get("badge") or "할 일").strip()
        items.append({
            "id": item_id,
            "badge": badge,
            "tone": todos_tone(raw),
            "title": title,
            "detail": tidy(str(raw.get("detail") or "")),
        })
        if len(items) >= TODOS_MAX:
            break
    if not items:
        print(f"경고: 오늘 업무 항목이 비어 있습니다 {path}", file=sys.stderr)
        return None

    return {
        "date": date,
        "weekday": str(payload.get("weekday") or "").strip(),
        "generatedAt": str(payload.get("generatedAt") or "").strip(),
        "note": tidy(str(payload.get("note") or "")),
        "sourceFile": os.path.relpath(path, src_dir),
        "items": items,
    }


# 💰 월별 수입·정산 — work/income-ledger.json (없으면 탭 없이 그대로 빌드)
INCOME_STATUSES = ["paid", "confirmed", "scheduled", "overdue"]
INCOME_STATUS_LABELS = {
    "paid": "입금 완료", "confirmed": "확정·지급중",
    "scheduled": "예정·대기", "overdue": "미수·지연",
}
# 월급(salary)과 월급 외 수익(side)은 따로 집계한다.
INCOME_CATEGORIES = ["salary", "side"]
INCOME_CATEGORY_LABELS = {"salary": "월급", "side": "월급 외"}
INCOME_FILENAME = "income-ledger.json"
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def income_item(raw, month):
    """원본 항목 하나를 사이트가 그대로 그릴 수 있는 형태로 다듬는다."""
    item_id = str(raw.get("id") or "").strip()
    source = tidy(str(raw.get("source") or ""))
    if not item_id or not source:
        raise ValueError(f"항목에 id/source가 없습니다 ({month})")
    status = str(raw.get("status") or "scheduled").strip()
    if status not in INCOME_STATUSES:
        raise ValueError(f"{item_id}: 알 수 없는 상태 {status!r}")
    category = str(raw.get("category") or "").strip()
    if category not in INCOME_CATEGORIES:
        raise ValueError(f"{item_id}: category가 salary/side가 아닙니다 {category!r}")
    # amount가 null이면 금액 미정(사진에서 가려진 건) — 0으로 두고 합계에서 빠지며 화면에는 '금액 미정'으로 보인다.
    amount = raw.get("amount")
    amount_pending = amount is None
    if amount_pending:
        amount = 0
    elif not isinstance(amount, int) or amount < 0:
        raise ValueError(f"{item_id}: 금액이 0 이상의 정수(또는 null)가 아닙니다 {amount!r}")
    gross = raw.get("gross")
    if gross is not None and (not isinstance(gross, int) or gross < 0):
        raise ValueError(f"{item_id}: 세전 금액이 올바르지 않습니다 {gross!r}")
    date = raw.get("date")
    if date in ("", None):
        date = None
    if date is not None:
        date = str(date).strip()
        if not DATE_RE.match(date):
            raise ValueError(f"{item_id}: 날짜 형식 오류 {date!r}")
        if not date.startswith(month + "-"):
            raise ValueError(f"{item_id}: 날짜({date})가 {month} 밖입니다")
    return {
        "id": item_id,
        "source": source,
        "detail": tidy(str(raw.get("detail") or "")),
        "category": category,
        "categoryLabel": INCOME_CATEGORY_LABELS[category],
        "amount": amount,
        "gross": gross,
        "amountTbd": bool(raw.get("amountTbd")) or amount_pending,
        "status": status,
        "statusLabel": INCOME_STATUS_LABELS[status],
        "date": date,
        "dateNote": tidy(str(raw.get("dateNote") or "")),
        "note": tidy(str(raw.get("note") or "")),
    }


def income_month(raw):
    month = str(raw.get("month") or "").strip()
    if not MONTH_RE.match(month):
        raise ValueError(f"월 형식 오류 {month!r}")
    items = [income_item(it, month) for it in raw.get("items") or [] if isinstance(it, dict)]
    seen = set()
    for item in items:
        if item["id"] in seen:
            raise ValueError(f"{month}: 중복 id {item['id']}")
        seen.add(item["id"])
    # 입금일 순(날짜 없는 항목은 뒤로) — 화면은 이 순서를 그대로 쓴다
    items.sort(key=lambda it: (it["date"] is None, it["date"] or ""))
    totals = {f"{key}Total": 0 for key in INCOME_STATUSES}
    for key in INCOME_CATEGORIES:
        totals[f"{key}Total"] = 0
        totals[f"{key}Count"] = 0
        totals[f"{key}PaidTotal"] = 0
    for item in items:
        totals[item["status"] + "Total"] += item["amount"]
        totals[item["category"] + "Count"] += 1
        if item["status"] == "paid":
            totals[item["category"] + "PaidTotal"] += item["amount"]
        # 월급/월급 외 합계는 '예상 포함'(미수 제외) 기준 — expectedTotal과 같은 범위로 맞춘다
        if item["status"] != "overdue":
            totals[item["category"] + "Total"] += item["amount"]
    totals["expectedTotal"] = totals["paidTotal"] + totals["confirmedTotal"] + totals["scheduledTotal"]
    totals["count"] = len(items)
    return {
        "month": month,
        "label": str(raw.get("label") or month).strip(),
        "shortLabel": str(raw.get("shortLabel") or month[5:].lstrip("0") + "월").strip(),
        "note": tidy(str(raw.get("note") or "")),
        "totals": totals,
        "items": items,
    }


def load_income(src_dir):
    """월별 수입·정산 장부를 사이트 데이터로 만든다. 파일이 없으면 None(탭 숨김)."""
    path = os.path.join(src_dir, INCOME_FILENAME)
    if not os.path.isfile(path):
        return None
    try:
        payload = json.load(open(path, encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as err:
        print(f"경고: 수입 장부를 읽지 못했습니다 {path} ({err})", file=sys.stderr)
        return None
    try:
        months = [income_month(m) for m in payload.get("months") or [] if isinstance(m, dict)]
    except ValueError as err:
        print(f"경고: 수입 장부 형식 오류 {path} ({err})", file=sys.stderr)
        return None
    if not months:
        print(f"경고: 수입 장부에 월이 없습니다 {path}", file=sys.stderr)
        return None
    months.sort(key=lambda m: m["month"])
    fixed = []
    for raw in payload.get("fixed") or []:
        if not isinstance(raw, dict):
            continue
        status = str(raw.get("status") or "scheduled").strip()
        if status not in INCOME_STATUSES:
            status = "scheduled"
        day = raw.get("day")
        day = int(day) if isinstance(day, int) and 1 <= day <= 31 else None
        amount = raw.get("amount") if isinstance(raw.get("amount"), int) else 0
        category = str(raw.get("category") or "side").strip()
        if category not in INCOME_CATEGORIES:
            category = "side"
        fixed.append({
            "id": str(raw.get("id") or f"fixed-{len(fixed) + 1}").strip(),
            "source": tidy(str(raw.get("source") or "")),
            "category": category,
            "categoryLabel": INCOME_CATEGORY_LABELS[category],
            "amount": max(0, amount),
            "day": day,
            "status": status,
            "statusLabel": INCOME_STATUS_LABELS[status],
            "note": tidy(str(raw.get("note") or "")),
        })
    return {
        "asOf": str(payload.get("asOf") or "").strip(),
        "source": str(payload.get("source") or "").strip(),
        "note": tidy(str(payload.get("note") or "")),
        "statusLabels": INCOME_STATUS_LABELS,
        "categoryLabels": INCOME_CATEGORY_LABELS,
        "months": months,
        "fixed": fixed,
        "counts": {
            "months": len(months),
            "items": sum(m["totals"]["count"] for m in months),
            "salary": sum(m["totals"]["salaryCount"] for m in months),
            "side": sum(m["totals"]["sideCount"] for m in months),
        },
    }


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--src-dir", default=os.path.abspath(os.path.join(here, "..", "..", "..", "work")))
    ap.add_argument("--out-dir", default=os.path.abspath(os.path.join(here, "..", "data")))
    ap.add_argument("--pattern", default="trend-brief-*.md")
    args = ap.parse_args()

    paths = sorted(glob.glob(os.path.join(args.src_dir, args.pattern)))
    if not paths:
        sys.exit(f"원본 마크다운을 찾지 못했습니다: {args.src_dir}/{args.pattern}")

    briefs = [parse_file(p) for p in paths]
    briefs.sort(key=lambda b: b["date"], reverse=True)

    latest = briefs[0]["date"]
    kitty = load_kitty_collabs(args.src_dir)
    payload = {
        "updatedAt": f"{latest} 08:00 KST 기준",
        "latestDate": latest,
        "counts": {
            "days": len(briefs),
            "items": sum(len(b["items"]) for b in briefs),
            "extras": sum(len(b["extras"]) for b in briefs),
            "ideas": sum(len(b["ideas"]) for b in briefs),
            "kitty": len(kitty["items"]) if kitty else 0,
        },
        "briefs": briefs,
    }
    if kitty:
        payload["kittyCollabs"] = kitty
    else:
        print("경고: character-collabs-*.json 에서 산리오 항목을 찾지 못해 키티·콜라보 탭 데이터를 넣지 않았습니다",
              file=sys.stderr)

    todos = load_todos(args.src_dir, latest)
    if todos:
        payload["todos"] = todos
        payload["counts"]["todos"] = len(todos["items"])
    else:
        print("알림: 오늘 업무(morning-todos-*.json)가 없어 업무 패널 없이 빌드합니다")
        payload["counts"]["todos"] = 0

    income = load_income(args.src_dir)
    if income:
        payload["income"] = income
        payload["counts"]["income"] = income["counts"]["items"]
    else:
        print("알림: 수입 장부(income-ledger.json)가 없어 월별 수입 탭 없이 빌드합니다")
        payload["counts"]["income"] = 0

    os.makedirs(args.out_dir, exist_ok=True)
    json_path = os.path.join(args.out_dir, "briefs.json")
    with open(json_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=1)
        fh.write("\n")

    js_path = os.path.join(args.out_dir, "briefs.js")
    with open(js_path, "w", encoding="utf-8") as fh:
        fh.write("/* 자동 생성 파일 — build_briefs.py가 data/briefs.json에서 만든다.\n")
        fh.write("   file:// 로 열 때 fetch가 막히는 경우를 위한 오프라인 사본. 직접 고치지 말 것. */\n")
        fh.write("window.__BRIEFS__ = ")
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")

    for b in briefs:
        print(f"{b['date']}({b['weekday']}) 마케팅={sum(1 for i in b['items'] if i['category']=='marketing')}"
              f" 트렌드={sum(1 for i in b['items'] if i['category']=='trend')}"
              f" AI={sum(1 for i in b['items'] if i['category']=='ai')}"
              f" 단신={len(b['extras'])} 아이디어={len(b['ideas'])} 주의={len(b['caveats'])}")
    print(f"합계: {payload['counts']}")
    if kitty:
        print(f"🎀 키티·콜라보: {len(kitty['items'])}건 ({kitty['sourceFile']}, {kitty['asOf']} 기준)")
    if todos:
        print(f"✅ 오늘 업무: {len(todos['items'])}건 ({todos['sourceFile']}, {todos['date']} 기준)")
    if income:
        for month in income["months"]:
            t = month["totals"]
            print(f"💰 {month['label']}: {t['count']}건 · 예상 포함 {t['expectedTotal']:,}원"
                  f" (💼 월급 {t['salaryTotal']:,} / ✨ 월급 외 {t['sideTotal']:,})"
                  f" [입금 {t['paidTotal']:,} / 확정 {t['confirmedTotal']:,}"
                  f" / 예정 {t['scheduledTotal']:,} / 미수 {t['overdueTotal']:,}]")
        fixed_sum = sum(f['amount'] for f in income['fixed'])
        print(f"💰 월별 수입: {income['counts']['months']}개월 · {income['counts']['items']}건"
              f" (💼 월급 {income['counts']['salary']} · ✨ 월급 외 {income['counts']['side']})"
              f" · 고정 수입 슬롯 {len(income['fixed'])}개(기본 {fixed_sum:,}원)")
    print(f"저장: {json_path}")


if __name__ == "__main__":
    main()
