package engine

import (
	"math"
	"math/rand/v2"
	"sort"
)

type Difficulty string

const (
	DifficultyCasual   Difficulty = "casual"
	DifficultyClub     Difficulty = "club"
	DifficultyMaster   Difficulty = "master"
	DifficultyAdaptive Difficulty = "adaptive"
)

// ResolveEffectiveLevel maps a Difficulty preset (or adaptive 0..100 rating) into [0, 100].
func ResolveEffectiveLevel(diff Difficulty, aiLevel int) int {
	switch diff {
	case DifficultyCasual:
		return 15
	case DifficultyClub:
		return 55
	case DifficultyMaster:
		return 85
	case DifficultyAdaptive:
		if aiLevel < 0 {
			return 50
		}
		if aiLevel > 100 {
			return 100
		}
		return aiLevel
	default:
		if aiLevel >= 0 {
			if aiLevel > 100 {
				return 100
			}
			return aiLevel
		}
		return 55
	}
}

// BotProfile defines subtle personality variation for each AI seat.
type BotProfile struct {
	ID      int     `json:"id"`
	NameEn  string  `json:"nameEn"`
	NameKo  string  `json:"nameKo"`
	Style   string  `json:"style"`
	BidBias float64 `json:"-"`
}

var BotProfiles = [NumPlayers]BotProfile{
	{ID: 0, NameEn: "You", NameKo: "나", Style: "human", BidBias: 0},
	{ID: 1, NameEn: "Mina", NameKo: "미나", Style: "calculated", BidBias: -0.12},
	{ID: 2, NameEn: "Junho", NameKo: "준호", Style: "aggressive", BidBias: 0.22},
	{ID: 3, NameEn: "Sora", NameKo: "소라", Style: "tricky", BidBias: 0.05},
	{ID: 4, NameEn: "Taehyun", NameKo: "태현", Style: "solid", BidBias: -0.08},
}

// HandEval summarizes the estimated playing strength of a hand under a candidate suit.
type HandEval struct {
	Suit           Suit
	ExpectedPoints float64
	HasMighty      bool
	HasJoker       bool
	TrumpCount     int
}

// EvaluateBiddingHand estimates expected Ruling Party points (0..20) if hand declares suit
// after Kitty pickup and calling an optimal Friend.
func EvaluateBiddingHand(hand []Card, suit Suit) HandEval {
	isNT := suit == SuitNoTrump
	mighty := MightyCard(suit)
	jokerCall := JokerCallCard(suit)

	hasMighty := ContainsCard(hand, mighty)
	hasJoker := ContainsCard(hand, JokerCard)
	hasJokerCall := ContainsCard(hand, jokerCall)

	var suitRanks [4][]Rank
	for _, c := range hand {
		if !c.IsJoker() && c != mighty {
			suitRanks[c.Suit()] = append(suitRanks[c.Suit()], c.Rank())
		}
	}
	for s := 0; s < 4; s++ {
		sort.Slice(suitRanks[s], func(i, j int) bool { return suitRanks[s][i] > suitRanks[s][j] })
	}

	hasRank := func(rs []Rank, target Rank) bool {
		for _, r := range rs {
			if r == target {
				return true
			}
		}
		return false
	}

	strength := 0.0
	if hasMighty {
		strength += 2.35
	}
	if hasJoker {
		strength += 1.9
	}
	if hasJokerCall && !hasJoker {
		strength += 0.35
	}

	trumpCount := 0
	if !isNT {
		trumps := suitRanks[suit]
		trumpCount = len(trumps)

		switch {
		case trumpCount >= 6:
			strength += 4.3 + float64(trumpCount-6)*1.1
		case trumpCount == 5:
			strength += 3.0
		case trumpCount == 4:
			strength += 1.75
		case trumpCount == 3:
			strength += 0.2
		default:
			strength -= 2.2
		}

		hasA := hasRank(trumps, RankA)
		hasK := hasRank(trumps, RankK)
		hasQ := hasRank(trumps, RankQ)
		if hasA {
			strength += 1.35
		}
		if hasK {
			if hasA {
				strength += 1.05
			} else {
				strength += 0.7
			}
		}
		if hasQ {
			if hasA || hasK {
				strength += 0.65
			} else {
				strength += 0.35
			}
		}
		if hasRank(trumps, RankJ) {
			strength += 0.3
		}
		if hasRank(trumps, Rank10) {
			strength += 0.2
		}

		for s := 0; s < 4; s++ {
			if Suit(s) == suit {
				continue
			}
			rs := suitRanks[s]
			l := len(rs)
			if l == 0 && trumpCount >= 4 {
				strength += 0.75
			} else if l == 1 && trumpCount >= 4 && rs[0] < RankA {
				strength += 0.35
			}
			if hasRank(rs, RankA) {
				strength += 1.05
			}
			if hasRank(rs, RankK) && l >= 2 {
				if hasRank(rs, RankA) {
					strength += 0.7
				} else {
					strength += 0.4
				}
			}
			if hasRank(rs, RankQ) && l >= 3 && (hasRank(rs, RankA) || hasRank(rs, RankK)) {
				strength += 0.3
			}
		}
	} else {
		// No-Giruda demands high-card stoppers, Aces, and running suits.
		// Include A♠ (Mighty) in suitRanks[SuitSpades] for NT sequence/length evaluation
		// without double-counting its base Mighty value.
		aceCount := 0
		kingProtected := 0
		for s := 0; s < 4; s++ {
			rs := suitRanks[s]
			if hasMighty && Suit(s) == mighty.Suit() {
				rs = append([]Rank{RankA}, rs...)
			}
			l := len(rs)
			if hasRank(rs, RankA) {
				aceCount++
				if !(hasMighty && Suit(s) == mighty.Suit()) {
					strength += 1.35
				}
				if hasRank(rs, RankK) {
					strength += 1.1
					if hasRank(rs, RankQ) {
						strength += 0.8
					}
				}
			} else if hasRank(rs, RankK) && l >= 2 {
				kingProtected++
				strength += 0.5
			}
			if l >= 5 && hasRank(rs, RankA) && hasRank(rs, RankK) {
				strength += 1.3
			}
			if l >= 4 && !hasRank(rs, RankA) && !hasRank(rs, RankK) {
				strength -= 0.7
			}
		}
		if aceCount <= 1 && !hasJoker {
			strength -= 2.5
		}
		if kingProtected == 0 && aceCount < 3 {
			strength -= 0.8
		}
	}

	ownPts := CountPoints(hand)
	strength += float64(ownPts) * 0.22

	partnerContrib := 3.55
	if !hasMighty {
		partnerContrib = 4.55
	} else if !hasJoker {
		partnerContrib = 4.1
	} else if !isNT && !hasRank(suitRanks[suit], RankA) {
		partnerContrib = 3.9
	}

	kittyContrib := 2.35
	if isNT {
		kittyContrib = 1.85
	}

	return HandEval{
		Suit:           suit,
		ExpectedPoints: 4.0 + strength + partnerContrib + kittyContrib,
		HasMighty:      hasMighty,
		HasJoker:       hasJoker,
		TrumpCount:     trumpCount,
	}
}

