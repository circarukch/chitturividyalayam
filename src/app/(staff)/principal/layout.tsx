import { StaffShell } from "@/components/StaffShell";

/** The top bar and tabs stay on screen while moving between the Principal's dashboard pages. */
export default function Layout({ children }: LayoutProps<"/principal">) {
  return <StaffShell role="principal">{children}</StaffShell>;
}
