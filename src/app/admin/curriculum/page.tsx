import type { Metadata } from "next";
import { Curriculum } from "@/dashboards/Curriculum";

export const metadata: Metadata = { title: "Subjects & Chapters" };

export default function Page({ searchParams }: PageProps<"/admin/curriculum">) {
  return <Curriculum mode="admin" searchParams={searchParams} />;
}