// BidDecision combines a BidAction with strategic explanation metadata for the Coach.
type BidDecision struct {
	Action       BidAction      `json:"action"`
	ReasonKey    string         `json:"reasonKey"`
	ReasonParams map[string]any `json:"reasonParams,omitempty"`
}

// ChooseBidAction selects the AI's auction action for player.
// ChooseBidAction selects a bid or pass for player using fixed presets.
func ChooseBidAction(state *State, player int, diff Difficulty, rng *rand.Rand) BidDecision {
	return ChooseBidActionWithLevel(state, player, diff, -1, rng)
}

// ChooseBidActionWithLevel selects a bid or pass scaled by adaptive AI level (0..100).
func ChooseBidActionWithLevel(state *State, player int, diff Difficulty, aiLevel int, rng *rand.Rand) BidDecision {
	if rng == nil {
		rng = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	}
	hand := state.Hands[player]
	level := ResolveEffectiveLevel(diff, aiLevel)

	if !state.HasActedInBid[player] && IsDealMissEligible(hand) {
		var suitCounts [4]int
		maxSuit := 0
		for _, c := range hand {
			if !c.IsJoker() {
				suitCounts[c.Suit()]++
				if suitCounts[c.Suit()] > maxSuit {
					maxSuit = suitCounts[c.Suit()]
				}
			}
		}
		if maxSuit < 6 {
			return BidDecision{
				Action:    BidAction{Type: "deal_miss"},
				ReasonKey: "coach_bid_deal_miss",
			}
		}
	}

	if state.HighestBid != nil && state.HighestBid.Player == player {
		return BidDecision{
			Action:       BidAction{Type: "pass"},
			ReasonKey:    "coach_bid_pass",
			ReasonParams: map[string]any{"current": state.HighestBid.Amount},
		}
	}

	bias := BotProfiles[player].BidBias
	noise := 0.0
	if level < 25 {
		amp := 2.0 - (float64(level)/24.0)*1.0
		noise = (rng.Float64() - 0.5) * amp
	}

	var bestEval *HandEval
	bestMargin := -999.0
	bestBidAmt := 0

	for _, suit := range AllContractSuits {
		minNeed := MinBidForSuitWithRules(suit, state.HighestBid, state.Rules)
		if minNeed == 0 {
			continue
		}
		ev := EvaluateBiddingHand(hand, suit)
		if suit != SuitNoTrump && ev.TrumpCount < 4 {
			continue
		}
		if suit == SuitNoTrump && ev.ExpectedPoints < 14.0 {
			continue
		}

		safety := 1.05
		if suit == SuitNoTrump {
			safety = 1.45
		}
		maxWilling := int(math.Floor(ev.ExpectedPoints - safety + bias + noise))
		capAmt := maxWilling
		if capAmt > 18 {
			capAmt = 18
		}
		if ev.ExpectedPoints >= 19.8 {
			capAmt = 19
		}

		if minNeed <= capAmt {
			ntPenalty := 0.0
			if suit == SuitNoTrump {
				ntPenalty = 0.7
			}
			margin := ev.ExpectedPoints - float64(minNeed) - ntPenalty
			if margin > bestMargin {
				bestMargin = margin
				evCopy := ev
				bestEval = &evCopy
				bestBidAmt = minNeed
			}
		}
	}

	if bestEval != nil && IsValidBidWithRules(bestBidAmt, bestEval.Suit, state.HighestBid, state.Rules) {
		key := "coach_bid_suit"
		if bestEval.Suit == SuitNoTrump {
			key = "coach_bid_nt"
		}
		return BidDecision{
			Action:    BidAction{Type: "bid", Amount: bestBidAmt, Suit: bestEval.Suit},
			ReasonKey: key,
			ReasonParams: map[string]any{
				"amount":   bestBidAmt,
				"suit":     int(bestEval.Suit),
				"trumps":   bestEval.TrumpCount,
				"expected": math.Min(20.0, math.Round(bestEval.ExpectedPoints*10)/10),
			},
		}
	}

	if state.HighestBid == nil {
		return BidDecision{
			Action:    BidAction{Type: "pass"},
			ReasonKey: "coach_bid_pass_open",
		}
	}
	return BidDecision{
		Action:       BidAction{Type: "pass"},
		ReasonKey:    "coach_bid_pass",
		ReasonParams: map[string]any{"current": state.HighestBid.Amount},
	}
}

// KittyDecision holds the optimal 3-card discard and optional Giruda switch.
type KittyDecision struct {
	Discards      []Card         `json:"discards"`
	NewGiruda     Suit           `json:"newGiruda"`
	NewContract   int            `json:"newContract"`
	BankedPoints  int            `json:"bankedPoints"`
	GirudaChanged bool           `json:"girudaChanged"`
	ReasonKey     string         `json:"reasonKey"`
	ReasonParams  map[string]any `json:"reasonParams,omitempty"`
}

