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

var version = "0.1.0"

func main() {
	showVer := flag.Bool("version", false, "print version and exit")
	games := flag.Int("games", 200, "number of full 5-bot hands to simulate")
	diffFlag := flag.String("difficulty", "club", "bot difficulty: casual, club, master")
	benchmark := flag.Bool("benchmark", false, "pit Seat 0 (master) vs Seats 1..4 (casual)")
	seed := flag.Uint64("seed", 42, "base PRNG seed")
	flag.Parse()

	if *showVer {
		fmt.Printf("mighty-sim %s\n", version)
		return
	}
	if *games <= 0 {
		fmt.Fprintln(os.Stderr, "error: -games must be > 0")
		os.Exit(2)
	}

	diff := engine.Difficulty(*diffFlag)
	switch diff {
	case engine.DifficultyCasual, engine.DifficultyClub, engine.DifficultyMaster:
	default:
		fmt.Fprintf(os.Stderr, "error: invalid -difficulty %q (use casual, club, or master)\n", *diffFlag)
		os.Exit(2)
	}
	workers := runtime.NumCPU()
	if workers > *games {
		workers = *games
	}
	if workers < 1 {
		workers = 1
	}

	t0 := time.Now()
	var completed, redeals, rulingWins, runs, backRuns, ntHands, noFriendHands atomic.Int64
	var sumContract, sumRulingPts atomic.Int64
	var seatScores [engine.NumPlayers]atomic.Int64

	jobs := make(chan int, *games)
	for i := 0; i < *games; i++ {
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
				rng := rand.New(rand.NewPCG(*seed+uint64(idx)*1315423911, uint64(idx)+1))
				res, nRedeals, err := simulateOneHand(idx%engine.NumPlayers, diff, *benchmark, rng)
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
		fmt.Fprintf(os.Stderr, "simulation error: %v\n", firstErr)
		os.Exit(1)
	}

	n := completed.Load()
	elapsed := time.Since(t0)
	fmt.Printf("mighty-sim v%s | %d hands in %s (%.1f hands/sec, %d CPU workers)\n",
		version, n, elapsed.Round(time.Millisecond), float64(n)/elapsed.Seconds(), workers)
	fmt.Printf("  Redeals (All-Pass/Deal-Miss): %d (%.1f%%)\n", redeals.Load(), float64(redeals.Load())*100/float64(n))
	fmt.Printf("  Ruling Party Win Rate:        %.1f%% (%d/%d)\n", float64(rulingWins.Load())*100/float64(n), rulingWins.Load(), n)
	fmt.Printf("  Avg Contract / Ruling Pts:    %.2f / %.2f\n", float64(sumContract.Load())/float64(n), float64(sumRulingPts.Load())/float64(n))
	fmt.Printf("  Runs / Back-Runs / NT / Solo: %d / %d / %d / %d\n", runs.Load(), backRuns.Load(), ntHands.Load(), noFriendHands.Load())
	if *benchmark {
		fmt.Printf("  Benchmark (Seat 0 Master vs Seats 1..4 Casual):\n")
		for p := 0; p < engine.NumPlayers; p++ {
			fmt.Printf("    Seat %d: %+d total (%+.2f/hand)\n", p, seatScores[p].Load(), float64(seatScores[p].Load())/float64(n))
		}
	}
}

func simulateOneHand(dealer int, diff engine.Difficulty, benchmark bool, rng *rand.Rand) (engine.RoundResult, int, error) {
	redeals := 0
	for {
		st := engine.NewRound(dealer, 1, [5]int{}, rng, nil)
		redealTriggered := false

		for st.Phase == engine.PhaseBidding {
			p := st.CurrentPlayer
			d := diff
			if benchmark {
				if p == 0 {
					d = engine.DifficultyMaster
				} else {
					d = engine.DifficultyCasual
				}
			}
			bd := engine.ChooseBidAction(st, p, d, rng)
			next, reason, err := engine.ApplyBid(st, p, bd.Action)
			if err != nil {
				return engine.RoundResult{}, redeals, err
			}
			if reason != "" {
				redeals++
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
			d := diff
			if benchmark {
				if p == 0 {
					d = engine.DifficultyMaster
				} else {
					d = engine.DifficultyCasual
				}
			}
			pd := engine.ChoosePlayMove(st, p, d, rng)
			st, err = engine.ApplyPlay(st, p, pd.Move)
			if err != nil {
				return engine.RoundResult{}, redeals, err
			}
		}

		if st.Result == nil {
			return engine.RoundResult{}, redeals, fmt.Errorf("missing result at round end")
		}
		// Strict invariant assertions on every hand!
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
