# 은빈 아카이브 (내 전용 업무 플랫폼)

신은빈 님 한 사람을 위한 정적 업무 플랫폼입니다. 빌드 도구 없이 HTML/CSS/바닐라 JS만 쓰므로
GitHub Pages에 폴더째 올리면 그대로 동작합니다.
2026-11-30에 '모닝 트렌드 브리핑'에서 **은빈 아카이브**로 이름을 바꾸고, 내부 뷰 탭과 외부 대시보드
바로가기를 분리했습니다.

내부 뷰(스티키 탭) 다섯 개:

- **`✅ 오늘 업무`** — 오늘 날짜·오늘 일정·이번 주 일정 수와 `오늘의 핵심 업무 TOP 5` 체크리스트(진행률·직접 추가·`localStorage` 저장).
- **`📅 캘린더`** — 구글 캘린더(`everythingtokitty@gmail.com`) 일정을 월간 달력으로. 날짜를 누르면 그날 일정 상세,
  아래에 `다가오는 일정 · 오늘 · 이번 주 · 협업 마감 · 정산 · 결제일` 필터가 붙은 주요 일정 목록.
- **`☀️ 모닝 브리핑`** — 매일 아침 8시에 만드는 마케터 모닝 트렌드 브리핑 카드(날짜·카테고리·키워드 필터).
- **`📰 단신·아이디어`** — 날짜별 단신과 '오늘 바로 쓸 수 있는 기획 아이디어'를 접이식으로 모아 보기.
- **`💰 월별 수입`** — 입금일 타임라인과 월별 막대, 월급(`💼`)·월급 외(`✨`) 분리 집계.

헤더 아래에는 아카이브 밖으로 나가는 **전용 대시보드 바로가기** 두 개가 따로 있습니다:
`🎛️ 계정 대시보드 ↗`(`/accounts/`) · `🌈 비더레인보우 ↗`(`/berainbow/`).
2026-11-30 이전의 `🎀 키티·콜라보` 탭은 계정 대시보드 바로가기로 대체했고, 콜라보 소식은 `/characters/` 사이트에 그대로 있습니다.

- 대상 기기: iPhone(375~430px) 우선, PC에서는 760~820px 폭의 단일 칼럼으로 읽힙니다.
- 다크 모드: 시스템 설정을 따르고, 오른쪽 위 🌙 버튼으로 직접 바꿀 수 있습니다(선택은 브라우저에 저장).
- 홈 화면 추가: 매니페스트가 있어 Safari·Chrome에서 "홈 화면에 추가" 시 앱처럼 열립니다.

## 파일 구성

```
site/morning-brief/
├── index.html                 화면 뼈대 (헤더·전용 대시보드 허브·뷰 탭·브리핑 도구·결과 컨테이너)
├── styles.css                 디자인 토큰(라이트/다크)·카드·타임라인 스타일
├── app.js                     데이터 로드·뷰 전환·캘린더·검색·필터·렌더링 (innerHTML 미사용)
├── manifest.webmanifest       홈 화면 추가용
├── .nojekyll                  GitHub Pages에서 Jekyll 처리 생략
├── assets/
│   ├── icon-192.png           아이콘
│   ├── icon-512.png
│   └── apple-touch-icon.png   iOS 홈 화면 아이콘(180px)
├── data/
│   ├── briefs.json            ← 원본 데이터(사이트가 fetch하는 파일)
│   └── briefs.js              같은 내용의 오프라인 사본(file:// 로 열 때 대체용)
└── tools/
    ├── fetch_calendar.py      gog calendar events → work/calendar-events.json (카테고리 추론·정규화)
    ├── build_briefs.py        work/trend-brief-*.md + work/morning-todos-*.json + work/income-ledger.json + work/calendar-events.json → data/briefs.json + briefs.js
    ├── audit_briefs.py        JSON 스키마·URL·수치 보존 검사 (캘린더·오늘 업무·월별 수입은 원본 JSON과 대조)
    └── dom_smoke_test.py      QuickJS 최소 DOM으로 app.js 동작 검사(뷰 탭·캘린더·단신·업무 체크·월별 수입 포함)
```

## 데이터 갱신 (새 브리핑이 생겼을 때)

