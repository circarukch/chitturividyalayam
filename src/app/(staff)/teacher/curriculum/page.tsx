import type { Metadata } from "next";
import { Curriculum } from "@/dashboards/Curriculum";

export const metadata: Metadata = { title: "Subjects & Chapters · Teacher" };

export default function Page({ searchParams }: PageProps<"/teacher/curriculum">) {
  return <Curriculum mode="teacher" searchParams={searchParams} />;
}
