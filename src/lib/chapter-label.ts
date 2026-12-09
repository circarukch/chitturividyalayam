/** "Part 1 · Chapter 3" or "Chapter 3". */
export function chapterNumberLabel(c: { part: number | null; number: number }) {
  return `${c.part ? `Part ${c.part} · ` : ""}Chapter ${c.number}`;
}