1. `work/` 폴더에 `trend-brief-YYYY-MM-DD.md` 를 같은 형식으로 추가합니다.
   (제목 줄 `# 🔥 마케터 모닝 트렌드 AI 브리핑 — 2026.11.26(목)`, `## 1.~5.` 섹션, `### ①` 항목,
   `- 출처: / - URL: / - 확인된 게시: / - 확인된 내용: / - 왜 터졌나: / - 숏폼/SNS 응용:` 필드)
2. 변환·검증을 실행합니다.

```bash
python3 site/morning-brief/tools/build_briefs.py
python3 site/morning-brief/tools/audit_briefs.py
python3 site/morning-brief/tools/dom_smoke_test.py     # pip install quickjs 필요
```

`build_briefs.py`는 날짜를 최신순으로 정렬하고 `latestDate`·`counts`를 다시 계산하며,
`index.html`의 기본 선택 날짜는 이 `latestDate`를 따라갑니다. 날짜 칩도 자동으로 늘어납니다.
`--src-dir`·`--out-dir`·`--pattern`으로 경로를 바꿀 수 있습니다.

## 데이터 형식 (`data/briefs.json`)

```jsonc
{
  "updatedAt": "2026-11-25 08:00 KST 기준",
  "latestDate": "2026-11-25",
  "counts": { "days": 5, "items": 51, "extras": 28, "ideas": 17 },
  "briefs": [
    {
      "date": "2026-11-25",
      "weekday": "수",
      "headline": "오늘의 한 줄",
      "meta": [{ "label": "조사 시점", "extra": "", "value": "2026-11-25 07:50~08:20 KST" }],
      "items": [
        {
          "id": "2026-11-25-trend-1",
          "no": 1,
          "category": "trend",              // trend | marketing | ai
          "categoryLabel": "국내 화제",
          "title": "제목",
          "checked": "확인된 게시 일시",
          "summary": "핵심 내용(줄바꿈으로 포인트 보존)",
          "whyHot": "왜 터졌나",
          "insight": "숏폼·마케터 인사이트",
          "note": "같은 날짜 클리핑 등 보조 메모",
          "sourceText": "출처 표기 원문",
          "sources": [{ "label": "OSEN", "url": "https://..." }]
        }
      ],
      "extras": [{ "id": "2026-11-25-extra-1", "group": "짧게 전하는 소식", "title": "", "body": "", "sources": [] }],
      "ideas": ["오늘 바로 쓸 수 있는 기획 아이디어"],
      "caveats": ["확인하지 못한 것 / 주의"]
    }
  ]
}
```

원문 마크다운의 강조(`**굵게**`)는 값 안에 그대로 두고 화면에서 굵게 렌더합니다.
`summary`의 줄바꿈은 카드 안에서 문단/불릿으로 나뉘어 표시됩니다.

### 📅 캘린더 (`calendar`)

`work/calendar-events.json`(=`tools/fetch_calendar.py`가 구글 캘린더에서 받아 저장)을 `build_briefs.py`가 읽어 `calendar`로 담습니다.
파일이 없으면 캘린더 탭 없이 나머지 화면 그대로 빌드됩니다.

```jsonc
"calendar": {
  "asOf": "2026-11-30T13:25:00+09:00",
  "source": "Google Calendar · everythingtokitty@gmail.com",
  "range": { "from": "2026-11-01", "to": "2027-02-01" },   // to는 배타적
  "categories": [{ "key": "deadline", "label": "협업 마감", "emoji": "⏰" }, ...],
  "counts": { "events": 39, "byCategory": { "deadline": 7, "settlement": 15, ... } },
  "events": [
    { "id": "...", "title": "메디큐브 부스터프로X2 … 출고", "rawTitle": "[출고예정] …", "tag": "출고예정",
      "category": "collab", "allDay": true, "start": "2026-11-30", "end": "2026-12-01",
      "startTime": "", "endTime": "", "timeLabel": "종일",
      "location": "", "description": "수급 지연으로 …", "htmlLink": "https://www.google.com/calendar/event?eid=…" }
  ]
}
```

- 종일 일정의 `end`는 **배타적**(다음 날)입니다. 화면은 `end`가 `start`보다 뒤면 `end` 하루 전까지를 그 일정의 기간으로 봅니다.
- `category`는 `deadline`(협업 마감) · `settlement`(정산·입금) · `upload`(업로드) · `collab`(협업·공구) ·
  `move`(이동·방문) · `work`(알바·업무) · `payment`(결제일) · `personal`(개인) · `etc`(기타) 아홉 가지이고,
  날짜 칸의 점·배지·범례 색이 이 값으로 정해집니다.
