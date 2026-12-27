package engine

import (
	"math/rand/v2"
	"testing"
)

func TestFullSelfPlayInvariants(t *testing.T) {
	rng := rand.New(rand.NewPCG(20261226, 99991))
	const numHands = 60

	rulingWins := 0
	for h := 0; h < numHands; h++ {
		var st *State
		for {
			st = NewRound(h%NumPlayers, h+1, [5]int{}, rng, nil)
			redeal := false
			for st.Phase == PhaseBidding {
				p := st.CurrentPlayer
				bd := ChooseBidAction(st, p, DifficultyClub, rng)
				next, reason, err := ApplyBid(st, p, bd.Action)
				if err != nil {
					t.Fatalf("hand %d bid error: %v", h, err)
				}
				if reason != "" {
					redeal = true
					break
				}
				st = next
			}
			if !redeal {
				break
			}
		}

		kd := ChooseKittyAction(st)
		var err error
		st, err = ApplyKittyDiscard(st, kd.Discards, kd.NewGiruda)
		if err != nil {
			t.Fatalf("hand %d kitty error: %v", h, err)
		}

		fd := ChooseFriendAction(st)
		st, err = ApplyFriendSelection(st, fd.Spec)
		if err != nil {
			t.Fatalf("hand %d friend error: %v", h, err)
		}

		for st.Phase == PhasePlaying {
			p := st.CurrentPlayer
			// Mix Casual and Club for fast comprehensive test coverage
			diff := DifficultyCasual
			if p == 0 || p == 2 {
				diff = DifficultyClub
			}
			pd := ChoosePlayMove(st, p, diff, rng)
			st, err = ApplyPlay(st, p, pd.Move)
			if err != nil {
				t.Fatalf("hand %d trick %d play error: %v", h, st.TrickNumber, err)
			}
		}

		if st.Result == nil {
			t.Fatalf("hand %d ended without result", h)
		}
		if st.Result.RulingPoints+st.Result.OppositionPoints != TotalPoints {
			t.Fatalf("hand %d point conservation failed: %+v", h, st.Result)
		}
		sum := 0
		for _, d := range st.Result.Deltas {
			sum += d
		}
		if sum != 0 {
			t.Fatalf("hand %d zero-sum failed: %v", h, st.Result.Deltas)
		}
		if st.Result.RulingWon {
			rulingWins++
		}
	}

	winRate := float64(rulingWins) / float64(numHands)
	t.Logf("Self-play %d hands complete: Ruling win rate = %.1f%%", numHands, winRate*100)
	if winRate < 0.25 || winRate > 0.92 {
		t.Fatalf("unbalanced bidding calibration: Ruling win rate %.1f%% outside [25%%, 92%%]", winRate*100)
	}
}

func TestAdaptiveLevelScaling(t *testing.T) {
	if got := ResolveEffectiveLevel(DifficultyAdaptive, 140); got != 100 {
		t.Fatalf("expected clamp to 100, got %d", got)
	}
	if got := ResolveEffectiveLevel(DifficultyAdaptive, -1); got != 50 {
		t.Fatalf("expected default 50, got %d", got)
	}
	rng := rand.New(rand.NewPCG(12345, 67890))
	st := NewRound(0, 1, [5]int{}, rng, nil)
	for _, lvl := range []int{5, 40, 75, 95} {
		dec := ComputeDecisionWithLevel(st, st.CurrentPlayer, DifficultyAdaptive, lvl, rng)
		if dec.Bid == nil {
			t.Fatalf("adaptive level %d returned nil bid decision", lvl)
		}
	}
}
