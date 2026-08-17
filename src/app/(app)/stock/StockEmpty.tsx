import { LinkButton } from "@/components/ui";
import type { StockFormData } from "@/lib/stockFormData";

/** Returns an empty-state node if stock ops can't proceed yet, else null. */
export function stockPrereqNotice(data: StockFormData, needsTwoLocations = false) {
  if (data.products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
        <p className="font-medium text-foreground">No active products</p>
        <p className="mt-1">Add a product before recording stock movements.</p>
        <div className="mt-3 flex justify-center">
          <LinkButton href="/products/new">New product</LinkButton>
        </div>
      </div>
    );
  }
  if (data.locations.length === 0 || (needsTwoLocations && data.locations.length < 2)) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
        <p className="font-medium text-foreground">
          {needsTwoLocations ? "Need at least two locations" : "No active locations"}
        </p>
        <p className="mt-1">Add a location to record stock movements.</p>
        <div className="mt-3 flex justify-center">
          <LinkButton href="/locations">Manage locations</LinkButton>
        </div>
      </div>
    );
  }
  return null;
}
