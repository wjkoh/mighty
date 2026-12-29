// Package engine implements the rules, belief tracking, AI bots, coach hints,
// and scripted tutorial for 5-player South Korean Mighty (마이티).
package engine

import (
	"fmt"
	"math/rand/v2"
	"sort"
)

// Suit represents a card suit or No-Giruda (No-Trump).
type Suit int

const (
	SuitSpades   Suit = 0
	SuitDiamonds Suit = 1
	SuitHearts   Suit = 2
	SuitClubs    Suit = 3
	SuitNoTrump  Suit = 4
)

// AllSuits lists the four standard playing-card suits.
var AllSuits = [4]Suit{SuitSpades, SuitDiamonds, SuitHearts, SuitClubs}

// AllContractSuits lists the four suits plus No-Giruda.
var AllContractSuits = [5]Suit{SuitSpades, SuitDiamonds, SuitHearts, SuitClubs, SuitNoTrump}

// Rank represents card rank from 2 (0) through Ace (12).
type Rank int

const (
	Rank2  Rank = 0
	Rank3  Rank = 1
	Rank4  Rank = 2
	Rank5  Rank = 3
	Rank6  Rank = 4
	Rank7  Rank = 5
	Rank8  Rank = 6
	Rank9  Rank = 7
	Rank10 Rank = 8
	RankJ  Rank = 9
	RankQ  Rank = 10
	RankK  Rank = 11
	RankA  Rank = 12
)

// Card is an integer 0..52 where 0..51 = suit*13 + rank and 52 = Joker.
type Card int

const (
	JokerCard Card = 52
	DeckSize       = 53
	NoCard    Card = -1
)

var (
	CardAS = MakeCard(SuitSpades, RankA)   // Default Mighty (A♠)
	CardAD = MakeCard(SuitDiamonds, RankA) // Alternate Mighty when ♠ is Giruda (A♦)
	Card3C = MakeCard(SuitClubs, Rank3)    // Default Joker Call (3♣)
	Card3S = MakeCard(SuitSpades, Rank3)   // Alternate Joker Call when ♣ is Giruda (3♠)
)

var suitSymbols = [5]string{"♠", "♦", "♥", "♣", "NT"}
var rankLabels = [13]string{"2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"}

// MakeCard builds a standard card from suit (0..3) and rank (0..12).
func MakeCard(s Suit, r Rank) Card {
	return Card(int(s)*13 + int(r))
}

// IsJoker reports whether c is the Joker.
func (c Card) IsJoker() bool {
	return c == JokerCard
}

// Suit returns the suit of a standard card, or -1 for the Joker or invalid cards.
func (c Card) Suit() Suit {
	if c == JokerCard || c < 0 || int(c) >= DeckSize {
		return -1
	}
	return Suit(int(c) / 13)
}

// Rank returns the rank of a standard card, or -1 for the Joker or invalid cards.
func (c Card) Rank() Rank {
	if c == JokerCard || c < 0 || int(c) >= DeckSize {
		return -1
	}
	return Rank(int(c) % 13)
}

// IsPointCard reports whether c is one of the 20 scoring cards (10, J, Q, K, A).
func (c Card) IsPointCard() bool {
	if c == JokerCard || c < 0 || int(c) >= DeckSize {
		return false
	}
	return c.Rank() >= Rank10
}

// String formats a card compactly (e.g. "♠A", "♣3", "JOKER").
func (c Card) String() string {
	if c == JokerCard {
		return "JOKER"
	}
	if c < 0 || int(c) >= DeckSize {
		return "?"
	}
	return fmt.Sprintf("%s%s", suitSymbols[c.Suit()], rankLabels[c.Rank()])
}

// Symbol returns the Unicode suit symbol or "NT".
func (s Suit) Symbol() string {
	if s < 0 || int(s) >= len(suitSymbols) {
		return "?"
	}
	return suitSymbols[s]
}

// MightyCard returns the active Mighty card for a given Giruda.
// Default is A♠; shifts to A♦ when Spades is Giruda.
func MightyCard(giruda Suit) Card {
	if giruda == SuitSpades {
		return CardAD
	}
	return CardAS
}

// JokerCallCard returns the active Joker Call card (조커콜) for a given Giruda.
// Default is 3♣; shifts to 3♠ when Clubs is Giruda.
func JokerCallCard(giruda Suit) Card {
	if giruda == SuitClubs {
		return Card3S
	}
	return Card3C
}

// NewDeck returns an unshuffled 53-card deck.
func NewDeck() []Card {
	deck := make([]Card, DeckSize)
	for i := 0; i < DeckSize; i++ {
		deck[i] = Card(i)
	}
	return deck
}

// ShuffleDeck returns a freshly shuffled 53-card deck using rng.
func ShuffleDeck(rng *rand.Rand) []Card {
	if rng == nil {
		rng = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))
	}
	deck := NewDeck()
	for i := len(deck) - 1; i > 0; i-- {
		j := rng.IntN(i + 1)
		deck[i], deck[j] = deck[j], deck[i]
	}
	return deck
}

// CountPoints returns the number of point cards (10, J, Q, K, A) in cards.
func CountPoints(cards []Card) int {
	n := 0
	for _, c := range cards {
		if c.IsPointCard() {
			n++
		}
	}
	return n
}

// ContainsCard reports whether cards contains target.
func ContainsCard(cards []Card, target Card) bool {
	for _, c := range cards {
		if c == target {
			return true
		}
	}
	return false
}

// SortHand sorts cards ergonomically: Mighty and Joker at far left, then Giruda
// (highest to lowest), followed by remaining suits alternating black/red.
func SortHand(cards []Card, giruda Suit) []Card {
	out := make([]Card, len(cards))
	copy(out, cards)

	mighty := MightyCard(giruda)
	baseOrder := [4]Suit{SuitSpades, SuitHearts, SuitClubs, SuitDiamonds}
	var suitPri [4]int
	pri := 1
	if giruda >= SuitSpades && giruda <= SuitClubs {
		suitPri[giruda] = pri
		pri++
	}
	for _, s := range baseOrder {
		if suitPri[s] == 0 {
			suitPri[s] = pri
			pri++
		}
	}

	specialRank := func(c Card) int {
		if c == mighty {
			return 0
		}
		if c == JokerCard {
			return 1
		}
		return 2
	}

	suitPriority := func(c Card) int {
		s := c.Suit()
		if s < 0 || int(s) >= len(suitPri) {
			return len(suitPri) + 1
		}
		return suitPri[s]
	}

	sort.Slice(out, func(i, j int) bool {
		a, b := out[i], out[j]
		sa, sb := specialRank(a), specialRank(b)
		if sa != sb {
			return sa < sb
		}
		pa, pb := suitPriority(a), suitPriority(b)
		if pa != pb {
			return pa < pb
		}
		return a.Rank() > b.Rank()
	})
	return out
}
