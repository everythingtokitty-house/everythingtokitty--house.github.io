# 비더레인보우 사업 대시보드 (`/berainbow/`)

비더레인보우(`@be_rain_bow__`) 1인 사업자 전용 운영·마케팅 대시보드. 순수 HTML/CSS/JS, 빌드 도구 없음.

- 사이트: https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/berainbow/
- 브랜드 무드보드: https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/berainbow/moodboard.html (`moodboard.html` · `moodboard.css` · `moodboard.js` · `assets/logo-*.jpg`)
- Codex용 가이드: `moodboard-guide.md`(배포본 = `work/berainbow-moodboard-guide.md`)
- 윤아 공동 대시보드(둘이 같이 보는 블로그·클립 공동 작업실): https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/berainbow-collab/ — 헤더 첫 버튼 `🤝 윤아 공동 대시보드`로 연결. **단방향**이라 공동 대시보드(`/berainbow-collab/`)에는 이 사업 대시보드로 가는 링크를 넣지 않는다.
- 자동화 데이터: `./data/dashboard.json`
- 데이터 생성: `python3 site/berainbow/tools/build_data.py` → `data/dashboard.json`, `data/dashboard.js`
- 검수: `python3 tools/audit_berainbow.py`, `python3 tools/dom_smoke_test.py` (신규 상품 등록 → 새로고침 유지 → 삭제 포함)
- 배포: `bash scripts/deploy-berainbow.sh` (berainbow/ 밖 파일이 바뀌면 중단)

## 탭 구성
1. 오늘 할 일 & 진단 요약 — KPI, **공식 채널 3곳**(인스타그램 · 틱톡 · 유튜브 쇼츠 링크·규모·교차 운영 순서), 주문·리뷰 구글시트 카드, 확정 전략(쿠팡 악세사리 단일 채널 · 4대 라인업), 체크리스트(localStorage), 4대 라인업 카드(웨딩·진주 / 실버 악세사리 / 행운 아이템 / 비즈·공주 시리즈 — 리뉴얼 재오픈 예정), 가격 로드맵, 순마진 계산기(원가 기본 3,200원 · 쿠팡 70:30 배분)
2. 쿠팡·스마트스토어 SEO — 상품명 3안, 태그 20개, 대표이미지 정책, 배너 CTA
3. 경쟁 계정 & 벤치마킹 — 7곳 + 공통 성공 공식
4. 시즌별 마케팅 & 영상 기획 — 12~5월 로드맵, 릴스 30초 콘티 3종
5. 📢 광고 소재 — **12월 쿠팡 · 1월 메타 광고소재 기획**. 현재 지표(리뷰 0건 · 품절 7/14 · 손익분기 ROAS 173%), 12/1→1/31 집행 타임라인 7단계, 라인업별 소재 4종(구도 · 1줄 카피 훅 · 상세 상단 소구 · 목표 지표, 카피 복사), 쿠팡 운영 체크리스트 8, 메타 포맷 4종(3초 훅 · 본문 · CTA · 타깃 · 랜딩, 소재 세트 복사), A/B 가이드 7, 예산표(12월 570,000원 / 1월 650,000원), 공통 금지 규칙 6
6. GPT 자동화 프롬프트 허브 — **대상 제품 선택/입력**(기본 프리셋 · 스토어 판매 중 · 단가 탭에 저장한 제품 · 직접 입력) 시 4종 프롬프트(블로그·배너·상세·릴스)의 [사실]·타깃·키워드가 즉시 치환 + JSON 사용법. 빠른 칩 4번째(마지막) **`+ 신규 상품`**은 입력칸 5개를 비우고 상품명으로 포커스를 옮기며, **`💾 신규 상품으로 등록`**을 누르면 `localStorage`(`berainbow.prompt.customProducts.v1`)에 저장돼 드롭다운 '내가 등록한 신규 상품' 그룹과 칩에 남는다(선택 시 `🗑 등록 상품 삭제`).
6. 🧮 단가·마진 계산기 — 재료비·포장비·인건비 + 수수료·물류·세금 → 순마진·내 실수령, 적정 판매가 3단계, 제품별 저장 목록(localStorage)

## 채널 원칙
- **숏폼 3채널** — [인스타그램 `@be_rain_bow__`](https://www.instagram.com/be_rain_bow__/) · [틱톡 `@b_therainbow`](https://www.tiktok.com/@b_therainbow) · [유튜브 쇼츠 `UCkscbUg8aOfX-D5RtBKWOag`](https://www.youtube.com/channel/UCkscbUg8aOfX-D5RtBKWOag). 9:16 마스터 1개를 워터마크 없이 만들어 세 곳에 올리고, 채널마다 커버·첫 문구·해시태그만 바꾼다.
- 규모(2026-11-30 확인): 인스타 4,507 팔로워 · 틱톡 771 팔로워/좋아요 12.8K · 유튜브 구독자 23/동영상 16개
- **쿠팡(로켓그로스) = 순수 악세사리 전용** — 페를레 웨딩 세트 단독 입고
- **4대 라인업** = ① 웨딩·진주 ② 실버 악세사리 ③ 행운 아이템 ④ 비즈·공주 시리즈(리뉴얼 재오픈 예정) — 진열·상품명·태그·썸네일을 이 기준으로 맞춘다
- **네이버 스마트스토어 = 악세사리 판매·리뷰 채널** — 진열도 같은 4대 라인업 기준
- 쿠팡은 공동 관리자와 수익 배분(은빈 70 : 공동 30) · 네이버·인스타 유입은 단독 100%
- 주문·배송·리뷰 현황은 구글시트 [비더레인보우 주문현황](https://docs.google.com/spreadsheets/d/1Gqdr0oy4apwlCrFj9Q3CQZgfEgEeyhQhc_QTUsbcyGc/edit)에서 관리

## 업데이트
매주 금요일. `build_data.py`의 해당 주차 값(KPI·진단·일정)을 고치고 `bash scripts/deploy-berainbow.sh`를 실행한다.

## 브랜드 무드보드 (`moodboard.html`, 2026-11-30 v1.2)
비주얼 컨셉 기획 페이지. 4대 라인업(웨딩·진주 / 실버 / 행운 / 비즈·공주) × 컬러 매핑 · 컬러 50:30:20(시그니처 블루 `#BAD7FF` — 블루 로고 픽셀 추출 실측값) · 로고 3종 규칙 · 타이포 · 하이라이트 커버 5종(Perle · Silver · Lucky · Beads·Princess · Review·Order) · 3×3 피드 그리드 · **콘텐츠 유형별 폰트·레이아웃 틀 4종**(06: 릴스 A/B · 틱톡·쇼츠 · 피드 4:5 3컷 · 쿠팡·네이버 썸네일/상세 배너, 와이어프레임 + px/% 규칙) · 촬영·보정 수치 · 3채널 · Codex 인계 요약. HEX 복사 버튼, 체크리스트(`berainbow.moodboard.v1`), 인쇄 스타일 포함. 대시보드 헤더의 `🎨 브랜드 무드보드` 링크로 연결된다. 가이드 원본은 `work/berainbow-moodboard-guide.md`, 배포본은 `berainbow/moodboard-guide.md`(동일 내용).
- 로고 이미지는 웹용으로 크롭·축소한 사본(900px)이며, URL에 `?v=2` 캐시 키가 붙어 있다. 로고를 교체하면 `?v=` 값을 올려야 브라우저 캐시에 묻히지 않는다.
