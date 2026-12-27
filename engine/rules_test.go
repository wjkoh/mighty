package engine

import (
	"math/rand/v2"
	"testing"
)

func TestSpecialCardShifts(t *testing.T) {
	if MightyCard(SuitHearts) != CardAS {
		t.Fatalf("expected A♠ as Mighty for Hearts, got %s", MightyCard(SuitHearts))
	}
	if MightyCard(SuitSpades) != CardAD {
		t.Fatalf("expected A♦ as Mighty when Spades is Giruda, got %s", MightyCard(SuitSpades))
	}
	if MightyCard(SuitNoTrump) != CardAS {
		t.Fatalf("expected A♠ as Mighty for No-Giruda, got %s", MightyCard(SuitNoTrump))
	}

	if JokerCallCard(SuitHearts) != Card3C {
		t.Fatalf("expected 3♣ as Joker Call for Hearts, got %s", JokerCallCard(SuitHearts))
	}
	if JokerCallCard(SuitClubs) != Card3S {
		t.Fatalf("expected 3♠ as Joker Call when Clubs is Giruda, got %s", JokerCallCard(SuitClubs))
	}
	if JokerCallCard(SuitNoTrump) != Card3C {
		t.Fatalf("expected 3♣ as Joker Call for No-Giruda, got %s", JokerCallCard(SuitNoTrump))
	}
}

func TestPointCardsCount(t *testing.T) {
	deck := NewDeck()
	if len(deck) != 53 {
		t.Fatalf("expected 53 cards, got %d", len(deck))
	}
	if pts := CountPoints(deck); pts != 20 {
		t.Fatalf("expected 20 point cards in deck, got %d", pts)
	}
	if JokerCard.IsPointCard() {
		t.Fatal("Joker must be worth 0 points")
	}
	if !MakeCard(SuitHearts, Rank10).IsPointCard() {
		t.Fatal("10 must be a point card")
	}
	if MakeCard(SuitHearts, Rank9).IsPointCard() {
		t.Fatal("9 must be worth 0 points")
	}
}

func TestBidOrderingAndGirudaSwitch(t *testing.T) {
	if !IsValidBid(12, SuitNoTrump, nil) {
		t.Fatal("12 NT should be valid opening bid")
	}
	if IsValidBid(12, SuitSpades, nil) {
		t.Fatal("12 suited should be invalid")
	}
	b12NT := &Bid{Player: 0, Amount: 12, Suit: SuitNoTrump}
	if !IsValidBid(13, SuitHearts, b12NT) {
		t.Fatal("13♥ must beat 12 NT")
	}
	b13H := &Bid{Player: 1, Amount: 13, Suit: SuitHearts}
	if !IsValidBid(13, SuitNoTrump, b13H) {
		t.Fatal("13 NT must beat 13♥")
	}
	if IsValidBid(13, SuitSpades, b13H) {
		t.Fatal("13♠ must not beat 13♥")
	}
	b13NT := &Bid{Player: 2, Amount: 13, Suit: SuitNoTrump}
	if !IsValidBid(14, SuitClubs, b13NT) {
		t.Fatal("14♣ must beat 13 NT")
	}

	if got := GirudaChangeContract(13, SuitHearts, SuitSpades); got != 15 {
		t.Fatalf("suited->suited switch should be +2 (15), got %d", got)
	}
	if got := GirudaChangeContract(13, SuitHearts, SuitNoTrump); got != 14 {
		t.Fatalf("suited->NT switch should be +1 (14), got %d", got)
	}
	if CanChangeGiruda(19, SuitHearts, SuitSpades) {
		t.Fatal("cannot switch suited->suited at bid 19 (+2 > 20)")
	}
	if !CanChangeGiruda(19, SuitHearts, SuitNoTrump) {
		t.Fatal("should allow suited->NT at bid 19 (+1 = 20)")
	}
}

