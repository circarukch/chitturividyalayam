import { Spinner } from "@/components/PageLoading";
import { SplitScreen } from "@/components/SplitScreen";

export default function Loading() {
  return (
    <SplitScreen>
      <p role="status" className="flex items-center gap-3 font-medium text-slate-600">
        <Spinner />
        Loading…
      </p>
    </SplitScreen>
  );
}
