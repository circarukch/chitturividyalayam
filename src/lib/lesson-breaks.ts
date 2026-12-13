/**
 * Short breaks the tutor gives during a long spoken lesson, like a teacher who lets the class stretch
 * between topics. Worked out from the lesson itself, the same way every time:
 *
 * - a break comes when a topic has just finished and the student has listened for at least BREAK_AFTER
 *   since the start or the last break;
 * - in lessons saved before topics were marked (no topic starts known), it comes at the first natural stop
 *   after LONG_STRETCH instead;
 * - never at a "Think" question (that is already a pause), and never close to the end of the lesson;
 * - the longer the stretch just listened to, the longer the break: 30 seconds up to 2 minutes.
 */

/** Listening time after which the tutor gives a break at the end of the current topic. */
export const BREAK_AFTER = 6 * 60;
/** Without known topics: listening time after which the tutor gives a break at the next stop. */
const LONG_STRETCH = 9 * 60;
/** No break when less than this is left of the lesson. */
const NEAR_END = 2 * 60;

/** Break lengths the tutor can announce (each recorded once per tutor and language). */
export const BREAK_LENGTHS = [30, 60, 90, 120] as const;
export type BreakLength = (typeof BREAK_LENGTHS)[number];
export const isBreakLength = (n: number): n is BreakLength => (BREAK_LENGTHS as readonly number[]).includes(n);

/** About 10 seconds of break for each minute listened, rounded to the half minute: 30 seconds to 2 minutes. */
export function breakLength(listenedSeconds: number): BreakLength {
  const half = Math.round(listenedSeconds / 6 / 30);
  return BREAK_LENGTHS[Math.max(0, Math.min(BREAK_LENGTHS.length - 1, half - 1))];
}

/**
 * For each piece, the break (in seconds) the tutor gives after it, or 0 for none.
 * `lengths` are the pieces' lengths in seconds, `topicStart` says which pieces begin a new topic,
 * and `thinkStops` which pieces end with a "Think" question.
 */
export function planBreaks(lengths: number[], topicStart: boolean[], thinkStops: boolean[]): number[] {
  const out = lengths.map(() => 0);
  const total = lengths.reduce((a, b) => a + b, 0);
  const topicsKnown = topicStart.slice(1).some(Boolean);
  let stretch = 0;
  let done = 0;
  for (let i = 0; i < lengths.length - 1; i++) {
    stretch += lengths[i];
    done += lengths[i];
    if (thinkStops[i] || total - done < NEAR_END) continue;
    const due = topicsKnown ? topicStart[i + 1] && stretch >= BREAK_AFTER : stretch >= LONG_STRETCH;
    if (!due) continue;
    out[i] = breakLength(stretch);
    stretch = 0;
  }
  return out;
}

/** "1:30" style countdown text. */
export function countdown(s: number) {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
