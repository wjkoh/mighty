package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/wjkoh/mighty/engine"
)

func TestParseCardAndSuitNaturalPhrasing(t *testing.T) {
	cases := []struct {
		in   string
		want engine.Card
	}{
		{"JOKER", engine.JokerCard},
		{"jk", engine.JokerCard},
		{"조커", engine.JokerCard},
		{"♠A", engine.CardAS},
		{"3c", engine.Card3C},
		{"7 Clubs", engine.MakeCard(engine.SuitClubs, engine.Rank7)},
		{"10 Hearts", engine.MakeCard(engine.SuitHearts, engine.Rank10)},
		{"A Diamonds", engine.MakeCard(engine.SuitDiamonds, engine.RankA)},
		{"Ace of Spades", engine.CardAS},
		{"10 of Hearts", engine.MakeCard(engine.SuitHearts, engine.Rank10)},
		{"King-Hearts", engine.MakeCard(engine.SuitHearts, engine.RankK)},
		{"queen of clubs", engine.MakeCard(engine.SuitClubs, engine.RankQ)},
		{"하트10", engine.MakeCard(engine.SuitHearts, engine.Rank10)},
		{"스페이드A", engine.CardAS},
	}
	for _, tc := range cases {
		got, err := ParseCard(tc.in)
		if err != nil || got != tc.want {
			t.Fatalf("ParseCard(%q) = (%v, %v), want %v", tc.in, got, err, tc.want)
		}
	}
	for _, bad := range []string{"", "ZZ", "10S2", "of"} {
		if _, err := ParseCard(bad); err == nil {
			t.Fatalf("expected error for invalid card %q", bad)
		}
	}
	if su, err := ParseSuit("NT", true); err != nil || su != engine.SuitNoTrump {
		t.Fatalf("ParseSuit(NT, true) = %v, %v", su, err)
	}
	if _, err := ParseSuit("NT", false); err == nil {
		t.Fatal("expected error when NT disallowed")
	}
}

