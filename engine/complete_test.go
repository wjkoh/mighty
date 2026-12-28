package engine

import (
	"math/rand/v2"
	"testing"
)

func TestMightySortHandAndCardHelpers(t *testing.T) {
	if Card(-1).Suit() != -1 || JokerCard.Suit() != -1 {
		t.Fatal("invalid or Joker cards must return suit -1")
	}
	if JokerCard.String() != "JOKER" || CardAS.String() != "♠A" {
		t.Fatalf("unexpected strings: %s, %s", JokerCard.String(), CardAS.String())
	}
	if SuitNoTrump.Symbol() != "NT" || Suit(99).Symbol() != "?" {
		t.Fatal("unexpected suit symbols")
	}

	// When Spades is Giruda, A♦ is Mighty and sorts first; Joker second; Giruda Spades next.
	h := []Card{
		MakeCard(SuitClubs, Rank2),
		CardAS,
		CardAD,
		JokerCard,
		MakeCard(SuitHearts, RankK),
	}
	sorted := SortHand(h, SuitSpades)
	if sorted[0] != CardAD || sorted[1] != JokerCard || sorted[2] != CardAS {
		t.Fatalf("unexpected Spades-Giruda SortHand order: %v", sorted)
	}
}

func TestDealMissBlockedAfterActingInBid(t *testing.T) {
	rng := rand.New(rand.NewPCG(10, 20))
	st := NewRound(4, 1, [NumPlayers]int{}, rng, nil)
	// Give player 0 a Deal Miss eligible hand
	st.Hands[0] = []Card{
		MakeCard(SuitSpades, Rank2), MakeCard(SuitSpades, Rank3), MakeCard(SuitSpades, Rank4),
		MakeCard(SuitHearts, Rank2), MakeCard(SuitHearts, Rank5), MakeCard(SuitHearts, Rank6),
		MakeCard(SuitDiamonds, Rank7), MakeCard(SuitDiamonds, Rank8), MakeCard(SuitClubs, Rank9),
		MakeCard(SuitClubs, Rank4),
	}
	// Before acting: Deal Miss succeeds
	_, reason, err := ApplyBid(st, 0, BidAction{Type: "deal_miss"})
	if err != nil || reason != "deal_miss" {
		t.Fatalf("initial Deal Miss should succeed, got reason=%q err=%v", reason, err)
	}

	// After player 0 already placed a bid, Deal Miss MUST be rejected!
	stBid, _, err := ApplyBid(st, 0, BidAction{Type: "bid", Amount: 13, Suit: SuitHearts})
	if err != nil {
		t.Fatalf("bid error: %v", err)
	}
	stBid.CurrentPlayer = 0
	if _, _, err := ApplyBid(stBid, 0, BidAction{Type: "deal_miss"}); err == nil {
		t.Fatal("Deal Miss must be rejected after player has already acted in the auction")
	}
}

func TestTrick10PowerlessJokerAndFallbackWinner(t *testing.T) {
	// Trick 10: LegalJokerLeadSuits must return nil (no suit declaration), LegalMoves emits 1 Joker move.
	st10 := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 0,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   TotalTricks,
		CurrentTrick:  []TrickPlay{},
	}
	st10.Hands[0] = []Card{JokerCard}
	st10.Hands[1] = []Card{MakeCard(SuitDiamonds, Rank2)}
	st10.Hands[2] = []Card{MakeCard(SuitDiamonds, RankA)}
	st10.Hands[3] = []Card{MakeCard(SuitClubs, RankK)}
	st10.Hands[4] = []Card{MakeCard(SuitDiamonds, Rank5)}

	if suits := LegalJokerLeadSuits(st10); len(suits) != 0 {
		t.Fatalf("Trick 10 Joker must not declare a suit, got %v", suits)
	}
	moves := LegalMoves(st10, 0)
	if len(moves) != 1 || moves[0].Card != JokerCard || moves[0].JokerSuit != -1 {
		t.Fatalf("unexpected Trick 10 Joker legal moves: %+v", moves)
	}

	// Play out Trick 10: Joker leads (powerless), seat 1 plays 2♦ (sets Diamonds), seat 2 plays A♦ -> seat 2 MUST win!
	cur := st10
	for p := 0; p < NumPlayers; p++ {
		var err error
		cur, err = ApplyPlay(cur, p, PlayMove{Card: cur.Hands[p][0], JokerSuit: -1})
		if err != nil {
			t.Fatalf("trick 10 play %d error: %v", p, err)
		}
	}
	if len(cur.CompletedTricks) != 1 || cur.CompletedTricks[0].Winner != 2 {
		t.Fatalf("expected seat 2 (A♦) to beat seat 1 (2♦) after Trick 10 Joker lead, got winner=%d", cur.CompletedTricks[0].Winner)
	}

	// Trick 1 powerless Joker lead fallback when nobody follows declared suit (Spades) or ruffs (Hearts):
	// First non-Joker card (2♦) establishes Diamonds, so A♦ must beat 2♦!
	plays := []TrickPlay{
		{Player: 0, Card: JokerCard},
		{Player: 1, Card: MakeCard(SuitDiamonds, Rank2)},
		{Player: 2, Card: MakeCard(SuitDiamonds, RankA)},
		{Player: 3, Card: MakeCard(SuitClubs, RankA)},
		{Player: 4, Card: MakeCard(SuitDiamonds, RankK)},
	}
	if idx := ResolveTrickWinnerIndex(plays, SuitHearts, 1, SuitSpades, false); idx != 2 {
		t.Fatalf("powerless Joker fallback must award highest card of 2nd player's suit (A♦ at idx 2), got idx %d", idx)
	}
}

