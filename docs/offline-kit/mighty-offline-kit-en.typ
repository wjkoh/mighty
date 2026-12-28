// Classic 5-Player Mighty (마이티) — Offline Play Guide & Printable Scorecard (US Letter, Monochrome Laser Optimized)
// Reproducible open-source print kit for https://mighty.wjkoh.com

#set page(
  paper: "us-letter",
  margin: (top: 0.52in, bottom: 0.50in, left: 0.60in, right: 0.60in),
  fill: white,
  footer: context [
    #line(length: 100%, stroke: 0.4pt + black)
    #v(2pt)
    #set text(size: 7.8pt, fill: black)
    #grid(
      columns: (1fr, auto),
      [Mighty Offline Play Kit · mighty.wjkoh.com · Open Source (github.com/wjkoh/mighty)],
      [Page #counter(page).display("1 / 1", both: true)],
    )
  ],
)

#set text(
  font: ("Helvetica Neue", "Helvetica", "Apple Symbols"),
  size: 9.2pt,
  fill: black,
)
#set par(leading: 0.52em, spacing: 0.62em)

#let sec-title(t) = {
  v(5pt)
  text(size: 10.6pt, weight: "bold", fill: black)[#t]
  v(2pt)
}

#let callout(title, body) = block(
  width: 100%,
  inset: (left: 10pt, top: 4.5pt, bottom: 4.5pt, right: 6pt),
  stroke: (left: 2.5pt + black),
  [
    #text(size: 9.2pt, weight: "bold")[#title]
    #v(2pt)
    #body
  ],
)

// ==================== PAGE 1: OFFLINE PLAY GUIDE ====================

#grid(
  columns: (1fr, auto),
  align: (bottom, bottom),
  [
    #text(size: 17pt, weight: "bold", tracking: 0.4pt)[MIGHTY]
    #h(7pt)
    #text(size: 9.8pt, weight: "medium")[5-Player Offline Guide & Scorecard]
  ],
  [
    #text(size: 8.1pt)[Print double-sided (US Letter) · Flip on long edge]
  ],
)
#v(3pt)
#line(length: 100%, stroke: 1.2pt + black)
#v(4pt)

// What You Need + Signature Cards side-by-side
#grid(
  columns: (1.05fr, 1.35fr),
  gutter: 14pt,
  [
    #text(size: 10.6pt, weight: "bold")[1. What You Need]
    #v(2.5pt)
    - *One 53-card deck:* standard 52 cards *plus 1 Joker* (remove the 2nd Joker).
    - *Five players:* dynamic *2 vs. 3* teams each round (Declarer + Secret Friend vs. 3 Defenders).
    - *Pen and Page 2* (12-round zero-sum scorecard on reverse).
    - *20 Point Cards:* only *A, K, Q, J, 10* in each suit score *1 pt each* (20 total). Cards 2–9 and Joker score 0.
  ],
  [
    #box(stroke: 0.8pt + black, inset: 7pt, width: 100%)[
      #set text(size: 8.3pt)
      #align(center)[*Card Power Hierarchy & Special Shifts*]
      #v(3.5pt)
      #table(
        columns: (auto, 1fr),
        stroke: none,
        inset: (x: 4pt, y: 2.2pt),
        [*\#1 Mighty:*], [*♠A* normally → shifts to *♦A* when ♠ is Giruda. Beats everything.],
        [*\#2 Joker:*], [Beats all except Mighty on *Tricks 2–9* (*0 power* on Tricks 1 & 10).],
        [*\#3 Giruda:*], [Trump suit *A > K > Q > J > 10 > … > 2*. Beats plain suits.],
        [*\#4 Lead Suit:*], [Highest card of the led suit wins if no special/Giruda played.],
        [*Joker Call:*], [*♣3* normally → shifts to *♠3* when ♣ is Giruda. Led on Tricks 2–9, forces Joker out with 0 power (unless Mighty is played).],
      )
    ]
  ],
)

#sec-title[2. Step-by-Step Real-World Play (5 Phases)]

#enum(
  tight: false,
  spacing: 4pt,
  [*Deal & Deal Miss:* Deal *10 cards* to each of the 5 players and place *3 cards face-down* in the center as the *Kitty*. Before bidding, any player holding no Joker and at most 1 non-♠A point card may declare a *Deal Miss* for a fresh deal.],
  [*Auction (Bidding):* Starting left of the dealer, bid a *point target (13–20)* and *Giruda (trump suit)*, or *No-Giruda (min 12, ×2 score)*, or *Pass*. Bids ascend strictly (`12 NT < 13 suit < 13 NT < 14 suit …`). Once you pass, you exit the auction. Highest bidder becomes *Declarer*.],
  [*Kitty Exchange:* Declarer picks up the 3 Kitty cards (13 in hand), may switch Giruda (raising the bid by *+2* for a new suit or *+1* for No-Giruda), and buries *3 cards face-down*. *Any buried point cards count for Declarer.*],
  [*Call a Secret Friend:* Declarer names one hidden ally condition: usually a card (*Mighty*, *Joker*, or *Giruda A*), *First Trick Winner*, or *No-Friend* (solo 1 vs. 4 for ×2). *The Friend stays silent* until the called card is played!],
  [*Play 10 Tricks:* Declarer leads Trick 1 (*cannot lead Giruda on Trick 1* unless holding only Giruda). Going clockwise, players *must follow the led suit* (Mighty and Joker may always be played). Leading the Joker lets you name any suit for others to follow. After Trick 10, count point cards captured by Declarer + Friend + buried Kitty against the bid.],
)

