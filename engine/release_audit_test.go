package engine

import (
	"math/rand/v2"
	"testing"
)

func TestCardBoundsAndNilRNGGuards(t *testing.T) {
	if Card(99).Suit() != -1 || Card(99).Rank() != -1 || Card(99).IsPointCard() {
		t.Fatal("out-of-range card must return -1 suit/rank and false IsPointCard")
	}
	if NoCard.Suit() != -1 || NoCard.Rank() != -1 || NoCard.String() != "?" {
		t.Fatal("NoCard must return -1 suit/rank and ? string")
	}
	if Suit(9).Symbol() != "?" {
		t.Fatal("invalid suit Symbol must return ?")
	}
	sorted := SortHand([]Card{NoCard, Card(99), JokerCard, CardAS, MakeCard(SuitHearts, Rank5)}, SuitHearts)
	if len(sorted) != 5 || sorted[0] != CardAS || sorted[1] != JokerCard {
		t.Fatalf("unexpected SortHand with invalid cards: %v", sorted)
	}

	// Nil RNG guards must not panic.
	if len(ShuffleDeck(nil)) != DeckSize {
		t.Fatal("ShuffleDeck(nil) failed")
	}
	st := NewRound(0, 1, [5]int{}, nil, nil)
	if err := ValidateState(st); err != nil {
		t.Fatalf("ValidateState on fresh round failed: %v", err)
	}
	bd := ChooseBidActionWithLevel(st, st.CurrentPlayer, DifficultyCasual, -1, nil)
	if bd.Action.Type == "" {
		t.Fatal("ChooseBidActionWithLevel(nil) returned empty action")
	}
	if got := MinBidForSuit(SuitSpades, nil); got != 13 {
		t.Fatalf("MinBidForSuit(Spades, nil) = %d, want 13", got)
	}
	if got := MinBidForSuit(SuitNoTrump, nil); got != 12 {
		t.Fatalf("MinBidForSuit(NT, nil) = %d, want 12", got)
	}

	// Progress must work during bidding and playing.
	prog := st.Progress()
	if prog.RulingPublic != 0 || prog.OppositionPublic != 0 {
		t.Fatalf("unexpected initial progress: %+v", prog)
	}

	// ComputeDecision across phases with nil rng.
	dec := ComputeDecision(st, st.CurrentPlayer, DifficultyCasual, nil)
	if dec.Phase != PhaseBidding || dec.Bid == nil {
		t.Fatalf("ComputeDecision in bidding failed: %+v", dec)
	}
}

func TestResolveEffectiveLevelAndValidateState(t *testing.T) {
	cases := []struct {
		diff Difficulty
		lvl  int
		want int
	}{
		{DifficultyCasual, -1, 15},
		{DifficultyClub, -1, 55},
		{DifficultyMaster, -1, 85},
		{DifficultyAdaptive, -1, 50},
		{DifficultyAdaptive, 0, 0},
		{DifficultyAdaptive, 78, 78},
		{DifficultyAdaptive, 140, 100},
		{Difficulty("other"), -1, 55},
		{Difficulty("other"), 33, 33},
		{Difficulty("other"), 150, 100},
	}
	for _, tc := range cases {
		if got := ResolveEffectiveLevel(tc.diff, tc.lvl); got != tc.want {
			t.Fatalf("ResolveEffectiveLevel(%q, %d) = %d, want %d", tc.diff, tc.lvl, got, tc.want)
		}
	}

	if err := ValidateState(nil); err == nil {
		t.Fatal("expected error for nil state")
	}
	bad := NewTutorialRound()
	bad.Dealer = 9
	if err := ValidateState(bad); err == nil {
		t.Fatal("expected error for invalid dealer")
	}
	bad2 := NewTutorialRound()
	bad2.Hands[0][0] = Card(99)
	if err := ValidateState(bad2); err == nil {
		t.Fatal("expected error for out-of-range card")
	}
}

func TestChooseBidNeverRecommendsDealMissAfterActing(t *testing.T) {
	// Build a deal-miss-eligible hand for seat 0, mark HasActedInBid[0] = true,
	// and verify ChooseBidActionWithLevel does NOT recommend illegal deal_miss.
	st := NewTutorialRound()
	st.Hands[0] = []Card{
		MakeCard(SuitSpades, Rank2),
		MakeCard(SuitSpades, Rank3),
		MakeCard(SuitDiamonds, Rank4),
		MakeCard(SuitDiamonds, Rank5),
		MakeCard(SuitHearts, Rank6),
		MakeCard(SuitHearts, Rank7),
		MakeCard(SuitClubs, Rank2),
		MakeCard(SuitClubs, Rank4),
		MakeCard(SuitClubs, Rank8),
		MakeCard(SuitClubs, Rank9),
	}
	if !IsDealMissEligible(st.Hands[0]) {
		t.Fatal("test hand should be deal-miss eligible")
	}

	// Before acting: deal_miss is legal and recommended.
	bdBefore := ChooseBidActionWithLevel(st, 0, DifficultyMaster, 85, rand.New(rand.NewPCG(1, 2)))
	if bdBefore.Action.Type != "deal_miss" {
		t.Fatalf("expected deal_miss before acting, got %+v", bdBefore.Action)
	}

	// After acting once in auction: deal_miss is illegal and MUST NOT be recommended.
	st.HasActedInBid[0] = true
	bdAfter := ChooseBidActionWithLevel(st, 0, DifficultyMaster, 85, rand.New(rand.NewPCG(1, 2)))
	if bdAfter.Action.Type == "deal_miss" {
		t.Fatalf("ChooseBidActionWithLevel recommended illegal deal_miss after HasActedInBid[0]==true")
	}
}

