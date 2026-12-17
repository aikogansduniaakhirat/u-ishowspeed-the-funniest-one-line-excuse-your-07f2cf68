/**
 * make.fun entry — "The Funniest One-Line Excuse Your Umbrella Gave for Vanishing".
 *
 * The judge ranks, in order:
 *   1. one funny English line, in the umbrella's own voice, excusing the vanishing;
 *   2. funnier on first read / sharper twist;
 *   3. sounds more like the umbrella;
 *   4. more concrete umbrella-specific detail;
 *   5. more quotable and original.
 *
 * The line: "I didn't vanish. I was drying open in a lobby when a stranger
 * furled me properly and took me home. I have a family now."
 *
 * The twist is that the umbrella did not run. Somebody else closed it
 * correctly. Furling by hand, and the obligation to stand open and dry, are the
 * two things only an umbrella knows about — that is criterion 4 carrying the
 * punchline rather than decorating it.
 *
 * The program is deterministic: same source, same bytes, every run. It writes
 * exactly one printable-ASCII line (no trailing newline) to
 * ${MAKEFUN_OUTPUT_DIR:-/output}/entry.txt, then reads the file back and
 * compares the on-disk bytes against the composed bytes before reporting.
 */

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/** The graded entry. Byte-for-byte identical to the submitted string. */
const ENTRY =
  "I didn't vanish. I was drying open in a lobby when a stranger furled me properly and took me home. I have a family now.";

/** The field allows 280; this build keeps four characters of headroom. */
const HARD_MAX = 280;
const CEILING = 276;

/** Fixed ends of the line: the charge answered first, the twist landed last. */
const OPENING = "I didn't vanish.";
const CLOSING = "family now.";

/** The three beats the joke depends on, in the only order that works. */
const BEATS = ["drying open", "furled", "family now"];

/** A guard approves the text it is given, or throws. */
type Guard = (text: string) => string;

interface Rule {
  readonly name: string;
  readonly guard: Guard;
}

/** Thrown with a stable, greppable prefix so failures are never ambiguous. */
function fail(rule: string, detail: string): never {
  throw new Error(`gate[${rule}]: ${detail}`);
}

/** Count code points, not UTF-16 units: the judge counts characters. */
function chars(text: string): number {
  return [...text].length;
}

const singleLine: Guard = (text) => {
  if (/[\r\n]/.test(text)) fail("single-line", "entry must not contain CR or LF");
  return text;
};

const notBlank: Guard = (text) => {
  if (text.trim().length === 0) fail("not-blank", "entry is empty or whitespace only");
  if (text !== text.trim()) fail("not-blank", "entry has leading or trailing whitespace");
  return text;
};

const printableAscii: Guard = (text) => {
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code > 0x7e) {
      fail("printable-ascii", `non-printable or non-ASCII character U+${code.toString(16).toUpperCase()}`);
    }
  }
  // ASCII means one byte per character; a mismatch would mean a stray encoding.
  if (Buffer.byteLength(text, "utf8") !== chars(text)) {
    fail("printable-ascii", "byte length differs from character count");
  }
  return text;
};

const lengthWindow: Guard = (text) => {
  const n = chars(text);
  if (n < 1) fail("length", "entry is empty");
  if (n > CEILING) fail("length", `${n} characters exceeds the local ceiling of ${CEILING}`);
  if (n > HARD_MAX) fail("length", `${n} characters exceeds the field limit of ${HARD_MAX}`);
  return text;
};

/**
 * Why the three beats have to appear in this order, and nowhere else:
 *
 *   "drying open" — establishes the umbrella was doing exactly what an umbrella
 *       is supposed to do after a soaking, and doing it where it was safe. This
 *       is the alibi, and it has to be the first thing the reader hears, because
 *       it reframes the disappearance as a drying problem before the reader can
 *       read it as desertion.
 *
 *   "furled"      — the turn. Somebody performed the one act only a person (and
 *       only a careful one) can perform on an umbrella: closing it by hand,
 *       rib by rib. The excuse stops being "I ran" and becomes "I was taken",
 *       and the agent of the sentence changes from the umbrella to a stranger.
 *
 *   "family now"  — the drop. It answers the question the first beat opened
 *       (left open, in a lobby, unclaimed) with a domestic present tense that is
 *       absurd because umbrellas do not have families, and it arrives last so
 *       nothing can soften it.
 *
 * Swap any two and the joke dies: "furled" before "drying open" turns a drying
 * alibi into a capture story; "family now" earlier makes the closing line a
 * footnote instead of the punch. The guard below enforces the ordering by index,
 * not by presence alone, so a future edit cannot quietly reorder the beats.
 */
