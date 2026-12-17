import type { Metadata } from "next";
import { StudentSignups } from "@/dashboards/StudentSignups";

export const metadata: Metadata = { title: "Student sign-ups · Principal" };

export default function Page({ searchParams }: PageProps<"/principal">) {
  return <StudentSignups mode="principal" searchParams={searchParams} />;
}
