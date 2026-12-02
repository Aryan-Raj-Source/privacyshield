export function JsonViewer({
  data,
  title,
  maxHeight = "max-h-64",
}: {
  data: unknown;
  title?: string;
  maxHeight?: string;
}) {
  const formatted = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  return (
    <div className="rounded-lg border border-slate-800 bg-navy-950/90 overflow-hidden">
      {title && (
        <div className="px-3 py-1.5 bg-navy-900/90 border-b border-slate-800 text-[11px] font-mono text-slate-400">
          {title}
        </div>
      )}
      <pre className={`p-3 text-xs font-mono text-cyan-200/90 overflow-auto ${maxHeight}`}>
        {formatted}
      </pre>
    </div>
  );
}
