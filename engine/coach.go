package engine

import "math/rand/v2"

// CoachDecision is a unified phase-agnostic response from the AI engine / Coach.
type CoachDecision struct {
	Phase  Phase           `json:"phase"`
	Bid    *BidDecision    `json:"bid,omitempty"`
	Kitty  *KittyDecision  `json:"kitty,omitempty"`
	Friend *FriendDecision `json:"friend,omitempty"`
	Play   *PlayDecision   `json:"play,omitempty"`
}

// ComputeDecision dispatches to the active phase's AI solver.
func ComputeDecision(state *State, player int, diff Difficulty, rng *rand.Rand) CoachDecision {
	switch state.Phase {
	case PhaseBidding:
		d := ChooseBidAction(state, player, diff, rng)
		return CoachDecision{Phase: PhaseBidding, Bid: &d}
	case PhaseKitty:
		d := ChooseKittyAction(state)
		return CoachDecision{Phase: PhaseKitty, Kitty: &d}
	case PhaseFriend:
		d := ChooseFriendAction(state)
		return CoachDecision{Phase: PhaseFriend, Friend: &d}
	case PhasePlaying:
		d := ChoosePlayMove(state, player, diff, rng)
		return CoachDecision{Phase: PhasePlaying, Play: &d}
	default:
		return CoachDecision{Phase: state.Phase}
	}
}
