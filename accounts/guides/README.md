# 🎬 계정별 편집·경쟁사 가이드

> 이미 넣은 Codex 캡컷 편집봇 프롬프트 위에 얹어 쓰는 6개 트랙 가이드

- 대상: 신은빈 (@everything_to_kitty)
- 갱신: 2026-11-30 · v1.0
- 대상 트랙: 방구석키티 · 애플트립 · 캐릭터모음집 · 비더레인보우 · 맛집 숏폼 · 브랜드 광고·협찬

## 10초 연결 가이드

### ① 기존 프롬프트는 그대로 둔다

지금 ChatGPT(Codex)에 넣어 둔 편집봇 프롬프트 1~6번은 수정하지 않습니다. 이 가이드는 그 위에 얹는 자료입니다.

### ② 연결 프롬프트 5줄을 기존 프롬프트 맨 끝에 붙인다

아래 연결 프롬프트를 복사해 기존 프롬프트 마지막 [지금 시작할 작업] 앞이나 뒤에 붙여 넣으면 끝. 스토리보드 우선 규칙까지 5줄에 들어 있습니다.

### ③ 작업마다 해당 .md 1개만 읽힌다

키티면 kitty.md, 맛집이면 food.md 하나만. 6개를 한 번에 읽히면 톤이 섞입니다. 파일은 같은 작업 폴더(work/codex-account-guides/)에 두면 됩니다.

### ④ 작업은 새 채팅창에서 시작한다

계정 작업과 유형 작업을 한 채팅에 쌓지 않습니다. 새 채팅 첫 줄에 호출 문구("맛집 영상 편집해줘")와 가이드 파일 이름을 함께 적습니다.

## 연결 프롬프트 (복사)

```text
아래 파일은 내 계정·편집 유형별 가이드야. 작업을 시작할 때 내가 말한 계정/유형의 파일 1개만 읽고, 타겟·첫 3초 훅·자막 규칙·금지사항을 그대로 적용해.
파일 경로: work/codex-account-guides/kitty.md · appletrip.md · characters.md · berainbow.md · food.md · brand-ad.md
영상을 받으면 바로 자르지 말고, 먼저 숏컷+롱컷 통합 컷 계획표와 1차 시각화 스토리보드(HTML)를 만들어 브라우저로 보여줘 — Pretendard CDN·프레임 aspect-ratio·안전영역 absolute 등 README의 디자인·폰트 규격을 지키고, 실제 프레임 위 자막·칩 최종 위치, 컷 ID·타임코드, A/B 라디오, '선택 결과 복사'까지.
시안에는 (1) 고른 훅 유형, (2) 경쟁사 차별점 한 줄, (3) 컷 순서표·자막 문구, (4) 드라이브 원본 파일명·수정본 근거를 넣고, 내가 복사한 선택 결과나 승인 뒤에 캡컷 편집으로 넘어가.
가이드에 없는 내용은 추측하지 말고 '미확인'으로 표시해 물어봐. 원본은 드라이브에서 폴더명으로 찾고 최종본·직전 수정본을 비교해.
```

## 파일 6개

| 파일 | 언제 쓰나 | 부르는 말 |
| --- | --- | --- |
| `kitty.md` | 방구석키티 — 산리오·헬로키티 언박싱·신상·매장탐방·협업 숏폼, 키티 롱폼 브이로그 | 키티 계정 편집해줘 / 키티 브이로그 롱폼 편집해줘 |
| `appletrip.md` | 애플트립 — 일본·국내 여행, 키티·산리오 스팟, 여행 브이로그 롱폼·릴스 | 애플트립 편집해줘 / 여행 롱폼 편집해줘 |
| `characters.md` | 캐릭터모음집 — 8대 캐릭터 신상·팝업·콜라보 숏폼과 카드뉴스 | 캐릭터모음집 편집해줘 / 캐릭터 소식 카드뉴스 |
| `berainbow.md` | 비더레인보우 — 웨딩·비즈 악세사리 착용샷·제작 과정·후기 숏폼 | 비더레인보우 편집해줘 / 악세사리 릴스 |
| `food.md` | 맛집 숏폼 — 로컬·핫플 맛집 릴스, 메뉴·위치·가격 자막 | 맛집 영상 편집해줘 |
| `brand-ad.md` | 브랜드 광고·협찬 — 메디큐브·달리프·크루도 레더·CJ 등 유가·제품 협찬 릴스 | 브랜드 광고 숏폼 편집해줘 |

