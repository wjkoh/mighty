#!/usr/bin/env node
// Mighty i18n Integrity & Coverage Audit
// Verifies 100% EN/KO key parity, placeholder parity, zero unused keys, and Go/JS reference coverage.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRINGS } from '../web/js/i18n.js';
import { pickMightyBanter, MIGHTY_POKE_LINES } from '../web/js/ui/banter.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function assert(cond, msg) {
  if (!cond) {
    console.error('❌ i18n audit failed:', msg);
    process.exit(1);
  }
}

function extractPlaceholders(str) {
  return [...str.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

const enKeys = Object.keys(STRINGS.en);
const koKeys = Object.keys(STRINGS.ko);

// 1. Key parity
const missingInKo = enKeys.filter((k) => !(k in STRINGS.ko));
const missingInEn = koKeys.filter((k) => !(k in STRINGS.en));
assert(missingInKo.length === 0, `Keys missing in KO: ${missingInKo.join(', ')}`);
assert(missingInEn.length === 0, `Keys missing in EN: ${missingInEn.join(', ')}`);

// 2. Placeholder parity
for (const k of enKeys) {
  const enP = extractPlaceholders(STRINGS.en[k]);
  const koP = extractPlaceholders(STRINGS.ko[k]);
  assert(
    JSON.stringify(enP) === JSON.stringify(koP),
    `Placeholder mismatch on key "${k}": EN=${JSON.stringify(enP)} KO=${JSON.stringify(koP)}`
  );
  assert(STRINGS.en[k].trim().length > 0, `Empty EN string for "${k}"`);
  assert(STRINGS.ko[k].trim().length > 0, `Empty KO string for "${k}"`);
}

// 3. Collect all referenced keys from JS & Go sources
const sourceFiles = [
  'web/js/app.js',
  'web/js/ui/guide.js',
  'engine/rules.go',
  'engine/ai.go',
].map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')).join('\n');

const referenced = new Set();
for (const m of sourceFiles.matchAll(/\bt\(\s*[^,]+,\s*['"]([a-zA-Z0-9_]+)['"]/g)) {
  referenced.add(m[1]);
}
for (const m of sourceFiles.matchAll(/['"]([a-zA-Z0-9_]+)['"]/g)) {
  if (m[1] in STRINGS.en) referenced.add(m[1]);
}
for (const m of sourceFiles.matchAll(/Reasons\[[^\]]+\]\s*=\s*"([a-zA-Z0-9_]+)"/g)) {
  referenced.add(`reason_${m[1]}`);
}
for (const m of sourceFiles.matchAll(/MultiplierTags\s*=\s*append\([^,]+,\s*"([a-zA-Z0-9_]+)"\)/g)) {
  referenced.add(`tag_${m[1]}`);
}
for (const k of enKeys) {
  if (
    k.startsWith('reason_') ||
    k.startsWith('tag_') ||
    k.startsWith('coach_') ||
    k.startsWith('tier') ||
    k.startsWith('tutStep') ||
    k.startsWith('bannerTrickWon')
  ) {
    if (sourceFiles.includes(k) || sourceFiles.includes(k.replace(/^(reason_|tag_)/, ''))) {
      referenced.add(k);
    }
  }
}

const missingKeys = [...referenced].filter((k) => !(k in STRINGS.en));
assert(missingKeys.length === 0, `Referenced keys missing in i18n.js: ${missingKeys.join(', ')}`);

const unusedKeys = enKeys.filter((k) => !referenced.has(k));
assert(unusedKeys.length === 0, `Unused dead keys in i18n.js: ${unusedKeys.join(', ')}`);

// 4. Bot avatar banter parity, zero-placeholder integrity, and zero secret-Friend leakage
for (const lang of ['en', 'ko']) {
  for (const seat of [1, 2, 3, 4]) {
    assert(MIGHTY_POKE_LINES[lang][seat]?.length === 3, `Missing poke lines for seat ${seat} (${lang})`);
    const scenarios = [
      { state: { phase: 'bidding', passed: [false, false, true, false, false], highestBid: { player: 1, amount: 14, suit: 0 }, cumulativeScores: [0, 0, 0, 0, 0] }, aiLevel: 50, pokeCount: 1 },
      { state: { phase: 'kitty', declarer: 0, cumulativeScores: [4, -1, -1, -1, -1] }, aiLevel: 50, pokeCount: 1 },
      { state: { phase: 'playing', declarer: 1, giruda: 0, contract: 14, trickNumber: 4, friendRevealed: false, friendPlayer: seat, friendSpec: { type: 'card', card: 12 }, currentTrick: [], cumulativeScores: [0, 6, -2, -2, -2], currentPlayer: 0 }, progress: { rulingPublic: 8, oppositionPublic: 4 }, aiLevel: 72, pokeCount: 1 },
      { state: { phase: 'playing', declarer: 0, giruda: 2, contract: 15, trickNumber: 7, friendRevealed: true, friendPlayer: 2, friendSpec: { type: 'card', card: 12 }, currentTrick: [{ player: 0, card: 52 }], trickJokerCallActive: false, cumulativeScores: [8, -2, 4, -5, -5], currentPlayer: 0 }, progress: { rulingPublic: 15, oppositionPublic: 3 }, aiLevel: 32, pokeCount: 1 },
      { state: { phase: 'playing', declarer: 2, giruda: 4, contract: 13, trickNumber: 8, friendRevealed: false, friendPlayer: -1, friendSpec: { type: 'no_friend' }, currentTrick: [], cumulativeScores: [0, 0, 0, 0, 0], currentPlayer: 0 }, progress: { rulingPublic: 6, oppositionPublic: 10 }, aiLevel: 50, pokeCount: 4 },
    ];
    for (const ctx of scenarios) {
      const line = pickMightyBanter(seat, ctx, lang);
      assert(typeof line === 'string' && line.trim().length > 0, `Empty banter for seat ${seat} (${lang})`);
      assert(!/\{[a-zA-Z0-9_]+\}/.test(line), `Unresolved placeholder in banter (${lang}): ${line}`);
    }
  }
}
// Fair-play check: unrevealed secret Friend must NEVER change banter pool
const origRandom = Math.random;
Math.random = () => 0.17;
try {
  for (const lang of ['en', 'ko']) {
    for (const seat of [2, 3, 4]) {
      const baseState = {
        phase: 'playing', declarer: 1, giruda: 0, contract: 14, trickNumber: 3,
        friendRevealed: false, friendSpec: { type: 'card', card: 12 },
        currentTrick: [], cumulativeScores: [0, 0, 0, 0, 0], currentPlayer: 0,
      };
      const asFriend = pickMightyBanter(seat, { state: { ...baseState, friendPlayer: seat, hands: [[], [], [12], [], []] }, progress: { rulingPublic: 4, oppositionPublic: 2 }, aiLevel: 50, pokeCount: 1 }, lang);
      const asOpp = pickMightyBanter(seat, { state: { ...baseState, friendPlayer: 0, hands: [[12], [], [], [], []] }, progress: { rulingPublic: 4, oppositionPublic: 2 }, aiLevel: 50, pokeCount: 1 }, lang);
      assert(asFriend === asOpp, `Secret Friend leaked in banter for seat ${seat} (${lang}): "${asFriend}" vs "${asOpp}"`);
    }
  }
} finally {
  Math.random = origRandom;
}

// 5. Cache-buster ?v= consistency across web/index.html and web/js/**/*.js
function listFiles(dir, exts) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listFiles(full, exts));
    else if (exts.some((ext) => ent.name.endsWith(ext))) out.push(full);
  }
  return out;
}
const versionTokens = new Map();
for (const file of [path.join(ROOT, 'web/index.html'), ...listFiles(path.join(ROOT, 'web/js'), ['.js'])]) {
  const txt = fs.readFileSync(file, 'utf8');
  for (const m of txt.matchAll(/\?v=([A-Za-z0-9._-]+)/g)) {
    const v = m[1];
    if (!versionTokens.has(v)) versionTokens.set(v, []);
    versionTokens.get(v).push(path.relative(ROOT, file));
  }
}
assert(
  versionTokens.size === 1,
  `Mismatched ?v= cache-buster tokens across web/: ${JSON.stringify(Object.fromEntries(versionTokens))}`
);

console.log(`✅ Mighty i18n, banter & asset-version audit passed (${enKeys.length} EN/KO keys, 0 missing, 0 unused, uniform ?v=${[...versionTokens.keys()][0]}, zero secret-Friend leak)`);
