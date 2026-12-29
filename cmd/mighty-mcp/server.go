package main

import (
	"crypto/aes"
	"crypto/cipher"
	crand "crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/rand/v2"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/wjkoh/mighty/engine"
)

const defaultGameID = "default"

// Session stores the complete hidden game state for one Mighty table.
type Session struct {
	ID         string             `json:"id"`
	State      *engine.State      `json:"state"`
	Difficulty engine.Difficulty  `json:"difficulty"`
	AILevel    int                `json:"aiLevel"`
	Rules      engine.RuleOptions `json:"rules"`
	Tutorial   bool               `json:"tutorial,omitempty"`
	UpdatedAt  int64              `json:"updatedAt"`
}

// Server implements both MCP JSON-RPC 2.0 (stdio & Streamable HTTP) and REST/OpenAPI endpoints.
type Server struct {
	mu       sync.Mutex
	sessions map[string]*Session
	aead     cipher.AEAD
	rng      *rand.Rand
}

// NewServer constructs a Mighty MCP server using a 32-byte AES-256-GCM key for stateless game tokens.
func NewServer(key []byte) *Server {
	block, err := aes.NewCipher(key)
	if err != nil {
		panic(fmt.Sprintf("invalid AES key: %v", err))
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		panic(fmt.Sprintf("invalid GCM cipher: %v", err))
	}
	return &Server{
		sessions: make(map[string]*Session),
		aead:     aead,
		rng:      rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())),
	}
}

// ==================== STATELESS ENCRYPTED GAME TOKENS ====================

func (s *Server) encodeToken(sess *Session) (string, error) {
	raw, err := json.Marshal(sess)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, s.aead.NonceSize())
	if _, err := crand.Read(nonce); err != nil {
		return "", err
	}
	sealed := s.aead.Seal(nonce, nonce, raw, nil)
	return base64.RawURLEncoding.EncodeToString(sealed), nil
}

func (s *Server) decodeToken(tok string) (*Session, error) {
	data, err := base64.RawURLEncoding.DecodeString(strings.TrimSpace(tok))
	if err != nil {
		return nil, errors.New("invalid game_token encoding")
	}
	ns := s.aead.NonceSize()
	if len(data) < ns {
		return nil, errors.New("game_token too short")
	}
	plain, err := s.aead.Open(nil, data[:ns], data[ns:], nil)
	if err != nil {
		return nil, errors.New("invalid or expired game_token")
	}
	var sess Session
	if err := json.Unmarshal(plain, &sess); err != nil || sess.State == nil {
		return nil, errors.New("corrupt game_token payload")
	}
	return &sess, nil
}

func (s *Server) resolveSession(gameID, token string) (*Session, error) {
	if strings.TrimSpace(token) != "" {
		return s.decodeToken(token)
	}
	id := strings.TrimSpace(gameID)
	if id == "" {
		id = defaultGameID
	}
	sess, ok := s.sessions[id]
	if !ok || sess == nil || sess.State == nil {
		return nil, fmt.Errorf("no active game for game_id=%q; call new_game first", id)
	}
	return sess, nil
}

func (s *Server) saveSession(sess *Session) {
	sess.UpdatedAt = time.Now().Unix()
	if sess.ID == "" {
		sess.ID = defaultGameID
	}
	if len(s.sessions) > 512 {
		cutoff := time.Now().Add(-30 * time.Minute).Unix()
		for k, v := range s.sessions {
			if v.UpdatedAt < cutoff {
				delete(s.sessions, k)
			}
		}
	}
	s.sessions[sess.ID] = sess
}

// ==================== CARD & SUIT PARSING ====================

// ParseSuit parses flexible suit names including No-Giruda ("♠", "S", "spades", "NT", "no_giruda").
func ParseSuit(input string, allowNoTrump bool) (engine.Suit, error) {
	up := strings.ToUpper(strings.TrimSpace(input))
	up = strings.ReplaceAll(up, "-", "_")
	up = strings.ReplaceAll(up, " ", "_")
	switch up {
	case "♠", "S", "SPADE", "SPADES", "스페이드":
		return engine.SuitSpades, nil
	case "♦", "D", "DIAMOND", "DIAMONDS", "다이아", "다이아몬드":
		return engine.SuitDiamonds, nil
	case "♥", "H", "HEART", "HEARTS", "하트":
		return engine.SuitHearts, nil
	case "♣", "C", "CLUB", "CLUBS", "클로버", "클럽":
		return engine.SuitClubs, nil
	case "NT", "NO_TRUMP", "NOTRUMP", "NO_GIRUDA", "NOGIRUDA", "노기루다":
		if allowNoTrump {
			return engine.SuitNoTrump, nil
		}
		return -1, errors.New("No-Trump (NT) is not allowed for this field")
	default:
		return -1, fmt.Errorf("unknown suit %q (use ♠/S, ♦/D, ♥/H, ♣/C%s)", input, func() string {
			if allowNoTrump {
				return ", or NT"
			}
			return ""
		}())
	}
}

