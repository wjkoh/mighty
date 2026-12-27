package engine

// BeliefState captures everything a player legally knows from public trick history
// plus their own private hand (and buried Kitty if they are the Declarer).
// Bots never inspect other players' hands or FriendSecretPlayer.
type BeliefState struct {
	Viewer          int
	Declarer        int
	Giruda          Suit
	Mighty          Card
	JokerCall       Card
	Played          [DeckSize]bool
	Voids           [NumPlayers][4]bool
	CannotHaveJoker [NumPlayers]bool
	UnseenCards     []Card
	FriendProb      [NumPlayers]float64
	ViewerIsRuling  bool
	ViewerIsFriend  bool
	ViewerKnowsTeam bool
	KnownFriend     int
	JokerUnseen     bool
	MightyUnseen    bool
}

// BuildBelief constructs a strictly legal imperfect-information belief model for viewer.
func BuildBelief(state *State, viewer int) BeliefState {
	giruda := state.Giruda
	mighty := MightyCard(giruda)
	declarer := state.Declarer

	b := BeliefState{
		Viewer:      viewer,
		Declarer:    declarer,
		Giruda:      giruda,
		Mighty:      mighty,
		JokerCall:   JokerCallCard(giruda),
		KnownFriend: -1,
	}

	var friendSignal [NumPlayers]float64

	processTrick := func(plays []TrickPlay, leadSuit Suit, jokerCallActive bool, trickNumber int) {
		for idx, pl := range plays {
			p, c := pl.Player, pl.Card
			b.Played[c] = true
			if idx == 0 {
				continue
			}
			// Void inference: failed to follow leadSuit without playing Mighty or Joker.
			if leadSuit >= SuitSpades && leadSuit <= SuitClubs &&
				!c.IsJoker() && c != mighty && c.Suit() != leadSuit {
				b.Voids[p][leadSuit] = true
			}
			// Joker Call exclusion: survived active Joker Call without playing Joker or Mighty.
			if jokerCallActive && !c.IsJoker() && c != mighty {
				b.CannotHaveJoker[p] = true
			}
			// Soft behavioral Friend inference before reveal.
			if !state.FriendRevealed && p != declarer {
				prevWinIdx := ResolveTrickWinnerIndex(plays[:idx], giruda, trickNumber, leadSuit, jokerCallActive)
				prevWinner := plays[prevWinIdx].Player
				if prevWinner == declarer {
					if c.IsPointCard() && c.Suit() != leadSuit && c.Suit() != giruda && c != mighty {
						friendSignal[p] += 1.4
					}
					if giruda != SuitNoTrump && c.Suit() == giruda && leadSuit != giruda && c != mighty {
						friendSignal[p] -= 1.6
					}
				}
			}
		}
	}

	for _, t := range state.CompletedTricks {
		processTrick(t.Plays, t.LeadSuit, t.JokerCallActive, t.TrickNumber)
	}
	if len(state.CurrentTrick) > 0 {
		processTrick(state.CurrentTrick, state.TrickLeadSuit, state.TrickJokerCallActive, state.TrickNumber)
	}

	var known [DeckSize]bool
	for c := 0; c < DeckSize; c++ {
		if b.Played[c] {
			known[c] = true
		}
	}
	for _, c := range state.Hands[viewer] {
		known[c] = true
	}
	if viewer == declarer {
		for _, c := range state.DiscardedKitty {
			known[c] = true
		}
	}

	b.UnseenCards = make([]Card, 0, DeckSize)
	for c := 0; c < DeckSize; c++ {
		if !known[c] {
			b.UnseenCards = append(b.UnseenCards, Card(c))
		}
	}

	if state.FriendRevealed {
		b.ViewerKnowsTeam = true
		b.KnownFriend = state.FriendPlayer
		if b.KnownFriend >= 0 {
			b.FriendProb[b.KnownFriend] = 1.0
			b.ViewerIsFriend = viewer == b.KnownFriend
		}
	} else if state.FriendSpec != nil && state.FriendSpec.Type == FriendTypeCard {
		fc := state.FriendSpec.Card
		if b.Played[fc] {
			b.ViewerKnowsTeam = true
			b.KnownFriend = -1
		} else if viewer != declarer && ContainsCard(state.Hands[viewer], fc) {
			b.ViewerKnowsTeam = true
			b.ViewerIsFriend = true
			b.KnownFriend = viewer
			b.FriendProb[viewer] = 1.0
		} else if viewer == declarer &&
			(ContainsCard(state.Hands[declarer], fc) || ContainsCard(state.DiscardedKitty, fc)) {
			b.ViewerKnowsTeam = true
			b.KnownFriend = -1
		} else {
			var weights [NumPlayers]float64
			totalW := 0.0
			for p := 0; p < NumPlayers; p++ {
				if p == declarer || p == viewer || len(state.Hands[p]) == 0 {
					continue
				}
				if fc == JokerCard && b.CannotHaveJoker[p] {
					continue
				}
				if fc != JokerCard && fc != mighty && b.Voids[p][fc.Suit()] {
					continue
				}
				w := 1.0 + friendSignal[p]*0.45
				if w < 0.15 {
					w = 0.15
				}
				w *= float64(len(state.Hands[p]))
				weights[p] = w
				totalW += w
			}
			if totalW > 0 {
				for p := 0; p < NumPlayers; p++ {
					b.FriendProb[p] = weights[p] / totalW
				}
			}
		}
	} else if state.FriendSpec != nil && state.FriendSpec.Type == FriendTypeFirstTrick {
		for p := 0; p < NumPlayers; p++ {
			if p != declarer {
				b.FriendProb[p] = 0.25
			}
		}
	}

	b.ViewerIsRuling = viewer == declarer || b.ViewerIsFriend
	declarerBuriedJoker := viewer == declarer && ContainsCard(state.DiscardedKitty, JokerCard)
	declarerBuriedMighty := viewer == declarer && ContainsCard(state.DiscardedKitty, mighty)
	b.JokerUnseen = !b.Played[JokerCard] && !declarerBuriedJoker
	b.MightyUnseen = !b.Played[mighty] && !declarerBuriedMighty
	return b
}

// TeammateProb returns the viewer's estimated probability (0..1) that target is an ally.
func (b *BeliefState) TeammateProb(target int) float64 {
	if target == b.Viewer {
		return 1.0
	}
	if b.ViewerIsRuling {
		if target == b.Declarer {
			return 1.0
		}
		return b.FriendProb[target]
	}
	if target == b.Declarer {
		return 0.0
	}
	return 1.0 - b.FriendProb[target]
}