func TestMightyMCPFullTutorialAndZeroLeak(t *testing.T) {
	key := deriveTokenKey("test-mighty-secret-key")
	srvA := NewServer(key)
	srvB := NewServer(key) // Separate stateless server sharing key

	// 1. MCP initialize, ping, notifications, and tools/list
	initResp := srvA.HandleRPC([]byte(`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26"}}`))
	if initResp == nil || initResp.Error != nil {
		t.Fatalf("initialize failed: %+v", initResp)
	}
	if notif := srvA.HandleRPC([]byte(`{"jsonrpc":"2.0","method":"notifications/initialized"}`)); notif != nil {
		t.Fatalf("expected nil response for notification")
	}
	if notif := srvA.HandleRPC([]byte(`{"jsonrpc":"2.0","method":"ping"}`)); notif != nil {
		t.Fatalf("expected nil response for any notification without id")
	}
	if listResp := srvA.HandleRPC([]byte(`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`)); listResp == nil || listResp.Error != nil {
		t.Fatalf("tools/list failed: %+v", listResp)
	}

	// 2. Start tutorial round so Seat 0 wins auction as Declarer and plays all phases cleanly
	view, err := srvA.NewGame(NewGameArgs{Difficulty: "casual", Tutorial: true})
	if err != nil {
		t.Fatalf("NewGame(tutorial) failed: %v", err)
	}
	if view.Phase != engine.PhaseBidding || !view.YourTurn {
		t.Fatalf("expected bidding phase on You, got phase=%s turn=%v", view.Phase, view.YourTurn)
	}

	// GetState via game_id and game_token
	if stV, err := srvA.GetState(SessionRefArgs{GameID: defaultGameID}); err != nil || len(stV.YourHand) != 10 {
		t.Fatalf("GetState(game_id) failed: %v", err)
	}
	if stT, err := srvB.GetState(SessionRefArgs{GameToken: view.GameToken}); err != nil || len(stT.YourHand) != 10 {
		t.Fatalf("GetState(game_token) failed: %v", err)
	}

	// NextRound must be rejected mid-hand
	if _, err := srvA.NextRound(SessionRefArgs{GameToken: view.GameToken}); err == nil {
		t.Fatal("expected NextRound to fail while not PhaseRoundEnd")
	}

	// Verify bot hands & kitty never leak during bidding
	sess := srvA.sessions[defaultGameID]
	pubBytes, _ := json.Marshal(view)
	pubJSON := string(pubBytes)
	for p := 1; p < engine.NumPlayers; p++ {
		for _, c := range sess.State.Hands[p] {
			if strings.Contains(pubJSON, `"`+c.String()+`"`) {
				t.Fatalf("bot card %s (seat %d) leaked during bidding", c.String(), p)
			}
		}
	}

	// 3. Bid 14 Hearts -> bots pass -> Kitty phase
	view, err = srvB.Bid(BidArgs{GameToken: view.GameToken, Action: "bid", Amount: 14, Suit: "♥"})
	if err != nil {
		t.Fatalf("Bid failed: %v", err)
	}
	if view.Phase != engine.PhaseKitty {
		t.Fatalf("expected kitty phase after 14H tutorial bid, got %s", view.Phase)
	}

	// 4. Ask coach for kitty discard, then discard 3 cards
	kittyAdv, err := srvA.AskCoach(SessionRefArgs{GameToken: view.GameToken})
	if err != nil {
		t.Fatalf("AskCoach(kitty) failed: %v", err)
	}
	discAny, ok := kittyAdv.Details["discards"].([]string)
	if !ok || len(discAny) != 3 {
		t.Fatalf("unexpected coach kitty discards: %+v", kittyAdv.Details)
	}
	view, err = srvA.DiscardKitty(DiscardKittyArgs{GameToken: view.GameToken, Discards: discAny})
	if err != nil {
		t.Fatalf("DiscardKitty failed: %v", err)
	}
	if view.Phase != engine.PhaseFriend {
		t.Fatalf("expected friend phase, got %s", view.Phase)
	}

	// Ask coach in Friend phase
	if fAdv, err := srvA.AskCoach(SessionRefArgs{GameToken: view.GameToken}); err != nil || fAdv.Summary == "" {
		t.Fatalf("AskCoach(friend) failed: %v %+v", err, fAdv)
	}

	// 5. Call Friend (♠A) and verify unrevealed Friend identity is NEVER leaked
	view, err = srvB.CallFriend(CallFriendArgs{GameToken: view.GameToken, Type: "card", Card: "♠A"})
	if err != nil {
		t.Fatalf("CallFriend failed: %v", err)
	}
	if view.Phase != engine.PhasePlaying {
		t.Fatalf("expected playing phase, got %s", view.Phase)
	}
	if !view.FriendRevealed && view.RevealedFriend != "" {
		t.Fatalf("unrevealed friend leaked in RevealedFriend=%q", view.RevealedFriend)
	}

	// 6. Play all 10 tricks alternating across stateless srvA & srvB
	token := view.GameToken
	for step := 0; step < 10 && view.Phase == engine.PhasePlaying; step++ {
		targetSrv := srvA
		if step%2 == 1 {
			targetSrv = srvB
		}
		if len(view.LegalMoves) == 1 {
			// On forced single legal card, AskCoach must NOT emit "-1%"
			adv, err := targetSrv.AskCoach(SessionRefArgs{GameToken: token})
			if err != nil {
				t.Fatalf("AskCoach(forced) failed: %v", err)
			}
			if adv.WinRatePct != nil || strings.Contains(adv.Summary, "-1%") {
				t.Fatalf("forced move coach leaked -1%%: %+v", adv)
			}
		}
		view, err = targetSrv.PlayCard(PlayCardArgs{GameToken: token, Card: view.LegalMoves[0]})
		if err != nil {
			t.Fatalf("PlayCard step %d failed: %v", step+1, err)
		}
		token = view.GameToken
	}
	if view.Phase != engine.PhaseRoundEnd || view.RoundResult == nil {
		t.Fatalf("expected round_end after 10 tricks, got phase=%s", view.Phase)
	}
	if view.RoundResult.RulingPoints+view.RoundResult.OppositionPoints != 20 {
		t.Fatalf("points sum mismatch: %d + %d != 20", view.RoundResult.RulingPoints, view.RoundResult.OppositionPoints)
	}
	if len(srvB.sessions) != 0 {
		t.Fatalf("stateless token calls should not mutate srvB.sessions, got %d", len(srvB.sessions))
	}

	// 7. Next round via token
	r2, err := srvA.NextRound(SessionRefArgs{GameToken: token})
	if err != nil {
		t.Fatalf("NextRound failed: %v", err)
	}
	if r2.RoundNumber != 2 {
		t.Fatalf("expected round 2, got %d", r2.RoundNumber)
	}
}

