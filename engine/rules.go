package engine

import (
	"errors"
	"fmt"
	"math/rand/v2"
)

const (
	NumPlayers   = 5
	HandSize     = 10
	KittySize    = 3
	TotalTricks  = 10
	TotalPoints  = 20
	MinSuitedBid = 13
	MinNTBid     = 12
	MaxBid       = 20
)

type Phase string

const (
	PhaseBidding  Phase = "bidding"
	PhaseKitty    Phase = "kitty"
	PhaseFriend   Phase = "friend"
	PhasePlaying  Phase = "playing"
	PhaseRoundEnd Phase = "round_end"
)

type FriendType string

const (
	FriendTypeCard       FriendType = "card"
	FriendTypeFirstTrick FriendType = "first_trick"
	FriendTypeNoFriend   FriendType = "no_friend"
)

// Bid represents a player's auction bid.
type Bid struct {
	Player int  `json:"player"`
	Amount int  `json:"amount"`
	Suit   Suit `json:"suit"`
}

// BidAction is a bidding move: "bid", "pass", or "deal_miss".
type BidAction struct {
	Type   string `json:"type"`
	Amount int    `json:"amount,omitempty"`
	Suit   Suit   `json:"suit"`
}

// BidHistoryEntry records a step in the bidding auction.
type BidHistoryEntry struct {
	Player int    `json:"player"`
	Type   string `json:"type"`
	Amount int    `json:"amount,omitempty"`
	Suit   Suit   `json:"suit"`
}

// FriendSpec describes the Declarer's Friend call.
type FriendSpec struct {
	Type FriendType `json:"type"`
	Card Card       `json:"card"`
}

// PlayMove represents a card play in the trick-taking phase.
type PlayMove struct {
	Card      Card `json:"card"`
	JokerSuit Suit `json:"jokerSuit"` // 0..3 when leading Joker, -1 otherwise
	JokerCall bool `json:"jokerCall"` // true when leading Joker Call card on tricks 2..9 and activating
}

// TrickPlay records a single card played to a trick.
type TrickPlay struct {
	Player int  `json:"player"`
	Card   Card `json:"card"`
}

// CompletedTrick stores the resolved record of one trick.
type CompletedTrick struct {
	TrickNumber       int         `json:"trickNumber"`
	Leader            int         `json:"leader"`
	Plays             []TrickPlay `json:"plays"`
	Winner            int         `json:"winner"`
	Points            int         `json:"points"`
	PointCards        []Card      `json:"pointCards"`
	LeadSuit          Suit        `json:"leadSuit"`
	JokerDeclaredSuit Suit        `json:"jokerDeclaredSuit"`
	JokerCallActive   bool        `json:"jokerCallActive"`
}

// GameEvent summarizes the most recent action for UI animations and WebGL effects.
type GameEvent struct {
	Type               string      `json:"type"`
	Player             int         `json:"player"`
	Card               Card        `json:"card"`
	Amount             int         `json:"amount,omitempty"`
	Suit               Suit        `json:"suit"`
	JokerSuit          Suit        `json:"jokerSuit"`
	JokerCallActive    bool        `json:"jokerCallActive,omitempty"`
	FriendJustRevealed bool        `json:"friendJustRevealed,omitempty"`
	TrickCompleted     bool        `json:"trickCompleted,omitempty"`
	TrickWinner        int         `json:"trickWinner"`
	TrickPoints        int         `json:"trickPoints,omitempty"`
	GirudaChanged      bool        `json:"girudaChanged,omitempty"`
	FriendSpec         *FriendSpec `json:"friendSpec,omitempty"`
}

// RoundResult stores the exact zero-sum scoring breakdown at round end.
type RoundResult struct {
	Declarer           int      `json:"declarer"`
	Friend             int      `json:"friend"`
	Contract           int      `json:"contract"`
	Giruda             Suit     `json:"giruda"`
	RulingPoints       int      `json:"rulingPoints"`
	OppositionPoints   int      `json:"oppositionPoints"`
	DeclarerTrickPts   int      `json:"declarerTrickPts"`
	FriendTrickPts     int      `json:"friendTrickPts"`
	KittyPts           int      `json:"kittyPts"`
	RulingWon          bool     `json:"rulingWon"`
	IsRun              bool     `json:"isRun"`
	IsBackRun          bool     `json:"isBackRun"`
	IsNoGiruda         bool     `json:"isNoGiruda"`
	IsNoFriendDeclared bool     `json:"isNoFriendDeclared"`
	BaseUnit           int      `json:"baseUnit"`
	Multiplier         int      `json:"multiplier"`
	MultiplierTags     []string `json:"multiplierTags"`
	UnitScore          int      `json:"unitScore"`
	Deltas             [5]int   `json:"deltas"`
}

// DealMissEvent records a player triggering Deal Miss for UI presentation before redeal.
type DealMissEvent struct {
	Player int    `json:"player"`
	Hand   []Card `json:"hand"`
}

// RuleOptions configures optional Korean Mighty club house rules.
// Zero values represent the canonical standard rules (MinSuitedBid 13 / NT 12, Trick 1 Mighty lead allowed).
type RuleOptions struct {
	MinSuitedBid       int  `json:"minSuitedBid,omitempty"`       // 13 (default) or 14 (classic club)
	NoFirstTrickMighty bool `json:"noFirstTrickMighty,omitempty"` // true bans leading Mighty on Trick 1
}

// EffectiveMinSuitedBid normalizes RuleOptions.MinSuitedBid to 13 (default) or 14.
func EffectiveMinSuitedBid(rules RuleOptions) int {
	if rules.MinSuitedBid == 14 {
		return 14
	}
	return MinSuitedBid
}

