// 대한민국 정통 5인 전략 카드게임 마이티 — 오프라인 가이드 & 인쇄용 5인 점수판 (US Letter, 흑백 레이저 최적화)
// Reproducible open-source print kit for https://mighty.wjkoh.com/?lang=ko

#set page(
  paper: "us-letter",
  margin: (top: 0.52in, bottom: 0.50in, left: 0.62in, right: 0.62in),
  fill: white,
  footer: context [
    #line(length: 100%, stroke: 0.4pt + black)
    #v(2pt)
    #set text(size: 7.8pt, fill: black)
    #grid(
      columns: (1fr, auto),
      [정통 마이티 오프라인 키트 · mighty.wjkoh.com/?lang=ko · 오픈소스 (github.com/wjkoh/mighty)],
      [#counter(page).display("1 / 1", both: true) 페이지],
    )
  ],
)

#set text(
  font: ("Apple SD Gothic Neo", "Helvetica Neue", "Apple Symbols"),
  size: 9.1pt,
  fill: black,
)
#set par(leading: 0.58em, spacing: 0.62em)

#let sec-title(t) = {
  v(5pt)
  text(size: 10.5pt, weight: "bold", fill: black)[#t]
  v(2pt)
}

#let callout(title, body) = block(
  width: 100%,
  inset: (left: 10pt, top: 4.5pt, bottom: 4.5pt, right: 6pt),
  stroke: (left: 2.5pt + black),
  [
    #text(size: 9.1pt, weight: "bold")[#title]
    #v(2pt)
    #body
  ],
)

// ==================== PAGE 1: 오프라인 플레이 가이드 ====================

#grid(
  columns: (1fr, auto),
  align: (bottom, bottom),
  [
    #text(size: 16.5pt, weight: "bold")[정통 마이티 (MIGHTY)]
    #h(7pt)
    #text(size: 9.6pt, weight: "medium")[5인 오프라인 가이드 및 점수판]
  ],
  [
    #text(size: 7.9pt)[US Letter 양면 인쇄 권장 · 긴 쪽 넘김]
  ],
)
#v(3pt)
#line(length: 100%, stroke: 1.2pt + black)
#v(4pt)

#grid(
  columns: (1.02fr, 1.38fr),
  gutter: 14pt,
  [
    #text(size: 10.5pt, weight: "bold")[1. 준비물]
    #v(2.5pt)
    - *트럼프 카드 53장:* 일반 52장 + *조커 1장* (나머지 조커 1장은 제외).
    - *플레이어 5명:* 매 판 경매로 *여당 2명(주공+프렌드) 대 야당 3명*이 바뀝니다.
    - *펜과 2페이지 점수판* (뒷면에 12라운드 5인 제로섬 기록 가능).
    - *점수 카드 20장:* 각 무늬의 *A, K, Q, J, 10*만 각 1점 (2–9와 조커는 0점).
  ],
  [
    #box(stroke: 0.8pt + black, inset: 7pt, width: 100%)[
      #set text(size: 8.1pt)
      #align(center)[*카드 서열 및 특수 카드 변동*]
      #v(3.5pt)
      #table(
        columns: (auto, 1fr),
        stroke: none,
        inset: (x: 4pt, y: 2.2pt),
        [*1위 마이티:*], [기본 *♠A* → ♠ 기루다 시 *♦A*. 모든 카드를 이기는 절대 최강.],
        [*2위 조커:*], [*2–9트릭*에 마이티 외 모두 승리 (*초구 1트릭·막구 10트릭은 힘 0*).],
        [*3위 기루다:*], [으뜸 무늬 *A > K > Q > J > 10 > … > 2*. 일반 무늬를 제압.],
        [*4위 선공:*], [특수 카드·기루다가 없으면 선공 무늬의 가장 높은 카드 승리.],
        [*조커콜:*], [기본 *♣3* → ♣ 기루다 시 *♠3*. 2–9트릭 선공 발동 시 조커를 힘 0으로 강제 소환 (마이티로만 회피 가능).],
      )
    ]
  ],
)

#sec-title[2. 오프라인 진행 순서 (5단계)]

