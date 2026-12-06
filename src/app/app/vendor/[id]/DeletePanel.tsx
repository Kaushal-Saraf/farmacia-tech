"use client";

import { useActionState, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { deleteDevice, type DeleteState } from "../actions";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Admin only: delete a device for good. Typing the Device ID guards against deleting the wrong one. */
export function DeletePanel({
  machineId,
  code,
  ownerName,
  records,
}: {
  machineId: string;
  code: string;
  ownerName: string | null;
  records: { stock: number; scans: number; movements: number };
}) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteDevice, {});
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toUpperCase() === code.toUpperCase();
  const removed = [
    plural(records.stock, "stock line", "stock lines"),
    plural(records.scans, "scan", "scans"),
    plural(records.movements, "stock log entry", "stock log entries"),
  ].join(", ");

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="font-bold text-red-700">Delete device</h3>
      <p className="mt-1 text-sm text-muted">
        Removes this device for good, with its slots and its {removed}.
        {ownerName && ` It also disappears from ${ownerName}'s account.`} Its device key stops working. This can&apos;t be undone.
        To keep the history, deactivate it instead.
      </p>
      <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="machine_id" value={machineId} />
        <label className="text-xs font-medium text-muted">
          Type <span className="font-mono font-semibold text-ink">{code}</span> to confirm
          <input
            name="confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="mt-1 block w-56 rounded-xl border-0 bg-white px-3 py-2.5 font-mono text-sm text-ink ring-1 ring-inset ring-line focus:ring-2 focus:ring-red-500 focus:outline-none"
          />
        </label>
        <button
          disabled={!matches || pending}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete device
        </button>
      </form>
      {state.error && <p role="alert" className="mt-3 text-sm text-red-600">{state.error}</p>}
    </div>
  );
}