// EffectiveMinNTBid returns the minimum No-Giruda opening bid (12 for 13-min, 13 for 14-min).
func EffectiveMinNTBid(rules RuleOptions) int {
	return EffectiveMinSuitedBid(rules) - 1
}

// State holds the complete immutable-style state of one Mighty round.
type State struct {
	RoundNumber      int         `json:"roundNumber"`
	Dealer           int         `json:"dealer"`
	CumulativeScores [5]int      `json:"cumulativeScores"`
	Rules            RuleOptions `json:"rules,omitempty"`
	Phase            Phase       `json:"phase"`
	Hands            [5][]Card   `json:"hands"`
	Kitty            []Card      `json:"kitty"`
	DiscardedKitty   []Card      `json:"discardedKitty"`

	// Bidding state
	CurrentPlayer int               `json:"currentPlayer"`
	Passed        [5]bool           `json:"passed"`
	HasActedInBid [5]bool           `json:"hasActedInBid"`
	HighestBid    *Bid              `json:"highestBid"`
	BidHistory    []BidHistoryEntry `json:"bidHistory"`
	DealMiss      *DealMissEvent    `json:"dealMissEvent"`

	// Contract & teams
	Declarer           int         `json:"declarer"`
	OriginalBid        *Bid        `json:"originalBid"`
	Contract           int         `json:"contract"`
	Giruda             Suit        `json:"giruda"`
	FriendSpec         *FriendSpec `json:"friendSpec"`
	FriendPlayer       int         `json:"friendPlayer"`
	FriendRevealed     bool        `json:"friendRevealed"`
	FriendSecretPlayer int         `json:"friendSecretPlayer"`

	// Trick-play state
	TrickNumber            int              `json:"trickNumber"`
	TrickLeader            int              `json:"trickLeader"`
	CurrentTrick           []TrickPlay      `json:"currentTrick"`
	TrickLeadSuit          Suit             `json:"trickLeadSuit"`
	TrickJokerDeclaredSuit Suit             `json:"trickJokerDeclaredSuit"`
	TrickJokerCallActive   bool             `json:"trickJokerCallActive"`
	CompletedTricks        []CompletedTrick `json:"completedTricks"`
	CapturedPointCards     [5][]Card        `json:"capturedPointCards"`
	TricksWonCount         [5]int           `json:"tricksWonCount"`

	LastEvent *GameEvent   `json:"lastEvent"`
	Result    *RoundResult `json:"result"`
}

// LegalAnalysis reports which cards in a player's hand are legal and why others are blocked.
type LegalAnalysis struct {
	LegalCards []Card          `json:"legalCards"`
	Reasons    map[Card]string `json:"reasons"`
}

// ScoreProgress summarizes live captured points for HUD rendering.
type ScoreProgress struct {
	RulingPublic     int    `json:"rulingPublic"`
	OppositionPublic int    `json:"oppositionPublic"`
	KittyPoints      int    `json:"kittyPoints"`
	CapturedByPlayer [5]int `json:"capturedByPlayer"`
}

// BidRank defines the strict total order over Korean Mighty bids:
// 12 NT (24) < 13 suited (25) < 13 NT (26) < ... < 20 suited (39) < 20 NT (40).
func BidRank(amount int, suit Suit) int {
	if suit == SuitNoTrump {
		return amount * 2
	}
	return amount*2 - 1
}

// IsValidBid checks whether (amount, suit) legally opens or overbids current under standard rules.
func IsValidBid(amount int, suit Suit, current *Bid) bool {
	return IsValidBidWithRules(amount, suit, current, RuleOptions{})
}

// IsValidBidWithRules checks whether (amount, suit) legally opens or overbids current under rules.
func IsValidBidWithRules(amount int, suit Suit, current *Bid, rules RuleOptions) bool {
	if suit < SuitSpades || suit > SuitNoTrump {
		return false
	}
	minAmt := EffectiveMinSuitedBid(rules)
	if suit == SuitNoTrump {
		minAmt = EffectiveMinNTBid(rules)
	}
	if amount < minAmt || amount > MaxBid {
		return false
	}
	if current == nil {
		return true
	}
	return BidRank(amount, suit) > BidRank(current.Amount, current.Suit)
}

// MinBidForSuit returns the minimum legal bid amount for suit over current under standard rules, or 0 if none exists.
func MinBidForSuit(suit Suit, current *Bid) int {
	return MinBidForSuitWithRules(suit, current, RuleOptions{})
}

// MinBidForSuitWithRules returns the minimum legal bid amount for suit over current under rules, or 0 if none exists.
func MinBidForSuitWithRules(suit Suit, current *Bid, rules RuleOptions) int {
	minAmt := EffectiveMinSuitedBid(rules)
	if suit == SuitNoTrump {
		minAmt = EffectiveMinNTBid(rules)
	}
	if current == nil {
		return minAmt
	}
	for amt := minAmt; amt <= MaxBid; amt++ {
		if BidRank(amt, suit) > BidRank(current.Amount, current.Suit) {
			return amt
		}
	}
	return 0
}

// IsDealMissEligible implements the standard Korean Deal Miss rule:
// 10-card hand with NO Joker and at most 1 point card excluding A♠ (default Mighty).
func IsDealMissEligible(hand []Card) bool {
	if len(hand) != HandSize {
		return false
	}
	nonMightyPoints := 0
	for _, c := range hand {
		if c == JokerCard {
			return false
		}
		if c.IsPointCard() && c != CardAS {
			nonMightyPoints++
		}
	}
	return nonMightyPoints <= 1
}

// GirudaChangeContract computes the contract required when switching from origSuit to newSuit.
func GirudaChangeContract(origAmount int, origSuit, newSuit Suit) int {
	if newSuit == origSuit {
		return origAmount
	}
	if origSuit != SuitNoTrump && newSuit == SuitNoTrump {
		if origAmount+1 > MaxBid {
			return MaxBid
		}
		return origAmount + 1
	}
	if origAmount+2 > MaxBid {
		return MaxBid
	}
	return origAmount + 2
}