func TestDealMissConditions(t *testing.T) {
	// 0 point cards, no Joker -> eligible
	h0 := []Card{
		MakeCard(SuitSpades, Rank2), MakeCard(SuitSpades, Rank3), MakeCard(SuitSpades, Rank4),
		MakeCard(SuitHearts, Rank2), MakeCard(SuitHearts, Rank5), MakeCard(SuitHearts, Rank6),
		MakeCard(SuitDiamonds, Rank7), MakeCard(SuitDiamonds, Rank8), MakeCard(SuitClubs, Rank9),
		MakeCard(SuitClubs, Rank4),
	}
	if !IsDealMissEligible(h0) {
		t.Fatal("0-point hand without Joker must be Deal Miss eligible")
	}

	// Mighty (A♠) + 1 other point card (10♥), no Joker -> eligible!
	hMightyOne := append([]Card{}, h0...)
	hMightyOne[0] = CardAS
	hMightyOne[1] = MakeCard(SuitHearts, Rank10)
	if !IsDealMissEligible(hMightyOne) {
		t.Fatal("A♠ plus 1 point card without Joker should be Deal Miss eligible")
	}

	// Holding Joker disqualifies Deal Miss even with 0 points
	hJoker := append([]Card{}, h0...)
	hJoker[0] = JokerCard
	if IsDealMissEligible(hJoker) {
		t.Fatal("hand with Joker must NOT be Deal Miss eligible")
	}

	// 2 non-Mighty point cards disqualifies Deal Miss
	hTwoPts := append([]Card{}, h0...)
	hTwoPts[0] = MakeCard(SuitHearts, RankK)
	hTwoPts[1] = MakeCard(SuitDiamonds, RankQ)
	if IsDealMissEligible(hTwoPts) {
		t.Fatal("hand with 2 non-Mighty point cards must NOT be Deal Miss eligible")
	}
}

func TestTrickResolutionEdgeCases(t *testing.T) {
	// 1. Mighty beats Joker, Giruda A, Lead A
	plays := []TrickPlay{
		{Player: 0, Card: MakeCard(SuitClubs, RankA)},
		{Player: 1, Card: MakeCard(SuitHearts, RankA)},
		{Player: 2, Card: JokerCard},
		{Player: 3, Card: CardAS},
		{Player: 4, Card: MakeCard(SuitClubs, Rank2)},
	}
	if idx := ResolveTrickWinnerIndex(plays, SuitHearts, 4, SuitClubs, false); idx != 3 {
		t.Fatalf("Mighty must win trick 4, got idx %d", idx)
	}

	// 2. Joker powerless on Trick 1 -> Giruda A wins
	playsNoMighty := []TrickPlay{
		{Player: 0, Card: MakeCard(SuitClubs, RankA)},
		{Player: 1, Card: MakeCard(SuitHearts, Rank2)}, // Giruda ruff on Trick 1
		{Player: 2, Card: JokerCard},
		{Player: 3, Card: MakeCard(SuitClubs, RankK)},
		{Player: 4, Card: MakeCard(SuitDiamonds, RankA)},
	}
	if idx := ResolveTrickWinnerIndex(playsNoMighty, SuitHearts, 1, SuitClubs, false); idx != 1 {
		t.Fatalf("Joker must lose on Trick 1 and Giruda ruff must win, got idx %d", idx)
	}

	// 3. Joker powerless on Trick 10 -> Giruda wins
	if idx := ResolveTrickWinnerIndex(playsNoMighty, SuitHearts, 10, SuitClubs, false); idx != 1 {
		t.Fatalf("Joker must lose on Trick 10, got idx %d", idx)
	}

	// 4. Joker wins on Trick 5 when no Mighty and no Joker Call
	if idx := ResolveTrickWinnerIndex(playsNoMighty, SuitHearts, 5, SuitClubs, false); idx != 2 {
		t.Fatalf("Joker must win on Trick 5 without Mighty/Call, got idx %d", idx)
	}

	// 5. Joker sniped by active Joker Call -> Giruda wins
	if idx := ResolveTrickWinnerIndex(playsNoMighty, SuitHearts, 5, SuitClubs, true); idx != 1 {
		t.Fatalf("Joker sniped by Joker Call must lose to Giruda, got idx %d", idx)
	}
}

