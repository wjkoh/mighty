package main

import (
	"flag"
	"fmt"
	"math/rand/v2"
	"os"
	"runtime"
	"sync"
	"sync/atomic"
	"time"

	"github.com/wjkoh/mighty/engine"
)

var version = "1.0.0"

const maxConsecutiveRedeals = 64

type simConfig struct {
	Games         int
	Difficulty    engine.Difficulty
	DifficultySet bool
	AILevel       int
	Benchmark     bool
	Rules         engine.RuleOptions
	Seed          uint64
	Workers       int
}

type simSummary struct {
	Completed     int64
	Redeals       int64
	RulingWins    int64
	Runs          int64
	BackRuns      int64
	NTHands       int64
	NoFriendHands int64
	SumContract   int64
	SumRulingPts  int64
	SeatScores    [engine.NumPlayers]int64
	Workers       int
	Elapsed       time.Duration
}

func resolveSeatDifficulty(cfg simConfig, seat int) (engine.Difficulty, int) {
	if !cfg.Benchmark {
		return cfg.Difficulty, cfg.AILevel
	}
	if seat == 0 {
		if !cfg.DifficultySet || cfg.Difficulty == engine.DifficultyCasual {
			return engine.DifficultyMaster, -1
		}
		return cfg.Difficulty, cfg.AILevel
	}
	return engine.DifficultyCasual, -1
}

func runSimulation(cfg simConfig) (simSummary, error) {
	if cfg.Games <= 0 {
		return simSummary{}, fmt.Errorf("games must be > 0")
	}
	workers := cfg.Workers
	if workers <= 0 {
		workers = runtime.NumCPU()
	}
	if workers > cfg.Games {
		workers = cfg.Games
	}
	if workers < 1 {
		workers = 1
	}

	t0 := time.Now()
	var completed, redeals, rulingWins, runs, backRuns, ntHands, noFriendHands atomic.Int64
	var sumContract, sumRulingPts atomic.Int64
	var seatScores [engine.NumPlayers]atomic.Int64

	jobs := make(chan int, cfg.Games)
	for i := 0; i < cfg.Games; i++ {
		jobs <- i
	}
	close(jobs)

	var wg sync.WaitGroup
	var errMu sync.Mutex
	var firstErr error

	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for idx := range jobs {
				rng := rand.New(rand.NewPCG(cfg.Seed+uint64(idx)*1315423911, uint64(idx)+1))
				res, nRedeals, err := simulateOneHand(idx%engine.NumPlayers, cfg, rng)
				if err != nil {
					errMu.Lock()
					if firstErr == nil {
						firstErr = err
					}
					errMu.Unlock()
					return
				}
				completed.Add(1)
				redeals.Add(int64(nRedeals))
				sumContract.Add(int64(res.Contract))
				sumRulingPts.Add(int64(res.RulingPoints))
				if res.RulingWon {
					rulingWins.Add(1)
				}
				if res.IsRun {
					runs.Add(1)
				}
				if res.IsBackRun {
					backRuns.Add(1)
				}
				if res.IsNoGiruda {
					ntHands.Add(1)
				}
				if res.IsNoFriendDeclared {
					noFriendHands.Add(1)
				}
				for p := 0; p < engine.NumPlayers; p++ {
					seatScores[p].Add(int64(res.Deltas[p]))
				}
			}
		}()
	}
	wg.Wait()

	if firstErr != nil {
		return simSummary{}, firstErr
	}
	out := simSummary{
		Completed:     completed.Load(),
		Redeals:       redeals.Load(),
		RulingWins:    rulingWins.Load(),
		Runs:          runs.Load(),
		BackRuns:      backRuns.Load(),
		NTHands:       ntHands.Load(),
		NoFriendHands: noFriendHands.Load(),
		SumContract:   sumContract.Load(),
		SumRulingPts:  sumRulingPts.Load(),
		Workers:       workers,
		Elapsed:       time.Since(t0),
	}
	for p := 0; p < engine.NumPlayers; p++ {
		out.SeatScores[p] = seatScores[p].Load()
	}
	return out, nil
}

