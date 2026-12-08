# 📋 가이드라인 스튜디오 (`/guideline-studio/`)

브랜드 × 제품 × **협업 인플루언서별로 다른** 인스타그램 릴스 콘텐츠 가이드라인을 보여주고, 새 가이드라인은 클로드 프롬프트로 만들어 붙여넣는 페이지입니다.

- 라이브: https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/guideline-studio/
- 원본: `site/guideline-studio/`
- 배포: `bash scripts/deploy-guideline-studio.sh`

## 화면

### ① 📖 가이드라인 보기
상단에서 **브랜드 → 제품 → 협업 인플루언서(@계정)** 를 차례로 누르면, 그 계정 기준으로 다시 쓴 가이드라인이 열립니다.

맨 위 핵심 카드 4단:

| | 섹션 | 내용 |
|---|---|---|
| 01 | 🎯 후킹이 되는 인트로 | 5초 이내 훅 멘트 · 자막 예시 · 첫 앵글 · 내레이션 · 왜 이 계정에서 먹히는지 |
| 02 | 🎬 참고할 만한 레퍼런스 | 클릭되는 인스타 링크 3개 + "이렇게 바꿔 쓰기" 포인트 + 열어서 확인할 것 |
| 03 | #️⃣ 필수 해시태그 & 태그 계정 | 필수 태그 8개 · 공식 계정 · 계정별 추가 추천 (원클릭 복사) |
| 04 | ⚠️ 주의사항 | 길이 · 표기 · 부정 리뷰 · 효능 표현 · 2차 활용/유지기간 · 제출물 · 일정 |

아래 접기 섹션: **🎬 전체 연출 흐름**(바디 장면 + 아웃트로), **📦 캠페인 기본 정보**(제공 · 상세페이지 · 업로드 기간 · 초안 · 장소 · 미션 · USP · 키워드).

복사 버튼: 카드별 복사, `📋 가이드 전체 복사`(텍스트 한 번에).

### ② 🛠 새 가이드라인 만들기
링크만 있으면 됩니다. 클로드가 직접 찾아서 채우고, 사람은 확인만 해요.

1. **제품 상세페이지 링크** — 맨 위 칸 하나. 비워두면 클로드가 페이지를 열어 **브랜드명 · 제품명 · 가격/혜택 · 핵심 소구점(USP) 3~4개 · 타겟 키워드 5개**를 직접 추출합니다.
2. **인플루언서 계정 링크 또는 @아이디** — `@everything_to_kitty` 나 `https://www.instagram.com/everything_to_kitty/` 둘 다 됩니다. 클로드가 프로필·최근 게시물/릴스를 보고 **카테고리 · 계정 특징 · 캡션 멘트 스타일/톤 · 주력 콘텐츠**를 분석합니다.
3. 나머지(브랜드명 · 제품명 · USP · 타겟 키워드 · 일정/미션 · 계정 카테고리 · 톤)는 **접어둔 `선택` 칸**입니다. 비워두면 링크에서 자동 추출되고, 직접 지정하고 싶을 때만 열어 적습니다 (톤 프리셋 4개: 🎀 캐릭터/덕후 · 💄 뷰티/성분 · 🏡 일상/감성 · 😂 밈/시트콤).
4. `📋 클로드 프롬프트 생성 및 복사` → 클로드에 붙여넣기. 빈 칸이 있으면 프롬프트 안에 "먼저 상세페이지를 열어 … / 먼저 계정을 확인해 …" 지시가 자동으로 들어갑니다.
5. 나온 JSON을 `✨ 결과 JSON 붙여넣기 → 바로 보기`에 붙여넣으면 **뷰어에 바로 추가**되고 이 브라우저(localStorage `gs.custom.v1` — 붙여넣기로 생긴 브랜드·제품·가이드라인 묶음)에 저장됩니다.
6. 모두에게 보이게 하려면 `guidelines.json 업데이트용 복사` → `data/guidelines.json`에 붙여넣고 커밋(또는 `파일로 내려받기`).

생성된 가이드라인의 `협업 계정` 카드에는 클로드가 분석한 **카테고리 · 캡션 스타일 · 주력 콘텐츠**가 함께 표시되고, 계정 링크를 넣었다면 `계정 열기 ↗` 링크가 붙습니다. 값이 없는 예전 샘플 데이터는 그 항목만 숨겨서 그대로 보입니다.