func TestLegalityEdgeCases(t *testing.T) {
	// Trick 1 leader cannot lead Giruda when non-Giruda cards exist
	st := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 0,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   1,
		CurrentTrick:  []TrickPlay{},
	}
	st.Hands[0] = []Card{
		MakeCard(SuitHearts, RankA),
		MakeCard(SuitHearts, RankK),
		MakeCard(SuitClubs, Rank5),
		CardAS,
	}
	leg := AnalyzeHandLegality(st, 0)
	if ContainsCard(leg.LegalCards, MakeCard(SuitHearts, RankA)) {
		t.Fatal("cannot lead Giruda on Trick 1 when non-Giruda exists")
	}
	if leg.Reasons[MakeCard(SuitHearts, RankA)] != "first_trick_no_giruda" {
		t.Fatalf("expected first_trick_no_giruda reason, got %q", leg.Reasons[MakeCard(SuitHearts, RankA)])
	}
	if !ContainsCard(leg.LegalCards, MakeCard(SuitClubs, Rank5)) || !ContainsCard(leg.LegalCards, CardAS) {
		t.Fatal("non-Giruda and Mighty must be legal leads on Trick 1")
	}

	// Active Joker Call forces Joker, EXCEPT Mighty is still allowed!
	st2 := &State{
		Phase:                PhasePlaying,
		CurrentPlayer:        1,
		Declarer:             0,
		Giruda:               SuitHearts,
		TrickNumber:          3,
		CurrentTrick:         []TrickPlay{{Player: 0, Card: Card3C}},
		TrickLeadSuit:        SuitClubs,
		TrickJokerCallActive: true,
	}
	st2.Hands[1] = []Card{
		JokerCard,
		CardAS, // Mighty!
		MakeCard(SuitClubs, RankA),
		MakeCard(SuitDiamonds, Rank7),
	}
	leg2 := AnalyzeHandLegality(st2, 1)
	if len(leg2.LegalCards) != 2 || !ContainsCard(leg2.LegalCards, JokerCard) || !ContainsCard(leg2.LegalCards, CardAS) {
		t.Fatalf("expected only Joker and Mighty legal under Joker Call, got %v", leg2.LegalCards)
	}
	if leg2.Reasons[MakeCard(SuitClubs, RankA)] != "joker_call_must_play_joker" {
		t.Fatalf("expected joker_call_must_play_joker reason, got %q", leg2.Reasons[MakeCard(SuitClubs, RankA)])
	}

	// Mighty exemption: holding ONLY Mighty (A♠) in Spades when Spades is led does NOT force playing Mighty
	st3 := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 2,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   4,
		CurrentTrick:  []TrickPlay{{Player: 0, Card: MakeCard(SuitSpades, RankK)}},
		TrickLeadSuit: SuitSpades,
	}
	st3.Hands[2] = []Card{CardAS, MakeCard(SuitDiamonds, Rank2), MakeCard(SuitClubs, Rank4)}
	leg3 := AnalyzeHandLegality(st3, 2)
	if len(leg3.LegalCards) != 3 {
		t.Fatalf("holding only Mighty in led suit must allow sloughing any card, got %v", leg3.LegalCards)
	}
}

func TestScoringZeroSumAndMultipliers(t *testing.T) {
	// Ruling Party wins 20 points (Run x2) on 15 No-Giruda (x2) with No-Friend (x2) => x8!
	st := &State{
		Declarer:       0,
		FriendPlayer:   -1,
		FriendSpec:     &FriendSpec{Type: FriendTypeNoFriend},
		Contract:       15,
		Giruda:         SuitNoTrump,
		DiscardedKitty: []Card{MakeCard(SuitClubs, Rank10), MakeCard(SuitClubs, RankJ), MakeCard(SuitClubs, RankQ)}, // 3 pts in kitty!
	}
	// Remaining 17 points captured by Declarer
	for _, s := range AllSuits {
		for r := Rank10; r <= RankA; r++ {
			c := MakeCard(s, r)
			if !ContainsCard(st.DiscardedKitty, c) {
				st.CapturedPointCards[0] = append(st.CapturedPointCards[0], c)
			}
		}
	}
	res := ScoreRound(st)
	if !res.RulingWon || !res.IsRun || res.RulingPoints != 20 || res.KittyPts != 3 {
		t.Fatalf("expected 20-pt Run with 3 kitty pts, got %+v", res)
	}
	if res.Multiplier != 8 {
		t.Fatalf("expected x8 multiplier (Run*NT*NoFriend), got x%d", res.Multiplier)
	}
	sum := 0
	for _, d := range res.Deltas {
		sum += d
	}
	if sum != 0 {
		t.Fatalf("zero-sum violated: %v", res.Deltas)
	}

	// Back-Run test (2v3): Bid 14♥, Ruling captures 9 points -> Back-Run x2!
	st2 := &State{
		Declarer:       0,
		FriendPlayer:   2,
		FriendSpec:     &FriendSpec{Type: FriendTypeCard, Card: CardAS},
		Contract:       14,
		Giruda:         SuitHearts,
		DiscardedKitty: []Card{MakeCard(SuitClubs, Rank2), MakeCard(SuitClubs, Rank3), MakeCard(SuitClubs, Rank4)},
	}
	st2.CapturedPointCards[0] = make([]Card, 6)
	st2.CapturedPointCards[2] = make([]Card, 3)
	res2 := ScoreRound(st2)
	if res2.RulingWon || !res2.IsBackRun || res2.Multiplier != 2 || res2.BaseUnit != 5 || res2.UnitScore != 10 {
		t.Fatalf("unexpected back-run result: %+v", res2)
	}
	if res2.Deltas != [5]int{-20, 10, -10, 10, 10} {
		t.Fatalf("unexpected back-run deltas: %v", res2.Deltas)
	}
}

