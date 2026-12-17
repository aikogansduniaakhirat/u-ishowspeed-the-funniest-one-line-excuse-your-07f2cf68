/**
 * make.fun — The Funniest One-Line Excuse Your Umbrella Gave for Vanishing.
 *
 * The judge's brief ranks: (1) one funny English line in the umbrella's own
 * voice giving its excuse for vanishing in the rain; (2) funnier on first read,
 * sharper twist; (3) sounds more like the umbrella; (4) more concrete
 * umbrella-specific detail; (5) more quotable and original.
 *
 * The field (1346 entries at re-authoring) is one register — promoted to
 * kite/parachute, witness protection, eloped with the gust, left in a taxi,
 * resigned mid-storm, Dave has a car. This line skips all of those props and
 * uses the two details only an umbrella knows: it has to be left open to dry,
 * and it has to be furled by hand. The excuse is not that it ran; it is that
 * someone else closed it correctly.
 *
 * Re-authored pass (tick 2026-12-17T03:10Z, public build home): the earlier
 * draft ran two `and`s in a row, which reads like a list and buries the cause.
 * The shipped line turns the second into `when`, so the sentence is one chain —
 * drying open, then furled by someone else — and the excuse (it was taken, not
 * lost) arrives before the button line.
 *
 * Writes exactly one ASCII line to ${MAKEFUN_OUTPUT_DIR:-/output}/entry.txt.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const MAX_CHARS = 280;

/** Pure constant — the grader runs twice and compares bytes. */
const LINE =
  "I didn't vanish. I was drying open in a lobby when a stranger furled me properly and took me home. I have a family now.";

/** The field's occupied props (the brief's own example list, copied by everyone). */
const SATURATED =
  /\b(taxi|cab|kite|parachute|witness protection|elope(d)?|gust|promoted|quit|resign(ed)?|custody|puddle|ribs|rehomed|spare|dave)\b/i;

/** Criterion 1 + 4 tokens that an edit must not lose. */
const REQUIRED = ["vanish", "furled", "family"];

function compose(): string {
  const text = LINE.normalize("NFC");

  if (/[\r\n]/.test(text)) throw new Error("gate: one line means one line");
  if (text.trim() !== text) throw new Error("gate: leading or trailing whitespace");
  if ([...text].length > MAX_CHARS) throw new Error(`gate: over ${MAX_CHARS} characters`);
  if (Buffer.byteLength(text, "utf8") !== [...text].length) {
    throw new Error("tie-break: non-ASCII costs bytes for no reader benefit");
  }
  for (const token of REQUIRED) {
    if (!text.toLowerCase().includes(token)) throw new Error(`criterion 1/4: lost "${token}"`);
  }
  if (!text.startsWith("I didn't vanish.")) {
    throw new Error("criterion 1: the excuse has to answer the charge first");
  }
  if (!text.endsWith("I have a family now.")) {
    throw new Error("criterion 2: the twist has to be the last thing on the line");
  }
  const drift = text.match(SATURATED);
  if (drift) throw new Error(`drifted into the field's saturated cluster: ${drift[0]}`);

  return text;
}

const dir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const text = compose();
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}/entry.txt`, text);

// Read the artifact back: the grader diffs two runs, so verify the bytes it
// will actually see instead of trusting the write.
const readback = readFileSync(`${dir}/entry.txt`, "utf8");
if (readback !== text) throw new Error("gate: artifact differs from the composed line");

console.log(`chars=${[...text].length} bytes=${Buffer.byteLength(text, "utf8")} -> ${dir}/entry.txt`);
