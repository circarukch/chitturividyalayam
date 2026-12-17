import type { Metadata } from "next";
import { StudentSignups } from "@/dashboards/StudentSignups";

export const metadata: Metadata = { title: "Student sign-ups · Teacher" };

export default function Page({ searchParams }: PageProps<"/teacher">) {
  return <StudentSignups mode="teacher" searchParams={searchParams} />;
}