#enum(
  tight: false,
  spacing: 4pt,
  [*분배와 딜 미스:* 5명에게 *10장씩* 나누고 남은 *3장을 바닥패*로 중앙에 뒤집어 둡니다. 경매 전 조커가 없고 ♠A 제외 점수 카드가 1장 이하라면 *딜 미스*를 선언해 다시 나눌 수 있습니다.],
  [*주공 경매:* 딜러 왼쪽부터 *목표 점수(13–20)*와 *기루다(트럼프 무늬)*, 또는 *노기루다(최소 12, ×2배)*를 부르거나 패스합니다. 서열은 *12 NT < 13 무늬 < 13 NT < 14 무늬 …* 순이며, 한 번 패스하면 경매에서 빠집니다. 최고 공약자가 *주공*이 됩니다.],
  [*바닥패 교환:* 주공이 바닥패 3장을 흡수해 13장으로 만든 뒤, 기루다 변경이 필요하면 공약을 올려 바꿉니다 (다른 무늬 +2, 노기루다 +1). 이후 *3장을 비공개로 버리며, 버린 점수 카드도 주공 점수로 계산*됩니다.],
  [*숨은 프렌드 지목:* 주공이 아군 조건 하나를 부릅니다 (보통 *마이티*, *조커*, *기루다 A*, *초구 프렌드*, 또는 1 대 4 *노프렌드 ×2*). *프렌드는 지목된 카드를 낼 때까지 정체를 밝히지 않습니다!*],
  [*10트릭 승부:* 주공이 1트릭(초구)을 선공합니다 (*초구에는 기루다 선공 불가*). 선공 무늬가 있으면 반드시 따라 내며 (마이티·조커는 예외), 조커로 선공하면 원하는 무늬를 지정합니다. 10트릭 종료 후 주공·프렌드·버린 바닥패의 점수 카드를 합산해 정산합니다.],
)

#v(2pt)
#callout[3. 실전 예시 라운드][
  *경매 및 준비:* 내가 *15 하트(♥)*를 불러 주공이 됩니다. 바닥패 3장을 받아 *♦Q, ♦10, ♦4*를 버리고(*안전한 2점 확보* + 다이아몬드 비움), *♠A(마이티)*를 숨은 프렌드로 지목합니다.\
  *핵심 전개:* 1트릭에는 하트를 낼 수 없어 *♠K*로 선공. 2트릭부터 *♥A, ♥K*로 야당 기루다를 뽑습니다. 4트릭에 야당이 *♦A*를 내며 점수 카드 3장이 깔리자 내가 *♥5*로 제압하고, 숨어 있던 파트너가 *♠A(마이티)*를 내 정체를 공개하며 점수를 쓸어 담습니다!\
  *제로섬 정산:* 버린 2점 포함 *총 17/20점* 확보 (공약 15 성공). 기본 단위 = *(17 − 15) + 2×(15 − 13) + 1 = 7*. 정산: *주공 +14*, *프렌드 +7*, *야당 3명 각 −7* (5명 합계 항상 0).
]

#sec-title[4. 제로섬 점수 공식 및 오프라인 실전 팁]

#grid(
  columns: (1.15fr, 1fr),
  gutter: 14pt,
  [
    - *여당 승리 (획득 ≥ 공약):* 기본 = *(획득 − 공약) + 2×(공약 − 기준) + 1* (기준: 무늬 13, NT 12). 배분: 주공 *+2u*, 프렌드 *+1u*, 야당 각 *−1u* (노프렌드 시 *+4u / −1u*).
    - *야당 승리 (획득 < 공약):* 기본 = *공약 − 획득*. 부호 반대로 정산 (주공 *−2u*, 프렌드 *−1u*, 야당 각 *+1u*).
    - *중첩 ×2 배수:* *런*(20점 완승), *백런*(여당 9점 이하), *노기루다*, *노프렌드*.
  ],
  [
    - *약한 10·J·Q를 바닥에 묻어* 안전 점수를 챙기고 짧은 무늬를 비우세요.
    - *2트릭부터 높은 기루다로 탈기*해 야당의 제압(간)을 미리 차단하세요.
    - *조커는 2–8트릭에 활용* (10트릭은 힘 0!) · 야당 조커콜은 초반에 저격하세요.
    - *프렌드는 초반에 숨어* 점수를 밀어주다가 승부처 트릭에 정체를 드러내세요.
  ],
)

// ==================== PAGE 2: 인쇄용 5인 점수판 ====================
#pagebreak()

#grid(
  columns: (1fr, auto),
  align: (bottom, bottom),
  [
    #text(size: 15pt, weight: "bold")[정통 마이티 — 인쇄용 5인 점수판]
  ],
  [
    #text(size: 8.2pt, weight: "bold")[라운드당 20점  ·  제로섬 (+2u / +1u / −1u×3)  ·  ×2: 런·백런·NT·노프렌드]
  ],
)
#v(3pt)
#line(length: 100%, stroke: 1.2pt + black)
#v(5pt)