// ParseCard parses flexible card strings like "♠A", "SA", "AS", "♥10", "10H", "JOKER", "JK".
func ParseCard(input string) (engine.Card, error) {
	raw := strings.TrimSpace(input)
	if raw == "" {
		return engine.NoCard, errors.New("empty card string")
	}
	up := strings.ToUpper(raw)
	up = strings.ReplaceAll(up, " ", "")
	up = strings.ReplaceAll(up, "-", "")
	if up == "JOKER" || up == "JK" || up == "조커" {
		return engine.JokerCard, nil
	}

	suitMap := []struct {
		tok  string
		suit engine.Suit
	}{
		{"♠", engine.SuitSpades}, {"SPADES", engine.SuitSpades}, {"SPADE", engine.SuitSpades}, {"S", engine.SuitSpades},
		{"♦", engine.SuitDiamonds}, {"DIAMONDS", engine.SuitDiamonds}, {"DIAMOND", engine.SuitDiamonds}, {"D", engine.SuitDiamonds},
		{"♥", engine.SuitHearts}, {"HEARTS", engine.SuitHearts}, {"HEART", engine.SuitHearts}, {"H", engine.SuitHearts},
		{"♣", engine.SuitClubs}, {"CLUBS", engine.SuitClubs}, {"CLUB", engine.SuitClubs}, {"C", engine.SuitClubs},
	}

	suit := engine.Suit(-1)
	rest := up
	for _, sm := range suitMap {
		if strings.HasPrefix(up, sm.tok) {
			suit = sm.suit
			rest = strings.TrimPrefix(up, sm.tok)
			break
		}
		if strings.HasSuffix(up, sm.tok) {
			suit = sm.suit
			rest = strings.TrimSuffix(up, sm.tok)
			break
		}
	}
	if suit < 0 {
		return engine.NoCard, fmt.Errorf("could not parse suit in %q (use e.g. ♠A, ♥10, ♣3, JOKER)", input)
	}

	rankMap := map[string]engine.Rank{
		"2": engine.Rank2, "3": engine.Rank3, "4": engine.Rank4, "5": engine.Rank5,
		"6": engine.Rank6, "7": engine.Rank7, "8": engine.Rank8, "9": engine.Rank9,
		"10": engine.Rank10, "T": engine.Rank10,
		"J": engine.RankJ, "JACK": engine.RankJ,
		"Q": engine.RankQ, "QUEEN": engine.RankQ,
		"K": engine.RankK, "KING": engine.RankK,
		"A": engine.RankA, "ACE": engine.RankA,
	}
	rank, ok := rankMap[rest]
	if !ok {
		return engine.NoCard, fmt.Errorf("could not parse rank %q in %q (use 2-10, J, Q, K, A, or JOKER)", rest, input)
	}
	return engine.MakeCard(suit, rank), nil
}

func suitName(s engine.Suit) string {
	switch s {
	case engine.SuitSpades:
		return "♠ Spades"
	case engine.SuitDiamonds:
		return "♦ Diamonds"
	case engine.SuitHearts:
		return "♥ Hearts"
	case engine.SuitClubs:
		return "♣ Clubs"
	case engine.SuitNoTrump:
		return "NT (No-Giruda)"
	default:
		return "?"
	}
}

func seatName(seat int) string {
	if seat < 0 || seat >= engine.NumPlayers {
		return "?"
	}
	return engine.BotProfiles[seat].NameEn
}

// ==================== STRICT PUBLIC PROJECTION ====================

type PublicTrickPlay struct {
	Seat   int    `json:"seat"`
	Player string `json:"player"`
	Card   string `json:"card"`
}

type PublicBid struct {
	Player string `json:"player"`
	Amount int    `json:"amount"`
	Suit   string `json:"suit"`
}

type RoundSummary struct {
	RulingWon        bool           `json:"ruling_won"`
	Declarer         string         `json:"declarer"`
	Friend           string         `json:"friend"`
	Contract         int            `json:"contract"`
	Giruda           string         `json:"giruda"`
	RulingPoints     int            `json:"ruling_points"`
	OppositionPoints int            `json:"opposition_points"`
	Multiplier       int            `json:"multiplier"`
	MultiplierTags   []string       `json:"multiplier_tags,omitempty"`
	DiscardedKitty   []string       `json:"discarded_kitty"`
	Deltas           map[string]int `json:"deltas"`
}

// PublicView exposes strictly public Mighty table state plus Seat 0's own hand.
// FAIR-PLAY GUARANTEE: Never exposes bot hands, hidden kitty, or unrevealed Friend identity.
type PublicView struct {
	GameID           string            `json:"game_id"`
	GameToken        string            `json:"game_token"`
	Phase            engine.Phase      `json:"phase"`
	RoundNumber      int               `json:"round_number"`
	TrickNumber      int               `json:"trick_number,omitempty"`
	YourTurn         bool              `json:"your_turn"`
	YourHand         []string          `json:"your_hand"`
	LegalMoves       []string          `json:"legal_moves,omitempty"`
	DealMissEligible bool              `json:"deal_miss_eligible,omitempty"`
	HighestBid       *PublicBid        `json:"highest_bid,omitempty"`
	Declarer         string            `json:"declarer,omitempty"`
	Contract         int               `json:"contract,omitempty"`
	Giruda           string            `json:"giruda,omitempty"`
	MightyCard       string            `json:"mighty_card,omitempty"`
	JokerCallCard    string            `json:"joker_call_card,omitempty"`
	FriendSpec       string            `json:"friend_spec,omitempty"`
	FriendRevealed   bool              `json:"friend_revealed"`
	RevealedFriend   string            `json:"revealed_friend,omitempty"`
	CurrentTrick     []PublicTrickPlay `json:"current_trick"`
	LeadSuit         string            `json:"lead_suit,omitempty"`
	JokerDeclared    string            `json:"joker_declared_suit,omitempty"`
	JokerCallActive  bool              `json:"joker_call_active,omitempty"`
	RulingPublicPts  int               `json:"ruling_public_pts"`
	OppPublicPts     int               `json:"opp_public_pts"`
	YourBuriedKitty  []string          `json:"your_buried_kitty,omitempty"`
	CumulativeScores map[string]int    `json:"cumulative_scores"`
	BotCardCounts    map[string]int    `json:"bot_card_counts"`
	Difficulty       string            `json:"difficulty"`
	AILevel          int               `json:"ai_level"`
	Events           []string          `json:"events,omitempty"`
	RoundResult      *RoundSummary     `json:"round_result,omitempty"`
	BoardText        string            `json:"board_text"`
}

func formatFriendSpec(spec *engine.FriendSpec) string {
	if spec == nil {
		return ""
	}
	switch spec.Type {
	case engine.FriendTypeNoFriend:
		return "No Friend (Solo)"
	case engine.FriendTypeFirstTrick:
		return "First-Trick Winner"
	case engine.FriendTypeCard:
		return spec.Card.String()
	default:
		return string(spec.Type)
	}
}