// CanChangeGiruda reports whether switching from origSuit to newSuit is legal at origAmount.
func CanChangeGiruda(origAmount int, origSuit, newSuit Suit) bool {
	if newSuit == origSuit {
		return true
	}
	if newSuit < SuitSpades || newSuit > SuitNoTrump {
		return false
	}
	if origSuit != SuitNoTrump && newSuit == SuitNoTrump {
		return origAmount <= MaxBid-1
	}
	return origAmount <= MaxBid-2
}

// NewRound deals a new 5-player Mighty round using canonical standard rules.
func NewRound(dealer, roundNumber int, cumulative [5]int, rng *rand.Rand, customDeck []Card) *State {
	return NewRoundWithRules(dealer, roundNumber, cumulative, rng, customDeck, RuleOptions{})
}

// NewRoundWithRules deals a new 5-player Mighty round with optional club house rules.
func NewRoundWithRules(dealer, roundNumber int, cumulative [5]int, rng *rand.Rand, customDeck []Card, rules RuleOptions) *State {
	var deck []Card
	if len(customDeck) == DeckSize {
		deck = make([]Card, DeckSize)
		copy(deck, customDeck)
	} else {
		deck = ShuffleDeck(rng)
	}

	rules.MinSuitedBid = EffectiveMinSuitedBid(rules)
	d := ((dealer % NumPlayers) + NumPlayers) % NumPlayers
	s := &State{
		RoundNumber:            roundNumber,
		Dealer:                 d,
		CumulativeScores:       cumulative,
		Rules:                  rules,
		Phase:                  PhaseBidding,
		CurrentPlayer:          (d + 1) % NumPlayers,
		Declarer:               -1,
		Giruda:                 SuitNoTrump,
		FriendPlayer:           -1,
		FriendSecretPlayer:     -1,
		TrickLeader:            -1,
		TrickLeadSuit:          -1,
		TrickJokerDeclaredSuit: -1,
		Kitty:                  make([]Card, KittySize),
		DiscardedKitty:         []Card{},
		BidHistory:             []BidHistoryEntry{},
		CurrentTrick:           []TrickPlay{},
		CompletedTricks:        []CompletedTrick{},
	}

	for p := 0; p < NumPlayers; p++ {
		h := make([]Card, HandSize)
		copy(h, deck[p*HandSize:(p+1)*HandSize])
		s.Hands[p] = SortHand(h, SuitNoTrump)
		s.CapturedPointCards[p] = []Card{}
	}
	copy(s.Kitty, deck[NumPlayers*HandSize:DeckSize])
	return s
}

// Clone returns a deep copy of State for immutable transitions and PIMC rollouts.
func (s *State) Clone() *State {
	c := *s
	for p := 0; p < NumPlayers; p++ {
		c.Hands[p] = make([]Card, len(s.Hands[p]))
		copy(c.Hands[p], s.Hands[p])
		c.CapturedPointCards[p] = make([]Card, len(s.CapturedPointCards[p]))
		copy(c.CapturedPointCards[p], s.CapturedPointCards[p])
	}
	c.Kitty = make([]Card, len(s.Kitty))
	copy(c.Kitty, s.Kitty)
	c.DiscardedKitty = make([]Card, len(s.DiscardedKitty))
	copy(c.DiscardedKitty, s.DiscardedKitty)

	if s.HighestBid != nil {
		b := *s.HighestBid
		c.HighestBid = &b
	}
	if s.OriginalBid != nil {
		b := *s.OriginalBid
		c.OriginalBid = &b
	}
	if s.FriendSpec != nil {
		f := *s.FriendSpec
		c.FriendSpec = &f
	}
	if s.DealMiss != nil {
		dm := *s.DealMiss
		dm.Hand = make([]Card, len(s.DealMiss.Hand))
		copy(dm.Hand, s.DealMiss.Hand)
		c.DealMiss = &dm
	}
	c.BidHistory = make([]BidHistoryEntry, len(s.BidHistory))
	copy(c.BidHistory, s.BidHistory)

	c.CurrentTrick = make([]TrickPlay, len(s.CurrentTrick))
	copy(c.CurrentTrick, s.CurrentTrick)

	c.CompletedTricks = make([]CompletedTrick, len(s.CompletedTricks))
	for i, t := range s.CompletedTricks {
		tc := t
		tc.Plays = make([]TrickPlay, len(t.Plays))
		copy(tc.Plays, t.Plays)
		tc.PointCards = make([]Card, len(t.PointCards))
		copy(tc.PointCards, t.PointCards)
		c.CompletedTricks[i] = tc
	}

	if s.LastEvent != nil {
		e := *s.LastEvent
		if s.LastEvent.FriendSpec != nil {
			fs := *s.LastEvent.FriendSpec
			e.FriendSpec = &fs
		}
		c.LastEvent = &e
	}
	if s.Result != nil {
		r := *s.Result
		r.MultiplierTags = make([]string, len(s.Result.MultiplierTags))
		copy(r.MultiplierTags, s.Result.MultiplierTags)
		c.Result = &r
	}
	return &c
}

