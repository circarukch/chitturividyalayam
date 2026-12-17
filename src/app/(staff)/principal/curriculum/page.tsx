import type { Metadata } from "next";
import { Curriculum } from "@/dashboards/Curriculum";

export const metadata: Metadata = { title: "Subjects & Chapters · Principal" };

export default function Page({ searchParams }: PageProps<"/principal/curriculum">) {
  return <Curriculum mode="principal" searchParams={searchParams} />;
}