func (s *Server) buildPublicView(sess *Session, events []string) (*PublicView, error) {
	st := sess.State
	tok, err := s.encodeToken(sess)
	if err != nil {
		return nil, err
	}

	sortSuit := st.Giruda
	if st.Declarer < 0 {
		sortSuit = engine.SuitSpades
	}
	sortedHand := engine.SortHand(st.Hands[0], sortSuit)
	handStrs := make([]string, len(sortedHand))
	for i, c := range sortedHand {
		handStrs[i] = c.String()
	}

	var legalStrs []string
	if st.Phase == engine.PhasePlaying && st.CurrentPlayer == 0 {
		leg := engine.AnalyzeHandLegality(st, 0)
		sortedLegal := engine.SortHand(leg.LegalCards, sortSuit)
		legalStrs = make([]string, len(sortedLegal))
		for i, c := range sortedLegal {
			legalStrs[i] = c.String()
		}
	}

	curTrick := make([]PublicTrickPlay, len(st.CurrentTrick))
	for i, pl := range st.CurrentTrick {
		curTrick[i] = PublicTrickPlay{
			Seat:   pl.Player,
			Player: seatName(pl.Player),
			Card:   pl.Card.String(),
		}
	}

	prog := st.Progress()
	cum := make(map[string]int, engine.NumPlayers)
	for p := 0; p < engine.NumPlayers; p++ {
		cum[seatName(p)] = st.CumulativeScores[p]
	}

	view := &PublicView{
		GameID:           sess.ID,
		GameToken:        tok,
		Phase:            st.Phase,
		RoundNumber:      st.RoundNumber,
		TrickNumber:      st.TrickNumber,
		YourTurn:         st.Phase != engine.PhaseRoundEnd && st.CurrentPlayer == 0,
		YourHand:         handStrs,
		LegalMoves:       legalStrs,
		FriendRevealed:   st.FriendRevealed,
		CurrentTrick:     curTrick,
		RulingPublicPts:  prog.RulingPublic,
		OppPublicPts:     prog.OppositionPublic,
		CumulativeScores: cum,
		BotCardCounts: map[string]int{
			"Mina":    len(st.Hands[1]),
			"Junho":   len(st.Hands[2]),
			"Sora":    len(st.Hands[3]),
			"Taehyun": len(st.Hands[4]),
		},
		Difficulty: string(sess.Difficulty),
		AILevel:    engine.ResolveEffectiveLevel(sess.Difficulty, sess.AILevel),
		Events:     events,
	}

	if st.Phase == engine.PhaseBidding {
		view.DealMissEligible = !st.HasActedInBid[0] && engine.IsDealMissEligible(st.Hands[0])
		if st.HighestBid != nil {
			view.HighestBid = &PublicBid{
				Player: seatName(st.HighestBid.Player),
				Amount: st.HighestBid.Amount,
				Suit:   suitName(st.HighestBid.Suit),
			}
		}
	}
	if st.Declarer >= 0 {
		view.Declarer = seatName(st.Declarer)
		view.Contract = st.Contract
		view.Giruda = suitName(st.Giruda)
		view.MightyCard = engine.MightyCard(st.Giruda).String()
		view.JokerCallCard = engine.JokerCallCard(st.Giruda).String()
		if st.FriendSpec != nil {
			view.FriendSpec = formatFriendSpec(st.FriendSpec)
		}
		// ONLY expose FriendPlayer after FriendRevealed == true!
		if st.FriendRevealed && st.FriendPlayer >= 0 {
			view.RevealedFriend = seatName(st.FriendPlayer)
		}
		if st.Declarer == 0 && len(st.DiscardedKitty) > 0 {
			view.YourBuriedKitty = make([]string, len(st.DiscardedKitty))
			for i, c := range st.DiscardedKitty {
				view.YourBuriedKitty[i] = c.String()
			}
		}
	}
	if len(st.CurrentTrick) > 0 && st.TrickLeadSuit >= 0 {
		view.LeadSuit = suitName(st.TrickLeadSuit)
	}
	if st.TrickJokerDeclaredSuit >= 0 {
		view.JokerDeclared = suitName(st.TrickJokerDeclaredSuit)
	}
	view.JokerCallActive = st.TrickJokerCallActive

	if st.Result != nil {
		res := st.Result
		deltas := make(map[string]int, engine.NumPlayers)
		for p := 0; p < engine.NumPlayers; p++ {
			deltas[seatName(p)] = res.Deltas[p]
		}
		kittyStrs := make([]string, len(st.DiscardedKitty))
		for i, c := range st.DiscardedKitty {
			kittyStrs[i] = c.String()
		}
		friendLbl := "None (Solo)"
		if res.Friend >= 0 {
			friendLbl = seatName(res.Friend)
		}
		view.RoundResult = &RoundSummary{
			RulingWon:        res.RulingWon,
			Declarer:         seatName(res.Declarer),
			Friend:           friendLbl,
			Contract:         res.Contract,
			Giruda:           suitName(res.Giruda),
			RulingPoints:     res.RulingPoints,
			OppositionPoints: res.OppositionPoints,
			Multiplier:       res.Multiplier,
			MultiplierTags:   res.MultiplierTags,
			DiscardedKitty:   kittyStrs,
			Deltas:           deltas,
		}
	}

	view.BoardText = formatBoardText(view)
	return view, nil
}