// ApplyBid applies a bidding action. Returns the updated state and optional redeal reason ("all_pass" or "deal_miss").
func ApplyBid(state *State, player int, action BidAction) (*State, string, error) {
	if state.Phase != PhaseBidding {
		return nil, "", errors.New("not in bidding phase")
	}
	if state.CurrentPlayer != player {
		return nil, "", fmt.Errorf("not player %d's turn to bid", player)
	}
	if state.Passed[player] {
		return nil, "", fmt.Errorf("player %d already passed", player)
	}

	next := state.Clone()

	switch action.Type {
	case "deal_miss":
		if next.HasActedInBid[player] {
			return nil, "", fmt.Errorf("player %d cannot call deal miss after acting in the auction", player)
		}
		if !IsDealMissEligible(next.Hands[player]) {
			return nil, "", fmt.Errorf("player %d is not eligible for deal miss", player)
		}
		next.BidHistory = append(next.BidHistory, BidHistoryEntry{Player: player, Type: "deal_miss"})
		handCopy := make([]Card, len(next.Hands[player]))
		copy(handCopy, next.Hands[player])
		next.DealMiss = &DealMissEvent{Player: player, Hand: handCopy}
		next.LastEvent = &GameEvent{Type: "deal_miss", Player: player}
		return next, "deal_miss", nil

	case "pass":
		next.HasActedInBid[player] = true
		next.Passed[player] = true
		next.BidHistory = append(next.BidHistory, BidHistoryEntry{Player: player, Type: "pass"})
		next.LastEvent = &GameEvent{Type: "pass", Player: player}

	case "bid":
		next.HasActedInBid[player] = true
		if !IsValidBidWithRules(action.Amount, action.Suit, next.HighestBid, next.Rules) {
			return nil, "", fmt.Errorf("invalid bid %d/%d", action.Amount, action.Suit)
		}
		next.HighestBid = &Bid{Player: player, Amount: action.Amount, Suit: action.Suit}
		next.BidHistory = append(next.BidHistory, BidHistoryEntry{
			Player: player,
			Type:   "bid",
			Amount: action.Amount,
			Suit:   action.Suit,
		})
		next.LastEvent = &GameEvent{Type: "bid", Player: player, Amount: action.Amount, Suit: action.Suit}

	default:
		return nil, "", fmt.Errorf("unknown bid action %q", action.Type)
	}

	activeCount := 0
	lastActive := -1
	for p := 0; p < NumPlayers; p++ {
		if !next.Passed[p] {
			activeCount++
			lastActive = p
		}
	}

	// All 5 players passed -> redeal.
	if activeCount == 0 {
		next.LastEvent = &GameEvent{Type: "all_pass", Player: player}
		return next, "all_pass", nil
	}

	// Maximum bid (20 NT) reached -> win auction immediately.
	if next.HighestBid != nil && next.HighestBid.Amount == MaxBid && next.HighestBid.Suit == SuitNoTrump {
		finalizeAuction(next)
		return next, "", nil
	}

	// Only 1 active player remains and that player holds the highest bid -> auction won.
	if activeCount == 1 && next.HighestBid != nil && lastActive == next.HighestBid.Player {
		finalizeAuction(next)
		return next, "", nil
	}

	// Advance clockwise to the next non-passed seat.
	p := (player + 1) % NumPlayers
	for i := 0; i < NumPlayers; i++ {
		if !next.Passed[p] {
			next.CurrentPlayer = p
			return next, "", nil
		}
		p = (p + 1) % NumPlayers
	}
	return next, "", nil
}

func finalizeAuction(s *State) {
	b := *s.HighestBid
	s.Declarer = b.Player
	s.OriginalBid = &b
	s.Contract = b.Amount
	s.Giruda = b.Suit
	s.Phase = PhaseKitty
	s.CurrentPlayer = b.Player

	combined := make([]Card, 0, HandSize+KittySize)
	combined = append(combined, s.Hands[b.Player]...)
	combined = append(combined, s.Kitty...)
	s.Hands[b.Player] = SortHand(combined, b.Suit)

	for p := 0; p < NumPlayers; p++ {
		if p != b.Player {
			s.Hands[p] = SortHand(s.Hands[p], b.Suit)
		}
	}
	s.LastEvent = &GameEvent{Type: "auction_won", Player: b.Player, Amount: b.Amount, Suit: b.Suit}
}

// ApplyKittyDiscard buries 3 cards from Declarer's 13-card hand and applies optional Giruda change.
func ApplyKittyDiscard(state *State, discards []Card, newGiruda Suit) (*State, error) {
	if state.Phase != PhaseKitty {
		return nil, errors.New("not in kitty phase")
	}
	if len(discards) != KittySize {
		return nil, errors.New("must discard exactly 3 cards")
	}
	declarer := state.Declarer
	discardSet := make(map[Card]bool, KittySize)
	for _, c := range discards {
		if discardSet[c] {
			return nil, errors.New("duplicate card in discards")
		}
		if !ContainsCard(state.Hands[declarer], c) {
			return nil, fmt.Errorf("card %s not in declarer hand", c)
		}
		discardSet[c] = true
	}

	if state.OriginalBid == nil {
		return nil, errors.New("missing original bid")
	}
	if !CanChangeGiruda(state.OriginalBid.Amount, state.OriginalBid.Suit, newGiruda) {
		return nil, fmt.Errorf("cannot change giruda from %s to %s at bid %d",
			state.OriginalBid.Suit.Symbol(), newGiruda.Symbol(), state.OriginalBid.Amount)
	}

	next := state.Clone()
	newContract := GirudaChangeContract(next.OriginalBid.Amount, next.OriginalBid.Suit, newGiruda)
	next.Giruda = newGiruda
	next.Contract = newContract
	next.DiscardedKitty = make([]Card, KittySize)
	copy(next.DiscardedKitty, discards)

	kept := make([]Card, 0, HandSize)
	for _, c := range next.Hands[declarer] {
		if !discardSet[c] {
			kept = append(kept, c)
		}
	}
	next.Hands[declarer] = SortHand(kept, newGiruda)
	for p := 0; p < NumPlayers; p++ {
		if p != declarer {
			next.Hands[p] = SortHand(next.Hands[p], newGiruda)
		}
	}

	next.Phase = PhaseFriend
	next.CurrentPlayer = declarer
	next.LastEvent = &GameEvent{
		Type:          "kitty_discarded",
		Player:        declarer,
		Suit:          newGiruda,
		Amount:        newContract,
		GirudaChanged: newGiruda != state.OriginalBid.Suit,
	}
	return next, nil
}