## 1차 시각화 스토리보드 표준

> 영상을 받으면 바로 자르지 않습니다. 먼저 두 종류의 HTML을 만들어 브라우저로 보여주고, 유저가 고른 값이나 승인을 받은 뒤에 캡컷으로 넘어갑니다. 두 형식 모두 회사에서 쓰던 아티팩트 구조를 그대로 따릅니다.

### 진행 순서

- ① 원본 확인 — 드라이브에서 최종본·수정본·원본 소재를 찾아 파일명, 길이, 가로/세로, 확보 여부를 목록으로 만든다.
- ② 바로 자르지 않는다 — 프레임을 훑어 컷 후보만 뽑고, 타임라인은 아직 만들지 않는다.
- ③ 통합 컷 계획표(HTML) — 숏컷·롱컷·제외 컷을 한 페이지에 분류하고 브라우저로 연다.
- ④ 1차 스토리보드(HTML) — 계정/유형의 챕터 구조로 실제 프레임 위 자막·칩 위치, 컷 ID·타임코드, A/B 선택을 얹는다.
- ⑤ A/B 결정 포인트마다 라디오를 두고 '선택 결과 복사' 버튼을 만든다.
- ⑥ 유저가 복사한 선택 결과 또는 '이대로 진행' 승인을 받은 뒤, 그 값 그대로 캡컷 복제 프로젝트에서 10초 테스트 → 본편.
- ⑦ 바뀐 선택은 스토리보드에 반영하고, 반복해서 확정된 규칙만 SKILL.md와 이 가이드에 쌓는다.

### ① 1차 스토리보드 (HTML 표준)

| 항목 | 내용 |
| --- | --- |
| 상단 요약 | 형식(비율·예상 길이) / 구성(실사·모션·혼합 컷 수) / 소재 출처(드라이브 파일명) / 준수 기준(금지 표현·브랜드 규칙) 4칸. |
| A/B 결정 | 연출·문구가 갈리는 컷마다 A안/B안 라디오. 하단에 '선택 결과 복사' 버튼 하나로 선택 전체를 텍스트 복사. |
| 챕터 카드 | CH1 훅 → CH2 … 순서. 카드마다 ① 실제 프레임 위에 자막·칩·오버레이를 최종 위치 그대로 얹은 9:16(또는 16:9) 미리보기 ② 컷 ID(C01)·타임코드(0.0~2.0초)·유형 배지(실사/모션/혼합) ③ 나레이션·자막 문구 ④ A/B 토글 ⑤ 사용 원본 파일명·확보 여부 ✓·예비 컷. |
| 하단 표 | 부족하거나 추가로 필요한 소재 요약(무엇이 없는지, 어디서 찍어야 하는지). |
| 동작 | 브라우저에서 바로 열리는 단일 HTML, 외부 CDN 없이. 선택 상태는 localStorage에 저장, 새로고침해도 유지. |

### ② 숏컷+롱컷 통합 컷 계획표

| 항목 | 내용 |
| --- | --- |
| 한 페이지 분류 | 영상 1개를 넣으면 숏폼용 숏컷과 롱폼용 롱컷을 동시에 분류. 버리는 원본은 제외 사유와 함께 분리. |
| 컷 카드 | 실제 프레임 썸네일 / 숏컷·롱컷 구분 / 시작–끝(길이) / ★ 베스트 배지 / 흔들림·구도 지표 / 원본 파일명·가로·세로 / 용도 토글([숏폼] [롱폼] 또는 계정 토글). |
| 필터 | 전체 / 넣은 컷 / 제외 / 바꾼 컷 4개 필터. |
| 동작 | 토글·필터·제외 사유를 localStorage에 자동 저장해 새로고침에도 유지. |

