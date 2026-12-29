# Mighty (마이티)

[![CI](https://github.com/wjkoh/mighty/actions/workflows/ci.yml/badge.svg)](https://github.com/wjkoh/mighty/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffbe0b.svg)](LICENSE)

An open-source web edition of South Korea's classic 5-player trick-taking card game, **Mighty** (마이티), powered by a zero-dependency Go rules and PIMC AI engine compiled to WebAssembly.

**[Play Online at mighty.wjkoh.com](https://mighty.wjkoh.com/)** · **[한국어 버전](https://mighty.wjkoh.com/?lang=ko)**

<p align="center">
  <img src="docs/screenshots/desktop-play.png" alt="Mighty desktop gameplay showing 5-player table, Giruda contract, secret Friend status, pixel-art cards, and scoreboard" width="76%" />
  <img src="docs/screenshots/mobile-play.png" alt="Mighty mobile gameplay layout" width="21%" />
</p>

## If You Know Other Card Games

Born on 1970s Korean university campuses from **Japanese Napoleon**, Mighty blends familiar ideas from classic trick-takers:

- **Bridge, Spades, or Whist:** Core follow-suit trick-taking, trump suit (Giruda) and No-Trump bidding, and drawing enemy trumps.
- **Call-Ace Euchre, Sheepshead, or Skat:** 5-player 2 vs. 3 play where the auction winner buries 3 kitty cards and calls a hidden partner by naming a card.
- **500 or Euchre:** Super-trump cards ranked above the trump Ace (Mighty and Joker), balanced by the Joker Call counter.
- **Hearts or Pinochle:** Point-trick scoring instead of counting tricks: only the twenty 10–A cards score 1 point each.

## Highlights

- **Zero-Dependency Go + WebAssembly AI:** Rules, card-counting belief tracking, exhaustive 286-subset Kitty discard optimization, and determinized Perfect-Information Monte Carlo search run inside a dedicated Web Worker in compiled Go WASM. Bots never inspect hidden hands or the unrevealed secret Friend.
- **Tap-to-Reveal AI Coach & 6-Tier Adaptive Ladder:** Tap **Hint** on any phase (Bidding, Kitty, Friend, or Playing) for a deterministic PIMC recommendation with win probability and explanation, or let bots adapt from Bronze through Master across rounds.
- **Bilingual EN/KO & Printable Offline Kit:** Switch between English and Korean (`한국어`) mid-hand across every prompt, legality tooltip, coach hint, bot banter line, and single-page Visual Guide (including a live Giruda power simulator). Includes 2-page printable US Letter offline rules and scorecard PDFs in both languages.
- **Hi-Bit Pixel Art & Parlor BGM:** Bayer-dithered WebGL2 liquid plasma vortex, integer-grid pixel-art SVG playing cards with Liquid Gold Foil on Mighty and Polychrome Holo on Joker, 16-bit tablemate portraits, self-hosted `Galmuri11` pixel typography, and 6 synthesized public-domain lounge pieces.

## Canonical 5-Player Korean Mighty Rules

- **53-Card Deck & 20 Point Cards:** 10, J, Q, K, and A across all four suits count as 1 point each; 2 through 9 and the Joker count as 0 points.
- **Deal Miss:** Eligible with no Joker and at most 1 non-A♠ point card on the initial 10-card deal before acting.
- **Strict Bidding Order:** Minimum 13 suited and 12 No-Giruda (`12 NT < 13 suited < 13 NT < ... < 20 NT`), with an optional 14-minimum club rule in Settings.
- **Kitty & Giruda Switch:** Declarer absorbs 3 Kitty cards and buries 3 face-down; buried point cards count toward Declarer's score. Switching Giruda raises the contract by 2 for another suit or 1 for No-Giruda.
- **Special Cards:** Mighty shifts from A♠ to A♦ when Spades is Giruda; Joker Call shifts from 3♣ to 3♠ when Clubs is Giruda. Declarer cannot lead Giruda on Trick 1, and the Joker carries 0 power on Trick 1, Trick 10, or when sniped by an active Joker Call.
- **Zero-Sum Scoring:** Stacking 2× multipliers for Run (20 points), Back-Run (9 or fewer Ruling points), No-Giruda, and open No-Friend.

## Quick Start

With [Nix](https://nixos.org/) and [direnv](https://direnv.net/), or Go 1.24+, Node.js 20+, and [Task](https://taskfile.dev/):

```bash
# Run go vet and race-enabled Go unit tests across engine, MCP, and simulator
task test

# Run static HTML/JS/CSS validation, EN/KO audit, and headless Chrome desktop + mobile E2E tests
task test:e2e

# Run 400 multi-core AI self-play hands (or benchmark Master vs. Casual)
task sim GAMES=400
go run ./cmd/mighty-sim -games 200 -benchmark

# Compile web/mighty.wasm + wasm_exec.js and start local server on http://localhost:8090
task dev
```

## Play With AI Agents (Claude, ChatGPT, Antigravity)

`mighty-mcp` exposes the pure Go rules and PIMC AI engine as an MCP server so you can play Mighty directly inside Claude Desktop, Claude Code, Antigravity (`agy`), Cursor, Codex, or self-hosted ChatGPT and Claude web integrations. The Go engine holds all hidden hands, kitty cards, and the unrevealed secret Friend so LLMs never peek or make illegal plays.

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

Run the same binary in HTTP mode for stateless AES-256-GCM `game_token` play with zero database:

```bash
MIGHTY_TOKEN_KEY="replace-with-strong-secret" mighty-mcp --http :8081 --public-url https://mighty-mcp.example.com
```

Add `--trust-proxy` only when running behind a trusted reverse proxy that sets `X-Forwarded-For`.

Endpoints exposed: `POST /mcp` (Streamable HTTP MCP), `GET /openapi.json` (OpenAPI 3.1 schema for ChatGPT Actions), `POST /v1/games*`, and `GET /healthz`.

## Project Layout

| Path | Description |
| :--- | :--- |
| `engine/` | Zero-dependency Go rules, belief tracking, PIMC AI, coach, and scripted tutorial |
| `cmd/mighty-wasm/` | WebAssembly RPC bridge compiled to `web/mighty.wasm` |
| `cmd/mighty-mcp/` | Dual-mode `stdio` + Streamable HTTP MCP and OpenAPI 3.1 server |
| `cmd/mighty-sim/` | Multi-core self-play benchmark and bidding calibration CLI |
| `web/` | Static frontend (WebGL2 felt shader, pixel SVG cards, Web Audio SFX/BGM, bilingual UI, offline PDFs) |
| `e2e/` | Static HTML/JS/CSS validator, EN/KO parity + zero-leak audit, and headless Chrome desktop + mobile E2E suites |

## License

MIT. See [LICENSE](LICENSE).
