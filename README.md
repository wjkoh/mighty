# Mighty (마이티)

[![CI](https://github.com/wjkoh/mighty/actions/workflows/ci.yml/badge.svg)](https://github.com/wjkoh/mighty/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/wjkoh/mighty?color=ffbe0b)](https://github.com/wjkoh/mighty/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-2ec4b6.svg)](LICENSE)

South Korea's classic 5-player hidden-partner trick-taking card game in the browser, powered by a zero-dependency Go rules and AI engine compiled to WebAssembly.

**[Play at mighty.wjkoh.com](https://mighty.wjkoh.com/)** · **[한국어](https://mighty.wjkoh.com/?lang=ko)**

<p align="center">
  <img src="docs/screenshots/desktop-play.png" alt="Mighty desktop view showing Trick 3 of 10 with a 14 Hearts Giruda contract, hidden Ace of Spades Friend, pixel-art Joker, trump point cards, 3 of Clubs Joker Call, and cumulative 5-player scoreboard" width="100%" />
  <br />
  <sub><b>Desktop:</b> Trick 3 of 10 with a 14 ♥ Giruda contract, hidden ♠A Friend, pixel-art Joker, J-CALL badge, live Ruling vs. Opp meter, and on-demand Hint.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/mobile-play.png" alt="Mighty mobile view showing Trick 3 of 10 with compact contract bar, 4 bot seats, played trump cards, Declarer score chip, pixel-art Joker, and touch hand" width="320" />
  <br />
  <sub><b>Mobile:</b> Compact 5-seat touch table with contract bar, Declarer score chip, pixel-art Joker, and two-row hand.</sub>
</p>

## If You Know Other Card Games

Born on 1970s Korean university campuses from **Japanese Napoleon**, Mighty combines four classic trick-taking mechanics:

- **Bridge, Spades, or Whist:** Follow-suit trick-taking, trump and No-Trump bidding, and drawing enemy trumps.
- **Call-Ace Euchre, Sheepshead, or Skat:** 5-player 2 vs. 3 play where the auction winner buries 3 kitty cards and calls a hidden partner by card.
- **500 or Euchre:** Two super-trumps ranked above the trump Ace, Mighty and Joker, balanced by the Joker Call counter.
- **Hearts or Pinochle:** Point-trick scoring where only the 20 cards from 10 through A score 1 point each.

## Highlights

- **Go + WebAssembly AI:** Rules, belief tracking, exhaustive 286-subset Kitty discard optimization, and determinized PIMC search run in a Web Worker. Bots never inspect hidden hands or the unrevealed secret Friend.
- **On-Demand AI Coach & Adaptive Ladder:** Tap **Hint** during Bidding, Kitty, Friend, or Playing for a deterministic recommendation, with PIMC win probability during trick play. Bots adapt across 6 tiers from Bronze to Master after each round.
- **Bilingual EN/KO & Printable Kit:** Switch between English and Korean mid-hand across prompts, hints, bot banter, and the single-page Visual Guide with a live Giruda power lab. Download or print 2-page US Letter rules and 5-player scorecard PDFs in both languages.
- **Pixel Art & Lounge Audio:** Bayer-dithered WebGL2 liquid plasma table, SVG cards with gold foil on Mighty and pixel art on Joker, 16-bit tablemate portraits, self-hosted Galmuri11 typography, and 6 synthesized public-domain lounge pieces.

## Rules at a Glance

- **53-Card Deck & 20 Points:** 10, J, Q, K, and A score 1 point each; 2 through 9 and the Joker score 0.
- **Deal Miss:** Redeal before acting if your initial 10 cards hold no Joker and at most 1 non-A♠ point card.
- **Bidding & Kitty:** Opening bids start at 13 suited or 12 No-Giruda, with an optional 14-min club rule in Settings. The Declarer draws 3 Kitty cards, buries 3 face-down whose points still count, and calls a hidden Friend. Switching Giruda adds +2 for another suit or +1 for No-Giruda.
- **Special Cards:** Mighty shifts from A♠ to A♦ when Spades is Giruda; Joker Call shifts from 3♣ to 3♠ when Clubs is Giruda. Declarer cannot lead Giruda on Trick 1, and the Joker has 0 power on Trick 1, Trick 10, or under Joker Call.
- **Zero-Sum Payouts:** Multipliers stack 2× each for a 20-point Run, a Back-Run holding Ruling to 9 points or fewer, No-Giruda, and open No-Friend.

## Quick Start

Requires [Nix](https://nixos.org/) and [direnv](https://direnv.net/), or Go 1.24+, Node.js 20+, Python 3, and [Task](https://taskfile.dev/). Browser E2E tests also require Chrome or Chromium.

```bash
# Run go vet and race-enabled Go tests across engine, MCP, and simulator
task test

# Run static HTML/JS/CSS validation, EN/KO audit, and desktop + mobile Chrome E2E
task test:e2e

# Run 400 simulated hands or benchmark Master vs. Casual
task sim GAMES=400
go run ./cmd/mighty-sim -games 200 -benchmark

# Build web/mighty.wasm and serve locally at http://localhost:8090
task dev
```

## Play With AI Agents

`mighty-mcp` exposes the Go rules and PIMC engine over MCP and OpenAPI 3.1 so you can play Mighty inside Claude Desktop, Claude Code, Antigravity, Cursor, Codex, or ChatGPT Actions. The Go engine holds hidden hands, Kitty cards, and the unrevealed secret Friend.

### Local `stdio` MCP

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

An agent skill lives at [`skills/mighty/SKILL.md`](skills/mighty/SKILL.md).

### Self-Hosted HTTP MCP & OpenAPI

Run the same binary in HTTP mode for stateless AES-256-GCM `game_token` play with no database:

```bash
MIGHTY_TOKEN_KEY="replace-with-strong-secret" mighty-mcp --http :8081 --public-url https://mighty-mcp.example.com
```

Add `--trust-proxy` only behind a trusted reverse proxy that sets `X-Forwarded-For`. The server exposes `POST /mcp`, `GET /openapi.json`, `POST /v1/games*`, and `GET /healthz`.

## Project Layout

| Path | Role |
| :--- | :--- |
| `engine/` | Pure Go rules, belief tracker, PIMC AI, coach, and scripted tutorial |
| `cmd/mighty-wasm/` | WebAssembly RPC bridge compiled to `web/mighty.wasm` |
| `cmd/mighty-mcp/` | Dual-mode `stdio` and Streamable HTTP MCP + OpenAPI 3.1 server |
| `cmd/mighty-sim/` | Multi-core self-play benchmark and bidding calibration CLI |
| `web/` | Static frontend, WebGL2 shader, Web Audio SFX/BGM, SVG cards, and offline PDFs |
| `skills/mighty/` | Agent skill instructions for playing through `mighty-mcp` |
| `e2e/` | Static HTML/JS/CSS validator, EN/KO audit, and desktop + mobile Chrome E2E suites |

## License

MIT. See [LICENSE](LICENSE).
