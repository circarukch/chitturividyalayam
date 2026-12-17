import { StaffShell } from "@/components/StaffShell";

/** The top bar and tabs stay on screen while moving between the Teacher's dashboard pages. */
export default function Layout({ children }: LayoutProps<"/teacher">) {
  return <StaffShell role="teacher">{children}</StaffShell>;
}
