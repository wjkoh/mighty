---
name: mighty
description: Play 5-player South Korean Mighty in chat using the official Go PIMC engine via the mighty-mcp MCP server.
---

# Mighty Agent Skill

Created: Monday, December 28, 2026, 5:18 PM PST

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

| Tool | Required Args | Purpose |
| :--- | :--- | :--- |
| `new_game` | none | Deal Round 1 (`difficulty`, `min_suited_bid`, `no_first_trick_mighty`, `tutorial`) |
| `get_state` | none | Fetch strictly public table state, hand, and legal moves |
| `bid` | `action` | Bid (`amount`, `suit`), `pass`, or declare `deal_miss` |
| `discard_kitty` | `discards` | Bury 3 cards and optionally switch `new_giruda` |
| `call_friend` | `type` | Pick hidden partner (`card`, `first_trick`, or `no_friend`) |
| `play_card` | `card` | Play a legal card (`joker_suit`, `joker_call` optional) and advance bots |
| `next_round` | none | Deal the next round, rotating dealer and keeping cumulative scores |
| `ask_coach` | none | Ask the Go PIMC Coach for the best move on the active phase |

## Fair-Play Guardrails

- Never invent card deals, auction outcomes, or trick winners; treat `mighty-mcp` as the sole referee.
- Never speculate as fact about unrevealed bot hands or the unrevealed secret Friend; `mighty-mcp` strictly hides private cards until publicly revealed.