func TestApplyPlayRejectsIllegalJokerSuitAndJokerCall(t *testing.T) {
	// Trick 1 with Hearts Giruda: leading Joker and declaring Hearts (Giruda) is illegal on Trick 1!
	st := NewTutorialRound()
	st.Phase = PhasePlaying
	st.Declarer = 0
	st.CurrentPlayer = 0
	st.Giruda = SuitHearts
	st.Contract = 14
	st.TrickNumber = 1
	st.Hands[0] = []Card{JokerCard, Card3C, MakeCard(SuitSpades, Rank5)}
	st.Hands[1] = []Card{MakeCard(SuitSpades, Rank2), MakeCard(SuitDiamonds, Rank2), MakeCard(SuitClubs, Rank2)}
	st.Hands[2] = []Card{MakeCard(SuitSpades, Rank3), MakeCard(SuitDiamonds, Rank3), MakeCard(SuitClubs, Rank4)}
	st.Hands[3] = []Card{MakeCard(SuitSpades, Rank4), MakeCard(SuitDiamonds, Rank4), MakeCard(SuitClubs, Rank5)}
	st.Hands[4] = []Card{MakeCard(SuitSpades, Rank6), MakeCard(SuitDiamonds, Rank5), MakeCard(SuitClubs, Rank6)}

	if _, err := ApplyPlay(st, 0, PlayMove{Card: JokerCard, JokerSuit: SuitHearts}); err == nil {
		t.Fatal("expected ApplyPlay to reject declaring Giruda with Joker on Trick 1")
	}
	if _, err := ApplyPlay(st, 0, PlayMove{Card: Card3C, JokerSuit: -1, JokerCall: true}); err == nil {
		t.Fatal("expected ApplyPlay to reject JokerCall on Trick 1")
	}
	// Legal Trick 1 Joker lead declaring non-Giruda suit Spades succeeds.
	next, err := ApplyPlay(st, 0, PlayMove{Card: JokerCard, JokerSuit: SuitSpades})
	if err != nil || next.TrickJokerDeclaredSuit != SuitSpades {
		t.Fatalf("expected valid Trick 1 Joker Spades lead, got err=%v suit=%v", err, next)
	}

	// Trick 10: declaring any suit on Joker lead must be rejected.
	st10 := st.Clone()
	st10.TrickNumber = 10
	if _, err := ApplyPlay(st10, 0, PlayMove{Card: JokerCard, JokerSuit: SuitSpades}); err == nil {
		t.Fatal("expected ApplyPlay to reject declaring suit with Joker on Trick 10")
	}
}

func TestZeroHiddenInformationAndSecretFriendLeak(t *testing.T) {
	// Start tutorial, bid 14H, discard kitty, call Card Friend (♠A), then verify Seat 1's PIMC decision
	// is 100% invariant to permuting hidden hands & FriendSecretPlayer!
	st := NewTutorialRound()
	var err error
	st, _, err = ApplyBid(st, 0, BidAction{Type: "bid", Amount: 14, Suit: SuitHearts})
	if err != nil {
		t.Fatalf("bid failed: %v", err)
	}
	for st.Phase == PhaseBidding {
		st, _, err = ApplyBid(st, st.CurrentPlayer, BidAction{Type: "pass"})
		if err != nil {
			t.Fatalf("pass failed: %v", err)
		}
	}
	kd := ChooseKittyAction(st)
	st, err = ApplyKittyDiscard(st, kd.Discards, kd.NewGiruda)
	if err != nil {
		t.Fatalf("kitty failed: %v", err)
	}
	st, err = ApplyFriendSelection(st, FriendSpec{Type: FriendTypeCard, Card: CardAS})
	if err != nil {
		t.Fatalf("friend failed: %v", err)
	}
	// Seat 0 leads Trick 1 with a legal card so Seat 1 acts next while Friend is still unrevealed.
	leg0 := LegalMoves(st, 0)
	st, err = ApplyPlay(st, 0, leg0[0])
	if err != nil {
		t.Fatalf("seat 0 play failed: %v", err)
	}
	viewer := st.CurrentPlayer
	if st.FriendRevealed {
		t.Skip("friend already revealed on trick 1")
	}

	// Permute hidden cards between two non-viewer seats and flip FriendSecretPlayer.
	stAlt := st.Clone()
	pA, pB := (viewer+1)%NumPlayers, (viewer+2)%NumPlayers
	stAlt.Hands[pA][0], stAlt.Hands[pB][0] = stAlt.Hands[pB][0], stAlt.Hands[pA][0]
	stAlt.FriendSecretPlayer = pB

	dec1 := ChoosePlayMoveWithLevel(st, viewer, DifficultyClub, -1, rand.New(rand.NewPCG(777, 888)))
	dec2 := ChoosePlayMoveWithLevel(stAlt, viewer, DifficultyClub, -1, rand.New(rand.NewPCG(777, 888)))
	if dec1.Move != dec2.Move || dec1.WinRatePct != dec2.WinRatePct {
		t.Fatalf("seat %d PIMC leaked hidden hands or secret Friend: %+v vs %+v", viewer, dec1, dec2)
	}
}
