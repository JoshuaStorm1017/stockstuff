"use client";

import { useMemo, useRef, useState } from "react";

export type PickerProduct = {
  id: string;
  sku: string;
  name: string;
  barcode: string | null;
  unit: string;
};

/**
 * Typeahead product picker. Filters by name / SKU / barcode. Writes the chosen
 * product id into a hidden input named `name`, so it drops straight into a form.
 * Barcode-scan friendly: a scan that exactly matches a SKU/barcode auto-selects.
 */
export function ProductPicker({
  products,
  name,
  defaultProductId,
  onSelect,
}: {
  products: PickerProduct[];
  name: string;
  defaultProductId?: string;
  onSelect?: (product: PickerProduct | null) => void;
}) {
  const initial = defaultProductId
    ? products.find((p) => p.id === defaultProductId) ?? null
    : null;
  const [selected, setSelected] = useState<PickerProduct | null>(initial);
  const [query, setQuery] = useState(initial ? `${initial.sku} — ${initial.name}` : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selected && `${selected.sku} — ${selected.name}` === query)) {
      return products.slice(0, 20);
    }
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [products, query, selected]);

  function choose(p: PickerProduct) {
    setSelected(p);
    setQuery(`${p.sku} — ${p.name}`);
    setOpen(false);
    onSelect?.(p);
  }

  function handleChange(value: string) {
    setQuery(value);
    setOpen(true);
    setActive(0);
    setSelected(null);
    onSelect?.(null);
    // Barcode-scan exact match.
    const exact = products.find(
      (p) => p.barcode === value.trim() || p.sku === value.trim(),
    );
    if (exact) choose(exact);
  }

  return (
    <div className="relative">
      <input type="hidden" name={name} value={selected?.id ?? ""} />
      <input
        className="input"
        placeholder="Search by name, SKU, or barcode…"
        value={query}
        autoComplete="off"
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            if (matches[active]) {
              e.preventDefault();
              choose(matches[active]);
            }
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {open && matches.length > 0 ? (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-surface shadow-lg">
          {matches.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (blurTimer.current) clearTimeout(blurTimer.current);
                  choose(p);
                }}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm ${
                  i === active ? "bg-accent/10" : "hover:bg-surface-2"
                }`}
              >
                <span>
                  <span className="font-medium">{p.name}</span>
                  <span className="ml-2 text-xs text-muted">{p.sku}</span>
                </span>
                <span className="text-xs text-muted">{p.unit}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {open && matches.length === 0 ? (
        <div className="absolute z-30 mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-muted shadow-lg">
          No products match.
        </div>
      ) : null}
    </div>
  );
}
