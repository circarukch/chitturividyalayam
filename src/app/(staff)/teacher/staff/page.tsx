import type { Metadata } from "next";
import { Staff } from "@/dashboards/Staff";

export const metadata: Metadata = { title: "Staff & Roles · Teacher" };

export default function Page({ searchParams }: PageProps<"/teacher/staff">) {
  return <Staff mode="teacher" searchParams={searchParams} />;
}
