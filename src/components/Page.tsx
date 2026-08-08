export function Page({
  title,
  lead,
  children,
  wide,
}: {
  title: string;
  lead?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`mx-auto px-5 py-8 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
      <header className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {lead ? <p className="mt-1 text-sm text-ink-soft">{lead}</p> : null}
      </header>
      {children}
    </div>
  );
}

export function Empty({
  children,
}: {
  children: React.ReactNode;
}) {
  // Empty screens invite the next action.
  return (
    <div className="border-line rounded border border-dashed bg-panel px-6 py-10 text-center text-sm text-ink-soft">
      {children}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`border-line rounded border bg-panel ${className}`}>
      {children}
    </div>
  );
}