### 규칙

- 계획·프레임 확인 전에는 타임라인을 만들지 않는다(먼저 자르기 금지).
- A/B는 결과가 크게 갈리는 컷에만 2~4개. 모든 컷에 붙이면 결정 피로만 커진다.
- A/B 라벨은 짧게: 'A 가격 먼저 / B 리액션 먼저'처럼 선택지 + 한 줄 근거.
- '선택 결과 복사' 텍스트는 컷 ID·선택·문구·타임코드가 기계적으로 읽히게 만든다.
- 프레임 미리보기는 실제 원본 프레임만. 스톡·AI 생성 이미지를 원본인 것처럼 쓰지 않는다.
- 자막·칩은 최종 위치 그대로 얹는다(상단 8~22%, 하단 68~80% 안전영역).
- 파일명은 storyboard_YYYYMMDD_{트랙}_{원본}.html, 브라우저에서 바로 열리게.
- 확정 전 캡컷 편집 금지, 확정 후에도 복제 프로젝트에서만.

### '선택 결과 복사' 텍스트 예시

```text
[스토리보드 선택 결과]
프로젝트: 키티_언박싱_1130
형식: 9:16 · 0:28
C01 훅: A안 — "이거 하나 때문에 오늘 매장 갔어요"
C04 가격: B안 — "한국 38,000원 / 일본 ¥880"
C07 마무리: A안 — "성수 에고쇼룸 2호점 · 12:00 오픈"
추가 필요 소재: 일본판 실물 클로즈업 1컷
```

### 스토리보드 지시 프롬프트 (그대로 붙여넣기)

```text
[1차 시각화 스토리보드] 영상을 받으면 바로 자르지 말고, 먼저 아래 두 HTML을 만들어 브라우저로 열어줘.
1) 숏컷+롱컷 통합 컷 계획표: 실제 프레임 썸네일, 숏컷/롱컷 구분, 시작–끝(길이), ★베스트, 흔들림·구도, 원본 파일명·가로/세로, 용도 토글, 전체/넣은 컷/제외/바꾼 컷 필터, localStorage 자동 저장.
2) 1차 스토리보드: 상단 요약(형식·구성·소재 출처·준수 기준) + 챕터별 컷 카드(CH1 훅 →)에 실제 프레임 위 자막·칩 최종 위치 미리보기, 컷 ID·타임코드·유형 배지, 나레이션/자막, A/B 라디오, 원본 파일명·확보 ✓·예비 컷, 하단 부족 소재 표, '선택 결과 복사' 버튼.
결정이 갈리는 컷만 A/B로 2~4개. 내가 복사한 선택 결과나 승인을 받은 뒤에 캡컷 편집으로 넘어가.
```

## HTML 디자인·폰트 규격

> 스타일 보드·스토리보드 HTML이 회사 아티팩트처럼 보이려면 폰트와 프레임 규격이 먼저입니다. 아래 규격을 생성 코드에 그대로 넣고, 브라우저에서 390px·1440px 두 폭으로 확인한 뒤 보여줍니다.

### 폰트

- <head>에 Pretendard CDN을 선언한다. 예: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">`
- font-family는 'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif 순서로 지정한다. CDN이 막히면 Noto Sans KR(Google Fonts) 또는 Apple SD Gothic Neo로 자연스럽게 떨어진다.
- 금지: font-family를 지정하지 않기, serif·명조·궁서·바탕·Gungsuh·Batang 계열, 글자마다 제각각인 폰트.
- 본문 15px / line-height 1.65 / letter-spacing -0.005em. 제목만 800~850 굵기와 -0.03em 자간을 쓴다.
- word-break: keep-all 로 한글 단어 중간 줄바꿈을 막고, 카드 안 텍스트는 overflow-wrap: anywhere로 넘침을 막는다.

### 레이아웃·프레임

