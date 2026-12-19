export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-ink text-white hover:bg-[#17375d]",
    secondary: "border border-line bg-white text-ink hover:bg-slate-50",
    danger: "bg-rose-700 text-white hover:bg-rose-800",
    tide: "bg-tide text-white hover:bg-[#0c5b59]",
  };
  return (
    <button
      className={`inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }) {
  return <div className={`rounded-lg border border-line bg-white p-4 shadow-sm ${className}`}>{children}</div>;
}

export function StatusPill({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-800",
    amber: "bg-amber-50 text-amber-800",
    red: "bg-rose-50 text-rose-800",
    teal: "bg-teal-50 text-teal-800",
    blue: "bg-sky-50 text-sky-800",
  };
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function EmptyState({ title, description }) {
  return (
    <Card className="py-12 text-center">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
    </Card>
  );
}

export function ErrorState({ message }) {
  return (
    <Card className="border-rose-200 bg-rose-50 text-rose-800">
      <p className="text-sm font-medium">{message}</p>
    </Card>
  );
}

export function LoadingState({ label = "Loading live data" }) {
  return <div className="py-16 text-center text-sm text-slate-500">{label}…</div>;
}

export function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export const inputClass = "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-tide";