#v(2pt)
#callout[3. Real-World Worked Example Round][
  *Auction & Setup:* You bid *15 ♥ Hearts* and win Declarer. You pick up the 3 Kitty cards, bury *♦Q, ♦10, ♦4* (banking *2 safe points* and voiding Diamonds), and call *♠A (Mighty)* as your secret Friend.\
  *Key Tricks:* On Trick 1 you lead *♠K* (cannot lead ♥ Giruda on Trick 1). On Trick 2 you lead *♥A, ♥K* to strip enemy Hearts. On Trick 4, East leads *♦A* with 3 point cards on the table; you ruff with *♥5*, and South plays *♠A (Mighty)*, revealing themselves as your Friend and banking the trick for your team!\
  *Zero-Sum Settlement:* Together (plus your 2 buried Kitty points) you capture *17 / 20 pts* against a 15 bid. Base = *(17 − 15) + 2×(15 − 13) + 1 = 7*. Payout: *Declarer +14*, *Friend +7*, each of the *3 Defenders −7* (total sum = 0).
]

#sec-title[4. Zero-Sum Scoring Quick Reference & Tabletop Tips]

#grid(
  columns: (1.15fr, 1fr),
  gutter: 14pt,
  [
    - *Ruling Party Wins (Pts ≥ Bid):* `Base = (Pts − Bid) + 2×(Bid − Min) + 1` (Min: 13 suit / 12 NT). Payout: Declarer *+2u*, Friend *+1u*, Defenders *−1u* each (Solo: *+4u / −1u*).
    - *Opposition Wins (Pts < Bid):* `Base = Bid − Pts`. Payout reversed (Declarer *−2u*, Friend *−1u*, Defenders *+1u* each).
    - *Stacking ×2 Multipliers:* *Run* (20/20 pts), *Back-Run* (≤ 9 pts), *No-Giruda*, and *No-Friend*.
  ],
  [
    - *Bury weak 10/J/Q* in the Kitty to lock in safe points and open a void for ruffing.
    - *Draw Giruda on Trick 2* so defenders cannot ruff your side Aces and Kings.
    - *Spend Joker on Tricks 2–8* (0 power on Trick 10!) and lead Joker Call early when defending.
    - *Stay hidden as Friend* on cheap tricks; reveal on a high-point swing trick.
  ],
)