- 프레임은 aspect-ratio로 고정한다: 숏폼 9/16, 롱폼 16/9, 카드뉴스 4/5. width/height를 픽셀로 추정하지 않는다.
- 자막·칩·오버레이는 프레임 안에서 position: absolute로 얹고, 가로는 left:50% + transform:translateX(-50%), 세로는 bottom/top 값으로 안전영역에 맞춘다. margin으로 밀어 겹치게 하지 않는다.
- 안전영역: 상단 8~22%, 하단은 68~80% 지점(숏폼은 bottom 20%). 프레임 밖으로 넘치는 텍스트는 줄이거나 두 줄로 나눈다.
- 영상 프레임 이미지는 object-fit: cover, 파일이 없으면 회색 placeholder와 파일명을 표시한다(빈 공간 금지).
- 간격: 카드 사이 14px, 챕터 제목 위 28px, 컨테이너 좌우 padding 20~24px. 표/카드가 화면 폭을 넘지 않게 grid-template-columns: repeat(auto-fit, minmax(...)) 또는 고정 2~4열 + 720px 이하 1열로 바꾼다.
- 폰트 크기 위계: 요약 라벨 11px / 본문 12.5~15px / 챕터 17px / 프레임 자막 15px(9:16 기준, 16:9는 18px) / 칩 11px. 이 위계를 벗어난 8~9px 텍스트를 만들지 않는다.

### 컴포넌트

- 상단 요약 4칸: 라벨(11px, 회색) + 값(14px, 굵게) 구조의 카드. 한 줄에 4칸, 모바일 2칸.
- A/B 라디오: 실제 `<input type="radio">` + `<label>`로 만들고, 라벨 최소 높이 44px, 선택 시 테두리·배경 강조(:has(input:checked) 또는 JS 클래스). 라벨 텍스트는 'A 가격 먼저'처럼 선택지+근거.
- '선택 결과 복사' 버튼: 화면 하단 sticky bar에 primary 색으로 1개. 클릭하면 navigator.clipboard.writeText로 복사하고 1.6초간 '복사됨 ✓' 표시. 실패 시 textarea 폴백.
- 컷 카드: 왼쪽 프레임(9:16) / 오른쪽 메타(컷 ID·타임코드·유형 배지·나레이션·원본 파일명·확보 ✓·A/B). 720px 이하에서는 위아래로 쌓고 프레임 최대 320px.

### 보여주기 전 확인

- 브라우저에서 390px와 1440px 두 폭으로 열어 한글 폰트가 Pretendard/Apple SD Gothic Neo로 보이는지 확인한다.
- 프레임 비율이 찌그러지지 않고, 자막이 프레임 밖으로 나가거나 칩과 겹치지 않는지 확인한다.
- A/B 라디오가 키보드로 선택되고, '선택 결과 복사'가 실제 클립보드에 들어가는지 확인한다.
- 표·카드가 가로 스크롤을 만들지 않는지 확인한다(가로 스크롤이 생기면 레이아웃 실패).
- 콘솔 에러 0건, 외부 CDN은 폰트 1개만.

### 기본 CSS 템플릿 (그대로 시작점으로 사용)