func formatBoardText(v *PublicView) string {
	var b strings.Builder
	fmt.Fprintf(&b, "MIGHTY · Round %d · Phase: %s", v.RoundNumber, v.Phase)
	if v.Phase == engine.PhasePlaying {
		fmt.Fprintf(&b, " (Trick %d/10)", v.TrickNumber)
	}
	b.WriteByte('\n')

	if v.Declarer != "" {
		fmt.Fprintf(&b, "Contract: %s bid %d %s (Mighty: %s | Joker Call: %s)\n",
			v.Declarer, v.Contract, v.Giruda, v.MightyCard, v.JokerCallCard)
		if v.FriendSpec != "" {
			if v.FriendRevealed && v.RevealedFriend != "" {
				fmt.Fprintf(&b, "Friend: %s (REVEALED: %s)\n", v.FriendSpec, v.RevealedFriend)
			} else {
				fmt.Fprintf(&b, "Friend: %s (Hidden)\n", v.FriendSpec)
			}
		}
		if v.Phase == engine.PhasePlaying {
			fmt.Fprintf(&b, "Public points: Ruling %d/%d | Opposition %d/20\n",
				v.RulingPublicPts, v.Contract, v.OppPublicPts)
		}
	} else if v.HighestBid != nil {
		fmt.Fprintf(&b, "Highest bid: %s with %d %s\n", v.HighestBid.Player, v.HighestBid.Amount, v.HighestBid.Suit)
	}

	if len(v.Events) > 0 {
		b.WriteString("Recent events:\n")
		for _, ev := range v.Events {
			fmt.Fprintf(&b, "  - %s\n", ev)
		}
	}
	if len(v.CurrentTrick) > 0 {
		parts := make([]string, len(v.CurrentTrick))
		for i, pl := range v.CurrentTrick {
			parts[i] = fmt.Sprintf("%s: %s", pl.Player, pl.Card)
		}
		fmt.Fprintf(&b, "On table: %s\n", strings.Join(parts, " | "))
	}

	if v.Phase == engine.PhaseRoundEnd && v.RoundResult != nil {
		r := v.RoundResult
		winner := "Opposition"
		if r.RulingWon {
			winner = "Ruling Party"
		}
		fmt.Fprintf(&b, "Round complete! %s wins (Ruling %d/%d vs Opp %d, x%d). Buried kitty: %s. Call next_round to continue.",
			winner, r.RulingPoints, r.Contract, r.OppositionPoints, r.Multiplier, strings.Join(r.DiscardedKitty, " "))
	} else {
		fmt.Fprintf(&b, "Your hand (%d): %s\n", len(v.YourHand), strings.Join(v.YourHand, " "))
		switch v.Phase {
		case engine.PhaseBidding:
			if v.YourTurn {
				extra := ""
				if v.DealMissEligible {
					extra = " (Deal Miss eligible!)"
				}
				fmt.Fprintf(&b, "Your turn to bid or pass%s.", extra)
			}
		case engine.PhaseKitty:
			if v.YourTurn {
				b.WriteString("You won the auction! Call discard_kitty with 3 cards to bury (and optional new_giruda).")
			}
		case engine.PhaseFriend:
			if v.YourTurn {
				b.WriteString("Call call_friend to pick a secret partner (card, first_trick, or no_friend).")
			}
		case engine.PhasePlaying:
			if v.YourTurn {
				fmt.Fprintf(&b, "Legal plays: %s", strings.Join(v.LegalMoves, " "))
			}
		}
	}
	return b.String()
}

// advanceBots runs AI bot turns across bidding, kitty, friend, and playing until Seat 0 must act or round ends.
func (s *Server) advanceBots(sess *Session, events *[]string) error {
	redeals := 0
	for sess.State.Phase != engine.PhaseRoundEnd && sess.State.CurrentPlayer != 0 {
		p := sess.State.CurrentPlayer
		dec := engine.ComputeDecisionWithLevel(sess.State, p, sess.Difficulty, sess.AILevel, s.rng)

		switch sess.State.Phase {
		case engine.PhaseBidding:
			act := dec.Bid.Action
			if sess.Tutorial && sess.State.HighestBid != nil && sess.State.HighestBid.Player == 0 {
				act = engine.BidAction{Type: "pass"}
			}
			next, reason, err := engine.ApplyBid(sess.State, p, act)
			if err != nil {
				return err
			}
			if reason != "" {
				*events = append(*events, fmt.Sprintf("Redeal triggered (%s)", reason))
				redeals++
				if redeals > 12 {
					return errors.New("too many consecutive redeals")
				}
				sess.State = engine.NewRoundWithRules(sess.State.Dealer, sess.State.RoundNumber, sess.State.CumulativeScores, s.rng, nil, sess.Rules)
				continue
			}
			if act.Type == "bid" {
				*events = append(*events, fmt.Sprintf("%s bid %d %s", seatName(p), act.Amount, suitName(act.Suit)))
			} else {
				*events = append(*events, fmt.Sprintf("%s passed", seatName(p)))
			}
			sess.State = next

		case engine.PhaseKitty:
			kd := dec.Kitty
			next, err := engine.ApplyKittyDiscard(sess.State, kd.Discards, kd.NewGiruda)
			if err != nil {
				return err
			}
			msg := fmt.Sprintf("%s exchanged the kitty (contract %d %s)", seatName(p), next.Contract, suitName(next.Giruda))
			*events = append(*events, msg)
			sess.State = next

		case engine.PhaseFriend:
			fd := dec.Friend
			next, err := engine.ApplyFriendSelection(sess.State, fd.Spec)
			if err != nil {
				return err
			}
			*events = append(*events, fmt.Sprintf("%s called Friend: %s", seatName(p), formatFriendSpec(&fd.Spec)))
			sess.State = next

		case engine.PhasePlaying:
			mv := dec.Play.Move
			next, err := engine.ApplyPlay(sess.State, p, mv)
			if err != nil {
				return err
			}
			line := fmt.Sprintf("%s played %s", seatName(p), mv.Card.String())
			if mv.Card == engine.JokerCard && mv.JokerSuit >= 0 {
				line += fmt.Sprintf(" (calling %s)", suitName(mv.JokerSuit))
			}
			if mv.JokerCall {
				line += " (JOKER CALL!)"
			}
			if next.LastEvent != nil && next.LastEvent.FriendJustRevealed {
				line += fmt.Sprintf(" [FRIEND REVEALED: %s!]", seatName(next.FriendPlayer))
			}
			if next.LastEvent != nil && next.LastEvent.TrickCompleted {
				line += fmt.Sprintf(" -> %s won trick (+%d pts)", seatName(next.LastEvent.TrickWinner), next.LastEvent.TrickPoints)
			}
			*events = append(*events, line)
			sess.State = next
		}
	}
	return nil
}

// ==================== CORE GAME ACTIONS ====================

type NewGameArgs struct {
	GameID             string `json:"game_id,omitempty"`
	Difficulty         string `json:"difficulty,omitempty"`
	AILevel            *int   `json:"ai_level,omitempty"`
	MinSuitedBid       int    `json:"min_suited_bid,omitempty"`
	NoFirstTrickMighty bool   `json:"no_first_trick_mighty,omitempty"`
	Tutorial           bool   `json:"tutorial,omitempty"`
	Seed               uint64 `json:"seed,omitempty"`
}

