export default function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#0F2744" />
        <path d="M8 20.5V11.5L16 8l8 3.5v9L16 24l-8-3.5Z" stroke="#7DD3C7" strokeWidth="1.6" fill="none" />
        <path d="M12 16.5h8M12 13.5h5" stroke="#F4F7FB" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {!compact && (
        <div>
          <div className="text-base font-semibold tracking-tight text-white">ShiftPilot</div>
          <div className="text-[11px] uppercase tracking-[0.14em] text-slate-300">Operations Intelligence</div>
        </div>
      )}
    </div>
  );
}