```css
:root{
  --ink:#191922; --ink-2:#4b4c57; --ink-3:#7c7d88;
  --line:#eae3df; --bg:#fffbf7; --card:#fff; --accent:#f2674f;
  --safe-top:8%; --safe-bottom:20%;
}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);
  font-family:'Pretendard Variable',Pretendard,'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;
  font-size:15px;line-height:1.65;letter-spacing:-0.005em;-webkit-font-smoothing:antialiased;
  word-break:keep-all;overflow-wrap:anywhere}
h1,h2,h3{margin:0;letter-spacing:-0.03em;line-height:1.3}
.wrap{max-width:1080px;margin:0 auto;padding:24px 20px 40px}
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:24px}
.summary div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
.summary b{display:block;font-size:11px;color:var(--ink-3);letter-spacing:.04em;margin-bottom:2px}
.chapter{margin:28px 0 10px;font-size:17px;font-weight:800}
.cuts{display:grid;gap:14px}
.cut{display:grid;grid-template-columns:300px 1fr;gap:16px;
  background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px}
.frame{position:relative;width:100%;aspect-ratio:9/16;border-radius:12px;overflow:hidden;background:#111}
.frame.is-wide{aspect-ratio:16/9}
.frame img{width:100%;height:100%;object-fit:cover;display:block}
.frame .sub{position:absolute;left:50%;bottom:var(--safe-bottom);transform:translateX(-50%);
  width:86%;text-align:center;font-size:15px;font-weight:800;color:#fff;
  text-shadow:0 2px 6px rgba(0,0,0,.55);line-height:1.35}
.frame .chip{position:absolute;left:8px;top:var(--safe-top);
  background:rgba(0,0,0,.55);color:#fff;font-size:11px;font-weight:700;
  padding:3px 8px;border-radius:999px}
.meta{font-size:12.5px;color:var(--ink-2)}
.meta b{color:var(--ink-3);font-size:10.5px;margin-right:4px}
.ab{display:flex;gap:8px;margin-top:8px}
.ab label{flex:1;display:flex;gap:6px;align-items:center;min-height:44px;
  border:1px solid var(--line);border-radius:10px;padding:7px 9px;font-size:12.5px;cursor:pointer}
.ab label:has(input:checked){border-color:var(--accent);background:#fff3ee}
.ab input{accent-color:var(--accent)}
.bar{position:sticky;bottom:0;display:flex;justify-content:flex-end;gap:8px;
  background:var(--bg);padding:10px 0;border-top:1px solid var(--line)}
.btn{font:inherit;font-size:13px;font-weight:750;padding:10px 15px;min-height:44px;
  border-radius:10px;border:1px solid var(--line);background:#fff;cursor:pointer}
.btn--primary{background:var(--accent);border-color:var(--accent);color:#fff}
@media (max-width:720px){
  .summary{grid-template-columns:1fr 1fr}
  .cut{grid-template-columns:1fr}
  .frame{max-width:320px;margin:0 auto}
}
```

## 내 드라이브 구조 (Codex 매칭용)

> Codex가 원본을 고를 때 쓰는 실제 폴더·파일명 규칙입니다. 공개 문서라 폴더 링크·ID와 브랜드 계약 정보는 넣지 않았습니다. Codex는 연결된 드라이브에서 폴더명으로 찾습니다.

- 위치: Google Drive › 내가 편집한 숏폼 작업본 (everythingtokitty@gmail.com)
- 확인일: 2026-11-30

### 원본을 고르는 순서

- ① 드라이브 루트에서 계정·유형에 맞는 폴더를 먼저 고른다. 맛집 → 맛집 콘텐츠 / 키티·키티트립 → 방구석 키티 & 키티 트립 / 롱폼 → 유튜브, 홍보영상 가로 / 광고 → 브랜드 광고 영상 대행 제작.
- ② 하위 폴더는 캠페인·브랜드·지점 단위다. 파일이 아니라 폴더 이름으로 작업 단위를 판단한다.
- ③ 같은 작업은 파일명 접미사로 단계가 갈린다: 1차 → 2차 → 수정본 → (나레이션 변경·음원 삽입·배경0) → 최종.
- ④ 최종본과 직전 수정본을 함께 열어 무엇이 바뀌었는지(컷·나레이션·음원·배경) 비교한다.
- ⑤ 인사이트 캡처가 있으면 채널별 폴더(인스타그램 / 유튜브·틱톡·블로그)에서 성과를 확인한다.
- ⑥ 폴더나 최종본이 없으면 추측하지 않고 '미확인'으로 기록한 뒤, 드라이브 밖(YouTube 링크)이나 사용자에게 확인한다.

### 폴더

