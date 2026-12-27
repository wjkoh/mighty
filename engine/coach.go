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

// ComputeDecision dispatches to the active phase's AI solver using fixed presets.
func ComputeDecision(state *State, player int, diff Difficulty, rng *rand.Rand) CoachDecision {
	return ComputeDecisionWithLevel(state, player, diff, -1, rng)
}

// ComputeDecisionWithLevel dispatches to the active phase's AI solver scaled by adaptive AI level (0..100).
func ComputeDecisionWithLevel(state *State, player int, diff Difficulty, aiLevel int, rng *rand.Rand) CoachDecision {
	switch state.Phase {
	case PhaseBidding:
		d := ChooseBidActionWithLevel(state, player, diff, aiLevel, rng)
		return CoachDecision{Phase: PhaseBidding, Bid: &d}
	case PhaseKitty:
		d := ChooseKittyAction(state)
		return CoachDecision{Phase: PhaseKitty, Kitty: &d}
	case PhaseFriend:
		d := ChooseFriendAction(state)
		return CoachDecision{Phase: PhaseFriend, Friend: &d}
	case PhasePlaying:
		d := ChoosePlayMoveWithLevel(state, player, diff, aiLevel, rng)
		return CoachDecision{Phase: PhasePlaying, Play: &d}
	default:
		return CoachDecision{Phase: state.Phase}
	}
}