func TestSelfCalledFriendRevealAndBelief(t *testing.T) {
	st := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 0,
		Declarer:      0,
		FriendPlayer:  -1,
		FriendSpec:    &FriendSpec{Type: FriendTypeCard, Card: CardAS},
		Giruda:        SuitHearts,
		TrickNumber:   2,
		CurrentTrick:  []TrickPlay{},
	}
	st.Hands[0] = []Card{CardAS, MakeCard(SuitClubs, Rank2)}
	st.Hands[1] = []Card{MakeCard(SuitSpades, RankK), MakeCard(SuitClubs, Rank3)}
	st.Hands[2] = []Card{MakeCard(SuitSpades, RankQ), MakeCard(SuitClubs, Rank4)}
	st.Hands[3] = []Card{MakeCard(SuitSpades, RankJ), MakeCard(SuitClubs, Rank5)}
	st.Hands[4] = []Card{MakeCard(SuitSpades, Rank10), MakeCard(SuitClubs, Rank6)}

	next, err := ApplyPlay(st, 0, PlayMove{Card: CardAS, JokerSuit: -1})
	if err != nil {
		t.Fatalf("play self-called friend card error: %v", err)
	}
	if !next.FriendRevealed || next.FriendPlayer != -1 {
		t.Fatalf("Declarer playing own called Friend card must reveal solo status (FriendRevealed=true, FriendPlayer=-1), got revealed=%v player=%d", next.FriendRevealed, next.FriendPlayer)
	}

	bDef := BuildBelief(next, 1)
	for p := 0; p < NumPlayers; p++ {
		if bDef.FriendProb[p] != 0 {
			t.Fatalf("defenders must assign 0 FriendProb after solo self-call reveal, got %v", bDef.FriendProb)
		}
	}
}

func TestEvaluateBiddingHandNoTrumpMightyAndCoachRegressions(t *testing.T) {
	// 1. EvaluateBiddingHand No-Trump regression: A♠ K♠ Q♠ J♠ 10♠ must score significantly higher than K♠ Q♠ J♠ 10♠ 9♠.
	withAS := []Card{
		CardAS, MakeCard(SuitSpades, RankK), MakeCard(SuitSpades, RankQ),
		MakeCard(SuitSpades, RankJ), MakeCard(SuitSpades, Rank10),
		MakeCard(SuitHearts, RankA), MakeCard(SuitDiamonds, RankA),
		MakeCard(SuitClubs, RankA), MakeCard(SuitClubs, RankK), MakeCard(SuitHearts, Rank2),
	}
	withoutAS := append([]Card{}, withAS...)
	withoutAS[0] = MakeCard(SuitSpades, Rank9)

	evalWith := EvaluateBiddingHand(withAS, SuitNoTrump)
	evalWithout := EvaluateBiddingHand(withoutAS, SuitNoTrump)
	if evalWith.ExpectedPoints <= evalWithout.ExpectedPoints+2.0 {
		t.Fatalf("A♠ in 5-card running Spades NT hand undervalued: with=%.2f without=%.2f", evalWith.ExpectedPoints, evalWithout.ExpectedPoints)
	}

	// 2. Coach rationale: Joker played behind Mighty already on table must NOT claim "Wins unless Mighty follows".
	stJM := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 2,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   4,
		TrickLeadSuit: SuitClubs,
		CurrentTrick: []TrickPlay{
			{Player: 0, Card: MakeCard(SuitClubs, Rank5)},
			{Player: 1, Card: CardAS}, // Mighty already on table!
		},
	}
	stJM.Hands[2] = []Card{JokerCard, MakeCard(SuitClubs, RankK)}
	bJM := BuildBelief(stJM, 2)
	decJM := annotatePlayDecision(stJM, 2, PlayMove{Card: JokerCard, JokerSuit: -1}, &bJM, 50)
	if decJM.ReasonKey == "coach_play_joker_win" {
		t.Fatalf("Joker behind Mighty must not emit coach_play_joker_win")
	}

	// 3. Coach rationale: Leading a non-Ace point card (K/Q/J/10) must emit coach_play_lead_point, not coach_play_probe_lead.
	stPt := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 0,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   3,
		CurrentTrick:  []TrickPlay{},
	}
	stPt.Hands[0] = []Card{MakeCard(SuitClubs, RankK), MakeCard(SuitDiamonds, Rank2)}
	bPt := BuildBelief(stPt, 0)
	decPt := annotatePlayDecision(stPt, 0, PlayMove{Card: MakeCard(SuitClubs, RankK), JokerSuit: -1}, &bPt, 50)
	if decPt.ReasonKey != "coach_play_lead_point" {
		t.Fatalf("leading K♣ must emit coach_play_lead_point, got %q", decPt.ReasonKey)
	}
}