| 폴더 | 무엇이 있나 | 대표 파일 |
| --- | --- | --- |
| `맛집 콘텐츠` | 맛집 숏폼 원본·완성본. 하위 '부엌간' 폴더에 지점별 콘텐츠 11개. | `부엌간/광안리_전단지 컨텐츠.mov`<br>`부엌간/광안점_컨텐츠.mov`<br>`부엌간/마린시티_부엌간.mov`<br>`부엌간/마린시티 부엌간_수정본.mov`<br>`부엌간/마린시티_부엌간 나레이션 변경.mov`<br>`부엌간/마린시티 부엌간2차.mov`<br>`부엌간/부엌간_2차_배경0.mov`<br>`부엌간/음원 삽입 최종.mov`<br>`부엌간/무료식사권.mov`<br>`부엌간/인생 간짜장 2.mov`<br>`부엌간/찐맛집.mov` |
| `방구석 키티 & 키티 트립` | 키티·키티트립 숏폼, 공동구매 캠페인 문서, 채널 인사이트 캡처. | `계정소개서_키티.pdf`<br>`나라홈데코 공동구매/공동구매 제안서.pdf`<br>`나라홈데코 공동구매/260519_카페24_방구석키티 공동구매 판매내역.pdf`<br>`나라홈데코 공동구매/나라홈데코X방구석키티 공구 제안 상품리스트_260331 (1).xls`<br>`나라홈데코 공동구매/059c0ffee9594b47bdc397bc1f4e4ca1.mov`<br>`나라홈데코 공동구매/copy_3D77D72E-CE03-4139-AB47-11C1C6F43E00.mov`<br>`츄파츕스 인사이트/인스타그램/IMG_1488~1496.PNG`<br>`츄파츕스 인사이트/유튜브·틱톡·블로그/IMG_1497~1501.PNG` |
| `유튜브, 홍보영상 가로` | 가로 롱폼·인트로. 방구석키티 롱폼 포함. | `방구석키티_롱폼_키티수건.mp4`<br>`정호오빠본식영상.mov`<br>`정호오빠 세로 영상.mov`<br>`메인 인트로.mov`<br>`MNC인트로.mov` |
| `브랜드 광고 영상 대행 제작` | 브랜드별 광고 대행 작업. 브랜드 폴더 아래 제품·차수 파일. | `(브랜드)/(제품) 브랜드 소개서_v1.pdf`<br>`(브랜드)/메타광고소재_짧은거_서비스.mp4`<br>`(브랜드)/데이무드 1차·2차.mp4`<br>`(브랜드)/슬립무드 1차·2차.mp4` |
| `브랜드별 소재 폴더 (감하다·부녹스·비고핏·엑슬리퍼 등)` | 고객사별 영상 소재·이미지·메타 광고 소재. 훅 이름이 파일명에 그대로 붙는다. | `영상 소재/1번_웨이브.mov`<br>`영상 소재/2번-비밀링크.mov`<br>`영상 소재/3번 최저가.mov`<br>`영상 소재/아니여러분 후킹 + 최저가 후킹.mov`<br>`영상 소재/스트랩하나 바꿨을 뿐인데,.mov`<br>`메타 광고 소재/레퍼모방1.mov`<br>`메타 광고 소재/앞후킹 수정.mov`<br>`메타 광고 소재/피드백 수정1.mov`<br>`이미지/Before.png` |
| `인테리어영상` | 인테리어 콘텐츠. 파일명에 조회수를 붙여 성과를 남김. | `22.4만.mp4`<br>`3.4만 조회수.mp4`<br>`단디 수정본.mp4` |
| `효도기록 · 실버상품` | 효도템·실버 제품 영상. 개인 콘텐츠인지 대행인지 폴더만으로는 미확인. | `효도기록/다이소 효도템 10.MP4`<br>`실버상품/보행기 음원 삽입.mp4`<br>`실버상품/최종.mp4` |

### 파일명 규칙

| 표기 | 뜻 |
| --- | --- |
| 1차 · 2차 | 같은 작업의 시안·수정 차수. 뒤 차수가 최신. |
| 수정본 · 컨텐츠 수정본 | 피드백 반영본. 원본과 비교해 무엇이 바뀌었는지 본다. |
| 나레이션 변경 · 음원 삽입 · 배경0 | 수정 사유가 파일명에 적힌 경우. 사유별로 비교 포인트가 다르다. |
| 최종 · 최종1 · 음원 삽입 최종 | 업로드·납품본. 상위 단계로 보되 수정일로 진짜 최종인지 확인. |
| 피드백 수정1 · 피드백반영2 · 앞후킹 수정 | 후킹·구간 피드백 반영본. 첫 3초 비교에 쓴다. |
| 1번_웨이브 · 2번-비밀링크 · 3번 최저가 | 훅·소구점별 소재. 번호는 테스트 우선순위. |
| 22.4만 · 3.4만 조회수 | 성과(조회수)를 파일명에 기록. 잘 된 소재를 찾는 지표. |
| 메타 광고 소재 · 4:5 광고 소재 · 가로 | 플랫폼·비율 구분. 편집 전에 출력 비율을 먼저 확인. |
| 059c0ffe… · copy_3D77D72E-… · IMG_1497.PNG | 자동 생성 파일명. 열어 확인하기 전엔 최종본으로 취급하지 않는다. |