func TestAllPassRedeal(t *testing.T) {
	rng := rand.New(rand.NewPCG(7, 11))
	st := NewRound(0, 1, [5]int{}, rng, nil)
	var reason string
	var err error
	for i := 0; i < NumPlayers; i++ {
		st, reason, err = ApplyBid(st, st.CurrentPlayer, BidAction{Type: "pass"})
		if err != nil {
			t.Fatalf("pass %d failed: %v", i, err)
		}
	}
	if reason != "all_pass" {
		t.Fatalf("expected all_pass redeal reason, got %q", reason)
	}
}

func TestTutorialRoundIntegrity(t *testing.T) {
	st := NewTutorialRound()
	seen := [DeckSize]bool{}
	for p := 0; p < NumPlayers; p++ {
		if len(st.Hands[p]) != HandSize {
			t.Fatalf("seat %d hand size %d != 10", p, len(st.Hands[p]))
		}
		for _, c := range st.Hands[p] {
			if seen[c] {
				t.Fatalf("duplicate card %s in tutorial deal", c)
			}
			seen[c] = true
		}
	}
	for _, c := range st.Kitty {
		if seen[c] {
			t.Fatalf("duplicate card %s in tutorial kitty", c)
		}
		seen[c] = true
	}
	for c := 0; c < DeckSize; c++ {
		if !seen[c] {
			t.Fatalf("missing card %s in tutorial deal", Card(c))
		}
	}
	if st.CurrentPlayer != 0 {
		t.Fatalf("tutorial must start with Seat 0 bidding, got %d", st.CurrentPlayer)
	}
}

func TestCoachEdgeCaseReasons(t *testing.T) {
	rng := rand.New(rand.NewPCG(123, 456))

	// Negative dealer wraps cleanly into [0, NumPlayers)
	stNeg := NewRound(-1, 1, [5]int{}, rng, nil)
	if stNeg.Dealer != 4 || stNeg.CurrentPlayer != 0 {
		t.Fatalf("expected negative dealer -1 to normalize to 4 (first bidder 0), got dealer=%d cur=%d", stNeg.Dealer, stNeg.CurrentPlayer)
	}

	// Weak hand with no bids yet should use coach_bid_pass_open (not reference an active bid)
	stBid := NewRound(4, 1, [5]int{}, rng, nil)
	stBid.Hands[0] = []Card{
		MakeCard(SuitSpades, Rank2), MakeCard(SuitSpades, Rank5), MakeCard(SuitSpades, Rank8),
		MakeCard(SuitHearts, Rank3), MakeCard(SuitHearts, Rank6), MakeCard(SuitHearts, Rank10),
		MakeCard(SuitDiamonds, Rank4), MakeCard(SuitDiamonds, RankJ),
		MakeCard(SuitClubs, Rank7), MakeCard(SuitClubs, Rank9),
	}
	bd := ChooseBidAction(stBid, 0, DifficultyMaster, rng)
	if bd.Action.Type != "pass" || bd.ReasonKey != "coach_bid_pass_open" {
		t.Fatalf("expected pass with coach_bid_pass_open on weak opening hand, got %+v", bd)
	}

	// Powerless Joker under active Joker Call must NOT report coach_play_joker_win
	stJC := &State{
		Phase:                PhasePlaying,
		CurrentPlayer:        1,
		Declarer:             0,
		Giruda:               SuitHearts,
		TrickNumber:          4,
		CurrentTrick:         []TrickPlay{{Player: 0, Card: Card3C}},
		TrickLeadSuit:        SuitClubs,
		TrickJokerCallActive: true,
	}
	stJC.Hands[1] = []Card{JokerCard, CardAS}
	belief := BuildBelief(stJC, 1)
	dec := annotatePlayDecision(stJC, 1, PlayMove{Card: JokerCard, JokerSuit: -1}, &belief, 50)
	if dec.ReasonKey != "coach_play_joker_forced_call" {
		t.Fatalf("expected coach_play_joker_forced_call under active Joker Call, got %q", dec.ReasonKey)
	}

	// Powerless Joker on Trick 10 must NOT report coach_play_joker_win
	stT10 := &State{
		Phase:         PhasePlaying,
		CurrentPlayer: 1,
		Declarer:      0,
		Giruda:        SuitHearts,
		TrickNumber:   10,
		CurrentTrick:  []TrickPlay{{Player: 0, Card: MakeCard(SuitClubs, RankA)}},
		TrickLeadSuit: SuitClubs,
	}
	stT10.Hands[1] = []Card{JokerCard}
	belief10 := BuildBelief(stT10, 1)
	dec10 := annotatePlayDecision(stT10, 1, PlayMove{Card: JokerCard, JokerSuit: -1}, &belief10, 50)
	if dec10.ReasonKey != "coach_play_dump_trash" {
		t.Fatalf("expected coach_play_dump_trash on powerless Trick 10 Joker, got %q", dec10.ReasonKey)
	}
}