func TestScoringMatrixZeroSumAndBackRunBoundary(t *testing.T) {
	// Back-Run boundary: 9 pts = Back-Run (x2); 10 pts = normal loss (x1).
	mkState := func(rulingPts int, contract int, giruda Suit, ftype FriendType, friendSeat int) *State {
		st := &State{
			Declarer:     0,
			FriendPlayer: friendSeat,
			FriendSpec:   &FriendSpec{Type: ftype},
			Contract:     contract,
			Giruda:       giruda,
		}
		allPts := make([]Card, 0, 20)
		for _, s := range AllSuits {
			for r := Rank10; r <= RankA; r++ {
				allPts = append(allPts, MakeCard(s, r))
			}
		}
		st.CapturedPointCards[0] = allPts[:rulingPts]
		st.CapturedPointCards[1] = allPts[rulingPts:]
		return st
	}

	res9 := ScoreRound(mkState(9, 14, SuitHearts, FriendTypeCard, 2))
	if !res9.IsBackRun || res9.Multiplier != 2 {
		t.Fatalf("9 pts must trigger Back-Run x2, got %+v", res9)
	}
	res10 := ScoreRound(mkState(10, 14, SuitHearts, FriendTypeCard, 2))
	if res10.IsBackRun || res10.Multiplier != 1 {
		t.Fatalf("10 pts must NOT trigger Back-Run, got %+v", res10)
	}

	// Exhaustive zero-sum invariant across all combinations of giruda, friend type, and captured points.
	for _, g := range []Suit{SuitHearts, SuitNoTrump} {
		minC := MinSuitedBid
		if g == SuitNoTrump {
			minC = MinNTBid
		}
		for _, f := range []struct {
			ft   FriendType
			seat int
		}{
			{FriendTypeCard, 2},
			{FriendTypeCard, -1},
			{FriendTypeFirstTrick, 3},
			{FriendTypeNoFriend, -1},
		} {
			for _, pts := range []int{0, 9, 10, minC, 16, 20} {
				r := ScoreRound(mkState(pts, minC, g, f.ft, f.seat))
				sum := 0
				for _, d := range r.Deltas {
					sum += d
				}
				if sum != 0 {
					t.Fatalf("zero-sum violated for g=%v ft=%v pts=%d: deltas=%v", g, f.ft, pts, r.Deltas)
				}
			}
		}
	}
}

func TestBeliefVoidsAndDeterminizationConservation(t *testing.T) {
	rng := rand.New(rand.NewPCG(88, 99))
	st := NewTutorialRound()
	// Advance tutorial through bid -> kitty -> friend -> Trick 1
	st, _, err := ApplyBid(st, 0, BidAction{Type: "bid", Amount: 14, Suit: SuitHearts})
	if err != nil {
		t.Fatalf("bid: %v", err)
	}
	for st.Phase == PhaseBidding {
		st, _, err = ApplyBid(st, st.CurrentPlayer, BidAction{Type: "pass"})
		if err != nil {
			t.Fatalf("pass: %v", err)
		}
	}
	decK := ChooseKittyAction(st)
	st, err = ApplyKittyDiscard(st, decK.Discards, decK.NewGiruda)
	if err != nil {
		t.Fatalf("kitty: %v", err)
	}
	decF := ChooseFriendAction(st)
	st, err = ApplyFriendSelection(st, decF.Spec)
	if err != nil {
		t.Fatalf("friend: %v", err)
	}

	b := BuildBelief(st, 0)
	w := sampleDeterminizedWorld(st, 0, &b, rng)
	var seen [DeckSize]bool
	count := 0
	for p := 0; p < NumPlayers; p++ {
		for _, c := range w.Hands[p] {
			if seen[c] {
				t.Fatalf("duplicate card %s in determinized world", c)
			}
			seen[c] = true
			count++
		}
	}
	for _, c := range w.DiscardedKitty {
		if seen[c] {
			t.Fatalf("kitty card %s duplicated in hands", c)
		}
		seen[c] = true
		count++
	}
	if count != DeckSize {
		t.Fatalf("expected 53 total cards in determinized world, got %d", count)
	}
}

