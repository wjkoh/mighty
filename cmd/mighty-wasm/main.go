//go:build js && wasm

package main

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"syscall/js"

	"github.com/wjkoh/mighty/engine"
)

type apiRequest struct {
	Op         string             `json:"op"`
	State      *engine.State      `json:"state,omitempty"`
	Dealer     int                `json:"dealer,omitempty"`
	RoundNum   int                `json:"roundNumber,omitempty"`
	Cumulative [5]int             `json:"cumulativeScores,omitempty"`
	Rules      engine.RuleOptions `json:"rules,omitempty"`
	Seed       uint64             `json:"seed,omitempty"`
	Player     int                `json:"player,omitempty"`
	Difficulty engine.Difficulty  `json:"difficulty,omitempty"`
	AILevel    *int               `json:"aiLevel,omitempty"`
	Bid        engine.BidAction   `json:"bid,omitempty"`
	Discards   []engine.Card      `json:"discards,omitempty"`
	NewGiruda  engine.Suit        `json:"newGiruda,omitempty"`
	Friend     engine.FriendSpec  `json:"friend,omitempty"`
	Move       engine.PlayMove    `json:"move,omitempty"`
}

type apiResponse struct {
	OK           bool                  `json:"ok"`
	Error        string                `json:"error,omitempty"`
	State        *engine.State         `json:"state,omitempty"`
	RedealReason string                `json:"redealReason,omitempty"`
	Decision     *engine.CoachDecision `json:"decision,omitempty"`
	Legal        *engine.LegalAnalysis `json:"legal,omitempty"`
	Progress     *engine.ScoreProgress `json:"progress,omitempty"`
	DealMissOK   bool                  `json:"dealMissEligible,omitempty"`
}

var globalRNG = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))

func handleCall(_ js.Value, args []js.Value) (out any) {
	defer func() {
		if r := recover(); r != nil {
			out = encodeResp(apiResponse{OK: false, Error: fmt.Sprintf("engine panic: %v", r)})
		}
	}()
	if len(args) < 1 {
		return encodeResp(apiResponse{OK: false, Error: "missing JSON request argument"})
	}
	var req apiRequest
	if err := json.Unmarshal([]byte(args[0].String()), &req); err != nil {
		return encodeResp(apiResponse{OK: false, Error: err.Error()})
	}

	rng := globalRNG
	if req.Seed != 0 {
		rng = rand.New(rand.NewPCG(req.Seed, req.Seed^0x9e3779b97f4a7c15))
	}

	switch req.Op {
	case "newRound":
		rn := req.RoundNum
		if rn <= 0 {
			rn = 1
		}
		st := engine.NewRoundWithRules(req.Dealer, rn, req.Cumulative, rng, nil, req.Rules)
		return encodeStateResp(st, "")

	case "newTutorial":
		st := engine.NewTutorialRound()
		return encodeStateResp(st, "")

	case "applyBid":
		if req.State == nil {
			return encodeResp(apiResponse{OK: false, Error: "state required"})
		}
		if req.Player < 0 || req.Player >= engine.NumPlayers {
			return encodeResp(apiResponse{OK: false, Error: "invalid player"})
		}
		st, reason, err := engine.ApplyBid(req.State, req.Player, req.Bid)
		if err != nil {
			return encodeResp(apiResponse{OK: false, Error: err.Error()})
		}
		return encodeStateResp(st, reason)

	case "applyKitty":
		if req.State == nil {
			return encodeResp(apiResponse{OK: false, Error: "state required"})
		}
		if req.State.Declarer < 0 || req.State.Declarer >= engine.NumPlayers {
			return encodeResp(apiResponse{OK: false, Error: "invalid declarer"})
		}
		st, err := engine.ApplyKittyDiscard(req.State, req.Discards, req.NewGiruda)
		if err != nil {
			return encodeResp(apiResponse{OK: false, Error: err.Error()})
		}
		return encodeStateResp(st, "")

	case "applyFriend":
		if req.State == nil {
			return encodeResp(apiResponse{OK: false, Error: "state required"})
		}
		if req.State.Declarer < 0 || req.State.Declarer >= engine.NumPlayers {
			return encodeResp(apiResponse{OK: false, Error: "invalid declarer"})
		}
		st, err := engine.ApplyFriendSelection(req.State, req.Friend)
		if err != nil {
			return encodeResp(apiResponse{OK: false, Error: err.Error()})
		}
		return encodeStateResp(st, "")

	case "applyPlay":
		if req.State == nil {
			return encodeResp(apiResponse{OK: false, Error: "state required"})
		}
		if req.Player < 0 || req.Player >= engine.NumPlayers {
			return encodeResp(apiResponse{OK: false, Error: "invalid player"})
		}
		st, err := engine.ApplyPlay(req.State, req.Player, req.Move)
		if err != nil {
			return encodeResp(apiResponse{OK: false, Error: err.Error()})
		}
		return encodeStateResp(st, "")

	case "computeDecision":
		if req.State == nil {
			return encodeResp(apiResponse{OK: false, Error: "state required"})
		}
		if req.Player < 0 || req.Player >= engine.NumPlayers {
			return encodeResp(apiResponse{OK: false, Error: "invalid player"})
		}
		diff := req.Difficulty
		if diff == "" {
			diff = engine.DifficultyMaster
		}
		lvl := -1
		if req.AILevel != nil {
			lvl = *req.AILevel
		}
		dec := engine.ComputeDecisionWithLevel(req.State, req.Player, diff, lvl, rng)
		return encodeResp(apiResponse{OK: true, Decision: &dec})

	case "analyzeHuman":
		if req.State == nil {
			return encodeResp(apiResponse{OK: false, Error: "state required"})
		}
		legal := engine.AnalyzeHandLegality(req.State, 0)
		prog := req.State.Progress()
		dm := req.State.Phase == engine.PhaseBidding && !req.State.HasActedInBid[0] && engine.IsDealMissEligible(req.State.Hands[0])
		return encodeResp(apiResponse{
			OK:         true,
			Legal:      &legal,
			Progress:   &prog,
			DealMissOK: dm,
		})

	default:
		return encodeResp(apiResponse{OK: false, Error: "unknown op: " + req.Op})
	}
}

func encodeStateResp(st *engine.State, redealReason string) string {
	legal := engine.AnalyzeHandLegality(st, 0)
	prog := st.Progress()
	dm := st.Phase == engine.PhaseBidding && !st.HasActedInBid[0] && engine.IsDealMissEligible(st.Hands[0])
	return encodeResp(apiResponse{
		OK:           true,
		State:        st,
		RedealReason: redealReason,
		Legal:        &legal,
		Progress:     &prog,
		DealMissOK:   dm,
	})
}

func encodeResp(resp apiResponse) string {
	b, err := json.Marshal(resp)
	if err != nil {
		return `{"ok":false,"error":"marshal error"}`
	}
	return string(b)
}

func main() {
	js.Global().Set("mightyCall", js.FuncOf(handleCall))
	js.Global().Set("mightyReady", js.ValueOf(true))
	select {}
}
