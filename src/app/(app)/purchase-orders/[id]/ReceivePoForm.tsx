"use client";

import { useActionState } from "react";
import { receivePoAction } from "@/actions/purchaseOrders";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { lineOutstanding } from "@/lib/po";

type ReceiveLine = {
  id: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
  product: { name: string; sku: string; unit: string };
};

export function ReceivePoForm({
  poId,
  lines,
  locations,
  defaultLocationId,
  symbol,
}: {
  poId: string;
  lines: ReceiveLine[];
  locations: { id: string; name: string }[];
  defaultLocationId?: string;
  symbol: string;
}) {
  const boundAction = receivePoAction.bind(null, poId);
  const [state, formAction] = useActionState(boundAction, undefined);
  const outstandingLines = lines.filter((l) => lineOutstanding(l) > 0);

  if (outstandingLines.length === 0) {
    return <p className="text-sm text-muted">Every line has been fully received.</p>;
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Destination location *
        <select name="destinationLocationId" required defaultValue={defaultLocationId ?? ""} className="select">
          <option value="" disabled>
            Select…
          </option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[480px]">
          <thead>
            <tr>
              <th className="th">Product</th>
              <th className="th text-right">Outstanding</th>
              <th className="th text-right">Unit cost</th>
              <th className="th text-right">Receive qty</th>
            </tr>
          </thead>
          <tbody>
            {outstandingLines.map((line) => {
              const outstanding = lineOutstanding(line);
              return (
                <tr key={line.id}>
                  <td className="td">
                    <div className="font-medium">{line.product.name}</div>
                    <div className="text-xs text-muted">{line.product.sku}</div>
                  </td>
                  <td className="td text-right font-mono">
                    {outstanding} {line.product.unit}
                  </td>
                  <td className="td text-right font-mono">
                    {symbol}
                    {(line.unitCost / 100).toFixed(2)}
                  </td>
                  <td className="td text-right">
                    <input
                      type="number"
                      name={`qty_${line.id}`}
                      min={0}
                      max={outstanding}
                      step={1}
                      defaultValue={outstanding}
                      className="input w-24 text-right"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <SubmitButton>Receive stock</SubmitButton>
      </div>
    </form>
  );
}