func (s *Server) NewGame(args NewGameArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	id := strings.TrimSpace(args.GameID)
	if id == "" {
		id = defaultGameID
	}
	diff := parseDifficulty(args.Difficulty)
	lvl := -1
	if args.AILevel != nil {
		lvl = *args.AILevel
	}
	rules := engine.RuleOptions{
		MinSuitedBid:       args.MinSuitedBid,
		NoFirstTrickMighty: args.NoFirstTrickMighty,
	}
	rng := s.rng
	if args.Seed != 0 {
		rng = rand.New(rand.NewPCG(args.Seed, args.Seed^0x9e3779b97f4a7c15))
	}

	var st *engine.State
	if args.Tutorial {
		st = engine.NewTutorialRound()
	} else {
		st = engine.NewRoundWithRules(0, 1, [5]int{}, rng, nil, rules)
	}

	sess := &Session{
		ID:         id,
		State:      st,
		Difficulty: diff,
		AILevel:    lvl,
		Rules:      rules,
		Tutorial:   args.Tutorial,
	}
	var events []string
	if err := s.advanceBots(sess, &events); err != nil {
		return nil, err
	}
	s.saveSession(sess)
	return s.buildPublicView(sess, events)
}

type SessionRefArgs struct {
	GameID    string `json:"game_id,omitempty"`
	GameToken string `json:"game_token,omitempty"`
}

func (s *Server) GetState(args SessionRefArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	return s.buildPublicView(sess, nil)
}

type BidArgs struct {
	GameID    string `json:"game_id,omitempty"`
	GameToken string `json:"game_token,omitempty"`
	Action    string `json:"action"` // "bid", "pass", "deal_miss"
	Amount    int    `json:"amount,omitempty"`
	Suit      string `json:"suit,omitempty"`
}

func (s *Server) Bid(args BidArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	if sess.State.Phase != engine.PhaseBidding || sess.State.CurrentPlayer != 0 {
		return nil, errors.New("not your turn to bid")
	}

	actType := strings.ToLower(strings.TrimSpace(args.Action))
	var bidAct engine.BidAction
	switch actType {
	case "pass":
		bidAct = engine.BidAction{Type: "pass"}
	case "deal_miss":
		bidAct = engine.BidAction{Type: "deal_miss"}
	case "bid":
		su, err := ParseSuit(args.Suit, true)
		if err != nil {
			return nil, err
		}
		bidAct = engine.BidAction{Type: "bid", Amount: args.Amount, Suit: su}
	default:
		return nil, fmt.Errorf("invalid bid action %q (use 'bid', 'pass', or 'deal_miss')", args.Action)
	}

	next, reason, err := engine.ApplyBid(sess.State, 0, bidAct)
	if err != nil {
		return nil, err
	}
	var events []string
	if reason != "" {
		events = append(events, fmt.Sprintf("Redeal triggered (%s)", reason))
		sess.State = engine.NewRoundWithRules(sess.State.Dealer, sess.State.RoundNumber, sess.State.CumulativeScores, s.rng, nil, sess.Rules)
	} else {
		if bidAct.Type == "bid" {
			events = append(events, fmt.Sprintf("You bid %d %s", bidAct.Amount, suitName(bidAct.Suit)))
		} else {
			events = append(events, "You passed")
		}
		sess.State = next
	}

	if err := s.advanceBots(sess, &events); err != nil {
		return nil, err
	}
	s.saveSession(sess)
	return s.buildPublicView(sess, events)
}

type DiscardKittyArgs struct {
	GameID    string   `json:"game_id,omitempty"`
	GameToken string   `json:"game_token,omitempty"`
	Discards  []string `json:"discards"`
	NewGiruda string   `json:"new_giruda,omitempty"`
}

func (s *Server) DiscardKitty(args DiscardKittyArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	if sess.State.Phase != engine.PhaseKitty || sess.State.Declarer != 0 {
		return nil, errors.New("not in kitty discard phase for You")
	}
	if len(args.Discards) != 3 {
		return nil, errors.New("discards must contain exactly 3 cards")
	}
	cards := make([]engine.Card, 3)
	for i, cs := range args.Discards {
		c, err := ParseCard(cs)
		if err != nil {
			return nil, err
		}
		cards[i] = c
	}
	giruda := sess.State.Giruda
	if strings.TrimSpace(args.NewGiruda) != "" {
		su, err := ParseSuit(args.NewGiruda, true)
		if err != nil {
			return nil, err
		}
		giruda = su
	}
	next, err := engine.ApplyKittyDiscard(sess.State, cards, giruda)
	if err != nil {
		return nil, err
	}
	sess.State = next
	events := []string{fmt.Sprintf("You buried 3 kitty cards (contract %d %s)", next.Contract, suitName(next.Giruda))}
	s.saveSession(sess)
	return s.buildPublicView(sess, events)
}

type CallFriendArgs struct {
	GameID    string `json:"game_id,omitempty"`
	GameToken string `json:"game_token,omitempty"`
	Type      string `json:"type"` // "card", "first_trick", "no_friend"
	Card      string `json:"card,omitempty"`
}

func (s *Server) CallFriend(args CallFriendArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	if sess.State.Phase != engine.PhaseFriend || sess.State.Declarer != 0 {
		return nil, errors.New("not in friend selection phase for You")
	}
	var spec engine.FriendSpec
	switch strings.ToLower(strings.TrimSpace(args.Type)) {
	case "no_friend":
		spec = engine.FriendSpec{Type: engine.FriendTypeNoFriend, Card: engine.NoCard}
	case "first_trick":
		spec = engine.FriendSpec{Type: engine.FriendTypeFirstTrick, Card: engine.NoCard}
	case "card":
		c, err := ParseCard(args.Card)
		if err != nil {
			return nil, err
		}
		spec = engine.FriendSpec{Type: engine.FriendTypeCard, Card: c}
	default:
		return nil, fmt.Errorf("invalid friend type %q (use 'card', 'first_trick', or 'no_friend')", args.Type)
	}

	next, err := engine.ApplyFriendSelection(sess.State, spec)
	if err != nil {
		return nil, err
	}
	sess.State = next
	events := []string{fmt.Sprintf("You called Friend: %s", formatFriendSpec(&spec))}
	if err := s.advanceBots(sess, &events); err != nil {
		return nil, err
	}
	s.saveSession(sess)
	return s.buildPublicView(sess, events)
}

type PlayCardArgs struct {
	GameID    string `json:"game_id,omitempty"`
	GameToken string `json:"game_token,omitempty"`
	Card      string `json:"card"`
	JokerSuit string `json:"joker_suit,omitempty"`
	JokerCall bool   `json:"joker_call,omitempty"`
}

