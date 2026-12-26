# 점주 도구함 웹사이트

컴포즈 매장용 무료 프로그램 소개·다운로드 사이트. 정적 HTML (GitHub Pages).

## 사이트를 고칠 때

먼저 각 프로그램 저장소의 커밋 내역(`git log`)과 코드를 확인하고, 바뀐 기능·화면·설정·설치 경로를 페이지에 반영한다.
소개 문구, 사용 방법, 문제 해결(FAQ), 설치 방법, 버전 표시까지 같이 맞춘다.

| 페이지 | 프로그램 저장소 (`C:\Users\JiHoon\IdeaProjects\`) |
|---|---|
| `apporder-auto-accept.html` | `ComposeAppOrderCPP` (C++ 판. 예전 Java 판 `ComposeAppOrder` 는 안 씀) |
| `deposit.html` | `ComposeDeposit` |
| `kiosk-auto-start.html` | `Compose-KioskAutoRun` |
| `margin-check.html` | 웹사이트 https://margincheck.store |
| 메뉴 원가 계산기 (`index.html` 카드, 각 페이지 '다른 프로그램') | `profit-calculator` |
| 본사 공지 검색 (`index.html` 맨 아래 카드, 각 페이지 '다른 프로그램') | `notice-search` (https://notice-finder.duckdns.org) |

- 릴리스 버전·날짜·크기: https://github.com/coffee-manager/deploy/releases. 페이지의 `data-r` 기본값도 최신으로 맞춘다.
- 앱오더 대표 그림 `img/apporder/auto-accept.svg` 는 실제 화면이 아닌 그림이라 프로그램 화면이 바뀌어도 그대로 둔다.
- 마진체크 화면은 `https://margincheck.store/analyze?demo` 를 1280×860, 배율 1.5 로 캡처한다.
- 휴대폰용 사진은 `*-m.png` 로 따로 둔다. PC용 사진을 바꾸면 같이 바꾼다. 마진체크와 원가 계산기는 390px 너비, 배율 2 로 캡처하고, `members-m.png` 는 `members.png` 의 회원명·휴대폰 번호·잔액 칸만 자른다.
- 홍보물 만들기(`deposit.html`)의 컵 사진 `img/deposit/promo-cups.webp` 와 `js/promo-picture.js` 의 글자 크기·위치는 `img/deposit/promo-print.png` 에서 가져왔다. 원본이 바뀌면 같이 맞춘다. `js/promo-picture.js` 나 `js/promo.js` 를 고치면 `deposit.html` 의 `?v=` 를 올린다.
- 앱오더 메모리 수치(약 6MB)는 v2.0.11 을 개발 PC(윈도우 11)에서 포스기 화면 크기 1024×768 로 맞춰 띄우고, 작업 관리자의 메모리(개인 작업 집합)로 잰 값이다. 1920×1080 은 약 10MB.
- '최근 바뀐 점'은 릴리스 설명을 적힌 그대로 보여 준다.
- `css/site.css` 나 `js/site.js` 를 고치면 모든 페이지의 `?v=` 를 함께 올린다.
- 글은 개조식으로 쓴다. 프로그램 순서는 바꾸지 않는다.
- 후원 쪽 글은 예외로 항상 친절한 존댓말로 쓴다. 후원 페이지 전체, 각 페이지 맨 아래 안내, 공유할 때 보이는 설명, 버튼을 누르면 뜨는 알림까지다.
- 자동 업데이트·Java 안내 문구는 넣지 않는다.