func scorePostKittyHand(keep10 []Card, discards3 [3]Card, suit Suit) float64 {
	isNT := suit == SuitNoTrump
	mighty := MightyCard(suit)
	jokerCall := JokerCallCard(suit)
	score := 0.0

	for _, d := range discards3 {
		if d == mighty {
			return -1e6
		}
		if d == JokerCard {
			return -1e5
		}
		if !isNT && d.Suit() == suit {
			r := d.Rank()
			switch {
			case r >= RankQ:
				score -= 22
			case r >= Rank10:
				score -= 9
			default:
				score -= 4.5
			}
		} else {
			r := d.Rank()
			switch {
			case r == RankA:
				score -= 4.2
			case r == RankK:
				score += 0.4
			case d.IsPointCard():
				// Burying vulnerable off-suit 10/J/Q banks a guaranteed point for Declarer!
				score += 1.65
			default:
				score += 0.25
			}
			if d == jokerCall && !ContainsCard(keep10, JokerCard) {
				score -= 1.2
			}
		}
	}

	ev := EvaluateBiddingHand(keep10, suit)
	score += ev.ExpectedPoints * 2.1

	if !isNT {
		var suitCounts [4]int
		var suitHasAce [4]bool
		trumpCount := 0
		for _, c := range keep10 {
			if c == JokerCard || c == mighty {
				continue
			}
			s := c.Suit()
			suitCounts[s]++
			if s == suit {
				trumpCount++
			}
			if c.Rank() == RankA {
				suitHasAce[s] = true
			}
		}
		for s := 0; s < 4; s++ {
			if Suit(s) == suit {
				continue
			}
			if suitCounts[s] == 0 && trumpCount >= 4 {
				score += 2.3
			} else if suitCounts[s] == 1 && !suitHasAce[s] && trumpCount >= 4 {
				score += 0.85
			}
		}
	}
	return score
}

// ChooseKittyAction exhaustively evaluates all C(13,3)=286 discard triples across all legal Giruda choices.
func ChooseKittyAction(state *State) KittyDecision {
	hand13 := state.Hands[state.Declarer]
	origSuit := state.Giruda
	origAmt := state.Contract
	if state.OriginalBid != nil {
		origSuit = state.OriginalBid.Suit
		origAmt = state.OriginalBid.Amount
	}

	bestNet := -1e9
	var best KittyDecision
	keep10 := make([]Card, 0, HandSize)

	for _, candSuit := range AllContractSuits {
		if !CanChangeGiruda(origAmt, origSuit, candSuit) {
			continue
		}
		newContract := GirudaChangeContract(origAmt, origSuit, candSuit)
		bump := newContract - origAmt
		switchPenalty := 0.0
		if candSuit != origSuit {
			switchPenalty = float64(bump)*4.4 + 0.8
			if candSuit == SuitNoTrump {
				switchPenalty += 1.0
			}
		}

		n := len(hand13)
		for i := 0; i < n-2; i++ {
			for j := i + 1; j < n-1; j++ {
				for k := j + 1; k < n; k++ {
					disc := [3]Card{hand13[i], hand13[j], hand13[k]}
					keep10 = keep10[:0]
					for m := 0; m < n; m++ {
						if m != i && m != j && m != k {
							keep10 = append(keep10, hand13[m])
						}
					}
					net := scorePostKittyHand(keep10, disc, candSuit) - switchPenalty
					if net > bestNet {
						bestNet = net
						dSlice := []Card{disc[0], disc[1], disc[2]}
						best = KittyDecision{
							Discards:      dSlice,
							NewGiruda:     candSuit,
							NewContract:   newContract,
							BankedPoints:  CountPoints(dSlice),
							GirudaChanged: candSuit != origSuit,
						}
					}
				}
			}
		}
	}

	switch {
	case best.GirudaChanged:
		best.ReasonKey = "coach_kitty_switch"
	case best.BankedPoints > 0:
		best.ReasonKey = "coach_kitty_bank"
	default:
		best.ReasonKey = "coach_kitty_void"
	}
	best.ReasonParams = map[string]any{
		"banked":   best.BankedPoints,
		"giruda":   int(best.NewGiruda),
		"contract": best.NewContract,
	}
	return best
}

// FriendDecision holds the chosen FriendSpec plus explanation metadata.
type FriendDecision struct {
	Spec         FriendSpec     `json:"spec"`
	ReasonKey    string         `json:"reasonKey"`
	ReasonParams map[string]any `json:"reasonParams,omitempty"`
}

// ChooseFriendAction picks the strategically optimal Friend call for Declarer.
func ChooseFriendAction(state *State) FriendDecision {
	hand := state.Hands[state.Declarer]
	buried := state.DiscardedKitty
	giruda := state.Giruda
	mighty := MightyCard(giruda)

	owned := func(c Card) bool {
		return ContainsCard(hand, c) || ContainsCard(buried, c)
	}

	hasMighty := ContainsCard(hand, mighty)
	hasJoker := ContainsCard(hand, JokerCard)

	// Rare Solo No-Friend opportunity when overwhelmingly dominant.
	if hasMighty && hasJoker && giruda != SuitNoTrump {
		trumps := 0
		hasTA, hasTK := false, false
		sideAces := 0
		for _, c := range hand {
			if c.IsJoker() || c == mighty {
				continue
			}
			if c.Suit() == giruda {
				trumps++
				if c.Rank() == RankA {
					hasTA = true
				}
				if c.Rank() == RankK {
					hasTK = true
				}
			} else if c.Rank() == RankA {
				sideAces++
			}
		}
		if trumps >= 6 && hasTA && hasTK && sideAces >= 1 && state.Contract <= 14 &&
			CountPoints(hand)+CountPoints(buried) >= 8 {
			return FriendDecision{
				Spec:      FriendSpec{Type: FriendTypeNoFriend, Card: NoCard},
				ReasonKey: "coach_friend_no_friend",
			}
		}
	}

	// Priority 1: Missing Mighty.
	if !owned(mighty) {
		return FriendDecision{
			Spec:         FriendSpec{Type: FriendTypeCard, Card: mighty},
			ReasonKey:    "coach_friend_mighty",
			ReasonParams: map[string]any{"card": int(mighty)},
		}
	}

	// Priority 2: Missing Joker (or Giruda Ace if holding Joker Call and thin trumps).
	if !owned(JokerCard) {
		hasJC := ContainsCard(hand, JokerCallCard(giruda))
		if hasJC && giruda != SuitNoTrump {
			girudaA := MakeCard(giruda, RankA)
			trumps := 0
			for _, c := range hand {
				if !c.IsJoker() && c != mighty && c.Suit() == giruda {
					trumps++
				}
			}
			if !owned(girudaA) && trumps <= 5 {
				return FriendDecision{
					Spec:         FriendSpec{Type: FriendTypeCard, Card: girudaA},
					ReasonKey:    "coach_friend_giruda_ace",
					ReasonParams: map[string]any{"card": int(girudaA)},
				}
			}
		}
		return FriendDecision{
			Spec:         FriendSpec{Type: FriendTypeCard, Card: JokerCard},
			ReasonKey:    "coach_friend_joker",
			ReasonParams: map[string]any{"card": int(JokerCard)},
		}
	}

	// Priority 3: Missing Giruda A / K / Q.
	if giruda != SuitNoTrump {
		for _, r := range []Rank{RankA, RankK, RankQ} {
			c := MakeCard(giruda, r)
			if !owned(c) {
				return FriendDecision{
					Spec:         FriendSpec{Type: FriendTypeCard, Card: c},
					ReasonKey:    "coach_friend_giruda_honor",
					ReasonParams: map[string]any{"card": int(c)},
				}
			}
		}
	}

	// Priority 4: Strongest missing side Ace (prefer suit where Declarer holds K or is short).
	bestAce := NoCard
	bestScore := -999.0
	for _, s := range AllSuits {
		if s == giruda {
			continue
		}
		ace := MakeCard(s, RankA)
		if owned(ace) {
			continue
		}
		suitLen := 0
		hasK := false
		for _, c := range hand {
			if !c.IsJoker() && c != mighty && c.Suit() == s {
				suitLen++
				if c.Rank() == RankK {
					hasK = true
				}
			}
		}
		sc := 0.4
		if suitLen == 0 {
			sc = 2.0
		} else if suitLen == 1 {
			sc = 1.2
		}
		if hasK {
			sc += 2.5
		}
		if sc > bestScore {
			bestScore = sc
			bestAce = ace
		}
	}
	if bestAce != NoCard {
		return FriendDecision{
			Spec:         FriendSpec{Type: FriendTypeCard, Card: bestAce},
			ReasonKey:    "coach_friend_side_ace",
			ReasonParams: map[string]any{"card": int(bestAce)},
		}
	}

	return FriendDecision{
		Spec:      FriendSpec{Type: FriendTypeFirstTrick, Card: NoCard},
		ReasonKey: "coach_friend_first_trick",
	}
}

