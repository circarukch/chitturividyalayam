import "server-only";
import type { GradeOption } from "@/components/UploadMaterialForm";
import { chapterNumberLabel } from "@/lib/chapter-label";
import { gradeLabel, type GradeWithSubjects } from "@/lib/curriculum";

/** The grade > subject > chapter choices for the upload form. */
export function uploadOptions(curriculum: GradeWithSubjects[]): GradeOption[] {
  return curriculum.map((g) => ({
    id: g.id,
    label: gradeLabel(g),
    subjects: g.subjects.map((s) => ({
      id: s.id,
      name: s.name_en,
      chapters: s.chapters.map((c) => ({ id: c.id, part: c.part, number: c.number, label: `${chapterNumberLabel(c)}: ${c.title_en}` })),
    })),
  }));
}