func (s *Server) PlayCard(args PlayCardArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	if sess.State.Phase != engine.PhasePlaying || sess.State.CurrentPlayer != 0 {
		return nil, errors.New("not your turn to play a card")
	}
	card, err := ParseCard(args.Card)
	if err != nil {
		return nil, err
	}
	jSuit := engine.Suit(-1)
	if strings.TrimSpace(args.JokerSuit) != "" {
		su, err := ParseSuit(args.JokerSuit, false)
		if err != nil {
			return nil, err
		}
		jSuit = su
	} else if card == engine.JokerCard && len(sess.State.CurrentTrick) == 0 {
		// Default Joker lead suit to Giruda (or Spades if NT) if caller omitted joker_suit
		if sess.State.Giruda >= 0 && sess.State.Giruda <= 3 {
			jSuit = sess.State.Giruda
		} else {
			jSuit = engine.SuitSpades
		}
	}

	mv := engine.PlayMove{
		Card:      card,
		JokerSuit: jSuit,
		JokerCall: args.JokerCall,
	}
	next, err := engine.ApplyPlay(sess.State, 0, mv)
	if err != nil {
		return nil, err
	}
	sess.State = next
	line := fmt.Sprintf("You played %s", card.String())
	if card == engine.JokerCard && jSuit >= 0 {
		line += fmt.Sprintf(" (calling %s)", suitName(jSuit))
	}
	if mv.JokerCall {
		line += " (JOKER CALL!)"
	}
	if next.LastEvent != nil && next.LastEvent.FriendJustRevealed {
		line += fmt.Sprintf(" [FRIEND REVEALED: %s!]", seatName(next.FriendPlayer))
	}
	if next.LastEvent != nil && next.LastEvent.TrickCompleted {
		line += fmt.Sprintf(" -> %s won trick (+%d pts)", seatName(next.LastEvent.TrickWinner), next.LastEvent.TrickPoints)
	}
	events := []string{line}

	if err := s.advanceBots(sess, &events); err != nil {
		return nil, err
	}
	s.saveSession(sess)
	return s.buildPublicView(sess, events)
}

func (s *Server) NextRound(args SessionRefArgs) (*PublicView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	prev := sess.State
	nextDealer := (prev.Dealer + 1) % engine.NumPlayers
	sess.Tutorial = false
	sess.State = engine.NewRoundWithRules(nextDealer, prev.RoundNumber+1, prev.CumulativeScores, s.rng, nil, sess.Rules)
	var events []string
	if err := s.advanceBots(sess, &events); err != nil {
		return nil, err
	}
	s.saveSession(sess)
	return s.buildPublicView(sess, events)
}

type CoachAdvice struct {
	Phase      engine.Phase   `json:"phase"`
	Summary    string         `json:"summary"`
	WinRatePct int            `json:"win_rate_pct,omitempty"`
	ReasonKey  string         `json:"reason_key,omitempty"`
	Details    map[string]any `json:"details,omitempty"`
}

func (s *Server) AskCoach(args SessionRefArgs) (*CoachAdvice, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sess, err := s.resolveSession(args.GameID, args.GameToken)
	if err != nil {
		return nil, err
	}
	st := sess.State
	if st.Phase == engine.PhaseRoundEnd || st.CurrentPlayer != 0 {
		return nil, errors.New("coach advice is available only on your turn")
	}

	dec := engine.ComputeDecisionWithLevel(st, 0, engine.DifficultyMaster, 85, s.rng)
	adv := &CoachAdvice{Phase: dec.Phase, Details: map[string]any{}}
	switch dec.Phase {
	case engine.PhaseBidding:
		if dec.Bid != nil {
			adv.ReasonKey = dec.Bid.ReasonKey
			if dec.Bid.Action.Type == "bid" {
				adv.Summary = fmt.Sprintf("Bid %d %s", dec.Bid.Action.Amount, suitName(dec.Bid.Action.Suit))
				adv.Details["action"] = "bid"
				adv.Details["amount"] = dec.Bid.Action.Amount
				adv.Details["suit"] = dec.Bid.Action.Suit.Symbol()
			} else {
				adv.Summary = "Pass"
				adv.Details["action"] = dec.Bid.Action.Type
			}
		}
	case engine.PhaseKitty:
		if dec.Kitty != nil {
			adv.ReasonKey = dec.Kitty.ReasonKey
			disc := make([]string, len(dec.Kitty.Discards))
			for i, c := range dec.Kitty.Discards {
				disc[i] = c.String()
			}
			adv.Summary = fmt.Sprintf("Discard %s, Giruda %s", strings.Join(disc, " "), suitName(dec.Kitty.NewGiruda))
			adv.Details["discards"] = disc
			adv.Details["new_giruda"] = dec.Kitty.NewGiruda.Symbol()
		}
	case engine.PhaseFriend:
		if dec.Friend != nil {
			adv.ReasonKey = dec.Friend.ReasonKey
			adv.Summary = fmt.Sprintf("Call Friend: %s", formatFriendSpec(&dec.Friend.Spec))
			adv.Details["type"] = string(dec.Friend.Spec.Type)
			if dec.Friend.Spec.Type == engine.FriendTypeCard {
				adv.Details["card"] = dec.Friend.Spec.Card.String()
			}
		}
	case engine.PhasePlaying:
		if dec.Play != nil {
			adv.ReasonKey = dec.Play.ReasonKey
			adv.WinRatePct = dec.Play.WinRatePct
			adv.Summary = fmt.Sprintf("Play %s (est. win chance %d%%)", dec.Play.Move.Card.String(), dec.Play.WinRatePct)
			adv.Details["card"] = dec.Play.Move.Card.String()
			if dec.Play.Move.JokerSuit >= 0 {
				adv.Details["joker_suit"] = dec.Play.Move.JokerSuit.Symbol()
			}
			if dec.Play.Move.JokerCall {
				adv.Details["joker_call"] = true
			}
		}
	}
	return adv, nil
}

func parseDifficulty(raw string) engine.Difficulty {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "casual":
		return engine.DifficultyCasual
	case "master":
		return engine.DifficultyMaster
	case "adaptive":
		return engine.DifficultyAdaptive
	default:
		return engine.DifficultyClub
	}
}

// ==================== MCP JSON-RPC 2.0 PROTOCOL ====================

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

