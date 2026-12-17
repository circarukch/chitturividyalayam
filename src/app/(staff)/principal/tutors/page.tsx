import type { Metadata } from "next";
import { Tutors } from "@/dashboards/Tutors";

export const metadata: Metadata = { title: "Tutors · Principal" };

// Sending lessons to be prepared ahead reads every chapter's study material first, which can take a while.
export const maxDuration = 300;

export default function Page({ searchParams }: PageProps<"/principal/tutors">) {
  return <Tutors mode="principal" searchParams={searchParams} />;
}