### 아직 없는 폴더 (미확인으로 기록)

- 애플트립 전용 폴더가 아직 없습니다 — 여행 롱폼은 '방구석 키티 & 키티 트립'과 YouTube 채널에 있습니다.
- 캐릭터모음집 전용 폴더가 없습니다 — 소식·카드뉴스는 /characters/ 아카이브와 캔바가 기준입니다.
- 비더레인보우 영상 폴더가 없습니다 — 제품 사진·주문은 스마트스토어와 구글시트에서 관리합니다.
- 위 세 트랙은 드라이브에 원본이 쌓이면 계정별 폴더를 새로 만들고 같은 규칙(1차/수정본/최종)을 쓰는 걸 권합니다.

### 범위에서 빼는 것

- 회사 업무 폴더(AI 생성형 영상 콘텐츠 안의 회사 하위 폴더)는 사용자 지시대로 범위에서 제외합니다.
- 브랜드 대행 폴더는 참고용이며, 내 계정 콘텐츠로 재편집하지 않습니다.
- 원본과 기존 캡컷 프로젝트는 보존하고, 작업은 복제본에서 합니다.

## 채팅창 분리 운영법

### 계정 채팅 vs 유형 채팅을 나눈다

방구석키티·애플트립·캐릭터모음집·비더레인보우는 '계정 채팅', 맛집·브랜드 광고는 '유형 채팅'입니다. 유형 채팅은 계정이 정해지지 않은 작업이라 경쟁사·타겟이 매번 달라질 수 있습니다.

### 한 채팅에 두 유형을 섞지 않는다

같은 채팅에서 맛집 → 브랜드 광고로 넘어가면 앞선 톤(시즐감·가격 자막)이 광고 시안에 남습니다. 유형이 바뀌면 새 채팅을 엽니다.

### 스킬(SKILL.md)과 가이드를 연결한다

프롬프트 6번에서 만든 유형별 SKILL.md 안에 '상세 가이드: work/codex-account-guides/food.md'처럼 경로 한 줄을 적어 두면, 스킬을 부를 때 가이드까지 같이 읽습니다.

### 새 세션에서 실제로 읽히는지 확인한다

새 채팅에서 호출 문구만 넣고 '지금 읽은 가이드 파일 이름과 첫 3초 훅 5종 중 1번을 말해봐'라고 시켜 확인합니다. 엉뚱한 파일을 읽으면 경로를 다시 지정합니다.

## 갱신 방법

1. `accounts.json`의 해당 트랙을 고친다.
2. `python3 site/accounts-hub/tools/build_data.py`를 실행한다.
3. `work/codex-account-guides/*.md`와 웹 대시보드(`/accounts/`)가 같은 내용으로 갱신된다.

## 주의

- 경쟁사 수치는 공개된 프로필·기사·리서치 글에서 확인한 값이고, 확인 시점을 각 항목에 적었습니다. 팔로워·구독자는 계속 바뀌니 협업 제안 전에는 최신 값으로 다시 확인하세요.
- 확인되지 않은 값은 숫자를 만들지 않고 '미확인'으로 적었습니다.
- 협업 단가·계약 조건·전용 할인코드는 이 공개 문서에 넣지 않았습니다. 그건 계약 메일과 사업 대시보드(/berainbow/)에서 확인하세요.
- 이 문서는 편집 방향 자료입니다. 법적 판단(공정위 표기, 식약처 광고 규제)은 원문 지침과 브랜드 가이드가 우선합니다.