- 새로 고칠 때: `python3 site/morning-brief/tools/fetch_calendar.py` (기간은 `--from 2026-11-01 --to 2027-02-01`처럼 지정).

### ✅ 오늘의 핵심 업무 TOP 5 (`todos`)

`work/morning-todos-YYYY-MM-DD.json`(그 날짜 파일 → `morning-todos-latest.json` → 그 날짜 이전 최신 파일 순으로 탐색)을
`build_briefs.py`가 읽어 `todos`로 담습니다. 파일이 없으면 `todos` 키·탭·패널 없이 기존 화면 그대로 빌드됩니다.

```jsonc
"todos": {
  "date": "2026-11-27", "weekday": "금", "generatedAt": "2026-11-27T08:00:00+09:00",
  "note": "오늘 08:00 브리핑 기준 · 마감이 임박한 순서로 5건",
  "sourceFile": "morning-todos-2026-11-27.json",
  "items": [
    { "id": "kr-student-loan-20261127", "badge": "긴급·연체", "tone": "urgent",
      "title": "한국장학재단 학자금 연체 4건(총 139,488원) 가상계좌 상환",
      "detail": "11/24 시작(13,530원) + 11/27 신규 3건(125,958원) · 오후 5시 자동이체 종료로 앱/웹 직접 납부 필요" }
  ]
}
```

- 항목은 최대 5건. `tone`은 `urgent`·`due`·`reply`·`content`·`store` 중 하나이고, 없으면 `badge`로 추정합니다.
- 체크 상태와 직접 추가한 항목은 브라우저 `localStorage`의 **`morningBrief.todos.v1`** 에 날짜별로 저장됩니다
  (`{ "2026-11-27": { "done": ["id"], "custom": [{ "id", "badge", "title", "detail" }] } }`).
  서버로는 저장되지 않습니다.

### 💰 월별 수입·정산 (`income`)

`work/income-ledger.json` 을 `build_briefs.py`가 읽어 `income`으로 담습니다. 파일이 없으면 탭 없이 기존 화면 그대로 빌드됩니다.
항목은 빌드 때 **입금일 순(날짜 없는 항목은 맨 뒤)** 으로 정렬되고, 상태별·구분별(`salary`/`side`) 합계가 함께 계산됩니다.

```jsonc
"income": {
  "asOf": "2026-11-29",
  "note": "받은 돈은 장부에서 빼고, 미수·지연은 따로 표시합니다…",
  "statusLabels": { "paid": "입금 완료", "confirmed": "확정·지급중", "scheduled": "예정·대기", "overdue": "미수·지연" },
  "categoryLabels": { "salary": "월급", "side": "월급 외" },
  "months": [
    {
      "month": "2026-11", "label": "2026년 11월", "shortLabel": "11월", "note": "월급 1건 입금 완료 · …",
      "totals": { "paidTotal": 2048489, "confirmedTotal": 0, "scheduledTotal": 0, "overdueTotal": 483500,
                  "expectedTotal": 2048489, "salaryTotal": 1898396, "sideTotal": 150093,
                  "salaryCount": 1, "sideCount": 6, "salaryPaidTotal": 1898396, "sidePaidTotal": 150093, "count": 7 },
      "items": [
        { "id": "allinone-salary-2026-11", "source": "(주)올인원이엔씨 월급", "detail": "수습 급여 · 11/13 지급",
          "category": "salary", "categoryLabel": "월급",
          "amount": 1898396, "gross": null, "amountTbd": false, "status": "paid", "statusLabel": "입금 완료",
          "date": "2026-11-13", "dateNote": "", "note": "급여 자료 원문: 11/13 실제 입금 완료" }
      ]
    }
  ],
  "fixed": [
    { "id": "fixed-noteum", "source": "기타 고정 수입", "category": "side", "categoryLabel": "월급 외",
      "amount": 0, "day": null, "status": "scheduled", "note": "월급 외에 매달 고정으로 들어오는 수입" }
  ],
  "counts": { "months": 5, "items": 21, "salary": 5, "side": 16 }
}
```