// HandleRPC processes one MCP JSON-RPC 2.0 message. Returns nil for notifications.
func (s *Server) HandleRPC(raw []byte) *rpcResponse {
	var req rpcRequest
	if err := json.Unmarshal(raw, &req); err != nil {
		return &rpcResponse{
			JSONRPC: "2.0",
			Error:   &rpcError{Code: -32700, Message: "parse error: " + err.Error()},
		}
	}
	if len(req.ID) == 0 || string(req.ID) == "null" {
		if strings.HasPrefix(req.Method, "notifications/") {
			return nil
		}
	}

	switch req.Method {
	case "initialize":
		proto := "2025-03-26"
		var initParams struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		if len(req.Params) > 0 && json.Unmarshal(req.Params, &initParams) == nil && initParams.ProtocolVersion != "" {
			proto = initParams.ProtocolVersion
		}
		return &rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"protocolVersion": proto,
				"capabilities":    map[string]any{"tools": map[string]any{"listChanged": false}},
				"serverInfo":      map[string]any{"name": "mighty-mcp", "version": serverVersion},
				"instructions":    "5-player Korean Mighty engine. Phases: bidding -> kitty -> friend -> playing -> round_end. Always show board_text and legal options clearly, and pass game_token over stateless HTTP.",
			},
		}

	case "ping":
		return &rpcResponse{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{}}

	case "tools/list":
		return &rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result:  map[string]any{"tools": mightyToolDefs()},
		}

	case "tools/call":
		var call struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &call); err != nil {
			return &rpcResponse{
				JSONRPC: "2.0",
				ID:      req.ID,
				Error:   &rpcError{Code: -32602, Message: "invalid tools/call params"},
			}
		}
		res, text, err := s.dispatchTool(call.Name, call.Arguments)
		if err != nil {
			return &rpcResponse{
				JSONRPC: "2.0",
				ID:      req.ID,
				Result: map[string]any{
					"isError": true,
					"content": []map[string]any{{"type": "text", "text": err.Error()}},
				},
			}
		}
		return &rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"content":           []map[string]any{{"type": "text", "text": text}},
				"structuredContent": res,
			},
		}

	default:
		return &rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Error:   &rpcError{Code: -32601, Message: "method not found: " + req.Method},
		}
	}
}