// ---------------------------------------------------------------------------
// FAST MIGHTY TACTICAL POLICY (USED IN CASUAL MODE AND PIMC ROLLOUTS)
// ---------------------------------------------------------------------------

func cardRetentionValue(c Card, giruda Suit, trickNumber int, played *[DeckSize]bool) float64 {
	mighty := MightyCard(giruda)
	if c == mighty {
		return 100
	}
	if c.IsJoker() {
		if trickNumber >= TotalTricks {
			return 0
		}
		return 80
	}
	s := c.Suit()
	r := c.Rank()
	isTrump := giruda != SuitNoTrump && s == giruda
	ptBonus := 0.0
	if c.IsPointCard() {
		ptBonus = 5.5
	}

	higherOut := 0
	for hr := r + 1; hr <= RankA; hr++ {
		hc := MakeCard(s, hr)
		if hc == mighty {
			continue
		}
		if !played[hc] {
			higherOut++
		}
	}
	bossBonus := 0.0
	if higherOut == 0 {
		bossBonus = 11
	} else if higherOut == 1 {
		bossBonus = 4
	}

	if isTrump {
		return 24 + float64(r)*1.4 + bossBonus + ptBonus*0.6
	}
	return float64(r)*0.7 + bossBonus + ptBonus
}

// SelectTacticalMove picks a Mighty-literate tactical move.
// If exactFriend >= -1 (inside a determinized rollout), exact team membership is used.
func SelectTacticalMove(state *State, player int, belief *BeliefState, rng *rand.Rand, noise float64, exactFriend int) PlayMove {
	if rng == nil {
		rng = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	}
	moves := LegalMoves(state, player)
	if len(moves) == 0 {
		return PlayMove{Card: NoCard, JokerSuit: -1}
	}
	if len(moves) == 1 {
		return moves[0]
	}

	giruda := state.Giruda
	mighty := MightyCard(giruda)
	jokerCall := JokerCallCard(giruda)
	trickNo := state.TrickNumber
	isLeader := len(state.CurrentTrick) == 0
	hand := state.Hands[player]
	declarer := state.Declarer

	isRuling := belief.ViewerIsRuling
	if exactFriend >= -1 {
		isRuling = player == declarer || player == exactFriend
	}

	getAllyProb := func(p int) float64 {
		if exactFriend >= -1 {
			pRuling := p == declarer || p == exactFriend
			if pRuling == isRuling {
				return 1.0
			}
			return 0.0
		}
		return belief.TeammateProb(p)
	}

	curWinIdx := -1
	curWinner := -1
	curTrickPts := 0
	playersAfter := NumPlayers - 1 - len(state.CurrentTrick)
	if !isLeader {
		curWinIdx = ResolveTrickWinnerIndex(state.CurrentTrick, giruda, trickNo, state.TrickLeadSuit, state.TrickJokerCallActive)
		curWinner = state.CurrentTrick[curWinIdx].Player
		for _, pl := range state.CurrentTrick {
			if pl.Card.IsPointCard() {
				curTrickPts++
			}
		}
	}

	ownTrumpCount := 0
	unseenTrumps := 0
	if giruda != SuitNoTrump {
		for _, c := range hand {
			if !c.IsJoker() && c != mighty && c.Suit() == giruda {
				ownTrumpCount++
			}
		}
		for r := Rank2; r <= RankA; r++ {
			c := MakeCard(giruda, r)
			if c != mighty && !belief.Played[c] && !ContainsCard(hand, c) {
				unseenTrumps++
			}
		}
	}

	bestMove := moves[0]
	bestScore := -1e9
	hyp := make([]TrickPlay, len(state.CurrentTrick)+1)
	copy(hyp, state.CurrentTrick)

	for _, m := range moves {
		c := m.Card
		sc := 0.0
		retain := cardRetentionValue(c, giruda, trickNo, &belief.Played)

		if isLeader {
			if c.IsJoker() {
				if trickNo == 1 || trickNo == TotalTricks {
					sc -= 85
				} else {
					enemyMightHaveMighty := belief.MightyUnseen && !ContainsCard(hand, mighty)
					s := m.JokerSuit
					unseenSuitPts := 0
					for r := Rank10; r <= RankA; r++ {
						pc := MakeCard(s, r)
						if pc != mighty && !belief.Played[pc] && !ContainsCard(hand, pc) {
							unseenSuitPts++
						}
					}
					enemyVoids := 0
					for p := 0; p < NumPlayers; p++ {
						if p != player && getAllyProb(p) < 0.5 && belief.Voids[p][s] {
							enemyVoids++
						}
					}
					sc += 18 + float64(unseenSuitPts)*3.8 - float64(enemyVoids)*2.5
					if isRuling && s == giruda && unseenTrumps >= 2 {
						sc += 7.0
					}
					if enemyMightHaveMighty && trickNo <= 4 {
						sc -= 5.0
					}
					if trickNo >= 3 && trickNo <= 8 {
						sc += 5.0
					}
					if !belief.Played[jokerCall] && !ContainsCard(hand, jokerCall) {
						sc += 6.0
					}
				}
			} else if c == mighty {
				switch {
				case trickNo == 1:
					sc -= 12
				case trickNo <= 6:
					sc -= 8
				default:
					sc += 10
				}
			} else if m.JokerCall {
				jokerStillOut := belief.JokerUnseen && !ContainsCard(hand, JokerCard)
				if jokerStillOut {
					partnerLikelyJoker := state.FriendSpec != nil &&
						state.FriendSpec.Type == FriendTypeCard &&
						state.FriendSpec.Card == JokerCard &&
						isRuling
					if partnerLikelyJoker {
						sc -= 35
					} else {
						sc += 34
					}
				} else {
					sc -= 6
				}
			} else {
				s := c.Suit()
				r := c.Rank()
				isTrump := giruda != SuitNoTrump && s == giruda

				higherOut := 0
				for hr := r + 1; hr <= RankA; hr++ {
					hc := MakeCard(s, hr)
					if hc != mighty && !belief.Played[hc] && !ContainsCard(hand, hc) {
						higherOut++
					}
				}

				if isTrump {
					if isRuling && unseenTrumps > 0 {
						if higherOut == 0 {
							sc += 22 + float64(unseenTrumps)*2.5
						} else if ownTrumpCount >= 4 {
							sc += 10 - float64(r)*0.4
						} else {
							sc += 2
						}
					} else if !isRuling {
						if higherOut == 0 {
							sc += 6
						} else {
							sc -= 14
						}
					} else {
						if c.IsPointCard() {
							sc += 8
						} else {
							sc -= 4
						}
					}
				} else {
					enemyCanRuff := false
					partnerVoid := false
					if giruda != SuitNoTrump && unseenTrumps > 0 {
						for p := 0; p < NumPlayers; p++ {
							if p == player {
								continue
							}
							if belief.Voids[p][s] {
								if getAllyProb(p) >= 0.65 {
									partnerVoid = true
								} else {
									enemyCanRuff = true
								}
							}
						}
					}

					if higherOut == 0 && !enemyCanRuff {
						sc += 18
						if c.IsPointCard() {
							sc += 3
						}
						if trickNo == 1 && player == declarer &&
							state.FriendSpec != nil && state.FriendSpec.Type == FriendTypeFirstTrick {
							sc -= 26
						}
					} else if partnerVoid && !enemyCanRuff {
						sc += 14
						if c.IsPointCard() {
							sc -= 2
						} else {
							sc += 4
						}
					} else if enemyCanRuff {
						if c.IsPointCard() {
							sc -= 14
						} else {
							sc -= 4
						}
					} else {
						if c.IsPointCard() {
							sc -= 7
						} else {
							sc += 5 - float64(r)*0.3
						}
					}

					if trickNo == 1 && player == declarer &&
						state.FriendSpec != nil && state.FriendSpec.Type == FriendTypeFirstTrick &&
						!c.IsPointCard() && r <= Rank9 {
						sc += 14
					}
				}
			}
		} else {
			// FOLLOWING IN A TRICK
			hyp[len(hyp)-1] = TrickPlay{Player: player, Card: c}
			newWinIdx := ResolveTrickWinnerIndex(hyp, giruda, trickNo, state.TrickLeadSuit, state.TrickJokerCallActive)
			weTake := newWinIdx == len(hyp)-1
			trickPts := curTrickPts
			if c.IsPointCard() {
				trickPts++
			}
			curAllyProb := getAllyProb(curWinner)
			curWinCard := state.CurrentTrick[curWinIdx].Card
			curWinSolid := playersAfter == 0 ||
				curWinCard == mighty ||
				(curWinCard.IsJoker() && trickNo >= 2 && trickNo <= 9 && !state.TrickJokerCallActive) ||
				(giruda != SuitNoTrump && curWinCard.Suit() == giruda && curWinCard.Rank() >= RankK)

			if weTake {
				if curAllyProb >= 0.7 && curWinSolid {
					sc -= 26 + retain*0.5
				} else {
					sc += (1 - curAllyProb*0.75) * (9 + float64(trickPts)*8.5)
					if c == mighty {
						enemyPlayedJoker := false
						for _, pl := range state.CurrentTrick {
							if pl.Card.IsJoker() && getAllyProb(pl.Player) < 0.5 {
								enemyPlayedJoker = true
								break
							}
						}
						switch {
						case enemyPlayedJoker:
							sc += 28
						case trickPts >= 3:
							sc += 16
						case trickPts == 2 && trickNo >= 5:
							sc += 8
						case trickNo >= 8:
							sc += 10
						default:
							sc -= 28
						}
					} else if c.IsJoker() {
						if trickPts >= 2 || (playersAfter == 0 && trickPts >= 1) {
							sc += 8
						} else {
							sc -= 18
						}
					} else {
						sc -= retain * 0.48
						if playersAfter == 0 && c.IsPointCard() {
							sc += 6.5
						}
					}
					if trickNo == 1 && state.FriendSpec != nil &&
						state.FriendSpec.Type == FriendTypeFirstTrick && player != declarer {
						sc += 4
					}
				}
			} else {
				if curAllyProb >= 0.65 && (curWinSolid || playersAfter <= 1) {
					// Feed unprotected point cards to winning ally!
					if c.IsPointCard() {
						if c.Rank() == RankA {
							sc += 2
						} else if giruda != SuitNoTrump && c.Suit() == giruda {
							sc += 5
						} else {
							sc += 18 + float64(RankK-c.Rank())*0.6
						}
					} else {
						sc += 4 - retain*0.25
					}
				} else {
					// Protect points against winning opponent!
					if c.IsPointCard() {
						sc -= 20 + retain*0.35
					} else if c.IsJoker() {
						if trickNo < TotalTricks {
							sc -= 75
						}
					} else {
						if giruda != SuitNoTrump && c.Suit() == giruda {
							sc += -6 - retain*0.4
						} else {
							sc += 10 - retain*0.4
						}
					}
				}
			}
		}

		if noise > 0 {
			sc += (rng.Float64() - 0.5) * noise
		}
		if sc > bestScore {
			bestScore = sc
			bestMove = m
		}
	}

	return bestMove
}

