package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/wjkoh/mighty/engine"
)

func TestParseCardAndSuit(t *testing.T) {
	if c, err := ParseCard("JOKER"); err != nil || c != engine.JokerCard {
		t.Fatalf("ParseCard(JOKER) = %v, %v", c, err)
	}
	if c, err := ParseCard("jk"); err != nil || c != engine.JokerCard {
		t.Fatalf("ParseCard(jk) = %v, %v", c, err)
	}
	if c, err := ParseCard("♠A"); err != nil || c != engine.CardAS {
		t.Fatalf("ParseCard(♠A) = %v, %v", c, err)
	}
	if c, err := ParseCard("3c"); err != nil || c != engine.Card3C {
		t.Fatalf("ParseCard(3c) = %v, %v", c, err)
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

	// 1. MCP initialize & tools/list
	initResp := srvA.HandleRPC([]byte(`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26"}}`))
	if initResp == nil || initResp.Error != nil {
		t.Fatalf("initialize failed: %+v", initResp)
	}
	if notif := srvA.HandleRPC([]byte(`{"jsonrpc":"2.0","method":"notifications/initialized"}`)); notif != nil {
		t.Fatalf("expected nil response for notification")
	}

	// 2. Start tutorial round so Seat 0 wins auction as Declarer and plays all phases cleanly
	view, err := srvA.NewGame(NewGameArgs{Difficulty: "casual", Tutorial: true})
	if err != nil {
		t.Fatalf("NewGame(tutorial) failed: %v", err)
	}
	if view.Phase != engine.PhaseBidding || !view.YourTurn {
		t.Fatalf("expected bidding phase on You, got phase=%s turn=%v", view.Phase, view.YourTurn)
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
		if len(view.LegalMoves) == 0 {
			t.Fatalf("no legal moves at step %d", step)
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

	// 7. Next round via token
	r2, err := srvA.NextRound(SessionRefArgs{GameToken: token})
	if err != nil {
		t.Fatalf("NextRound failed: %v", err)
	}
	if r2.RoundNumber != 2 {
		t.Fatalf("expected round 2, got %d", r2.RoundNumber)
	}
}

func TestMightyHTTPAndOpenAPI(t *testing.T) {
	srv := NewServer(deriveTokenKey("http-mighty-key"))
	ts := httptest.NewServer(srv.HTTPHandler(100))
	defer ts.Close()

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
		t.Fatalf("invalid openapi spec: %v %+v", err, spec)
	}
	resp.Body.Close()

	body := `{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"new_game","arguments":{"difficulty":"casual","tutorial":true}}}`
	resp, err = http.Post(ts.URL+"/mcp", "application/json", bytes.NewBufferString(body))
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("POST /mcp failed: %v", err)
	}
	var rpc rpcResponse
	if err := json.NewDecoder(resp.Body).Decode(&rpc); err != nil || rpc.Error != nil {
		t.Fatalf("MCP response decode error: %v %+v", err, rpc)
	}
	resp.Body.Close()
}
