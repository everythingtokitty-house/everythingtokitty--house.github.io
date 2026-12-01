# 🤝 캐릭터모음집 공동 대시보드 (`/characterszip/`)

인스타그램 **@characters_zip (은빈)** 과 네이버 블로그 **'너의 최애는 누구야?' (예디터, 친구)** 를 함께 운영하기 위한 공동 콘텐츠 대시보드입니다.

- 라이브: https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/characterszip/
- 원본: `site/characterszip/`
- 배포: `bash scripts/deploy-characterszip.sh`

## 쓰는 순서

1. **🧩 콜라보 54건** — `/characters/` 아카이브(`../characters/data/collabs.json`)를 그대로 읽어 캐릭터·지역·미작성·검색으로 좁힙니다. 카드에서 `✍️ 이 소식으로 글쓰기`를 누르면 바로 생성 화면으로 갑니다.
   - 상단 바로가기: `🎀 캐릭터 콜라보`(아카이브) · `📝 블로그 바로가기`(blog.naver.com/characterszip) · `📸 인스타 바로가기`(@characters_zip)
2. **✍️ 글 생성** — 선택한 콜라보 값(제목·브랜드·가격·구성·기간·판매처·특징·링크)으로
   - 예디터 블로그 글 초안: **제목 3안 + 도입부 + 기본 정보 + 라인업 포인트 + 상품 블록 + 하단 4단 섹션**
   - 은빈 인스타: **릴스 대본(25~45초) + 캡션** — 실제 `@characters_zip` 최신 피드 공식 6단(2026-12-01 개편)
     `① 1줄 훅(이모지 + ?! + 브랜드 X 캐릭터)` → `② 덕후 공감 2줄` → `③ 라인업 불릿 + 일정 + '싹- 정리했습니다!'` → `④ 마지막 장까지 넘겨보세요!` → `⑤ 원픽 질문 + @characters_zip 팔로우·댓글 CTA` → `⑥ 저장 유도 + 해시태그 5개`
     (10월 초 구버전이던 `📣/📌/🛍️/💰/🎁/👉` 정보표 나열은 쓰지 않습니다. 가격·기간이 없으면 그 문장을 빼고 만듭니다.)
   - **AI 프롬프트**: 클로드·GPT에 붙여 더 풍성하게 다시 쓰는 용도
   - 글상자에서 바로 고쳐 쓰고 `📋 복사`. `📒 현황에 추가`로 현황판에 넘깁니다.
3. **📒 업로드 현황** — 누가(은빈·인스타 / 친구·블로그) 무엇을 언제(업로드일) 어떤 상태(예정/작성중/발행완료)로 올렸는지, 게시물 URL·메모까지 등록·수정·필터. 각 콜라보 카드에는 블로그/인스타 `미작성·작성중·완료` 배지가 붙습니다.
4. **📊 블로그 분석** — 예디터 블로그의 제목 공식·도입부·본문 호흡·상품 블록·하단 4단 섹션·금지사항과 최근 발행 글 7건(실제 URL).
5. **🔄 동기화** — 브라우저 localStorage에 저장되고, **구글 시트 ‘캐릭터모음집 공동 업로드 현황’(웹 앱)에 기본 연결**되어 있어 따로 설정 없이 두 사람 화면이 자동으로 맞춰집니다. 화면을 열 때·현황 탭을 열 때·1분마다 시트에서 최신 내용을 가져오고, 등록·수정·삭제하면 바로 시트로 보냅니다. 카톡 공유용 현황 코드(압축 base64)는 시트 없이 한 번만 주고받을 때 씁니다.

## 데이터 파일

| 파일 | 내용 |
|---|---|
| `data/board.json` | 초기 공유 현황(최근 블로그 발행 7건). 처음 열 때 localStorage로 복사되고, 이후에는 각자 기기 값이 우선합니다. 삭제한 초기 항목은 `deleted` 목록에 남겨 다시 살아나지 않습니다. |
| `data/blog-profile.json` | 예디터 블로그 분석(제목 공식·도입부·본문·상품 블록·하단 4단·금지사항·최근 글). 생성기 프롬프트와 분석 탭이 이 파일을 읽습니다. |
| `../characters/data/collabs.json` | 54건 콜라보 원본(캐릭터 콜라보 아카이브). 이 사이트는 복사본을 두지 않고 매번 읽습니다. |

## 저장 키

- 현황: `czip.board.v1` (localStorage)
- 구글 시트 URL: `czip.sheets.url` (localStorage, 비어 있으면 기본 웹 앱 URL 사용 / `off` 면 시트 연결 끔)

## 구글 시트 동기화 (기본 연결됨)

- 시트: <https://docs.google.com/spreadsheets/d/1akZ9rXJO8vqJPQG7vMvOvhXiZLsM9PtkX1BwJtIwQtw/edit> — 탭 이름 `board`, 열 9개 `id, channel, collabId, topic, date, status, url, memo, updated`
- 웹 앱(Apps Script): `site/characterszip/app.js`의 `DEFAULT_SHEET_URL`. 코드는 같은 파일의 `APPS_SCRIPT`(화면 `동기화 → 📜 Apps Script 코드`)가 원본입니다. 실행 계정 `everythingtokitty@gmail.com`, 액세스 `모든 사용자`.
- 동작: `doGet`/`doPost({action:'pull'})` = 전체 읽기, `doPost({action:'sync', entries, deleted})` = id·`updated` 기준 병합 저장(지운 id는 `deleted`로 함께 보내 시트 행도 삭제, `LockService`로 동시 쓰기 직렬화).
- 사이트 쪽: 첫 로드·현황 탭 진입·창 포커스·1분마다 자동 pull, 등록/수정/삭제 시 자동 push. 시트에서 온 항목 중 이 기기에서 지운 id(tombstone)는 되살리지 않습니다.
- 연결을 끄려면 동기화 탭의 URL 칸을 비우고 저장(로컬 `czip.sheets.url` = `off`).

## 검수

```bash
python3 site/characterszip/tools/audit_site.py    # 데이터·문구·연결 검수
python3 site/characterszip/tools/dom_smoke_test.py  # QuickJS DOM 스모크 테스트 (생성기 포함)
python3 site/characterszip/tools/preview_gen.py sanrio-01 blog   # 생성 결과 눈으로 확인
```

## 갱신

- 콜라보가 늘면 `/characters/` 아카이브만 갱신하면 이 사이트도 자동으로 따라갑니다(복사본 없음).
- 블로그 스타일이 바뀌면 `data/blog-profile.json`을 고칩니다.
- 문구·템플릿은 `generator.js`, 화면·동기화는 `app.js`에 있습니다.