// ---------------------------------------------------------------------------
// BELIEF-CONSISTENT DETERMINIZED PIMC SEARCH
// ---------------------------------------------------------------------------

type worldSlot struct {
	isKitty bool
	player  int
	need    int
	cards   []Card
}

func sampleDeterminizedWorld(state *State, viewer int, belief *BeliefState, rng *rand.Rand) *State {
	if rng == nil {
		rng = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	}
	sim := state.Clone()
	declarer := state.Declarer
	giruda := state.Giruda
	mighty := MightyCard(giruda)

	slots := make([]worldSlot, 0, NumPlayers)
	for p := 0; p < NumPlayers; p++ {
		if p == viewer {
			continue
		}
		slots = append(slots, worldSlot{
			player: p,
			need:   len(state.Hands[p]),
			cards:  make([]Card, 0, len(state.Hands[p])),
		})
	}
	if viewer != declarer {
		slots = append(slots, worldSlot{
			isKitty: true,
			player:  -1,
			need:    KittySize,
			cards:   make([]Card, 0, KittySize),
		})
	}

	pool := make([]Card, len(belief.UnseenCards))
	copy(pool, belief.UnseenCards)
	for i := len(pool) - 1; i > 0; i-- {
		j := rng.IntN(i + 1)
		pool[i], pool[j] = pool[j], pool[i]
	}

	sampledFriend := -1
	if belief.ViewerKnowsTeam {
		sampledFriend = belief.KnownFriend
	}

	// Place unrevealed Card Friend weighted by belief.FriendProb first.
	if !belief.ViewerKnowsTeam && state.FriendSpec != nil && state.FriendSpec.Type == FriendTypeCard {
		fc := state.FriendSpec.Card
		fcIdx := -1
		for i, c := range pool {
			if c == fc {
				fcIdx = i
				break
			}
		}
		if fcIdx >= 0 {
			totalW := 0.0
			for i := range slots {
				if !slots[i].isKitty && slots[i].need > 0 && belief.FriendProb[slots[i].player] > 0 {
					totalW += belief.FriendProb[slots[i].player]
				}
			}
			chosenIdx := -1
			if totalW > 0 {
				r := rng.Float64() * totalW
				for i := range slots {
					if !slots[i].isKitty && slots[i].need > 0 && belief.FriendProb[slots[i].player] > 0 {
						r -= belief.FriendProb[slots[i].player]
						if r <= 0 {
							chosenIdx = i
							break
						}
					}
				}
			}
			if chosenIdx >= 0 {
				slots[chosenIdx].cards = append(slots[chosenIdx].cards, fc)
				slots[chosenIdx].need--
				pool = append(pool[:fcIdx], pool[fcIdx+1:]...)
				if !slots[chosenIdx].isKitty && slots[chosenIdx].player != declarer {
					sampledFriend = slots[chosenIdx].player
				}
			}
		}
	}

	// Sort most-constrained cards first so void/joker constraints satisfy cleanly.
	constraintScore := func(c Card) int {
		if c == JokerCard {
			cnt := 0
			for p := 0; p < NumPlayers; p++ {
				if belief.CannotHaveJoker[p] {
					cnt += 10
				}
			}
			return 100 + cnt
		}
		if c == mighty {
			return 0
		}
		s := c.Suit()
		vc := 0
		for p := 0; p < NumPlayers; p++ {
			if belief.Voids[p][s] {
				vc++
			}
		}
		return vc * 10
	}
	sort.SliceStable(pool, func(i, j int) bool {
		return constraintScore(pool[i]) > constraintScore(pool[j])
	})

	eligible := make([]int, 0, len(slots))
	for _, card := range pool {
		eligible = eligible[:0]
		for i := range slots {
			if slots[i].need <= 0 {
				continue
			}
			if !slots[i].isKitty {
				p := slots[i].player
				if card == JokerCard && belief.CannotHaveJoker[p] {
					continue
				}
				if card != JokerCard && card != mighty && belief.Voids[p][card.Suit()] {
					continue
				}
			}
			eligible = append(eligible, i)
		}
		if len(eligible) == 0 {
			for i := range slots {
				if slots[i].need > 0 {
					eligible = append(eligible, i)
				}
			}
		}
		totalNeed := 0
		for _, idx := range eligible {
			totalNeed += slots[idx].need
		}
		if totalNeed <= 0 {
			break
		}
		pick := rng.IntN(totalNeed)
		chosen := eligible[len(eligible)-1]
		for _, idx := range eligible {
			pick -= slots[idx].need
			if pick < 0 {
				chosen = idx
				break
			}
		}
		slots[chosen].cards = append(slots[chosen].cards, card)
		slots[chosen].need--
	}

	for _, sl := range slots {
		if sl.isKitty {
			sim.DiscardedKitty = sl.cards
		} else {
			sim.Hands[sl.player] = sl.cards
		}
	}

	if sim.FriendRevealed {
		sim.FriendSecretPlayer = sim.FriendPlayer
	} else if sim.FriendSpec != nil && sim.FriendSpec.Type == FriendTypeCard {
		fc := sim.FriendSpec.Card
		holder := -1
		for p := 0; p < NumPlayers; p++ {
			if p != declarer && ContainsCard(sim.Hands[p], fc) {
				holder = p
				break
			}
		}
		sim.FriendSecretPlayer = holder
	} else {
		sim.FriendSecretPlayer = sampledFriend
	}

	return sim
}

