/* 비더레인보우 블로그·클립 공동 작업실 — 사이트 정보·브랜드 기준 */
window.BRB_META = {
  version: "2026-12-13",
  brand: "비더레인보우",
  logo: "./assets/logo-blue.jpg",
  blog: { name: "비더레인보우 작업일기", handle: "b_the_rainbow", url: "https://m.blog.naver.com/b_the_rainbow", write: "https://blog.naver.com/b_the_rainbow" },
  clip: { url: "https://clipcreators.naver.com/web", app: "네이버앱 → 클립 탭 → + 만들기" },
  drive: { id: "1BD13YLD5tEUqd2WRrSBZIQzRX6qevSAg", url: "https://drive.google.com/drive/folders/1BD13YLD5tEUqd2WRrSBZIQzRX6qevSAg" },
  sheet: {
    id: "1yM2Bqq1mh9hqIHjY_Ubq0nLXR3ttba-w_tbtc3oqGSg",
    url: "https://docs.google.com/spreadsheets/d/1yM2Bqq1mh9hqIHjY_Ubq0nLXR3ttba-w_tbtc3oqGSg/edit",
    tab: "발행 현황",
    rowStart: 2
  },
  styles: {
    colors: [
      { name: "시그니처 블루", hex: "#BAD7FF", use: "BI · 강조" },
      { name: "크리미 아이보리", hex: "#FBF8F2", use: "배경 50%" },
      { name: "페를레 진주", hex: "#EFE8DC", use: "웨딩·진주" },
      { name: "뮤티드 세이지", hex: "#A7B3A0", use: "행운 라인" },
      { name: "소프트 피치", hex: "#F3D6C7", use: "공주·비즈" }
    ],
    tone: [
      "차분한 정보형 해요체 (~해요, ~인데요, ~추천드려요). 감탄·과장 최소.",
      "한 줄에 한 호흡 — 8~14자 단위로 줄을 끊고, 문단 사이에 빈 줄.",
      "인사 3줄(안녕하세요:) / 소중한 순간을 더욱 특별하게 만들어 주는 / 핸드메이드 주얼리 브랜드, / 비더레인보우(B.the rainbow) 입니다. ♡)로 시작.",
      "본문은 '> 1. 소제목' 인용구 3~5개로 나누고, 각 소제목 아래 3~6문단.",
      "마무리 2문단 + 해시태그. 가격은 확인된 값만, 없으면 링크로 안내."
    ],
    banned: [
      "헬로키티·산리오·리멘트 등 다른 IP 이름 (비더레인보우 라인업에서 분리됨)",
      "치료·효과·의학적 표현 (피부·알레르기 '완치' 등)",
      "'최고', '1위', '완벽', '무조건' 같은 단정형 과장",
      "확인되지 않은 소재 표기 — 925는 각인·소재가 확인된 상품만, 도금은 도금으로",
      "가격을 추측해 쓰기 — 확인된 값(아래 제품 카드)만, 애매하면 생략"
    ]
  },
  clipRules: [
    "세로형(9:16) 서비스 — 가로 원본은 캡컷에서 9:16으로 리프레임해 주세요.",
    "휴대폰 앱은 최대 1분 30초, PC(clipcreators.naver.com/web)는 3분 초과 ~ 최대 7시간·8GB.",
    "본문 최대 3,000자, 해시태그 최대 5개(#과 _ 외 특수문자·이모지는 태그에 안 들어감).",
    "올린 뒤에는 영상 자체를 고칠 수 없어요 — 길이·자막·자간을 등록 전에 확인.",
    "커버 이미지·카테고리·정보 태그를 꼭 채우면 노출에 도움이 돼요.",
    "'콘텐츠 링크'에 같은 제품 블로그 글을 붙이면 클립→블로그로 이어집니다.",
    "광고·협찬, AI로 만든 목소리·영상이 들어가면 해당 설정을 켜 주세요."
  ],
  blogRules: [
    "제목: 검색어 + 궁금증 (예: '결혼식 진주 세트, 3종으로 준비하는 법')",
    "분량 1,200~1,800자, 사진 5~8장, 소제목 인용구 3~5개",
    "사진은 본문 중간에 [사진 N: 파일명] 위치대로 넣고, 사진 아래 한 줄 설명을 넣으면 체류시간이 늘어요.",
    "같은 제품을 또 쓰지 않도록 '발행 현황' 시트의 블로그 링크를 먼저 확인해 주세요.",
    "발행 후 시트의 '블로그 링크' 칸에 글 주소를 붙여 넣으면 끝!"
  ]
};