// ApplyFriendSelection records Declarer's Friend call and begins Trick 1.
func ApplyFriendSelection(state *State, spec FriendSpec) (*State, error) {
	if state.Phase != PhaseFriend {
		return nil, errors.New("not in friend phase")
	}
	next := state.Clone()
	declarer := next.Declarer

	switch spec.Type {
	case FriendTypeNoFriend:
		next.FriendSpec = &FriendSpec{Type: FriendTypeNoFriend, Card: NoCard}
		next.FriendPlayer = -1
		next.FriendSecretPlayer = -1
		next.FriendRevealed = true

	case FriendTypeFirstTrick:
		next.FriendSpec = &FriendSpec{Type: FriendTypeFirstTrick, Card: NoCard}
		next.FriendPlayer = -1
		next.FriendSecretPlayer = -1
		next.FriendRevealed = false

	case FriendTypeCard:
		if spec.Card < 0 || int(spec.Card) >= DeckSize {
			return nil, fmt.Errorf("invalid friend card %d", spec.Card)
		}
		next.FriendSpec = &FriendSpec{Type: FriendTypeCard, Card: spec.Card}
		holder := -1
		for p := 0; p < NumPlayers; p++ {
			if p != declarer && ContainsCard(next.Hands[p], spec.Card) {
				holder = p
				break
			}
		}
		next.FriendSecretPlayer = holder
		next.FriendPlayer = -1
		next.FriendRevealed = false

	default:
		return nil, fmt.Errorf("invalid friend type %q", spec.Type)
	}

	next.Phase = PhasePlaying
	next.TrickNumber = 1
	next.TrickLeader = declarer
	next.CurrentPlayer = declarer
	next.CurrentTrick = []TrickPlay{}
	next.TrickLeadSuit = -1
	next.TrickJokerDeclaredSuit = -1
	next.TrickJokerCallActive = false
	fsCopy := *next.FriendSpec
	next.LastEvent = &GameEvent{
		Type:       "friend_declared",
		Player:     declarer,
		FriendSpec: &fsCopy,
	}
	return next, nil
}

// AnalyzeHandLegality returns all legal cards in player's hand plus reason codes for blocked cards.
func AnalyzeHandLegality(state *State, player int) LegalAnalysis {
	res := LegalAnalysis{
		LegalCards: []Card{},
		Reasons:    map[Card]string{},
	}
	if state.Phase != PhasePlaying || state.CurrentPlayer != player {
		return res
	}

	hand := state.Hands[player]
	giruda := state.Giruda
	mighty := MightyCard(giruda)
	isLeader := len(state.CurrentTrick) == 0

	if isLeader {
		if state.TrickNumber == 1 {
			blockGiruda := giruda != SuitNoTrump
			blockMighty := state.Rules.NoFirstTrickMighty
			if blockGiruda || blockMighty {
				hasUnblocked := false
				for _, c := range hand {
					isBlockedG := blockGiruda && !c.IsJoker() && c != mighty && c.Suit() == giruda
					isBlockedM := blockMighty && c == mighty
					if !isBlockedG && !isBlockedM {
						hasUnblocked = true
						break
					}
				}
				if hasUnblocked {
					for _, c := range hand {
						if blockMighty && c == mighty {
							res.Reasons[c] = "first_trick_no_mighty"
						} else if blockGiruda && !c.IsJoker() && c != mighty && c.Suit() == giruda {
							res.Reasons[c] = "first_trick_no_giruda"
						} else {
							res.LegalCards = append(res.LegalCards, c)
						}
					}
					return res
				}
			}
		}
		res.LegalCards = append(res.LegalCards, hand...)
		return res
	}

	// Follower: Active Joker Call forces Joker (unless playing Mighty).
	if state.TrickJokerCallActive && ContainsCard(hand, JokerCard) {
		for _, c := range hand {
			if c == JokerCard || c == mighty {
				res.LegalCards = append(res.LegalCards, c)
			} else {
				res.Reasons[c] = "joker_call_must_play_joker"
			}
		}
		return res
	}

	// Follower: Follow led suit if holding any non-Mighty card of that suit.
	// Mighty and Joker are always legal.
	reqSuit := state.TrickLeadSuit
	if reqSuit >= SuitSpades && reqSuit <= SuitClubs {
		hasFollow := false
		for _, c := range hand {
			if !c.IsJoker() && c != mighty && c.Suit() == reqSuit {
				hasFollow = true
				break
			}
		}
		if hasFollow {
			for _, c := range hand {
				if c == mighty || c.IsJoker() || c.Suit() == reqSuit {
					res.LegalCards = append(res.LegalCards, c)
				} else {
					res.Reasons[c] = "must_follow_suit"
				}
			}
			return res
		}
	}

	res.LegalCards = append(res.LegalCards, hand...)
	return res
}

// LegalJokerLeadSuits returns the suits legal to declare when leading the Joker.
// On Trick 1, Giruda cannot be declared. On Trick 10, Joker has zero power and cannot declare a suit.
func LegalJokerLeadSuits(state *State) []Suit {
	if state.TrickNumber >= TotalTricks {
		return nil
	}
	if state.TrickNumber == 1 && state.Giruda != SuitNoTrump {
		out := make([]Suit, 0, 3)
		for _, s := range AllSuits {
			if s != state.Giruda {
				out = append(out, s)
			}
		}
		return out
	}
	return []Suit{SuitSpades, SuitDiamonds, SuitHearts, SuitClubs}
}