- `category`는 **`salary`(월급)** 또는 **`side`(월급 외: 브랜드 협업·큐레이터·비더레인보우·알바비·환급금 등)** 입니다. 모든 항목에 필수이고, 없으면 빌드가 오류로 멈춥니다.
- `salaryTotal`·`sideTotal`은 `expectedTotal`(입금+확정+예정)과 같은 범위(미수 제외)로 계산되어 두 합의 합이 `expectedTotal`과 같습니다.
- `status`는 `paid`(초록) · `confirmed`(파랑) · `scheduled`(노랑) · `overdue`(빨강) 넷이고, `amount`는 **실입금(세후)**, `gross`는 세전 금액입니다.
- `amount`가 `null`이면 금액 미정입니다(2027-03 월급처럼 급여 자료에서 금액이 가려진 건). 빌드는 0으로 담고 `amountTbd: true`로 표시해 합계에서 빼고 화면에는 `금액 미정`으로 보여 줍니다.
- `date`가 `null`이면 '날짜 미정'으로 표시되고 타임라인 맨 뒤에 붙습니다(`dateNote`에 '정산일 회신 대기' 같은 이유를 적음).
- `amountTbd: true`는 금액이 아직 정해지지 않은 건(아디다스 알바비 등)으로, 화면에서 직접 입력할 수 있습니다.
- 브라우저에서 바꾼 값은 `localStorage`의 **`morningBrief.income.v1`** 에만 저장됩니다:
  `{ "month": "2026-12", "kind": "all", "fixedOverrides": { "fixed-noteum": { "amount": 2000000, "day": 25, "category": "side" } },
     "itemOverrides": { "2026-12:dalief-reels-2026-12": { "amount": 290100, "date": "2026-12-30", "status": "paid", "category": "side" } },
     "custom": { "2026-12": [{ "id": "c-…", "source": "아디다스 알바비", "amount": 150000, "date": "2026-12-20", "category": "side", "status": "scheduled" }] },
     "fixedCustom": [] }`
  (원본 장부 파일은 건드리지 않습니다.)

## 화면 기능

- **뷰 탭 다섯 개**: `✅ 오늘 업무` · `📅 캘린더` · `☀️ 모닝 브리핑` · `📰 단신·아이디어` · `💰 월별 수입`.
  탭은 5칸 그리드라 모바일에서도 잘리지 않고, 탭 옆 작은 배지에 남은 업무·오늘 일정·수입 건수가 붙습니다.
  주소 끝에 `#calendar`, `#todos`, `#extras`, `#income`, `#briefs`를 붙이면 그 화면으로 바로 열립니다.
- **📅 캘린더 탭**: 위쪽에 `이번 달·이번 주·오늘·전체` 건수, 그 아래 월간 달력(‹ › 달 이동, `오늘` 버튼,
  오늘 날짜 강조, 일정 있는 날 카테고리 점 3개 + `+n`), 선택한 날짜의 일정 상세(시간·카테고리 배지·꼬리표·제목·장소·설명),
  마지막에 `다가오는 주요 일정` 목록(오늘·이번 주·협업 마감·정산·결제일 필터, `D-n` 표시).
- **💰 월별 수입 탭**: `💰 월별 수입 N`. 고른 달의 수입을 **입금일 타임라인**으로 보여 주고,
  맨 위 요약 카드에 `이번 달 총수입(예상 포함)` · `💼 월급` · `✨ 월급 외 수익`(건수·비중 막대 포함) · `입금 완료` · `확정·지급중` · `예정·대기` · `미수·지연`,
  그 아래 `월별 흐름` 막대(월급/월급 외를 색으로 쌓은 막대, 누르면 달 이동)와 `고정 수입`(월급 외 고정 수입·급여일·구분 입력),
  `이 달 수입 직접 추가` 폼(구분 선택)이 이어집니다. 타임라인은 **💼 월급 / ✨ 월급 외 섹션**으로 나뉘고,
  **`전체`·`💼 월급`·`✨ 월급 외` 필터**로 한 가지만 볼 수 있습니다. 각 항목에는 `11/05 목` 같은 입금일 배지, 구분·상태 배지,
  금액, `세전 xxx원`·`정산일 회신 대기` 같은 부연이 붙고, `입금 확인 ✓`·`✎ 금액·입금일 수정`(구분 변경 포함) 버튼으로 바로 고칠 수 있습니다.
