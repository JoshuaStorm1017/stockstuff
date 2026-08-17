export function ExportButtons({ baseHref }: { baseHref: string }) {
  const sep = baseHref.includes("?") ? "&" : "?";
  return (
    <div className="flex gap-2">
      <a
        href={`${baseHref}${sep}format=csv`}
        className="inline-flex items-center rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-surface-2"
      >
        Export CSV
      </a>
      <a
        href={`${baseHref}${sep}format=json`}
        className="inline-flex items-center rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-surface-2"
      >
        Export JSON
      </a>
    </div>
  );
}
