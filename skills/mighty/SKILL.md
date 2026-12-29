---
name: mighty
description: Play 5-player South Korean Mighty in chat using the official Go PIMC engine via the mighty-mcp MCP server.
---

# Mighty Agent Skill

Play 5-player South Korean Mighty with the user (or autonomously against Go PIMC AI bots) using the `mighty-mcp` MCP server.

## Prerequisites

Install `mighty-mcp` and register it as an MCP server:

```bash
go install github.com/wjkoh/mighty/cmd/mighty-mcp@latest
```

```json
{
  "mcpServers": {
    "mighty": {
      "command": "mighty-mcp"
    }
  }
}
```

## How to Play a Session

1. Call `new_game` (default `difficulty: "club"`, `min_suited_bid: 13`). Pass `tutorial: true` if the user wants a guided intro round as Declarer.
2. Guide the user phase by phase, showing `board_text` clearly at every decision point:
   - **`bidding`:** Present the user's 10-card hand and current `highest_bid`. Call `bid` with `action: "bid"` (`amount` 12–20, `suit` `♠`/`♦`/`♥`/`♣`/`NT`), `"pass"`, or `"deal_miss"` (only when `deal_miss_eligible` is true).
   - **`kitty`:** When the user wins the auction, show all 13 cards and call `discard_kitty` with 3 cards to bury and optional `new_giruda`.
   - **`friend`:** Call `call_friend` with `type: "card"` (e.g. `card: "♠A"` or `"JOKER"`), `"first_trick"`, or `"no_friend"`.
   - **`playing`:** Show `legal_moves`, active Mighty/Joker Call cards, and public points. Call `play_card` with `card` (plus `joker_suit` when leading Joker or `joker_call: true` when leading the Joker Call card on Tricks 2–9).
3. Always pass the latest `game_token` if connected over stateless HTTP.
4. If the user asks for strategic advice during any phase, call `ask_coach` and explain the recommendation concisely.
5. When `phase` reaches `"round_end"`, summarize the contract result, multipliers, buried kitty, and cumulative scores, then offer to call `next_round`.

## Tool Reference

| Tool | Required Args | Optional Args | Purpose |
| :--- | :--- | :--- | :--- |
| `new_game` | none | `difficulty`, `ai_level`, `min_suited_bid`, `no_first_trick_mighty`, `tutorial`, `seed`, `game_id` | Deal Round 1 |
| `get_state` | none | `game_id`, `game_token` | Fetch strictly public table state, hand, and legal moves |
| `bid` | `action` | `amount`, `suit`, `game_id`, `game_token` | Bid, pass, or declare `deal_miss` |
| `discard_kitty` | `discards` | `new_giruda`, `game_id`, `game_token` | Bury 3 cards and optionally switch `new_giruda` |
| `call_friend` | `type` | `card`, `game_id`, `game_token` | Pick hidden partner (`card`, `first_trick`, or `no_friend`) |
| `play_card` | `card` | `joker_suit`, `joker_call`, `game_id`, `game_token` | Play one legal card and advance bot turns |
| `next_round` | none | `game_id`, `game_token` | Deal the next round after a round ends, rotating dealer and keeping cumulative scores |
| `ask_coach` | none | `game_id`, `game_token` | Ask the Go PIMC Coach for the best move on the active phase |

## Fair-Play Guardrails

- Never invent card deals, auction outcomes, or trick winners; treat `mighty-mcp` as the sole referee.
- Never speculate as fact about unrevealed bot hands or the unrevealed secret Friend; `mighty-mcp` strictly hides private cards until publicly revealed.
