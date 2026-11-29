# 🎬 계정별 편집·경쟁사 가이드 (`/accounts/`)

방구석키티·애플트립·캐릭터모음집·비더레인보우 4개 계정과 맛집·브랜드 광고 2개 유형의
타겟, 경쟁사 비교, 첫 3초 훅 5종, 자막·사운드·컷 규칙, 금지사항, 실제 드라이브 레퍼런스,
Codex 연결 프롬프트를 한 화면에 모은 대시보드입니다.

## 구조

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 골격 (탭·연결 카드·드라이브 카드·패널) |
| `styles.css` | 모바일 우선 스타일 (390px ~ 1440px) |
| `app.js` | 데이터를 받아 탭·섹션 렌더, 복사·다운로드 |
| `data/accounts.json` | 대시보드·가이드 공통 데이터 (빌드 산출물) |
| `data/accounts.js` | `file://` 로 열 때를 위한 같은 데이터의 JS 사본 |
| `guides/*.md` | Codex 작업 폴더에 넣는 가이드 6개 + README (배포 사본) |
| `tools/build_data.py` | `work/codex-account-guides/accounts.json` → 사이트 데이터 + guides 생성 |

원본(Single Source of Truth)은 `work/codex-account-guides/accounts.json` 입니다.
대시보드와 `.md` 가이드는 여기서 생성되므로 내용이 항상 같습니다.

## 갱신

```bash
python3 site/accounts-hub/tools/build_data.py   # 데이터·가이드 재생성
bash scripts/deploy-accounts-hub.sh             # 검수 후 /accounts/ 배포
```

## 운영 메모

- 경쟁사 수치는 공개 프로필·기사·리서치 글에서 확인한 값이고 확인 시점을 항목마다 적었습니다.
- 확인되지 않은 값은 숫자를 만들지 않고 `미확인`으로 표기합니다.
- 드라이브 폴더 링크·ID와 브랜드 계약 정보, 협업 단가·전용 코드는 공개 문서에 넣지 않았습니다.
- 공정위 표기, 식약처 광고 규제 등 법적 판단은 원문 지침과 브랜드 가이드가 우선입니다.
