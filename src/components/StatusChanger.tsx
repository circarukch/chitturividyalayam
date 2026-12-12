"use client";

import { useState } from "react";
import { decide } from "@/app/actions/admin";
import type { Status } from "@/lib/supabase/server";
import { SubmitButton } from "./SubmitButton";

type Option = { decision: "approve" | "reject" | "wait"; to: Status; label: string; confirm: string; style: string };

// Always in the same order as the tabs: Waiting, Approved, Rejected. Each target status has one colour.
const OPTIONS: Option[] = [
  {
    decision: "wait",
    to: "pending",
    label: "Move to Waiting",
    confirm: "Yes, move to Waiting",
    style: "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100",
  },
  {
    decision: "approve",
    to: "approved",
    label: "Move to Approved",
    confirm: "Yes, move to Approved",
    style: "bg-brand text-white hover:bg-brand-dark",
  },
  {
    decision: "reject",
    to: "rejected",
    label: "Move to Rejected",
    confirm: "Yes, move to Rejected",
    style: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  },
];

const NAMES: Record<Status, string> = { pending: "Waiting", approved: "Approved", rejected: "Rejected" };

/** Buttons to move a student to either of the other two statuses, each asking "are you sure?" first. */
export function StatusChanger({
  id,
  status,
  name,
  canApprove,
}: {
  id: string;
  status: Status;
  name: string;
  canApprove: boolean;
}) {
  const [picked, setPicked] = useState<Option | null>(null);
  const btn = "rounded-full px-4 py-2 text-sm font-semibold";

  if (picked) {
    return (
      <form action={decide} className="w-full rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200 sm:w-auto sm:max-w-sm">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="tab" value={status} />
        <p>
          Change <strong>{name}</strong> from <strong>{NAMES[status]}</strong> to <strong>{NAMES[picked.to]}</strong>?
          {picked.to === "approved" && " They can use the site straight away."}
          {status === "approved" && picked.to !== "approved" && " They lose access to lessons until approved again."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <SubmitButton name="decision" value={picked.decision} pendingText="Moving…" className={`${btn} ${picked.style}`}>
            {picked.confirm}
          </SubmitButton>
          <button type="button" onClick={() => setPicked(null)} className={`${btn} border border-slate-300 text-slate-700 hover:bg-white`}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {OPTIONS.filter((o) => o.to !== status).map((o) =>
        o.to === "approved" && !canApprove ? (
          <span key={o.to} className={`${btn} bg-slate-100 text-slate-500`} title="A parent must give consent first">
            Move to Approved (needs parent consent)
          </span>
        ) : (
          <button key={o.to} type="button" onClick={() => setPicked(o)} className={`${btn} ${o.style}`}>
            {o.label}
          </button>
        ),
      )}
    </div>
  );
}
