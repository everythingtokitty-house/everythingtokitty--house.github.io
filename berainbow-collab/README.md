# 🌈 비더레인보우 블로그·클립 공동 작업실

`https://everythingtokitty-house.github.io/everythingtokitty--house.github.io/berainbow-collab/`

은빈 님과 윤아 님이 함께 쓰는 비더레인보우 콘텐츠 페이지입니다.
네이버 블로그(`b_the_rainbow`)와 네이버 클립을 가장 손쉽게 발행하는 것이 목적입니다.

## 들어 있는 것

| 화면 | 내용 |
| --- | --- |
| 🗂 제품 작업실 | 제품 6종 × ① 블로그 초안(복붙) ② 클립 패키지(복붙) ③ 드라이브 사진·영상 링크 ④ GPT 프롬프트 |
| 📊 발행 현황 | 구글 시트 `비더레인보우 블로그·클립 공동 운영 현황` 실시간 읽기 · 상태 칸 바로가기 |
| 📌 같이 쓰는 규칙 | 문체·금지어·블로그 순서·클립 규격·브랜드 컬러·사진 넣는 법 |

## 파일

```
index.html          화면
styles.css          스타일(브랜드 컬러: #BAD7FF · #FBF8F2 · #EFE8DC · #A7B3A0 · #F3D6C7)
app.js              렌더·복사·시트 연동(JSONP) · 시트 칸 바로가기
data/meta.js        블로그·클립·드라이브·시트 주소, 문체·금지어·규칙
data/products-1.js  페를레 · 럭키하프물범히퍼 · 마인링
data/products-2.js  산타 과일 거북이 · 공주시리즈 · 비즈 캐릭터 키링
assets/logo-blue.jpg
```

## 원칙

- **개인·내부 페이지 링크는 넣지 않습니다.** (`/`, `/accounts/`, `/berainbow/`, `/dad/`, `/mom/`, `/characterszip/`, `/guideline-studio/`, `/appletrip/`)
  이 페이지는 윤아 님이 함께 보는 외부 공유용입니다.
- 사진·영상은 **드라이브 원본으로만 연결**합니다(페이지에 복사해 두지 않음). 인물 사진은 초상권 확인된 컷만 게시.
- 가격·재고는 시점에 따라 달라지므로 제품 카드의 확인된 값만 쓰고, 발행 전 스토어에서 다시 확인합니다.

## 배포

```bash
bash scripts/deploy-berainbow-collab.sh            # 검사 + 배포
bash scripts/deploy-berainbow-collab.sh --no-verify
```

배포 스크립트는 `berainbow-collab/` 밖의 파일이 바뀌면 스스로 중단합니다.