func TestTokenSecurityValidationAndRateLimit(t *testing.T) {
	now := time.Unix(1700000000, 0)
	srv := NewServer(deriveTokenKey("mighty-sec-1"))
	srv.nowFunc = func() time.Time { return now }
	srvOther := NewServer(deriveTokenKey("mighty-sec-2"))

	lvl := 90
	v, err := srv.NewGame(NewGameArgs{AILevel: &lvl, MinSuitedBid: 14, Tutorial: true})
	if err != nil {
		t.Fatalf("NewGame adaptive failed: %v", err)
	}
	if v.Difficulty != "adaptive" || v.AILevel != 90 {
		t.Fatalf("expected adaptive LV.90, got %s LV.%d", v.Difficulty, v.AILevel)
	}

	// Invalid args rejected
	if _, err := srv.NewGame(NewGameArgs{Difficulty: "godmode"}); err == nil {
		t.Fatal("expected error for invalid difficulty")
	}
	badLvl := 105
	if _, err := srv.NewGame(NewGameArgs{AILevel: &badLvl}); err == nil {
		t.Fatal("expected error for ai_level > 100")
	}
	if _, err := srv.NewGame(NewGameArgs{MinSuitedBid: 15}); err == nil {
		t.Fatal("expected error for invalid min_suited_bid")
	}

	// Wrong key, tampered ciphertext, expired TTL
	if _, err := srvOther.GetState(SessionRefArgs{GameToken: v.GameToken}); err == nil {
		t.Fatal("expected wrong-key error")
	}
	raw, _ := base64.RawURLEncoding.DecodeString(v.GameToken)
	raw[len(raw)-1] ^= 0xff
	if _, err := srv.GetState(SessionRefArgs{GameToken: base64.RawURLEncoding.EncodeToString(raw)}); err == nil {
		t.Fatal("expected tampered token error")
	}
	srv.nowFunc = func() time.Time { return now.Add(defaultTokenTTL + time.Hour) }
	if _, err := srv.GetState(SessionRefArgs{GameToken: v.GameToken}); err == nil {
		t.Fatal("expected expired token error")
	}

	// Session hard cap
	for i := 0; i < maxSessions+20; i++ {
		srv.storeSession(&Session{ID: fmt.Sprintf("m-%d", i), State: engine.NewTutorialRound(), Difficulty: engine.DifficultyCasual}, true)
	}
	if len(srv.sessions) > maxSessions {
		t.Fatalf("sessions exceeded hard cap: %d > %d", len(srv.sessions), maxSessions)
	}

	// Rate limiter spoofing & eviction
	lim := newIPLimiter(2)
	lim.nowFunc = func() time.Time { return now }
	if !lim.allow("10.0.0.1") || !lim.allow("10.0.0.1") || lim.allow("10.0.0.1") {
		t.Fatal("rate limiter failed to enforce 2 req/min")
	}
	now = now.Add(2 * time.Minute)
	if !lim.allow("10.0.0.2") {
		t.Fatal("expected new IP allowed")
	}
	if _, ok := lim.hits["10.0.0.1"]; ok {
		t.Fatal("expected expired IP evicted")
	}

	req := httptest.NewRequest(http.MethodPost, "/mcp", nil)
	req.RemoteAddr = "198.51.100.5:4321"
	req.Header.Set("X-Forwarded-For", "203.0.113.7")
	if got := clientIP(req, false); got != "198.51.100.5" {
		t.Fatalf("clientIP(false) = %q, want 198.51.100.5", got)
	}
	if got := clientIP(req, true); got != "203.0.113.7" {
		t.Fatalf("clientIP(true) = %q, want 203.0.113.7", got)
	}
}