// CanActivateJokerCall reports whether leading card permits declaring Joker Call.
func CanActivateJokerCall(state *State, card Card) bool {
	if len(state.CurrentTrick) != 0 {
		return false
	}
	if state.TrickNumber <= 1 || state.TrickNumber >= TotalTricks {
		return false
	}
	return card == JokerCallCard(state.Giruda)
}

// LegalMoves generates all concrete PlayMove options for player.
func LegalMoves(state *State, player int) []PlayMove {
	analysis := AnalyzeHandLegality(state, player)
	isLeader := len(state.CurrentTrick) == 0
	moves := make([]PlayMove, 0, len(analysis.LegalCards)+4)

	for _, c := range analysis.LegalCards {
		if isLeader && c.IsJoker() {
			suits := LegalJokerLeadSuits(state)
			if len(suits) == 0 {
				moves = append(moves, PlayMove{Card: c, JokerSuit: -1, JokerCall: false})
			} else {
				for _, s := range suits {
					moves = append(moves, PlayMove{Card: c, JokerSuit: s, JokerCall: false})
				}
			}
		} else if CanActivateJokerCall(state, c) {
			moves = append(moves, PlayMove{Card: c, JokerSuit: -1, JokerCall: true})
			moves = append(moves, PlayMove{Card: c, JokerSuit: -1, JokerCall: false})
		} else {
			moves = append(moves, PlayMove{Card: c, JokerSuit: -1, JokerCall: false})
		}
	}
	return moves
}

// ResolveTrickWinnerIndex returns the winning index into plays (0..len(plays)-1).
func ResolveTrickWinnerIndex(plays []TrickPlay, giruda Suit, trickNumber int, leadSuit Suit, jokerCallActive bool) int {
	if len(plays) == 0 {
		return -1
	}
	mighty := MightyCard(giruda)
	jokerHasPower := trickNumber >= 2 && trickNumber <= TotalTricks-1 && !jokerCallActive

	// 1. Mighty always wins unconditionally.
	for i, pl := range plays {
		if pl.Card == mighty {
			return i
		}
	}

	// 2. Joker wins if active (Tricks 2..9 and not sniped by Joker Call).
	if jokerHasPower {
		for i, pl := range plays {
			if pl.Card.IsJoker() {
				return i
			}
		}
	}

	// 3. Highest Giruda card wins.
	if giruda != SuitNoTrump {
		bestIdx := -1
		bestRank := Rank(-1)
		for i, pl := range plays {
			if !pl.Card.IsJoker() && pl.Card.Suit() == giruda {
				if pl.Card.Rank() > bestRank {
					bestRank = pl.Card.Rank()
					bestIdx = i
				}
			}
		}
		if bestIdx != -1 {
			return bestIdx
		}
	}

	// 4. Highest card of leadSuit wins.
	if leadSuit >= SuitSpades && leadSuit <= SuitClubs {
		bestIdx := -1
		bestRank := Rank(-1)
		for i, pl := range plays {
			if !pl.Card.IsJoker() && pl.Card.Suit() == leadSuit {
				if pl.Card.Rank() > bestRank {
					bestRank = pl.Card.Rank()
					bestIdx = i
				}
			}
		}
		if bestIdx != -1 {
			return bestIdx
		}
	}

	// Fallback if powerless Joker led and nobody followed declared suit (or Trick 10 no declared suit):
	// the first non-Joker play establishes the effective suit and highest rank of that suit wins.
	effSuit := Suit(-1)
	bestIdx := -1
	bestRank := Rank(-1)
	for i, pl := range plays {
		if pl.Card.IsJoker() {
			continue
		}
		if effSuit < 0 {
			effSuit = pl.Card.Suit()
		}
		if pl.Card.Suit() == effSuit && pl.Card.Rank() > bestRank {
			bestRank = pl.Card.Rank()
			bestIdx = i
		}
	}
	if bestIdx >= 0 {
		return bestIdx
	}
	return 0
}

// ValidateState checks basic structural invariants on a State deserialized from untrusted input.
func ValidateState(s *State) error {
	if s == nil {
		return errors.New("state required")
	}
	if s.Dealer < 0 || s.Dealer >= NumPlayers {
		return fmt.Errorf("invalid dealer seat: %d", s.Dealer)
	}
	if s.Giruda < SuitSpades || s.Giruda > SuitNoTrump {
		return fmt.Errorf("invalid giruda suit: %d", s.Giruda)
	}
	switch s.Phase {
	case PhaseBidding, PhaseKitty, PhaseFriend, PhasePlaying:
		if s.CurrentPlayer < 0 || s.CurrentPlayer >= NumPlayers {
			return fmt.Errorf("invalid current player: %d", s.CurrentPlayer)
		}
	case PhaseRoundEnd:
		if s.CurrentPlayer != -1 && (s.CurrentPlayer < 0 || s.CurrentPlayer >= NumPlayers) {
			return fmt.Errorf("invalid current player: %d", s.CurrentPlayer)
		}
	default:
		return fmt.Errorf("invalid phase: %q", s.Phase)
	}
	if s.Declarer != -1 && (s.Declarer < 0 || s.Declarer >= NumPlayers) {
		return fmt.Errorf("invalid declarer seat: %d", s.Declarer)
	}
	if (s.Phase == PhaseKitty || s.Phase == PhaseFriend || s.Phase == PhasePlaying) && (s.Declarer < 0 || s.Declarer >= NumPlayers) {
		return fmt.Errorf("missing declarer for phase %s", s.Phase)
	}
	for p := 0; p < NumPlayers; p++ {
		for _, c := range s.Hands[p] {
			if c < 0 || int(c) >= DeckSize {
				return fmt.Errorf("invalid card %d in seat %d hand", c, p)
			}
		}
	}
	for _, c := range s.Kitty {
		if c < 0 || int(c) >= DeckSize {
			return fmt.Errorf("invalid card %d in kitty", c)
		}
	}
	for _, c := range s.DiscardedKitty {
		if c < 0 || int(c) >= DeckSize {
			return fmt.Errorf("invalid card %d in discarded kitty", c)
		}
	}
	return nil
}

