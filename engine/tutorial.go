package engine

// NewTutorialRound constructs a carefully curated, deterministic 53-card deal
// designed to teach a first-time player every core Korean Mighty mechanic in ~3 minutes:
//   - Seat 0 (You) holds 5 Hearts (A♥, K♥, Q♥, 9♥, 5♥), Joker, 3♣ (Joker Call), K♠, 10♦, 4♦
//     => Clear, rewarding 13♥ / 14♥ opening bid!
//   - Kitty holds J♥, 10♣, Q♦ => Gives You 6 Hearts + clean point cards to bury in Kitty!
//   - Seat 2 (Junho) holds A♠ (Mighty!) + strong support => When You call A♠ as Friend,
//     Junho secretly teams up with You and dramatically reveals Mighty mid-hand!
//   - Bots pass cleanly or offer a light 13♠ probe so Seat 0 wins the auction at 14♥,
//     experiences Kitty burial (banking off-suit points!), calls Mighty as Friend,
//     sees the Trick 1 No-Giruda restriction, and plays an exciting 10-trick hand.
func NewTutorialRound() *State {
	// Seat 0 (You): strong Hearts hand + Joker + 3♣ + side K♠ + buryable 10♦, 4♦
	seat0 := []Card{
		MakeCard(SuitHearts, RankA),
		MakeCard(SuitHearts, RankK),
		MakeCard(SuitHearts, RankQ),
		MakeCard(SuitHearts, Rank9),
		MakeCard(SuitHearts, Rank5),
		JokerCard,
		MakeCard(SuitClubs, Rank3),
		MakeCard(SuitSpades, RankK),
		MakeCard(SuitDiamonds, Rank10),
		MakeCard(SuitDiamonds, Rank4),
	}

	// Kitty: J♥ (6th trump!), 10♣ & Q♦ (ideal point cards to bury or void!)
	kitty := []Card{
		MakeCard(SuitHearts, RankJ),
		MakeCard(SuitClubs, Rank10),
		MakeCard(SuitDiamonds, RankQ),
	}

	// Seat 2 (Junho): holds A♠ (Mighty!) + solid Aces to be an awesome secret Friend
	seat2 := []Card{
		MakeCard(SuitSpades, RankA), // Mighty!
		MakeCard(SuitClubs, RankA),
		MakeCard(SuitHearts, Rank10),
		MakeCard(SuitHearts, Rank3),
		MakeCard(SuitDiamonds, RankK),
		MakeCard(SuitSpades, Rank9),
		MakeCard(SuitSpades, Rank6),
		MakeCard(SuitClubs, Rank8),
		MakeCard(SuitDiamonds, Rank7),
		MakeCard(SuitDiamonds, Rank2),
	}

	// Mark already assigned cards and deal the rest cleanly to Seats 1, 3, 4.
	used := [DeckSize]bool{}
	for _, c := range seat0 {
		used[c] = true
	}
	for _, c := range kitty {
		used[c] = true
	}
	for _, c := range seat2 {
		used[c] = true
	}

	var rest []Card
	for c := 0; c < DeckSize; c++ {
		if !used[c] {
			rest = append(rest, Card(c))
		}
	}

	// Distribute rest evenly across seats 1, 3, 4 in interleaved order so none holds a huge trump stack
	var seat1, seat3, seat4 []Card
	for i, c := range rest {
		switch i % 3 {
		case 0:
			seat1 = append(seat1, c)
		case 1:
			seat3 = append(seat3, c)
		default:
			seat4 = append(seat4, c)
		}
	}

	deck := make([]Card, 0, DeckSize)
	deck = append(deck, seat0...)
	deck = append(deck, seat1...)
	deck = append(deck, seat2...)
	deck = append(deck, seat3...)
	deck = append(deck, seat4...)
	deck = append(deck, kitty...)

	// Dealer = 4 so Seat 0 (You) acts FIRST in bidding!
	return NewRound(4, 1, [5]int{}, nil, deck)
}