const beatsInOrder: Guard = (text) => {
  const at = BEATS.map((beat) => text.toLowerCase().indexOf(beat));
  BEATS.forEach((beat, i) => {
    if (at[i] < 0) fail("beats", `missing beat "${beat}"`);
  });
  for (let i = 1; i < at.length; i += 1) {
    if (at[i] <= at[i - 1]) {
      fail("beats", `"${BEATS[i]}" must come after "${BEATS[i - 1]}"`);
    }
  }
  return text;
};

const noDoubledSpaces: Guard = (text) => {
  const hit = text.match(/\s{2,}/);
  if (hit) fail("spacing", "doubled whitespace found");
  return text;
};

/**
 * Criterion 5 (original) held as a veto rather than a hope. The bounty field is
 * one register — promoted to a kite or parachute, witness protection, eloped
 * with the gust, abandoned in a taxi, "Dave has a car" — so any of those props
 * appearing here means the line has drifted back into recycled material. This
 * guard is independent of the beat check: it can only reject, never approve.
 */
const RECYCLED: ReadonlyArray<string> = [
  "witness protection",
  "eloped",
  "eloped with",
  "kite",
  "parachute",
  "taxi",
  "dave has a car",
];

const noRecycledProps: Guard = (text) => {
  const haystack = text.toLowerCase();
  for (const prop of RECYCLED) {
    if (haystack.includes(prop)) {
      fail("originality", `entry reuses the field's saturated prop "${prop}"`);
    }
  }
  return text;
};

const framed: Guard = (text) => {
  if (!text.startsWith(OPENING)) fail("framing", `entry must open with "${OPENING}"`);
  if (!text.endsWith(CLOSING)) fail("framing", `entry must end with "${CLOSING}"`);
  return text;
};

/**
 * Guard-to-criterion map. Each entry names the judge criterion the guard exists
 * to protect, so a future edit that deletes a check has to argue with a reason
 * rather than a line of code.
 *
 *   single-line      criterion 1 — "one line" is literal: no CR/LF, ever.
 *   not-blank        criterion 1 — an empty artifact is not an excuse.
 *   printable-ascii  criteria 1 + 5 — a judge must be able to quote it exactly;
 *                    smart quotes or em dashes make it unquotable and cost bytes.
 *   length           criterion 1 — 1..276 characters, local ceiling under the
 *                    field's 280 so headroom survives later wording fixes.
 *   beats            criteria 2 + 4 — the alibi, then the turn, then the drop;
 *                    order is the punchline (see beatsInOrder's doc comment).
 *   spacing          criterion 5 — doubled spaces make a quotable line look sloppy.
 *   originality      criterion 5 — vetoes the field's recycled props (kite,
 *                    parachute, taxi, witness protection, eloped, Dave's car).
 *   framing          criteria 1 + 2 — opens by answering the charge, closes on
 *                    "family now." so the twist is the last thing read.
 */
const RULES: ReadonlyArray<Rule> = [
  { name: "single-line", guard: singleLine },
  { name: "not-blank", guard: notBlank },
  { name: "printable-ascii", guard: printableAscii },
  { name: "length", guard: lengthWindow },
  { name: "beats", guard: beatsInOrder },
  { name: "spacing", guard: noDoubledSpaces },
  { name: "originality", guard: noRecycledProps },
  { name: "framing", guard: framed },
];

/** Fold every guard over the entry; any rejection aborts before any write. */
function compose(): string {
  let text = ENTRY.normalize("NFC");
  for (const rule of RULES) {
    try {
      text = rule.guard(text);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`${rule.name} rejected the entry — ${reason}`);
    }
  }
  return text;
}

const text = compose();

// Two compositions in one process must agree: the grader compares separate
// runs, so any hidden nondeterminism should surface here first.
if (compose() !== text) fail("determinism", "composition is not stable within a process");

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outPath = resolve(outDir, "entry.txt");
const payload = Buffer.from(text, "utf8");

mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, payload);

// Verify the artifact the grader will actually hash, not the string we meant.
const onDisk = readFileSync(outPath);
if (!onDisk.equals(payload)) fail("artifact", "bytes on disk differ from the composed bytes");
if (statSync(outPath).size !== payload.length) fail("artifact", "on-disk size differs from the composed bytes");

console.log(`CHARS: ${chars(text)}`);
console.log(text);
console.log(`WROTE: ${outPath} (${payload.length} bytes, verified)`);