func rolloutWorldToEnd(sim *State, rng *rand.Rand) RoundResult {
	var played [DeckSize]bool
	for _, t := range sim.CompletedTricks {
		for _, pl := range t.Plays {
			played[pl.Card] = true
		}
	}
	for _, pl := range sim.CurrentTrick {
		played[pl.Card] = true
	}

	mighty := MightyCard(sim.Giruda)
	jokerCall := JokerCallCard(sim.Giruda)

	var light BeliefState
	light.Declarer = sim.Declarer
	light.Giruda = sim.Giruda
	light.Mighty = mighty
	light.JokerCall = jokerCall
	light.Played = played

	for _, t := range sim.CompletedTricks {
		req := t.LeadSuit
		if t.JokerDeclaredSuit >= 0 {
			req = t.JokerDeclaredSuit
		}
		if req >= 0 && req < 4 {
			for i, pl := range t.Plays {
				if i == 0 {
					continue
				}
				if pl.Card != JokerCard && pl.Card != mighty && pl.Card.Suit() != req {
					light.Voids[pl.Player][req] = true
				}
			}
		}
	}
	if len(sim.CurrentTrick) > 1 {
		req := sim.TrickLeadSuit
		if sim.TrickJokerDeclaredSuit >= 0 {
			req = sim.TrickJokerDeclaredSuit
		}
		if req >= 0 && req < 4 {
			for i := 1; i < len(sim.CurrentTrick); i++ {
				pl := sim.CurrentTrick[i]
				if pl.Card != JokerCard && pl.Card != mighty && pl.Card.Suit() != req {
					light.Voids[pl.Player][req] = true
				}
			}
		}
	}

	for sim.Phase == PhasePlaying {
		p := sim.CurrentPlayer
		exactFriend := sim.FriendSecretPlayer
		if sim.FriendRevealed {
			exactFriend = sim.FriendPlayer
		}
		light.Viewer = p
		light.ViewerIsRuling = p == sim.Declarer || p == exactFriend
		light.JokerUnseen = !light.Played[JokerCard]
		light.MightyUnseen = !light.Played[mighty]

		mv := SelectTacticalMove(sim, p, &light, rng, 0, exactFriend)
		if len(sim.CurrentTrick) > 0 {
			req := sim.TrickLeadSuit
			if sim.TrickJokerDeclaredSuit >= 0 {
				req = sim.TrickJokerDeclaredSuit
			}
			if req >= 0 && req < 4 && mv.Card != JokerCard && mv.Card != mighty && mv.Card.Suit() != req {
				light.Voids[p][req] = true
			}
		}
		light.Played[mv.Card] = true
		applyPlayInPlace(sim, p, mv, false)
	}
	if sim.Result != nil {
		return *sim.Result
	}
	return ScoreRound(sim)
}