#grid(
  columns: (1fr, auto, auto),
  gutter: 14pt,
  [#text(size: 8.3pt)[*날짜 / 모임:* #box(width: 160pt, stroke: (bottom: 0.6pt + black))[]]],
  [#text(size: 8.3pt)[*최소 공약:* #box(width: 8pt, height: 8pt, stroke: 0.8pt + black)[] 13 #h(5pt) #box(width: 8pt, height: 8pt, stroke: 0.8pt + black)[] 14]],
  [#text(size: 8.3pt)[#box(width: 8pt, height: 8pt, stroke: 0.8pt + black)[] 초구 마이티 금지]],
)
#v(6pt)

#set text(size: 8pt)
#table(
  columns: (24pt, 46pt, 46pt, 36pt, 1fr, 1fr, 1fr, 1fr, 1fr),
  align: (center, center, center, center, center, center, center, center, center),
  stroke: (x, y) => (
    top: if y == 0 { 1.1pt + black } else if y == 1 { 0.8pt + black } else if y == 13 { 0.9pt + black } else { 0.4pt + black },
    bottom: if y == 13 { 1.1pt + black } else { 0.4pt + black },
    left: if x == 0 { none } else if x == 4 { 0.9pt + black } else { 0.4pt + black },
    right: none,
  ),
  inset: (x: 3pt, y: 9.5pt),
  [*판*], [*공약/무늬*], [*프렌드*], [*득점/20*],
  [*1:* #box(width: 40pt, stroke: (bottom: 0.5pt + black))[]],
  [*2:* #box(width: 40pt, stroke: (bottom: 0.5pt + black))[]],
  [*3:* #box(width: 40pt, stroke: (bottom: 0.5pt + black))[]],
  [*4:* #box(width: 40pt, stroke: (bottom: 0.5pt + black))[]],
  [*5:* #box(width: 40pt, stroke: (bottom: 0.5pt + black))[]],
  [1], [], [], [], [], [], [], [], [],
  [2], [], [], [], [], [], [], [], [],
  [3], [], [], [], [], [], [], [], [],
  [4], [], [], [], [], [], [], [], [],
  [5], [], [], [], [], [], [], [], [],
  [6], [], [], [], [], [], [], [], [],
  [7], [], [], [], [], [], [], [], [],
  [8], [], [], [], [], [], [], [], [],
  [9], [], [], [], [], [], [], [], [],
  [10], [], [], [], [], [], [], [], [],
  [11], [], [], [], [], [], [], [], [],
  [12], [], [], [], [], [], [], [], [],
  [*합계*], [—], [—], [—], [], [], [], [], [],
)

#v(8pt)
#grid(
  columns: (1.28fr, 1fr),
  gutter: 12pt,
  [
    #box(stroke: 0.8pt + black, inset: 7pt, width: 100%)[
      #text(size: 8.3pt, weight: "bold")[제로섬 정산 요약표 (최소 공약 13 기준)]
      #v(3pt)
      #set text(size: 7.9pt)
      - *여당 승:* u = [(획득 − 공약) + 2×(공약 − 13) + 1] × 배수
      - *야당 승:* u = (공약 − 획득) × 배수
      - *2 대 3 정산:* 주공 ±2u · 프렌드 ±1u · 야당 3명 각 ∓1u
      - *1 대 4 단독 (노프렌드 ×2):* 주공 ±4u · 야당 4명 각 ∓1u
      - *검산 팁:* 매 라운드 5명의 점수 합은 항상 *0*이 됩니다!
    ]
  ],
  [
    #box(stroke: 0.8pt + black, inset: 7pt, width: 100%)[
      #text(size: 8.3pt, weight: "bold")[기루다별 마이티 · 조커콜 변동표]
      #v(3pt)
      #set text(size: 7.9pt)
      #table(
        columns: (1fr, 1fr, 1fr),
        align: center,
        stroke: (x, y) => (
          top: if y == 0 { 0.8pt + black } else if y == 1 { 0.5pt + black } else { none },
          bottom: if y == 3 { 0.8pt + black } else { none },
        ),
        inset: (x: 3pt, y: 3.2pt),
        [*기루다*], [*마이티*], [*조커콜*],
        [♥ / ♦ / NT], [*♠A*], [*♣3*],
        [*♠ 스페이드*], [*♦A*], [*♣3*],
        [*♣ 클로버*], [*♠A*], [*♠3*],
      )
    ]
  ],
)