func simulateOneHand(dealer int, cfg simConfig, rng *rand.Rand) (engine.RoundResult, int, error) {
	redeals := 0
	for {
		st := engine.NewRoundWithRules(dealer, 1, [5]int{}, rng, nil, cfg.Rules)
		redealTriggered := false

		for st.Phase == engine.PhaseBidding {
			p := st.CurrentPlayer
			d, lvl := resolveSeatDifficulty(cfg, p)
			bd := engine.ChooseBidActionWithLevel(st, p, d, lvl, rng)
			next, reason, err := engine.ApplyBid(st, p, bd.Action)
			if err != nil {
				return engine.RoundResult{}, redeals, err
			}
			if reason != "" {
				redeals++
				if redeals > maxConsecutiveRedeals {
					return engine.RoundResult{}, redeals, fmt.Errorf("exceeded %d consecutive redeals", maxConsecutiveRedeals)
				}
				redealTriggered = true
				break
			}
			st = next
		}
		if redealTriggered {
			continue
		}

		kd := engine.ChooseKittyAction(st)
		var err error
		st, err = engine.ApplyKittyDiscard(st, kd.Discards, kd.NewGiruda)
		if err != nil {
			return engine.RoundResult{}, redeals, err
		}

		fd := engine.ChooseFriendAction(st)
		st, err = engine.ApplyFriendSelection(st, fd.Spec)
		if err != nil {
			return engine.RoundResult{}, redeals, err
		}

		for st.Phase == engine.PhasePlaying {
			p := st.CurrentPlayer
			d, lvl := resolveSeatDifficulty(cfg, p)
			pd := engine.ChoosePlayMoveWithLevel(st, p, d, lvl, rng)
			st, err = engine.ApplyPlay(st, p, pd.Move)
			if err != nil {
				return engine.RoundResult{}, redeals, err
			}
		}

		if st.Result == nil {
			return engine.RoundResult{}, redeals, fmt.Errorf("missing result at round end")
		}
		if st.Result.RulingPoints+st.Result.OppositionPoints != engine.TotalPoints {
			return engine.RoundResult{}, redeals, fmt.Errorf("point conservation violated: %d + %d != 20",
				st.Result.RulingPoints, st.Result.OppositionPoints)
		}
		deltaSum := 0
		for _, v := range st.Result.Deltas {
			deltaSum += v
		}
		if deltaSum != 0 {
			return engine.RoundResult{}, redeals, fmt.Errorf("zero-sum invariant violated: sum=%d", deltaSum)
		}
		return *st.Result, redeals, nil
	}
}

func main() {
	showVer := flag.Bool("version", false, "print version and exit")
	games := flag.Int("games", 200, "number of full 5-bot hands to simulate")
	diffFlag := flag.String("difficulty", "club", "bot difficulty: adaptive, casual, club, master")
	aiLevel := flag.Int("ai-level", -1, "adaptive AI level (0-100, used with -difficulty adaptive)")
	minSuited := flag.Int("min-suited-bid", 13, "minimum suited bid: 13 or 14")
	noT1Mighty := flag.Bool("no-first-trick-mighty", false, "enable house rule blocking Mighty on Trick 1")
	benchmark := flag.Bool("benchmark", false, "pit Seat 0 (-difficulty, default master) vs Seats 1..4 (casual)")
	seed := flag.Uint64("seed", 42, "base PRNG seed")
	flag.Parse()

	if *showVer {
		fmt.Printf("mighty-sim %s\n", version)
		return
	}
	if flag.NArg() > 0 {
		fmt.Fprintf(os.Stderr, "error: unexpected positional arguments: %v\n", flag.Args())
		os.Exit(2)
	}
	if *games <= 0 {
		fmt.Fprintln(os.Stderr, "error: -games must be > 0")
		os.Exit(2)
	}
	if *minSuited != 13 && *minSuited != 14 {
		fmt.Fprintln(os.Stderr, "error: -min-suited-bid must be 13 or 14")
		os.Exit(2)
	}

	diffSet := false
	flag.Visit(func(f *flag.Flag) {
		if f.Name == "difficulty" {
			diffSet = true
		}
	})

	diff := engine.Difficulty(*diffFlag)
	switch diff {
	case engine.DifficultyAdaptive, engine.DifficultyCasual, engine.DifficultyClub, engine.DifficultyMaster:
	default:
		fmt.Fprintf(os.Stderr, "error: invalid -difficulty %q (use adaptive, casual, club, or master)\n", *diffFlag)
		os.Exit(2)
	}

	res, err := runSimulation(simConfig{
		Games:         *games,
		Difficulty:    diff,
		DifficultySet: diffSet,
		AILevel:       *aiLevel,
		Benchmark:     *benchmark,
		Rules: engine.RuleOptions{
			MinSuitedBid:       *minSuited,
			NoFirstTrickMighty: *noT1Mighty,
		},
		Seed: *seed,
	})
	if err != nil {
		fmt.Fprintf(os.Stderr, "simulation error: %v\n", err)
		os.Exit(1)
	}

	n := res.Completed
	secs := res.Elapsed.Seconds()
	if secs <= 0 {
		secs = 1e-6
	}
	fmt.Printf("mighty-sim %s | %d hands in %s (%.1f hands/sec, %d CPU workers)\n",
		version, n, res.Elapsed.Round(time.Millisecond), float64(n)/secs, res.Workers)
	fmt.Printf("  Redeals (All-Pass/Deal-Miss): %d (%.1f%%)\n", res.Redeals, float64(res.Redeals)*100/float64(n))
	fmt.Printf("  Ruling Party Win Rate:        %.1f%% (%d/%d)\n", float64(res.RulingWins)*100/float64(n), res.RulingWins, n)
	fmt.Printf("  Avg Contract / Ruling Pts:    %.2f / %.2f\n", float64(res.SumContract)/float64(n), float64(res.SumRulingPts)/float64(n))
	fmt.Printf("  Runs / Back-Runs / NT / Solo: %d / %d / %d / %d\n", res.Runs, res.BackRuns, res.NTHands, res.NoFriendHands)
	if *benchmark {
		fmt.Printf("  Benchmark (Seat 0 vs Seats 1..4 Casual):\n")
		for p := 0; p < engine.NumPlayers; p++ {
			fmt.Printf("    Seat %d: %+d total (%+.2f/hand)\n", p, res.SeatScores[p], float64(res.SeatScores[p])/float64(n))
		}
	}
}