func pruneEquivalentMoves(state *State, moves []PlayMove) []PlayMove {
	if len(moves) <= 5 {
		return moves
	}
	giruda := state.Giruda
	mighty := MightyCard(giruda)
	jokerCall := JokerCallCard(giruda)

	kept := make([]PlayMove, 0, len(moves))
	var lowBySuit [4][]PlayMove

	for _, m := range moves {
		c := m.Card
		if c.IsJoker() || c == mighty || c == jokerCall || c.IsPointCard() ||
			(giruda != SuitNoTrump && c.Suit() == giruda) {
			kept = append(kept, m)
			continue
		}
		lowBySuit[c.Suit()] = append(lowBySuit[c.Suit()], m)
	}
	for s := 0; s < 4; s++ {
		arr := lowBySuit[s]
		if len(arr) == 0 {
			continue
		}
		sort.Slice(arr, func(i, j int) bool { return arr[i].Card.Rank() < arr[j].Card.Rank() })
		kept = append(kept, arr[0])
		if len(arr) > 1 {
			kept = append(kept, arr[len(arr)-1])
		}
	}
	return kept
}

func singleMoveTiebreak(state *State, player int, m PlayMove, belief *BeliefState) float64 {
	c := m.Card
	mighty := MightyCard(state.Giruda)
	if c.IsJoker() && (state.TrickNumber == 1 || state.TrickNumber == TotalTricks) {
		return -30
	}
	if c == mighty && state.TrickNumber <= 5 && len(state.CurrentTrick) == 0 {
		return -8
	}
	if m.JokerCall && (!belief.JokerUnseen || ContainsCard(state.Hands[player], JokerCard)) {
		return -10
	}
	if !c.IsJoker() && len(state.CurrentTrick) > 0 {
		hyp := make([]TrickPlay, len(state.CurrentTrick)+1)
		copy(hyp, state.CurrentTrick)
		hyp[len(hyp)-1] = TrickPlay{Player: player, Card: c}
		weTake := ResolveTrickWinnerIndex(hyp, state.Giruda, state.TrickNumber, state.TrickLeadSuit, state.TrickJokerCallActive) == len(hyp)-1
		if weTake {
			// Prefer cheapest winning card on exact ties
			return -float64(c.Rank()) * 0.15
		}
		// When losing a trick (ducking/discarding), prefer the lowest rank (2 over 3)
		sc := -float64(c.Rank()) * 0.35
		if state.Giruda != SuitNoTrump && c.Suit() == state.Giruda {
			sc -= 2.0
		}
		return sc
	}
	return 0
}

// PlayDecision wraps the chosen PlayMove with Coach metadata and estimated win rate.
type PlayDecision struct {
	Move         PlayMove       `json:"move"`
	ReasonKey    string         `json:"reasonKey"`
	ReasonParams map[string]any `json:"reasonParams,omitempty"`
	WinRatePct   int            `json:"winRatePct"`
}

// ChoosePlayMove selects the optimal card play for player using fixed presets.
func ChoosePlayMove(state *State, player int, diff Difficulty, rng *rand.Rand) PlayDecision {
	return ChoosePlayMoveWithLevel(state, player, diff, -1, rng)
}