// ==================== PAGE 2: PRINTABLE 5-PLAYER SCORECARD ====================
#pagebreak()

#grid(
  columns: (1fr, auto),
  align: (bottom, bottom),
  [
    #text(size: 14.5pt, weight: "bold", tracking: 0.4pt)[MIGHTY SCORECARD]
  ],
  [
    #text(size: 8.3pt, weight: "bold")[20 pts/round  ·  Zero-Sum (+2u / +1u / −1u×3)  ·  ×2: Run, Back-Run, NT, Solo]
  ],
)
#v(3pt)
#line(length: 100%, stroke: 1.2pt + black)
#v(5pt)

#grid(
  columns: (1fr, auto, auto),
  gutter: 14pt,
  [#text(size: 8.5pt)[*Date / Group:* #box(width: 170pt, stroke: (bottom: 0.6pt + black))[]]],
  [#text(size: 8.5pt)[*Min Bid:* #box(width: 8pt, height: 8pt, stroke: 0.8pt + black)[] 13 #h(5pt) #box(width: 8pt, height: 8pt, stroke: 0.8pt + black)[] 14]],
  [#text(size: 8.5pt)[#box(width: 8pt, height: 8pt, stroke: 0.8pt + black)[] No Trick 1 Mighty]],
)
#v(6pt)

#set text(size: 8.2pt)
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
  [*Rnd*], [*Bid / Suit*], [*Friend*], [*Pts/20*],
  [*P1:* #box(width: 38pt, stroke: (bottom: 0.5pt + black))[]],
  [*P2:* #box(width: 38pt, stroke: (bottom: 0.5pt + black))[]],
  [*P3:* #box(width: 38pt, stroke: (bottom: 0.5pt + black))[]],
  [*P4:* #box(width: 38pt, stroke: (bottom: 0.5pt + black))[]],
  [*P5:* #box(width: 38pt, stroke: (bottom: 0.5pt + black))[]],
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
  [*TOT*], [—], [—], [—], [], [], [], [], [],
)

#v(8pt)
#grid(
  columns: (1.25fr, 1fr),
  gutter: 12pt,
  [
    #box(stroke: 0.8pt + black, inset: 7pt, width: 100%)[
      #text(size: 8.4pt, weight: "bold")[Zero-Sum Scoring Cheat Table (Min Bid 13)]
      #v(3pt)
      #set text(size: 8pt)
      - *Win:* `u = [(Pts − Bid) + 2×(Bid − 13) + 1] × Mult`
      - *Lose:* `u = (Bid − Pts) × Mult`
      - *2 vs. 3 Split:* Declarer `±2u` · Friend `±1u` · 3 Defenders `∓1u` each
      - *1 vs. 4 Solo (No-Friend ×2):* Declarer `±4u` · 4 Defenders `∓1u` each
      - *Row Check:* Every round's 5 scores always sum to *0*!
    ]
  ],
  [
    #box(stroke: 0.8pt + black, inset: 7pt, width: 100%)[
      #text(size: 8.4pt, weight: "bold")[Special Cards by Giruda Suit]
      #v(3pt)
      #set text(size: 8pt)
      #table(
        columns: (1fr, 1fr, 1fr),
        align: center,
        stroke: (x, y) => (
          top: if y == 0 { 0.8pt + black } else if y == 1 { 0.5pt + black } else { none },
          bottom: if y == 3 { 0.8pt + black } else { none },
        ),
        inset: (x: 3pt, y: 3.2pt),
        [*Giruda*], [*Mighty*], [*Joker Call*],
        [♥ / ♦ / NT], [*♠A*], [*♣3*],
        [*♠ Spades*], [*♦A*], [*♣3*],
        [*♣ Clubs*], [*♠A*], [*♠3*],
      )
    ]
  ],
)