`⚡ API 즉시 생성`은 데이터가 20~30건 쌓인 뒤 열 예정이며, 지금은 위 무료 방식만 동작합니다.

## 데이터 구조 (`data/guidelines.json`)

```jsonc
{
  "version": "1.0",
  "updatedAt": "2026-12-08",
  "brands":     [ { "id", "name", "nameEn", "emoji", "accent", "category", "officialHandle" } ],
  "products":   [ { "id", "brandId", "name", "sub", "line", "sample",
                    "campaign": { "title", "offer", "detailUrl", "uploadWindow", "draftDue",
                                  "period", "place", "hours", "mission[]", "usps[]", "keywords[]" } } ],
  "guidelines": [ { "id", "brandId", "productId", "sample",
                    "influencer": { "handle", "url", "name", "preset", "presetLabel", "tone", "category",
                                    "captionStyle", "mainContent", "audience", "style[]" },
                    "musts": [],
                    "hook": { "line", "caption", "firstShot", "narration", "why" },
                    "references": [ { "url", "label", "group", "point", "check" } ],
                    "hashtags": { "required": [], "accounts": [], "optional": [] },
                    "cautions": [ { "type": "length|expression|rights|submit|schedule", "title", "detail" } ],
                    "flow": { "body": [ { "time", "title", "shot", "caption", "narration" } ],
                              "outro": { "time", "title", "shot", "caption", "narration" } } } ]
}
```

- 제품 하나에 가이드라인을 여러 개 두고 `influencer.handle`로 구분합니다. 계정을 추가하려면 같은 `productId`로 guideline을 하나 더 넣으면 선택기에 자동으로 뜹니다.
- 브랜드·제품·가이드라인 id는 영문 slug를 권장합니다. 붙여넣기로 만든 항목은 이름에서 자동 생성됩니다.
- `sample: true`는 화면에 `샘플 데이터` 배지로 표시됩니다.

## 샘플 데이터

- **CJ웰케어 / 초코캣 하루한알 건강구미 (산리오 냥냥클럽 팝업)** — 사용자가 준 `[CJ 웰케어] 산리오 냥냥클럽 팝업 가이드라인` 시트의 캠페인 정보 · 미션 · USP · 레퍼런스 링크 · 필수 태그 · 주의사항을 그대로 반영했습니다(2026.10.30~11.22 캠페인, 참고용 샘플).
  - `@everything_to_kitty` — 캐릭터·덕후 언박싱 톤
  - `@daily_wellness_log` — 건강 루틴·성분 리뷰 톤 (같은 제품, 다른 훅·연출 비교용)
- **닥터 칸나 랩 / 시카 베리어 진정 세럼** — 브랜드 전환 시연용 **예시(가상)** 데이터. 레퍼런스는 실제 게시물이 아니라 인스타그램 해시태그 탐색 링크입니다.

> 레퍼런스 카드의 `label`/`point`는 시트에 적힌 묶음(인트로 / 바디~아웃트로)을 기준으로 쓴 안내문입니다. 실제 게시물 내용과 다르면 링크와 문구를 운영자가 바로 고쳐 주세요.

## 개인정보 · 공유 범위

이 페이지는 인플루언서·클라이언트에게 링크로 공유될 수 있습니다. 운영자의 다른 사이트(개인 아카이브, 사업 대시보드, 계정 대시보드)로 가는 링크나 언급을 넣지 않습니다. 외부 링크는 인스타그램 게시물·상세페이지처럼 캠페인에 필요한 주소만 둡니다.

## 검증

```bash
python3 site/guideline-studio/tools/dom_smoke_test.py
```

QuickJS 최소 DOM으로 실제 `app.js`를 돌려 다음을 확인합니다: 데이터 로드, 3단 선택기 클릭 전환, 계정별 훅·톤·해시태그 차이, 4단 카드 렌더, 연출 흐름·캠페인 정보, 복사 버튼, 프롬프트 생성(필수값 검증·JSON 스키마), JSON 붙여넣기→뷰어 추가·localStorage·병합 JSON, 붙여넣은 HTML의 텍스트 처리, 금지 링크·`innerHTML` 미사용.