// ChoosePlayMoveWithLevel selects a card play scaled smoothly by effective AI level (0..100).
func ChoosePlayMoveWithLevel(state *State, player int, diff Difficulty, aiLevel int, rng *rand.Rand) PlayDecision {
	if rng == nil {
		rng = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	}
	moves := LegalMoves(state, player)
	if len(moves) == 0 {
		return PlayDecision{Move: PlayMove{Card: NoCard, JokerSuit: -1}, ReasonKey: "coach_play_general"}
	}
	if len(moves) == 1 {
		return PlayDecision{
			Move:         moves[0],
			ReasonKey:    "coach_play_forced",
			ReasonParams: map[string]any{"card": int(moves[0].Card)},
			WinRatePct:   -1,
		}
	}

	belief := BuildBelief(state, player)
	level := ResolveEffectiveLevel(diff, aiLevel)

	if level < 25 {
		noise := 12.0 - (float64(level)/24.0)*7.5
		mv := SelectTacticalMove(state, player, &belief, rng, noise, -2)
		return annotatePlayDecision(state, player, mv, &belief, -1)
	}

	candidates := pruneEquivalentMoves(state, moves)
	if len(candidates) == 1 {
		return annotatePlayDecision(state, player, candidates[0], &belief, -1)
	}

	t := float64(level-25) / 75.0
	baseWorlds := 10 + int(math.Round(t*t*50.0+t*45.0))
	worlds := baseWorlds
	if state.TrickNumber >= 7 {
		worlds = int(float64(baseWorlds) * 1.35)
	} else if state.TrickNumber <= 4 {
		worlds = int(float64(baseWorlds) * 0.85)
	}
	if worlds < 10 {
		worlds = 10
	}

	// Sample common random worlds across candidates for variance reduction.
	sampled := make([]*State, worlds)
	for w := 0; w < worlds; w++ {
		sampled[w] = sampleDeterminizedWorld(state, player, &belief, rng)
	}

	bestMove := candidates[0]
	bestVal := -1e9
	bestWinRate := 50

	mcJitter := 0.0
	if level < 45 {
		mcJitter = float64(45-level) * 0.45
	}

	for _, cand := range candidates {
		totalUtil := 0.0
		wins := 0
		for w := 0; w < worlds; w++ {
			sim := sampled[w].Clone()
			applyPlayInPlace(sim, player, cand, false)
			var res RoundResult
			if sim.Phase == PhasePlaying {
				res = rolloutWorldToEnd(sim, rng)
			} else if sim.Result != nil {
				res = *sim.Result
			} else {
				res = ScoreRound(sim)
			}
			myDelta := res.Deltas[player]
			if myDelta > 0 {
				wins++
				totalUtil += 40 + float64(myDelta)*3.5
			} else {
				totalUtil += -40 + float64(myDelta)*3.5
			}
		}
		avgUtil := totalUtil/float64(worlds) + singleMoveTiebreak(state, player, cand, &belief)*0.08
		if mcJitter > 0 {
			avgUtil += (rng.Float64() - 0.5) * mcJitter
		}
		if avgUtil > bestVal {
			bestVal = avgUtil
			bestMove = cand
			bestWinRate = int(math.Round(float64(wins) * 100.0 / float64(worlds)))
		}
	}

	return annotatePlayDecision(state, player, bestMove, &belief, bestWinRate)
}

func annotatePlayDecision(state *State, player int, mv PlayMove, belief *BeliefState, winRate int) PlayDecision {
	c := mv.Card
	giruda := state.Giruda
	mighty := MightyCard(giruda)
	isLeader := len(state.CurrentTrick) == 0

	key := "coach_play_general"
	params := map[string]any{"card": int(c), "suit": int(mv.JokerSuit)}

	switch {
	case mv.JokerCall:
		key = "coach_play_joker_call"
	case c == mighty:
		if isLeader {
			key = "coach_play_mighty_lead"
		} else {
			key = "coach_play_mighty_win"
		}
	case c.IsJoker():
		jokerHasPower := state.TrickNumber >= 2 && state.TrickNumber <= TotalTricks-1 && !state.TrickJokerCallActive
		mightyOnTable := false
		for _, pl := range state.CurrentTrick {
			if pl.Card == mighty {
				mightyOnTable = true
				break
			}
		}
		if state.TrickJokerCallActive {
			key = "coach_play_joker_forced_call"
		} else if !jokerHasPower || mightyOnTable {
			key = "coach_play_dump_trash"
		} else if isLeader {
			key = "coach_play_joker_lead"
		} else {
			key = "coach_play_joker_win"
		}
	case isLeader:
		if giruda != SuitNoTrump && c.Suit() == giruda {
			unseenTrumps := 0
			for _, uc := range belief.UnseenCards {
				if !uc.IsJoker() && uc != mighty && uc.Suit() == giruda {
					unseenTrumps++
				}
			}
			if unseenTrumps > 0 && belief.ViewerIsRuling {
				key = "coach_play_draw_trump"
			} else if c.IsPointCard() {
				key = "coach_play_lead_point"
			} else {
				key = "coach_play_probe_lead"
			}
		} else if c.Rank() == RankA {
			key = "coach_play_cash_ace"
		} else if c.IsPointCard() {
			key = "coach_play_lead_point"
		} else {
			key = "coach_play_probe_lead"
		}
	default:
		hyp := make([]TrickPlay, len(state.CurrentTrick)+1)
		copy(hyp, state.CurrentTrick)
		hyp[len(hyp)-1] = TrickPlay{Player: player, Card: c}
		winIdx := ResolveTrickWinnerIndex(hyp, giruda, state.TrickNumber, state.TrickLeadSuit, state.TrickJokerCallActive)
		if winIdx == len(hyp)-1 {
			if giruda != SuitNoTrump && c.Suit() == giruda && state.TrickLeadSuit != giruda {
				key = "coach_play_ruff"
			} else {
				key = "coach_play_win_cheap"
			}
		} else {
			prevWinIdx := ResolveTrickWinnerIndex(state.CurrentTrick, giruda, state.TrickNumber, state.TrickLeadSuit, state.TrickJokerCallActive)
			prevWinner := state.CurrentTrick[prevWinIdx].Player
			if belief.TeammateProb(prevWinner) >= 0.65 && c.IsPointCard() {
				key = "coach_play_feed_partner"
			} else {
				key = "coach_play_dump_trash"
			}
		}
	}

	return PlayDecision{
		Move:         mv,
		ReasonKey:    key,
		ReasonParams: params,
		WinRatePct:   winRate,
	}
}