func (s *Server) dispatchTool(name string, rawArgs json.RawMessage) (any, string, error) {
	if len(rawArgs) == 0 {
		rawArgs = []byte("{}")
	}
	switch name {
	case "new_game":
		var a NewGameArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.NewGame(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "get_state":
		var a SessionRefArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.GetState(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "bid":
		var a BidArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.Bid(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "discard_kitty":
		var a DiscardKittyArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.DiscardKitty(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "call_friend":
		var a CallFriendArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.CallFriend(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "play_card":
		var a PlayCardArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.PlayCard(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "next_round":
		var a SessionRefArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		v, err := s.NextRound(a)
		if err != nil {
			return nil, "", err
		}
		return v, renderToolText(v.BoardText, v), nil

	case "ask_coach":
		var a SessionRefArgs
		if err := json.Unmarshal(rawArgs, &a); err != nil {
			return nil, "", err
		}
		adv, err := s.AskCoach(a)
		if err != nil {
			return nil, "", err
		}
		return adv, renderToolText(adv.Summary, adv), nil

	default:
		return nil, "", fmt.Errorf("unknown tool: %s", name)
	}
}

func renderToolText(summary string, payload any) string {
	b, _ := json.Marshal(payload)
	return summary + "\n\n" + string(b)
}

func mightyToolDefs() []map[string]any {
	return []map[string]any{
		{
			"name":        "new_game",
			"description": "Start a new 5-player Korean Mighty game and deal Round 1. Returns your 10-card hand, bidding state, and game_token.",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"difficulty":            map[string]any{"type": "string", "enum": []string{"casual", "club", "master", "adaptive"}},
					"ai_level":              map[string]any{"type": "integer", "minimum": 0, "maximum": 100},
					"min_suited_bid":        map[string]any{"type": "integer", "enum": []int{13, 14}},
					"no_first_trick_mighty": map[string]any{"type": "boolean"},
					"tutorial":              map[string]any{"type": "boolean"},
					"game_id":               map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "get_state",
			"description": "Get strictly public Mighty table state, your hand, active phase, and legal moves (never reveals bot hands or unrevealed Friend).",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "bid",
			"description": "Act during the bidding auction: 'bid' (with amount 12-20 and suit ♠/♦/♥/♣/NT), 'pass', or 'deal_miss'.",
			"inputSchema": map[string]any{
				"type":     "object",
				"required": []string{"action"},
				"properties": map[string]any{
					"action":     map[string]any{"type": "string", "enum": []string{"bid", "pass", "deal_miss"}},
					"amount":     map[string]any{"type": "integer", "minimum": 12, "maximum": 20},
					"suit":       map[string]any{"type": "string", "description": "Suit (♠, ♦, ♥, ♣, or NT)."},
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "discard_kitty",
			"description": "When you win the auction (phase='kitty'), bury exactly 3 cards and optionally switch Giruda.",
			"inputSchema": map[string]any{
				"type":     "object",
				"required": []string{"discards"},
				"properties": map[string]any{
					"discards":   map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "minItems": 3, "maxItems": 3},
					"new_giruda": map[string]any{"type": "string", "description": "Optional Giruda switch (♠, ♦, ♥, ♣, or NT)."},
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "call_friend",
			"description": "When in phase='friend', name your hidden partner: type='card' (with card like '♠A' or 'JOKER'), 'first_trick', or 'no_friend'.",
			"inputSchema": map[string]any{
				"type":     "object",
				"required": []string{"type"},
				"properties": map[string]any{
					"type":       map[string]any{"type": "string", "enum": []string{"card", "first_trick", "no_friend"}},
					"card":       map[string]any{"type": "string", "description": "Card to call when type='card' (e.g. '♠A', 'JOKER')."},
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "play_card",
			"description": "Play one legal card during phase='playing' (e.g. '♠A', '♥10', 'JOKER'). Optionally set joker_suit when leading Joker or joker_call=true when leading the Joker Call card.",
			"inputSchema": map[string]any{
				"type":     "object",
				"required": []string{"card"},
				"properties": map[string]any{
					"card":       map[string]any{"type": "string"},
					"joker_suit": map[string]any{"type": "string", "description": "Suit to demand when leading the Joker (♠, ♦, ♥, ♣)."},
					"joker_call": map[string]any{"type": "boolean", "description": "Set true when leading the Joker Call card (♣3 / ♠3) on Tricks 2-9 to snipe the Joker."},
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "next_round",
			"description": "Deal the next Mighty round, rotating dealer and carrying forward cumulative scores.",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
		{
			"name":        "ask_coach",
			"description": "Ask the Go PIMC AI Coach for the best move on your active phase (bidding, kitty, friend, or playing).",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"game_id":    map[string]any{"type": "string"},
					"game_token": map[string]any{"type": "string"},
				},
			},
		},
	}
}

// ==================== HTTP TRANSPORT (STREAMABLE MCP + REST/OPENAPI) ====================

type ipLimiter struct {
	mu      sync.Mutex
	maxPerM int
	hits    map[string][]time.Time
}

func newIPLimiter(maxPerMin int) *ipLimiter {
	return &ipLimiter{maxPerM: maxPerMin, hits: make(map[string][]time.Time)}
}

func (l *ipLimiter) allow(ip string) bool {
	if l.maxPerM <= 0 {
		return true
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	cutoff := now.Add(-time.Minute)
	arr := l.hits[ip]
	kept := arr[:0]
	for _, ts := range arr {
		if ts.After(cutoff) {
			kept = append(kept, ts)
		}
	}
	if len(kept) >= l.maxPerM {
		l.hits[ip] = kept
		return false
	}
	l.hits[ip] = append(kept, now)
	return true
}

// HTTPHandler returns an http.Handler exposing /mcp, /openapi.json, /healthz, and /v1/* REST endpoints.
func (s *Server) HTTPHandler(rateLimitPerMin int) http.Handler {
	limiter := newIPLimiter(rateLimitPerMin)
	mux := http.NewServeMux()

	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "mighty-mcp", "version": serverVersion})
	})

	mux.HandleFunc("/openapi.json", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, mightyOpenAPISpec(r))
	})

	mux.HandleFunc("/mcp", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "POST required for /mcp"})
			return
		}
		body, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "failed to read body"})
			return
		}
		resp := s.HandleRPC(body)
		if resp == nil {
			w.WriteHeader(http.StatusAccepted)
			return
		}
		writeJSON(w, http.StatusOK, resp)
	})

	handleREST := func(pattern string, fn func(raw []byte) (any, error)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodPost {
				writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "POST required"})
				return
			}
			raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
			if len(raw) == 0 {
				raw = []byte("{}")
			}
			out, err := fn(raw)
			if err != nil {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
				return
			}
			writeJSON(w, http.StatusOK, out)
		})
	}

	handleREST("/v1/games", func(raw []byte) (any, error) {
		var a NewGameArgs
		_ = json.Unmarshal(raw, &a)
		return s.NewGame(a)
	})
	handleREST("/v1/games/state", func(raw []byte) (any, error) {
		var a SessionRefArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.GetState(a)
	})
	handleREST("/v1/games/bid", func(raw []byte) (any, error) {
		var a BidArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.Bid(a)
	})
	handleREST("/v1/games/kitty", func(raw []byte) (any, error) {
		var a DiscardKittyArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.DiscardKitty(a)
	})
	handleREST("/v1/games/friend", func(raw []byte) (any, error) {
		var a CallFriendArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.CallFriend(a)
	})
	handleREST("/v1/games/play", func(raw []byte) (any, error) {
		var a PlayCardArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.PlayCard(a)
	})
	handleREST("/v1/games/next-round", func(raw []byte) (any, error) {
		var a SessionRefArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.NextRound(a)
	})
	handleREST("/v1/games/coach", func(raw []byte) (any, error) {
		var a SessionRefArgs
		if err := json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		return s.AskCoach(a)
	})

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, Mcp-Session-Id")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.URL.Path != "/healthz" {
			ip := clientIP(r)
			if !limiter.allow(ip) {
				writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "rate limit exceeded"})
				return
			}
		}
		mux.ServeHTTP(w, r)
	})
}

func clientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		return strings.TrimSpace(strings.Split(xff, ",")[0])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func mightyOpenAPISpec(r *http.Request) map[string]any {
	scheme := "https"
	if r.TLS == nil && (strings.HasPrefix(r.Host, "localhost") || strings.HasPrefix(r.Host, "127.0.0.1")) {
		scheme = "http"
	}
	serverURL := fmt.Sprintf("%s://%s", scheme, r.Host)
	return map[string]any{
		"openapi": "3.1.0",
		"info": map[string]any{
			"title":       "Mighty AI Agent API",
			"version":     serverVersion,
			"description": "Play 5-player Korean Mighty against Go PIMC AI bots with stateless encrypted game tokens.",
		},
		"servers": []map[string]string{{"url": serverURL}},
		"paths": map[string]any{
			"/v1/games":            openAPIPost("newGame", "Start a new Mighty round."),
			"/v1/games/state":      openAPIPost("getState", "Get public table state and your hand."),
			"/v1/games/bid":        openAPIPost("bid", "Place a bid, pass, or declare deal_miss."),
			"/v1/games/kitty":      openAPIPost("discardKitty", "Discard 3 kitty cards and optionally switch Giruda."),
			"/v1/games/friend":     openAPIPost("callFriend", "Select a secret Friend (card, first_trick, or no_friend)."),
			"/v1/games/play":       openAPIPost("playCard", "Play a legal card and advance bot turns."),
			"/v1/games/next-round": openAPIPost("nextRound", "Deal the next round carrying forward cumulative scores."),
			"/v1/games/coach":      openAPIPost("askCoach", "Get a Go PIMC AI Coach move recommendation."),
		},
	}
}

func openAPIPost(opID, summary string) map[string]any {
	return map[string]any{
		"post": map[string]any{
			"operationId": opID,
			"summary":     summary,
			"requestBody": map[string]any{
				"required": false,
				"content": map[string]any{
					"application/json": map[string]any{
						"schema": map[string]any{"type": "object"},
					},
				},
			},
			"responses": map[string]any{
				"200": map[string]any{"description": "OK"},
			},
		},
	}
}
