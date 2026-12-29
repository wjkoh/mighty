# Mighty (마이티)

Created: Saturday, December 26, 2026, 11:02 PM PST

An open-source web edition of South Korea's classic 5-player trick-taking card game, **Mighty** (마이티), powered by a zero-dependency Go rules and PIMC AI engine compiled to WebAssembly.

Play online at **[mighty.wjkoh.com](https://mighty.wjkoh.com/)**.

## If You Know Other Card Games

Born on 1970s Korean university campuses from **Japanese Napoleon**, Mighty blends familiar ideas from classic trick-takers:

- **Bridge, Spades, or Whist:** Core follow-suit trick-taking, trump suit (Giruda) and No-Trump bidding, and drawing enemy trumps.
- **Call-Ace Euchre, Sheepshead, or Skat:** 5-player 2 vs. 3 play where the auction winner buries 3 kitty cards and calls a hidden partner by naming a card.
- **500 or Euchre:** Super-trump cards ranked above the trump Ace (Mighty and Joker), balanced by the Joker Call counter.
- **Hearts or Pinochle:** Point-trick scoring instead of counting tricks: only the twenty 10–A cards score 1 point each.

## Highlights

- **Pure Go + WebAssembly AI Engine:** All rules, card-counting belief tracking, exhaustive 286-subset Kitty discard optimization, and determinized Perfect-Information Monte Carlo search run inside a dedicated Web Worker in compiled Go WASM. Bots observe strictly legal public trick history plus their own hand, never peeking at hidden cards.
- **English Default and Instant Korean Toggle:** Switch seamlessly between English and Korean (`한국어`) mid-hand across every prompt, legality tooltip, AI Coach explanation, and guide chapter.
- **Built to Teach Newcomers:** Includes a curated 3-minute hands-on guided tutorial, an on-demand AI Coach explaining recommended moves, an optional card memory tracker, and a 5-tab visual rulebook featuring a live interactive Giruda card-power simulator.
- **Hi-Bit Pixel / Dot-Art Aesthetics & WebGL2 Shader:** Always-on pixel-quantized polar domain-warped liquid plasma vortex with 4×4 Bayer ordered dithering that shifts mood with live game tension, integer-grid pixel-art SVG playing cards with real-time 3D cursor tilt, pixel-dithered Liquid Gold Foil on Mighty and Polychrome Holo on Joker, self-hosted `Galmuri11` (SIL OFL) Korean and English pixel typography, 16-bit pixel sprites (15.6 KB total), 20-LED pixel scoreboard, and 16-bit chiptune-tactile Web Audio scoring chimes.

## Canonical 5-Player Korean Mighty Rules Implemented

- **53-Card Deck & 20 Point Cards:** 10, J, Q, K, and A across all four suits count as 1 point each; 2 through 9 and the Joker count as 0 points.
- **Deal Miss:** Eligible with no Joker and at most 1 non-A♠ point card on the initial 10-card deal.
- **Strict Bidding Order:** Minimum 13 suited and 12 No-Giruda (`12 NT < 13 suited < 13 NT < ... < 20 NT`).
- **Kitty & Giruda Switch:** Declarer absorbs 3 Kitty cards and buries 3 face-down; buried point cards count toward Declarer's score. Switching Giruda raises the contract by 2 for another suit or 1 for No-Giruda.
- **Special Cards:** Mighty shifts from A♠ to A♦ when Spades is Giruda; Joker Call shifts from 3♣ to 3♠ when Clubs is Giruda. Declarer cannot lead Giruda on Trick 1, and the Joker carries 0 power on Trick 1, Trick 10, or when sniped by an active Joker Call.
- **Zero-Sum Scoring:** Stacking 2× multipliers for Run (20 points), Back-Run (9 or fewer Ruling points), No-Giruda, and open No-Friend.

## Architecture

```text
engine/             Zero-dependency Go rules, belief tracker, PIMC AI, coach, and tutorial
cmd/mighty-wasm/    syscall/js WebAssembly bridge compiled for Web Worker execution
cmd/mighty-sim/     Multi-core goroutine self-play benchmark and bidding calibration CLI
web/                WebGL2 felt shader, SVG cards, procedural Web Audio, bilingual UI and guide
```

## Quick Start

With [Nix](https://nixos.org/) and [direnv](https://direnv.net/), or Go 1.24+ and [Task](https://taskfile.dev/):

```bash
# Run race-enabled Go unit tests and self-play invariants
task test

# Run real-world headless Chrome human-play E2E tests (3 full 10-trick hands)
task test:e2e

# Run 400 multi-core AI self-play hands (or benchmark Master vs. Casual)
task sim GAMES=400
go run ./cmd/mighty-sim -games 200 -benchmark

# Compile web/mighty.wasm + wasm_exec.js and start local server on http://localhost:8090
task dev
```

## Play With AI Agents (Claude, ChatGPT, Antigravity)

`mighty-mcp` exposes the pure Go rules and PIMC AI engine as an MCP server so you can play Mighty directly inside Claude Desktop, Claude Code, Antigravity (`agy`), Cursor, Codex, or self-hosted ChatGPT / Claude web integrations. The Go engine holds all hidden hands, kitty cards, and the unrevealed secret Friend so LLMs never peek or make illegal plays.

### Local `stdio` MCP (Claude Desktop, Antigravity, Cursor, Claude Code)

```bash
go install github.com/wjkoh/mighty/cmd/mighty-mcp@latest
```

Add to your MCP client config:

```json
{
  "mcpServers": {
    "mighty": {
      "command": "mighty-mcp"
    }
  }
}
```

An agent skill is also included at [`skills/mighty/SKILL.md`](skills/mighty/SKILL.md).

### Self-Hosted Streamable HTTP MCP & OpenAPI (Claude.ai / ChatGPT Actions)

Run the same binary in HTTP mode for stateless AES-GCM `game_token` play with zero database:

```bash
MIGHTY_TOKEN_KEY="replace-with-strong-secret" mighty-mcp --http :8081
```

Endpoints exposed: `POST /mcp` (Streamable HTTP MCP), `GET /openapi.json` (OpenAPI 3.1 schema for ChatGPT Actions), `POST /v1/games*`, and `GET /healthz`.

## License

MIT — see [LICENSE](LICENSE).
