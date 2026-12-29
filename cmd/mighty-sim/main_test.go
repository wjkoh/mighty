package main

import (
	"testing"

	"github.com/wjkoh/mighty/engine"
)

func TestResolveSeatDifficulty(t *testing.T) {
	cfgDefaultBench := simConfig{Difficulty: engine.DifficultyClub, DifficultySet: false, Benchmark: true}
	if d, _ := resolveSeatDifficulty(cfgDefaultBench, 0); d != engine.DifficultyMaster {
		t.Fatalf("benchmark default Seat 0 = %q, want master", d)
	}
	if d, _ := resolveSeatDifficulty(cfgDefaultBench, 3); d != engine.DifficultyCasual {
		t.Fatalf("benchmark default Seat 3 = %q, want casual", d)
	}

	cfgExplicitClub := simConfig{Difficulty: engine.DifficultyClub, DifficultySet: true, Benchmark: true}
	if d, _ := resolveSeatDifficulty(cfgExplicitClub, 0); d != engine.DifficultyClub {
		t.Fatalf("benchmark explicit club Seat 0 = %q, want club", d)
	}

	cfgNormal := simConfig{Difficulty: engine.DifficultyAdaptive, AILevel: 68, Benchmark: false}
	d, lvl := resolveSeatDifficulty(cfgNormal, 2)
	if d != engine.DifficultyAdaptive || lvl != 68 {
		t.Fatalf("non-benchmark got (%q, %d), want (adaptive, 68)", d, lvl)
	}
}

func TestRunSimulationInvariants(t *testing.T) {
	if _, err := runSimulation(simConfig{Games: 0}); err == nil {
		t.Fatal("expected error for Games == 0")
	}

	res, err := runSimulation(simConfig{
		Games:      6,
		Difficulty: engine.DifficultyCasual,
		Rules:      engine.RuleOptions{MinSuitedBid: 13},
		Seed:       42,
		Workers:    2,
	})
	if err != nil {
		t.Fatalf("runSimulation failed: %v", err)
	}
	if res.Completed != 6 {
		t.Fatalf("Completed = %d, want 6", res.Completed)
	}
	sumScores := int64(0)
	for _, s := range res.SeatScores {
		sumScores += s
	}
	if sumScores != 0 {
		t.Fatalf("zero-sum across simulated hands violated: sum=%d", sumScores)
	}
}