// ApplyPlay executes a card play move and resolves completed tricks and round end.
func ApplyPlay(state *State, player int, move PlayMove) (*State, error) {
	if state.Phase != PhasePlaying {
		return nil, errors.New("not in playing phase")
	}
	if state.CurrentPlayer != player {
		return nil, fmt.Errorf("not player %d's turn", player)
	}
	analysis := AnalyzeHandLegality(state, player)
	if !ContainsCard(analysis.LegalCards, move.Card) {
		return nil, fmt.Errorf("illegal card %s for player %d", move.Card, player)
	}

	isLeader := len(state.CurrentTrick) == 0
	if isLeader && move.Card.IsJoker() {
		legalSuits := LegalJokerLeadSuits(state)
		if len(legalSuits) == 0 {
			if move.JokerSuit >= 0 {
				return nil, errors.New("joker cannot declare a suit on Trick 10")
			}
		} else if move.JokerSuit >= 0 {
			valid := false
			for _, ls := range legalSuits {
				if ls == move.JokerSuit {
					valid = true
					break
				}
			}
			if !valid {
				return nil, fmt.Errorf("illegal joker declared suit %s on Trick %d", move.JokerSuit.Symbol(), state.TrickNumber)
			}
		}
	}
	if move.JokerCall && (!isLeader || !CanActivateJokerCall(state, move.Card)) {
		return nil, errors.New("joker call cannot be activated on this play")
	}

	next := state.Clone()
	applyPlayInPlace(next, player, move, true)
	return next, nil
}

// applyPlayInPlace mutates state directly for ultra-fast PIMC rollout loops.
func applyPlayInPlace(s *State, player int, move PlayMove, recordDetails bool) {
	isLeader := len(s.CurrentTrick) == 0

	// Remove played card from hand
	hand := s.Hands[player]
	for i, c := range hand {
		if c == move.Card {
			hand = append(hand[:i], hand[i+1:]...)
			break
		}
	}
	s.Hands[player] = hand

	eventType := "play"
	mighty := MightyCard(s.Giruda)

	if isLeader {
		s.TrickLeader = player
		if move.Card.IsJoker() {
			legalSuits := LegalJokerLeadSuits(s)
			if len(legalSuits) == 0 {
				s.TrickJokerDeclaredSuit = -1
				s.TrickLeadSuit = -1
				s.TrickJokerCallActive = false
				eventType = "joker_play"
			} else {
				chosen := legalSuits[0]
				for _, ls := range legalSuits {
					if ls == move.JokerSuit {
						chosen = ls
						break
					}
				}
				s.TrickJokerDeclaredSuit = chosen
				s.TrickLeadSuit = chosen
				s.TrickJokerCallActive = false
				eventType = "joker_lead"
			}
		} else {
			s.TrickJokerDeclaredSuit = -1
			s.TrickLeadSuit = move.Card.Suit()
			if CanActivateJokerCall(s, move.Card) && move.JokerCall {
				s.TrickJokerCallActive = true
				eventType = "joker_call"
			} else {
				s.TrickJokerCallActive = false
			}
		}
	} else if s.TrickLeadSuit < 0 && !move.Card.IsJoker() {
		// Second player establishes lead suit after a powerless Trick 10 Joker lead.
		s.TrickLeadSuit = move.Card.Suit()
	}

	if move.Card == mighty {
		eventType = "mighty_play"
	} else if move.Card.IsJoker() && !isLeader {
		if s.TrickJokerCallActive {
			eventType = "joker_sniped"
		} else {
			eventType = "joker_play"
		}
	}

	s.CurrentTrick = append(s.CurrentTrick, TrickPlay{Player: player, Card: move.Card})

	// Immediate Card Friend reveal when called card hits the table.
	// If Declarer plays their own called card, reveal solo status (FriendPlayer stays -1).
	friendJustRevealed := false
	if !s.FriendRevealed &&
		s.FriendSpec != nil &&
		s.FriendSpec.Type == FriendTypeCard &&
		move.Card == s.FriendSpec.Card {
		if player != s.Declarer {
			s.FriendPlayer = player
			s.FriendRevealed = true
			friendJustRevealed = true
		} else {
			s.FriendPlayer = -1
			s.FriendRevealed = true
		}
	}

	if recordDetails {
		s.LastEvent = &GameEvent{
			Type:               eventType,
			Player:             player,
			Card:               move.Card,
			JokerSuit:          s.TrickJokerDeclaredSuit,
			JokerCallActive:    s.TrickJokerCallActive,
			FriendJustRevealed: friendJustRevealed,
		}
	}

	if len(s.CurrentTrick) < NumPlayers {
		s.CurrentPlayer = (player + 1) % NumPlayers
		return
	}

	// Trick complete!
	winIdx := ResolveTrickWinnerIndex(
		s.CurrentTrick,
		s.Giruda,
		s.TrickNumber,
		s.TrickLeadSuit,
		s.TrickJokerCallActive,
	)
	winner := s.CurrentTrick[winIdx].Player

	// First-Trick Friend reveal on Trick 1 completion.
	if s.TrickNumber == 1 &&
		s.FriendSpec != nil &&
		s.FriendSpec.Type == FriendTypeFirstTrick &&
		!s.FriendRevealed {
		if winner != s.Declarer {
			s.FriendPlayer = winner
			s.FriendSecretPlayer = winner
			friendJustRevealed = true
		} else {
			s.FriendPlayer = -1
			s.FriendSecretPlayer = -1
		}
		s.FriendRevealed = true
	}

	var trickPoints []Card
	for _, pl := range s.CurrentTrick {
		if pl.Card.IsPointCard() {
			trickPoints = append(trickPoints, pl.Card)
		}
	}
	s.CapturedPointCards[winner] = append(s.CapturedPointCards[winner], trickPoints...)
	s.TricksWonCount[winner]++

	if recordDetails {
		playsCopy := make([]TrickPlay, len(s.CurrentTrick))
		copy(playsCopy, s.CurrentTrick)
		ptsCopy := make([]Card, len(trickPoints))
		copy(ptsCopy, trickPoints)
		s.CompletedTricks = append(s.CompletedTricks, CompletedTrick{
			TrickNumber:       s.TrickNumber,
			Leader:            s.TrickLeader,
			Plays:             playsCopy,
			Winner:            winner,
			Points:            len(trickPoints),
			PointCards:        ptsCopy,
			LeadSuit:          s.TrickLeadSuit,
			JokerDeclaredSuit: s.TrickJokerDeclaredSuit,
			JokerCallActive:   s.TrickJokerCallActive,
		})
		s.LastEvent.TrickCompleted = true
		s.LastEvent.TrickWinner = winner
		s.LastEvent.TrickPoints = len(trickPoints)
		s.LastEvent.FriendJustRevealed = friendJustRevealed
	}

	if s.TrickNumber >= TotalTricks {
		s.Phase = PhaseRoundEnd
		s.CurrentPlayer = -1
		res := ScoreRound(s)
		s.Result = &res
		for p := 0; p < NumPlayers; p++ {
			s.CumulativeScores[p] += res.Deltas[p]
		}
		return
	}

	s.TrickNumber++
	s.TrickLeader = winner
	s.CurrentPlayer = winner
	s.CurrentTrick = s.CurrentTrick[:0]
	s.TrickLeadSuit = -1
	s.TrickJokerDeclaredSuit = -1
	s.TrickJokerCallActive = false
}