- **✅ 오늘 업무 탭**: 오늘 날짜와 `오늘 일정 N건 · 남은 업무 n/5 · 이번 주 일정 N건`,
  오늘 일정 목록(`캘린더에서 이번 주 보기 →`), 그 아래 `✅ 오늘의 핵심 업무 TOP 5` 패널이 이어집니다.
  각 항목은 카테고리 배지 · 제목 · 실행 1줄 · 체크박스이고, 상단에 `n / 5 완료` + 프로그레스 바가 있습니다.
  체크하면 취소선·완료 스타일이 적용되고, `+ 직접 할 일 추가` 입력창으로 덧붙이거나 ✕ 로 삭제할 수 있습니다.
  업무 패널은 '전체' 화면에서만(검색 중에는 숨김) 보이며, 업무 탭에서 검색을 시작하면 전체 탭으로 돌아갑니다.
- **날짜 칩**: `전체 날짜` + 날짜별 칩(예: `11.25 수`), 기본 선택은 최신 날짜.
- **카테고리 탭**: 전체 / 🔥 국내 화제 / 📊 마케터 뉴스 / 🤖 AI 정보 / 🎀 키티·콜라보. 탭 옆 숫자는 현재 날짜 범위의 건수.
- **검색**: 제목·요약·왜 터졌나·인사이트·출처(라벨·URL)를 대상으로 즉시 검색(공백으로 여러 단어 AND).
  선택한 날짜에 결과가 없으면 전체 날짜로 자동 확장하고 안내 배너를 띄웁니다. `/` 키로 검색창 포커스, `Esc`로 해제.
- 카드에는 확인 일시, 요약, `왜 터졌나`, `💡 마케터·숏폼 인사이트`(코랄 하이라이트 박스), 출처 칩을 담습니다.
- 날짜별로 `짧게 전하는 소식`(단신), `오늘 바로 쓸 수 있는 기획 아이디어`, 접이식 `확인하지 못한 것 · 주의`,
  `조사 범위·검증 원칙`이 함께 표시됩니다.

## GitHub Pages 배포

```bash
# 저장소 루트에 이 폴더를 그대로 올리는 경우
git add site/morning-brief && git commit -m "모닝 트렌드 브리핑 사이트" && git push
```

1. GitHub 저장소 → Settings → Pages → Source: `Deploy from a branch` → Branch `main`, 폴더 `/`(루트).
2. 주소는 `https://<계정>.github.io/<저장소>/site/morning-brief/` 형태가 됩니다.
   모든 경로가 상대경로(`./`)라 하위 폴더 배포에서도 그대로 동작합니다.
3. 폴더만 따로 배포하려면 `site/morning-brief` 내용을 저장소 루트에 두고 같은 방식으로 켜면 됩니다.

## 로컬에서 보기

```bash
cd site/morning-brief && python3 -m http.server 8000
# http://localhost:8000/
```

`index.html`을 더블클릭해 `file://` 로 열면 브라우저가 fetch를 막습니다. 이때는 `data/briefs.js`의
사본을 자동으로 사용하므로 화면은 뜨지만, 서버로 여는 편이 정확합니다.

## 검증 결과 (2026-11-30 기준)

- `audit_briefs.py`: JSON 아이템 96건 · URL 366개 형식 통과, 📅 캘린더 39건(2026-11-01 ~ 2027-01-31) ·
  ✅ 오늘 업무 5건 · 💰 월별 수입 **5개월(2026-11 ~ 2027-03) 22건(💼 월급 5 · ✨ 월급 외 17)**을 원본 JSON과 대조 통과.
  캘린더는 일정 id·시작/끝·카테고리·종일 여부·범위·카테고리별 건수까지, 수입은 월급/월급 외 합계·건수와 월 연속성까지 검사합니다.
- `dom_smoke_test.py`: **282개 검사 통과**(브랜딩·허브 링크, 뷰 탭 5개, 카테고리·날짜 필터, 검색·자동 확장, XSS 텍스트 처리,
  더 보기 토글, fallback/에러 화면, 오늘 업무 — 오늘 일정·체크·진행률·직접 추가·저장, 캘린더 — 월 그리드·오늘 강조·날짜 상세·
  필터 6종·달 이동, 단신·아이디어 — 날짜별 접이식·검색, 월별 수입 전 기능, 데이터 없음 폴백).
  기대값은 데이터에서 계산하므로 브리핑·일정·장부가 늘어도 그대로 돕니다.