func TestMightyHTTPAllRoutesSecurityAndConcurrency(t *testing.T) {
	srv := NewServer(deriveTokenKey("http-mighty-full-key"))
	ts := httptest.NewServer(srv.HTTPHandlerWithOptions(HTTPOptions{
		RateLimitPerMin: 500,
		PublicURL:       "https://mighty-mcp.example.com",
	}))
	defer ts.Close()

	// Healthz & OpenAPI
	resp, err := http.Get(ts.URL + "/healthz")
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("healthz failed: %v", err)
	}
	resp.Body.Close()

	resp, err = http.Get(ts.URL + "/openapi.json")
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("openapi failed: %v", err)
	}
	var spec map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&spec); err != nil || spec["openapi"] != "3.1.0" {
		t.Fatalf("invalid openapi spec: %v", err)
	}
	resp.Body.Close()
	if spec["servers"].([]any)[0].(map[string]any)["url"] != "https://mighty-mcp.example.com" {
		t.Fatalf("unexpected OpenAPI server URL: %+v", spec["servers"])
	}

	// Malformed JSON & unknown fields & 413 & 405
	resp, _ = http.Post(ts.URL+"/v1/games", "application/json", strings.NewReader("{bad"))
	if resp.StatusCode != 400 {
		t.Fatalf("malformed JSON expected 400, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	resp, _ = http.Post(ts.URL+"/v1/games", "application/json", strings.NewReader(`{"unknownField":true}`))
	if resp.StatusCode != 400 {
		t.Fatalf("unknown JSON field expected 400, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	big := `{"game_id":"` + strings.Repeat("a", maxHTTPBodyBytes+512) + `"}`
	resp, _ = http.Post(ts.URL+"/v1/games", "application/json", strings.NewReader(big))
	if resp.StatusCode != http.StatusRequestEntityTooLarge {
		t.Fatalf("oversized body expected 413, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	resp, _ = http.Get(ts.URL + "/v1/games/bid")
	if resp.StatusCode != 405 || resp.Header.Get("Allow") != "POST" {
		t.Fatalf("GET /v1/games/bid expected 405 Allow: POST, got %d %q", resp.StatusCode, resp.Header.Get("Allow"))
	}
	resp.Body.Close()

	// Concurrent isolated anonymous HTTP games + state/coach calls under -race
	var wg sync.WaitGroup
	for i := 0; i < 3; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			r, err := http.Post(ts.URL+"/v1/games", "application/json", strings.NewReader(`{"difficulty":"casual","tutorial":true}`))
			if err != nil || r.StatusCode != 200 {
				t.Errorf("POST /v1/games failed: %v %v", err, r)
				return
			}
			var gv PublicView
			_ = json.NewDecoder(r.Body).Decode(&gv)
			r.Body.Close()

			r2, err := http.Post(ts.URL+"/v1/games/coach", "application/json",
				strings.NewReader(fmt.Sprintf(`{"game_token":%q}`, gv.GameToken)))
			if err != nil || r2.StatusCode != 200 {
				t.Errorf("POST /v1/games/coach failed: %v %v", err, r2)
				return
			}
			r2.Body.Close()
		}()
	}
	wg.Wait()
	if len(srv.sessions) != 0 {
		t.Fatalf("anonymous HTTP calls should remain stateless, got %d sessions", len(srv.sessions))
	}

	// Streamable HTTP MCP call + 202 notification
	body := `{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"new_game","arguments":{"difficulty":"casual","tutorial":true}}}`
	resp, err = http.Post(ts.URL+"/mcp", "application/json", bytes.NewBufferString(body))
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("POST /mcp failed: %v", err)
	}
	var rpc rpcResponse
	if err := json.NewDecoder(resp.Body).Decode(&rpc); err != nil || rpc.Error != nil {
		t.Fatalf("MCP decode error: %v %+v", err, rpc)
	}
	resp.Body.Close()

	resp, _ = http.Post(ts.URL+"/mcp", "application/json", strings.NewReader(`{"jsonrpc":"2.0","method":"notifications/initialized"}`))
	if resp.StatusCode != http.StatusAccepted {
		t.Fatalf("MCP notification expected 202, got %d", resp.StatusCode)
	}
	resp.Body.Close()
}

func TestRunStdioLoop(t *testing.T) {
	srv := NewServer(deriveTokenKey("stdio-mighty-key"))
	in := strings.Join([]string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize"}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"new_game","arguments":{"difficulty":"casual","tutorial":true}}}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_state","arguments":{}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"ask_coach","arguments":{}}}`,
		`{"jsonrpc":"2.0","id":5,"method":"unknown/method"}`,
		`{bad-json`,
	}, "\n") + "\n"
	var out bytes.Buffer
	if err := runStdio(srv, strings.NewReader(in), &out); err != nil {
		t.Fatalf("runStdio failed: %v", err)
	}
	lines := strings.Split(strings.TrimSpace(out.String()), "\n")
	if len(lines) != 6 {
		t.Fatalf("expected 6 JSON-RPC responses, got %d:\n%s", len(lines), out.String())
	}
}