func TestHouseRuleOptions(t *testing.T) {
	rng := rand.New(rand.NewPCG(707, 808))

	// 1. 14-Min Bid house rule: blocks 13 suited and 12 NT, allows 13 NT and 14 suited.
	rules14 := RuleOptions{MinSuitedBid: 14}
	st := NewRoundWithRules(4, 1, [5]int{}, rng, nil, rules14)
	if _, _, err := ApplyBid(st, 0, BidAction{Type: "bid", Amount: 13, Suit: SuitHearts}); err == nil {
		t.Fatalf("14-min house rule must reject 13♥")
	}
	if _, _, err := ApplyBid(st, 0, BidAction{Type: "bid", Amount: 12, Suit: SuitNoTrump}); err == nil {
		t.Fatalf("14-min house rule must reject 12 NT")
	}
	stNT, _, err := ApplyBid(st, 0, BidAction{Type: "bid", Amount: 13, Suit: SuitNoTrump})
	if err != nil {
		t.Fatalf("14-min house rule must allow 13 NT, got err: %v", err)
	}
	if _, _, err := ApplyBid(stNT, 1, BidAction{Type: "bid", Amount: 14, Suit: SuitSpades}); err != nil {
		t.Fatalf("14-min house rule must allow 14♠ over 13 NT, got err: %v", err)
	}

	// ScoreRound uses 14 as minBase under 14-min rule (making 14 exact -> baseUnit = 1, not 3).
	stScore := &State{
		Rules:        rules14,
		Declarer:     0,
		FriendPlayer: 1,
		Contract:     14,
		Giruda:       SuitHearts,
		FriendSpec:   &FriendSpec{Type: FriendTypeCard, Card: CardAS},
	}
	for i := 0; i < 14; i++ {
		stScore.CapturedPointCards[0] = append(stScore.CapturedPointCards[0], MakeCard(SuitSpades, RankA))
	}
	res14 := ScoreRound(stScore)
	if !res14.RulingWon || res14.BaseUnit != 1 {
		t.Fatalf("expected BaseUnit=1 for making exact 14 under 14-min rule, got won=%v base=%d", res14.RulingWon, res14.BaseUnit)
	}

	// 2. No Trick 1 Mighty house rule: blocks Mighty lead on Trick 1 with reason "first_trick_no_mighty".
	stNoM := &State{
		Phase:         PhasePlaying,
		Rules:         RuleOptions{NoFirstTrickMighty: true},
		CurrentPlayer: 0,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   1,
		TrickLeader:   0,
		CurrentTrick:  []TrickPlay{},
	}
	stNoM.Hands[0] = []Card{CardAS, MakeCard(SuitHearts, RankA), MakeCard(SuitClubs, Rank7)}
	leg := AnalyzeHandLegality(stNoM, 0)
	if leg.Reasons[CardAS] != "first_trick_no_mighty" {
		t.Fatalf("expected first_trick_no_mighty reason for A♠ on Trick 1, got %q", leg.Reasons[CardAS])
	}
	if leg.Reasons[MakeCard(SuitHearts, RankA)] != "first_trick_no_giruda" {
		t.Fatalf("expected first_trick_no_giruda reason for A♥ on Trick 1, got %q", leg.Reasons[MakeCard(SuitHearts, RankA)])
	}
	if len(leg.LegalCards) != 1 || leg.LegalCards[0] != MakeCard(SuitClubs, Rank7) {
		t.Fatalf("expected only 7♣ legal on Trick 1, got %v", leg.LegalCards)
	}
	// On Trick 2, Mighty lead is legal again even with NoFirstTrickMighty enabled.
	stNoM.TrickNumber = 2
	leg2 := AnalyzeHandLegality(stNoM, 0)
	if len(leg2.LegalCards) != 3 {
		t.Fatalf("expected all 3 cards legal on Trick 2, got %v", leg2.LegalCards)
	}
}
