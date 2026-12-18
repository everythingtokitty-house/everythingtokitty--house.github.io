# 🎀 방구석키티 자료나눔

방구석키티(`@everything_to_kitty`) 팔로워·지인용 **자료나눔 페이지**입니다.
사진 · 배경화면 · AI 프롬프트 아카이브를 모바일 카드형으로 보여 주고, 프롬프트는 원클릭 복사, 이미지는 크게 보기·저장을 지원합니다.

- 인스타그램: https://www.instagram.com/everything_to_kitty/
- 페이지 구성: 모두 공개용이며, 내부·개인 페이지로 가는 링크는 넣지 않습니다. 외부 링크는 위 인스타그램 하나뿐입니다.

## 폴더 구성

```
kitty-share/
├─ index.html               페이지 뼈대
├─ styles.css               화이트 + 연분홍(#FFF5F7, #FF6B8B, #1A1A1A) 미니멀 매거진 스타일
├─ app.js                   필터·검색·복사·다운로드·확대 모달·토스트
├─ manifest.webmanifest     홈 화면 추가용
├─ data/
│  ├─ items.json            ★ 자료 데이터 원본 (여기만 수정)
│  └─ items.js              items.json을 window.__KITTY_SHARE_DATA__로 감싼 사본 (자동 생성)
├─ assets/                  나눔용 사진·이미지 파일 저장 폴더
└─ tools/sync-items-js.py   items.json → items.js 동기화 + 기본 검증
```

## 자료 추가하는 법

`data/items.json`의 `items` 배열에 항목을 추가합니다.

### 1) 기본 프롬프트 (`type: "prompt"`)

```json
{
  "id": "prompt-001",
  "type": "prompt",
  "title": "자료 제목",
  "date": "2026-12-18",
  "tags": ["프롬프트", "키티"],
  "description": "한 줄 설명",
  "promptText": "복사될 프롬프트 전문"
}
```

### 2) 가이드형 프롬프트 — 여러 섹션 + 프롬프트 여러 개

`promptText` 대신 `highlights` / `steps` / `prompts` / `cautions`를 넣으면 가이드 카드로 표시됩니다. `prompts`의 각 프롬프트에는 각각 `📋 프롬프트 복사` 버튼이 붙습니다. `featured: true`면 데스크톱에서 카드가 전체 너비를 차지합니다.

```json
{
  "id": "guide-001",
  "type": "prompt",
  "featured": true,
  "title": "가이드 제목",
  "date": "2026-12-18",
  "tags": ["프롬프트"],
  "description": "가이드 소개 문장",
  "highlights": ["핵심 1", "핵심 2"],
  "steps": ["순서 1", "순서 2"],
  "prompts": [
    { "label": "프롬프트 1 — 범용", "text": "복사될 프롬프트 전문" },
    { "label": "프롬프트 2 — 예시", "text": "복사될 프롬프트 전문" }
  ],
  "cautions": ["주의 1", "주의 2"]
}
```

### 3) 사진·이미지 (`type: "image"`)

```json
{
  "id": "image-001",
  "type": "image",
  "title": "배경화면 제목",
  "date": "2026-12-18",
  "tags": ["배경화면", "키티"],
  "description": "한 줄 설명",
  "imageUrl": "./assets/example.jpg",
  "downloadName": "방구석키티-배경화면-01.jpg"
}
```

| 필드 | 필수 | 설명 |
|---|---|---|
| `id` | 권장 | 항목 고유 ID (중복 금지) |
| `type` | 필수 | `"prompt"` 또는 `"image"` |
| `featured` | 선택 | `true`면 데스크톱에서 전체 너비 카드 |
| `title` | 필수 | 카드 제목 |
| `date` | 권장 | `YYYY-MM-DD` |
| `tags` | 권장 | 문자열 배열 (`#` 없이) |
| `description` | 권장 | 카드 설명 (검색 대상) |
| `promptText` | prompt 필수* | 단일 프롬프트 표시 + `📋 프롬프트 복사` 대상 |
| `prompts` | 선택 | `[{ label, text }]` — 프롬프트별 복사 버튼 |
| `highlights` | 선택 | 핵심 포인트 목록 |
| `steps` | 선택 | 진행 순서 목록 (번호 뱃지) |
| `cautions` | 선택 | 주의할 점 목록 |
| `imageUrl` | image 필수 | 미리보기 이미지 경로 (예: `./assets/파일명.jpg`) |
| `downloadName` | 권장 | `⬇️ 이미지 저장` 시 저장될 파일명 |

\* `prompts`를 쓰면 `promptText`는 생략할 수 있습니다.

이미지 파일은 `site/kitty-share/assets/`에 넣습니다.

## 배포

```bash
bash scripts/deploy-kitty-share.sh
```

1. `data/items.json` → `data/items.js` 자동 동기화·검증
2. 내부 링크 0건 · 허용 외부 URL 없음 · `noindex` 없음 안전 점검
3. 저장소 `kitty-share/` 폴더로 동기화 (폴더 밖 변경 0건 확인)
4. `main` · `gh-pages` 브랜치에 함께 푸시 후 HTTP 200·내용 반영 확인

`items`가 비어 있으면 페이지에는 "🎀 첫 번째 나눔 자료를 준비 중이에요" 안내 카드가 표시됩니다.