// Progress computes live captured point totals for the HUD.
func (s *State) Progress() ScoreProgress {
	var prog ScoreProgress
	if s.Declarer < 0 {
		return prog
	}
	for p := 0; p < NumPlayers; p++ {
		prog.CapturedByPlayer[p] = len(s.CapturedPointCards[p])
	}
	prog.KittyPoints = CountPoints(s.DiscardedKitty)
	friend := -1
	if s.FriendRevealed {
		friend = s.FriendPlayer
	}
	prog.RulingPublic = prog.CapturedByPlayer[s.Declarer]
	if friend >= 0 {
		prog.RulingPublic += prog.CapturedByPlayer[friend]
	}
	for p := 0; p < NumPlayers; p++ {
		if p != s.Declarer && p != friend {
			prog.OppositionPublic += prog.CapturedByPlayer[p]
		}
	}
	return prog
}

// ScoreRound computes the exact zero-sum Korean Mighty payout at the end of Trick 10.
func ScoreRound(s *State) RoundResult {
	declarer := s.Declarer
	if declarer < 0 || declarer >= NumPlayers {
		return RoundResult{}
	}
	friend := s.FriendPlayer
	isNoFriend := s.FriendSpec != nil && s.FriendSpec.Type == FriendTypeNoFriend
	isNoGiruda := s.Giruda == SuitNoTrump

	declarerPts := len(s.CapturedPointCards[declarer])
	friendPts := 0
	if friend >= 0 {
		friendPts = len(s.CapturedPointCards[friend])
	}
	kittyPts := CountPoints(s.DiscardedKitty)
	rulingPts := declarerPts + friendPts + kittyPts
	oppPts := TotalPoints - rulingPts

	rulingWon := rulingPts >= s.Contract
	isRun := rulingWon && rulingPts == TotalPoints
	isBackRun := !rulingWon && rulingPts <= 9

	minBase := EffectiveMinSuitedBid(s.Rules)
	if isNoGiruda {
		minBase = EffectiveMinNTBid(s.Rules)
	}

	var baseUnit int
	if rulingWon {
		baseUnit = (rulingPts - s.Contract) + 2*(s.Contract-minBase) + 1
	} else {
		baseUnit = s.Contract - rulingPts
	}

	mult := 1
	tags := []string{}
	if isRun {
		mult *= 2
		tags = append(tags, "run")
	}
	if isBackRun {
		mult *= 2
		tags = append(tags, "back_run")
	}
	if isNoGiruda {
		mult *= 2
		tags = append(tags, "no_giruda")
	}
	if isNoFriend {
		mult *= 2
		tags = append(tags, "no_friend")
	}

	unit := baseUnit * mult
	sign := -1
	if rulingWon {
		sign = 1
	}

	var deltas [5]int
	if friend >= 0 {
		deltas[declarer] = sign * 2 * unit
		deltas[friend] = sign * 1 * unit
		for p := 0; p < NumPlayers; p++ {
			if p != declarer && p != friend {
				deltas[p] = -sign * unit
			}
		}
	} else {
		deltas[declarer] = sign * 4 * unit
		for p := 0; p < NumPlayers; p++ {
			if p != declarer {
				deltas[p] = -sign * unit
			}
		}
	}

	return RoundResult{
		Declarer:           declarer,
		Friend:             friend,
		Contract:           s.Contract,
		Giruda:             s.Giruda,
		RulingPoints:       rulingPts,
		OppositionPoints:   oppPts,
		DeclarerTrickPts:   declarerPts,
		FriendTrickPts:     friendPts,
		KittyPts:           kittyPts,
		RulingWon:          rulingWon,
		IsRun:              isRun,
		IsBackRun:          isBackRun,
		IsNoGiruda:         isNoGiruda,
		IsNoFriendDeclared: isNoFriend,
		BaseUnit:           baseUnit,
		Multiplier:         mult,
		MultiplierTags:     tags,
		UnitScore:          unit,
		Deltas:             deltas,
	}
}
