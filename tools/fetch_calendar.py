#!/usr/bin/env python3
"""구글 캘린더(everythingtokitty@gmail.com)의 일정을 받아 work/calendar-events.json 으로 저장한다.

`gog calendar events` 결과를 정규화해 사이트가 그대로 그릴 수 있는 형태로 만든다.
  · 종일 일정은 start/end(끝은 배타적) 그대로 두고 allDay=true
  · 제목 앞의 [정산완료] 같은 꼬리표를 tag 로 떼고, 꼬리표로 카테고리를 정한다
  · 카테고리 정의(라벨·이모지)는 CATEGORIES 에 있다

사용법:
  python3 site/morning-brief/tools/fetch_calendar.py
  python3 site/morning-brief/tools/fetch_calendar.py --from 2026-11-01 --to 2027-02-01
  python3 site/morning-brief/tools/fetch_calendar.py --gog-input work/cal-raw.json   # 이미 받아 둔 응답으로 만들기
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
DEFAULT_OUT = os.path.join(ROOT, "work", "calendar-events.json")
CALENDAR_ID = "everythingtokitty@gmail.com"
TZ = "+09:00"

# 카테고리 — 순서가 화면 색·범례 순서다.
CATEGORIES = [
    {"key": "deadline", "label": "협업 마감", "emoji": "⏰"},
    {"key": "settlement", "label": "정산·입금", "emoji": "💰"},
    {"key": "upload", "label": "업로드", "emoji": "📤"},
    {"key": "collab", "label": "협업·공구", "emoji": "🎀"},
    {"key": "move", "label": "이동·방문", "emoji": "🚄"},
    {"key": "work", "label": "알바·업무", "emoji": "💼"},
    {"key": "payment", "label": "결제일", "emoji": "💳"},
    {"key": "personal", "label": "개인", "emoji": "🎨"},
    {"key": "etc", "label": "기타", "emoji": "•"},
]
CATEGORY_KEYS = [c["key"] for c in CATEGORIES]

# 꼬리표/제목 낱말 → 카테고리 (위에서부터 먼저 맞는 것)
RULES = [
    ("payment", ("결제일", "카드값", "💳")),
    ("settlement", ("정산", "입금", "수익확정", "지급", "확정")),
    ("deadline", ("마감", "초안", "기획안", "전달", "제출")),
    ("upload", ("업로드", "게시")),
    ("collab", ("공구", "출고", "제품", "협업", "릴스", "피드")),
    ("move", ("이동", "KTX", "방문", "촬영", "팝업")),
    ("work", ("알바", "근무", "출근")),
    ("personal", ("클래스", "원데이", "🎨", "병원", "약속")),
]

TAG_RE = re.compile(r"^\s*[\[［]\s*([^\]]{1,20})\s*[\]］]\s*")
EMOJI_RE = re.compile(r"^[\U0001F300-\U0001FAFF\u2600-\u27BF]+\s*")


def classify(text):
    hay = text or ""
    for key, words in RULES:
        for word in words:
            if word in hay:
                return key
    return "etc"


def clean_title(summary):
    """'[정산완료] 메디큐브 …' → tag='정산완료', title='메디큐브 …'."""
    summary = (summary or "").strip()
    tag = ""
    m = TAG_RE.match(summary)
    if m:
        tag = m.group(1).strip()
        summary = summary[m.end():].strip()
    else:
        e = EMOJI_RE.match(summary)
        if e:
            tag = e.group(0).strip()
            summary = summary[e.end():].strip()
    return tag, summary


def local_date(value):
    """'2026-11-06T20:40:00+09:00' → '2026-11-06' (오프셋이 붙은 시각은 그 날짜)."""
    if not value:
        return ""
    return value[:10]


def local_hhmm(value):
    if not value or "T" not in value:
        return ""
    return value[11:16]


def normalize(event):
    start, end = event.get("start") or {}, event.get("end") or {}
    all_day = bool(start.get("date"))
    start_date = start.get("date") or local_date(start.get("dateTime"))
    end_date = end.get("date") or local_date(end.get("dateTime"))
    if not start_date:
        return None
    if not end_date or end_date < start_date:
        end_date = start_date
    start_time = "" if all_day else local_hhmm(start.get("dateTime"))
    end_time = "" if all_day else local_hhmm(end.get("dateTime"))
    summary = event.get("summary") or "(제목 없음)"
    tag, title = clean_title(summary)
    category = classify(tag + " " + title + " " + summary)
    if all_day:
        time_label = "종일"
    elif start_time and end_time:
        time_label = start_time + "~" + end_time
    else:
        time_label = start_time or "시간 미정"
    return {
        "id": event.get("id") or "",
        "title": title or summary,
        "rawTitle": summary,
        "tag": tag,
        "category": category,
        "allDay": all_day,
        "start": start_date,
        "end": end_date,
        "startTime": start_time,
        "endTime": end_time,
        "timeLabel": time_label,
        "location": (event.get("location") or "").strip(),
        "description": (event.get("description") or "").strip(),
        "htmlLink": event.get("htmlLink") or "",
        "status": event.get("status") or "confirmed",
    }


def envelope_events(payload):
    """gog JSON 봉투에서 events 배열을 꺼낸다(큰 목록은 saved_to 파일에 있다)."""
    data = payload.get("data") or {}
    events = data.get("events")
    if isinstance(events, list):
        return events
    saved_to = data.get("saved_to")
    if saved_to:
        path = saved_to if os.path.isabs(saved_to) else os.path.join(ROOT, saved_to)
        if os.path.isfile(path):
            text = open(path, encoding="utf-8").read()
            inner = json.loads(text[text.index("{"):text.rindex("}") + 1])
            evs = (inner.get("data") or {}).get("events")
            if isinstance(evs, list):
                return evs
    return []


def run_gog(cal_id, start, end):
    cmd = [
        "gog", "--readonly", "calendar", "events", cal_id,
        "--from", start + "T00:00:00" + TZ,
        "--to", end + "T00:00:00" + TZ,
        "--all-pages", "--max", "2500",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180, cwd=ROOT)
    text = proc.stdout or ""
    if "{" not in text:
        sys.exit("gog 응답을 읽지 못했습니다: " + (proc.stderr or text)[:400])
    return json.loads(text[text.index("{"):text.rindex("}") + 1])


def main():
    today = dt.date.today()
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="start", default="2026-11-01")
    ap.add_argument("--to", dest="end", default="2027-02-01",
                    help="끝 날짜(이 날은 포함하지 않는다)")
    ap.add_argument("--calendar", default=CALENDAR_ID)
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--gog-input", help="이미 저장한 gog 응답 JSON 경로")
    args = ap.parse_args()

    if args.gog_input:
        path = args.gog_input if os.path.isabs(args.gog_input) else os.path.join(ROOT, args.gog_input)
        text = open(path, encoding="utf-8").read()
        payload = json.loads(text[text.index("{"):text.rindex("}") + 1])
    else:
        payload = run_gog(args.calendar, args.start, args.end)

    raw = envelope_events(payload)
    events, seen = [], set()
    for item in raw:
        ev = normalize(item)
        if not ev:
            continue
        if ev["start"] < args.start or ev["start"] >= args.end:
            continue
        if ev["id"] and ev["id"] in seen:
            continue
        seen.add(ev["id"])
        events.append(ev)
    events.sort(key=lambda e: (e["start"], e["startTime"] or "00:00", e["title"]))

    out = {
        "asOf": dt.datetime.now().strftime("%Y-%m-%dT%H:%M:%S") + TZ,
        "source": "Google Calendar · " + args.calendar,
        "calendarId": args.calendar,
        "range": {"from": args.start, "to": args.end},
        "categories": CATEGORIES,
        "counts": {
            "events": len(events),
            "byCategory": {key: sum(1 for e in events if e["category"] == key) for key in CATEGORY_KEYS},
        },
        "events": events,
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
        fh.write("\n")

    print(f"일정 {len(events)}건 저장: {os.path.relpath(args.out, ROOT)} "
          f"({args.start} ~ {args.end} 직전)")
    for cat in CATEGORIES:
        n = out["counts"]["byCategory"][cat["key"]]
        if n:
            print(f"  {cat['emoji']} {cat['label']}: {n}건")
    # 종일 일정의 end 는 배타적이지만, gog가 하루짜리 종일 일정을 start==end로 주기도 한다(app.js calEndDay와 같은 규칙).
    def covers_today(ev):
        start = ev["start"]
        end = ev["end"]
        last = start if (not end or end <= start) else (
            dt.date.fromisoformat(end) - dt.timedelta(days=1)).isoformat()
        return start <= today.isoformat() <= last

    print("오늘(" + today.isoformat() + ") 일정: " +
          (", ".join(e["title"] for e in events if covers_today(e))
           or "없음"))


if __name__ == "__main__":
    main()
