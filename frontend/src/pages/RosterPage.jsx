import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { apiError } from "../api/client";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusPill, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const MONTH = "2026-12";
const VIEWS = [
  ["company", "Company-wide Matrix"],
  ["pod", "Pod-wise View"],
  ["brand", "Brand-wise View"],
  ["process", "Process-wise View"],
  ["employee", "Employee-wise View"],
];
const STATUS_LABEL = {
  WORKING: "W",
  WEEKLY_OFF: "WO",
  PUBLIC_HOLIDAY: "PH",
  PLANNED_LEAVE: "LV",
  COMP_OFF: "CO",
  BACKUP_COVERAGE: "BC",
};
const STATUS_CLASS = {
  WORKING: "bg-emerald-50 text-emerald-800 border-emerald-200",
  WEEKLY_OFF: "bg-slate-100 text-slate-600 border-slate-200",
  PUBLIC_HOLIDAY: "bg-sky-50 text-sky-800 border-sky-200",
  PLANNED_LEAVE: "bg-amber-50 text-amber-900 border-amber-200",
  COMP_OFF: "bg-violet-50 text-violet-800 border-violet-200",
  BACKUP_COVERAGE: "bg-teal-50 text-teal-800 border-teal-200",
};
const POD_COLORS = ["#0F6E6B", "#1D4ED8", "#B45309", "#7C3AED", "#BE123C", "#0F766E"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const OFF_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function weekdayLabel(iso) {
  return WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()];
}

function mondayIndex(iso) {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

function coverageTone(slot) {
  if (!slot || slot.requiredStaffing === 0) return "bg-slate-50 text-slate-400";
  if (slot.status === "UNCOVERED") return "bg-rose-100 text-rose-800 font-semibold";
  if (slot.status === "UNDERSTAFFED") return "bg-amber-100 text-amber-900 font-semibold";
  if (slot.status === "BACKUP_COVERED") return "bg-teal-100 text-teal-800";
  return "bg-emerald-50 text-emerald-800";
}

function coverageLabel(slot) {
  if (!slot || slot.requiredStaffing === 0) return "—";
  const base = `${slot.workingCount}/${slot.requiredStaffing}`;
  if (slot.status === "UNCOVERED") return `${base} GAP`;
  if (slot.status === "UNDERSTAFFED") return `${base} SHORT`;
  if (slot.status === "BACKUP_COVERED") return `${base} BC`;
  return base;
}

async function downloadExport(kind) {
  const response = await api.get(`/rosters/${MONTH}/export.${kind}`, { responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `shiftpilot-${MONTH}.${kind}`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RosterPage() {
  const { user } = useAuth();
  const [view, setView] = useState("company");
  const [filterId, setFilterId] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [gap, setGap] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(true);
  const [focusDate, setFocusDate] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get(`/rosters/${MONTH}`, { params: { view: "company" } });
      setData(response.data.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const dates = useMemo(() => [...new Set((data?.allEntries || []).map((entry) => entry.date))].sort(), [data]);
  const employees = data?.employees || [];
  const brands = data?.brands || [];
  const pods = data?.pods || [];
  const processes = data?.processes || [];
  const assignments = data?.assignments || [];
  const rules = data?.rules || [];
  const entries = data?.allEntries || [];
  const coverage = data?.coverage || [];

  const entryMap = useMemo(() => {
    const map = new Map();
    for (const entry of entries) map.set(`${entry.employeeId}|${entry.date}`, entry);
    return map;
  }, [entries]);

  const coverageMap = useMemo(() => {
    const map = new Map();
    for (const slot of coverage) map.set(`${slot.brandId}|${slot.processId}|${slot.date}`, slot);
    return map;
  }, [coverage]);

  const dailyHealth = useMemo(() => dates.map((date) => {
    const slots = coverage.filter((slot) => slot.date === date && slot.requiredStaffing > 0);
    const gaps = slots.filter((slot) => slot.status === "UNCOVERED" || slot.status === "UNDERSTAFFED").length;
    const required = slots.reduce((sum, slot) => sum + slot.requiredStaffing, 0);
    const filled = slots.reduce((sum, slot) => sum + Math.min(slot.workingCount, slot.requiredStaffing), 0);
    return { date, gaps, required, filled, label: date.slice(8) };
  }), [coverage, dates]);

  const insights = useMemo(() => {
    const hard = (data?.conflicts || []).filter((row) => row.severity === "HARD" && !row.resolved);
    const brandById = Object.fromEntries(brands.map((brand) => [brand.id, brand]));
    const podCounts = {};
    const brandCounts = {};
    const processCounts = {};
    for (const conflict of hard) {
      const brand = brandById[conflict.brandId];
      if (brand) {
        podCounts[brand.podId] = (podCounts[brand.podId] || 0) + 1;
        brandCounts[brand.id] = (brandCounts[brand.id] || 0) + 1;
      }
      if (conflict.processId) processCounts[conflict.processId] = (processCounts[conflict.processId] || 0) + 1;
    }
    const podShare = Object.entries(podCounts)
      .map(([podId, count]) => {
        const pod = pods.find((row) => row.id === podId);
        return pod ? { id: pod.id, name: pod.name, count, share: hard.length ? Math.round((count / hard.length) * 100) : 0 } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.count - a.count);
    const topPods = podShare.slice(0, 3);
    const topBrands = Object.entries(brandCounts)
      .map(([brandId, count]) => ({ brand: brandById[brandId], count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    const recommendations = topPods.map((row) => {
      const podBrands = new Set(brands.filter((brand) => brand.podId === row.id).map((brand) => brand.id));
      const processIds = [...new Set(hard.filter((item) => podBrands.has(item.brandId)).map((item) => item.processId).filter(Boolean))];
      const processCodes = processIds
        .sort((a, b) => (processCounts[b] || 0) - (processCounts[a] || 0))
        .slice(0, 2)
        .map((id) => processes.find((item) => item.id === id)?.code || id);
      const floaters = employees.filter((employee) => employee.podId === row.id && employee.isFloater).length;
      return `${row.name} holds ${row.count} open hard gaps and ${floaters} floater${floaters === 1 ? "" : "s"}. Add or cross-train one more floater, starting with ${processCodes.join(" and ") || "the open queues"}.`;
    });
    return { hard: hard.length, podShare, topPods, topBrands, recommendations };
  }, [data, brands, pods, processes, employees]);

  const visibleEmployees = useMemo(() => {
    let rows = employees;
    if (view === "pod" && filterId) rows = rows.filter((employee) => employee.podId === filterId);
    if (view === "employee" && filterId) rows = rows.filter((employee) => employee.id === filterId);
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((employee) => `${employee.name} ${employee.code} ${employee.podId}`.toLowerCase().includes(q));
    }
    return rows;
  }, [employees, view, filterId, search]);

  async function generate(strategy = "BALANCED") {
    setError("");
    try {
      await api.post(`/rosters/${MONTH}/generate`, { strategy });
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  }

  if (loading && !data) return <LoadingState />;

  const hardCount = data?.metrics?.hardConflicts || 0;

  return (
    <div>
      <PageHeader
        title="Roster workspace"
        description="Generate December 2026, inspect five coverage views, resolve gaps, and publish only after hard conflicts are cleared."
        actions={
          <>
            {user.role === "OPS_MANAGER" && <Button onClick={() => generate("BALANCED")}>Generate Roster</Button>}
            <Button variant="secondary" onClick={async () => setPlans((await api.get(`/rosters/${MONTH}/compare`)).data.data)}>Compare Plans</Button>
            {user.role === "OPS_MANAGER" && (
              <Button variant="secondary" onClick={() => setResetOpen(true)}>
                Reset Demo
              </Button>
            )}
            <Button variant="secondary" onClick={() => setGuideOpen(true)}>Quick Guide</Button>
            <Button variant="secondary" onClick={() => downloadExport("csv")}>Export CSV</Button>
            <Button variant="secondary" onClick={() => downloadExport("xls")}>Export Excel</Button>
            <Link to="/conflicts"><Button variant="secondary">Conflicts ({hardCount})</Button></Link>
            <Link to="/approvals"><Button>Publish flow</Button></Link>
          </>
        }
      />

      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      {plans.length > 0 && (
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan.strategy}>
              <div className="text-sm font-semibold">{plan.strategy.replaceAll("_", " ")}</div>
              <div className="mt-2 text-sm text-slate-600">Coverage {plan.metrics.coveragePercent}% · Hard {plan.metrics.hardConflicts} · Soft {plan.metrics.softWarnings}</div>
              {user.role === "OPS_MANAGER" && <Button className="mt-3" variant="secondary" onClick={() => generate(plan.strategy)}>Use this plan</Button>}
            </Card>
          ))}
        </div>
      )}

      {!data?.roster ? (
        <EmptyState title="No roster generated" description="Generate the December roster to open the five workspace views." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <StatusPill>{data.roster.status}</StatusPill>
            <StatusPill tone="teal">Coverage {data.metrics.coveragePercent}%</StatusPill>
            <StatusPill tone="red">{hardCount} hard</StatusPill>
            <StatusPill tone="amber">{data.metrics.softWarnings} soft</StatusPill>
          </div>

          <Card className="mb-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Coverage pressure</h2>
                <p className="text-sm text-slate-600">{insights.hard} unresolved hard gaps. The chart shows how those gaps are split across desks.</p>
              </div>
              <Button variant="secondary" onClick={() => setInsightsOpen((value) => !value)}>{insightsOpen ? "Hide" : "Show breakdown"}</Button>
            </div>
            {insightsOpen && (
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Gap share by desk</div>
                  {insights.podShare.length === 0 ? (
                    <p className="text-sm text-slate-600">No hard gaps are open on this roster.</p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={insights.podShare} dataKey="count" nameKey="name" innerRadius={52} outerRadius={88} paddingAngle={2}>
                            {insights.podShare.map((row, index) => (
                              <Cell key={row.id} fill={POD_COLORS[index % POD_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value, name) => [`${value} gaps`, name]} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <div className="mt-2 space-y-1">
                    {insights.podShare.map((row, index) => (
                      <div key={row.id} className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: POD_COLORS[index % POD_COLORS.length] }} />
                          {row.name}
                        </span>
                        <span className="text-slate-600">{row.count} · {row.share}%</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4">
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Brands carrying the most gaps</div>
                    {insights.topBrands.map((row, index) => (
                      <div key={row.brand.id} className="mb-2 flex items-center justify-between text-sm">
                        <span>{index + 1}. {row.brand.name}</span>
                        <StatusPill tone="amber">{row.count}</StatusPill>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Suggested cover</div>
                    <ul className="space-y-2 text-sm text-slate-700">
                      {insights.recommendations.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </Card>

          <Card className="mb-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Daily coverage health</h2>
              <span className="text-xs text-slate-500">Click a bar to inspect that day. Red bars are uncovered or understaffed slots.</span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailyHealth}
                  onClick={(state) => {
                    const date = state?.activePayload?.[0]?.payload?.date;
                    if (date) setFocusDate(date);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="gaps" name="Gap slots" radius={[4, 4, 0, 0]} cursor="pointer">
                    {dailyHealth.map((day) => (
                      <Cell
                        key={day.date}
                        fill={day.gaps === 0 ? "#0F6E6B" : day.gaps < 4 ? "#D97706" : "#BE123C"}
                        stroke={focusDate === day.date ? "#0B1F3A" : "transparent"}
                        strokeWidth={focusDate === day.date ? 2 : 0}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            {focusDate && (
              <DayGaps
                date={focusDate}
                coverage={coverage}
                brands={brands}
                processes={processes}
                conflicts={data.conflicts || []}
                onGap={setGap}
                onClose={() => setFocusDate("")}
              />
            )}
          </Card>

          <div className="mb-4 flex flex-wrap gap-2">
            {VIEWS.map(([id, label]) => (
              <Button
                key={id}
                variant={view === id ? "primary" : "secondary"}
                onClick={() => {
                  setView(id);
                  setFilterId(id === "pod" ? pods[0]?.id || "" : "");
                }}
              >
                {label}
              </Button>
            ))}
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            {view === "pod" && (
              <>
                <Button variant={!filterId ? "primary" : "secondary"} onClick={() => setFilterId("")}>All pods</Button>
                {pods.map((pod) => (
                  <Button key={pod.id} variant={filterId === pod.id ? "primary" : "secondary"} onClick={() => setFilterId(pod.id)}>
                    {pod.name}
                  </Button>
                ))}
              </>
            )}
            {view === "brand" && (
              <select className={inputClass + " max-w-xs"} value={filterId} onChange={(event) => setFilterId(event.target.value)}>
                <option value="">All brands</option>
                {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
              </select>
            )}
            {view === "process" && (
              <select className={inputClass + " max-w-xs"} value={filterId} onChange={(event) => setFilterId(event.target.value)}>
                <option value="">All processes</option>
                {processes.map((process) => <option key={process.id} value={process.id}>{process.code} — {process.name}</option>)}
              </select>
            )}
            {(view === "company" || view === "pod" || view === "employee") && (
              <input className={inputClass + " max-w-xs"} placeholder="Search employee by name, ID, or pod..." value={search} onChange={(event) => setSearch(event.target.value)} />
            )}
          </div>

          <Legend coverage={view === "brand" || view === "process" || view === "pod"} />

          {view === "pod" && filterId && (
            <PodSummary
              pod={pods.find((pod) => pod.id === filterId)}
              employees={employees}
              brands={brands}
            />
          )}

          {(view === "company" || view === "pod") && (
            <EmployeeMatrix
              dates={dates}
              pods={view === "pod" && filterId ? pods.filter((pod) => pod.id === filterId) : pods}
              employees={visibleEmployees}
              leads={employees}
              entryMap={entryMap}
              dailyHealth={dailyHealth}
              focusDate={focusDate}
              onSelect={setSelected}
            />
          )}

          {view === "pod" && filterId && (
            <div className="mt-4">
              <h2 className="mb-3 text-base font-semibold text-ink">
                {pods.find((pod) => pod.id === filterId)?.name} — Brand & Process Daily Coverage
              </h2>
              <CoverageBoards
                view="brand"
                filterId=""
                dates={dates}
                brands={brands.filter((brand) => brand.podId === filterId)}
                pods={pods}
                processes={processes}
                rules={rules}
                assignments={assignments}
                employees={employees}
                coverageMap={coverageMap}
                conflicts={data.conflicts || []}
                onGap={setGap}
              />
            </div>
          )}

          {view === "brand" && (
            <CoverageBoards
              view={view}
              filterId={filterId}
              dates={dates}
              brands={brands}
              pods={pods}
              processes={processes}
              rules={rules}
              assignments={assignments}
              employees={employees}
              coverageMap={coverageMap}
              conflicts={data.conflicts || []}
              onGap={setGap}
            />
          )}

          {view === "process" && (
            <ProcessMatrix
              filterId={filterId}
              dates={dates}
              brands={brands}
              processes={processes}
              rules={rules}
              coverageMap={coverageMap}
              conflicts={data.conflicts || []}
              onGap={setGap}
            />
          )}

          {view === "employee" && (
            <EmployeeCalendars
              dates={dates}
              employees={visibleEmployees}
              pods={pods}
              brands={brands}
              processes={processes}
              assignments={assignments}
              entries={entries}
              onSelect={setSelected}
            />
          )}
        </>
      )}

      {selected && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <form
            className="w-full max-w-md rounded-lg bg-white p-6"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              try {
                await api.patch(`/rosters/${MONTH}/entry`, {
                  employeeId: selected.employeeId,
                  date: selected.date,
                  status: form.get("status"),
                  notes: form.get("notes"),
                });
                setSelected(null);
                await load();
              } catch (err) {
                setError(apiError(err));
              }
            }}
          >
            <h2 className="text-lg font-semibold">Override {selected.date}</h2>
            <select name="status" defaultValue={selected.status} className={inputClass + " mt-4"}>
              {Object.keys(STATUS_LABEL).map((status) => <option key={status}>{status}</option>)}
            </select>
            <input name="notes" className={inputClass + " mt-3"} placeholder="Reason" defaultValue={selected.notes || ""} />
            <p className="mt-3 text-xs text-slate-500">Saving revalidates coverage immediately.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSelected(null)}>Cancel</Button>
              <Button type="submit">Save and revalidate</Button>
            </div>
          </form>
        </div>
      )}

      {gap && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <Card className="w-full max-w-lg">
            <h2 className="text-lg font-semibold">1-click backup</h2>
            <p className="mt-1 text-sm text-slate-600">{gap.brandName} · {gap.processName} · {gap.date}</p>
            <div className="mt-4 space-y-2">
              {(gap.conflict?.suggestedResolutions || []).map((candidate) => (
                <div key={candidate.employeeId} className="flex items-center justify-between rounded-md border border-line px-3 py-2">
                  <div>
                    <div className="text-sm font-medium">{candidate.name}</div>
                    <div className="text-xs text-slate-500">{candidate.reason}</div>
                  </div>
                  <Button
                    variant="tide"
                    onClick={async () => {
                      try {
                        await api.post(`/rosters/${MONTH}/assign-backup`, {
                          date: gap.date,
                          brandId: gap.brandId,
                          processId: gap.processId,
                          employeeId: candidate.employeeId,
                        });
                        setGap(null);
                        await load();
                      } catch (err) {
                        setError(apiError(err));
                      }
                    }}
                  >
                    Assign
                  </Button>
                </div>
              ))}
              {!gap.conflict?.suggestedResolutions?.length && <p className="text-sm text-slate-600">No ranked backup is available for this gap.</p>}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="secondary" onClick={() => setGap(null)}>Close</Button>
            </div>
          </Card>
        </div>
      )}

      {resetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <Card className="w-full max-w-md">
            <h2 className="text-lg font-semibold">Reset demo data?</h2>
            <p className="mt-2 text-sm text-slate-600">This restores the seed dataset and removes the current roster, overrides, and approvals. You will need to sign in again.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setResetOpen(false)} disabled={resetting}>Cancel</Button>
              <Button
                type="button"
                variant="danger"
                disabled={resetting}
                onClick={async () => {
                  setResetting(true);
                  try {
                    await api.post("/admin/reset-seed");
                    window.location.href = "/login";
                  } catch (err) {
                    setResetting(false);
                    setResetOpen(false);
                    setError(apiError(err));
                  }
                }}
              >
                {resetting ? "Resetting…" : "Reset demo"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {guideOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <Card className="w-full max-w-lg">
            <h2 className="text-lg font-semibold">Quick Guide</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
              <li>Generate a balanced plan, or compare the three strategies first.</li>
              <li>Use Coverage pressure to see which desks hold the open gaps, then inspect the five views.</li>
              <li>Click a person-day cell to override status. Coverage revalidates immediately.</li>
              <li>Click a GAP or SHORT cell to assign a ranked backup in one click.</li>
              <li>Publish from the approval flow only when hard conflicts are zero.</li>
            </ol>
            <div className="mt-4 flex justify-end">
              <Button variant="secondary" onClick={() => setGuideOpen(false)}>Close</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function Legend({ coverage = false }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2 text-xs">
      {Object.entries(STATUS_LABEL).map(([status, label]) => (
        <span key={status} className={`rounded border px-2 py-1 ${STATUS_CLASS[status]}`}>{label} {status.replaceAll("_", " ")}</span>
      ))}
      <span className="rounded border border-rose-200 bg-rose-100 px-2 py-1 text-rose-800">GAP Coverage gap</span>
      {coverage && <span className="rounded border border-amber-200 bg-amber-100 px-2 py-1 text-amber-900">SHORT Understaffed</span>}
      {coverage && <span className="rounded border border-teal-200 bg-teal-100 px-2 py-1 text-teal-800">BC Backup covered</span>}
      {coverage && <span className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-slate-500">— Not operating</span>}
      <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-800">All covered</span>
    </div>
  );
}

function PodSummary({ pod, employees, brands }) {
  if (!pod) return null;
  const members = employees.filter((employee) => employee.podId === pod.id);
  const lead = members.find((employee) => employee.isPodLead);
  const accounts = brands.filter((brand) => brand.podId === pod.id);
  return (
    <Card className="mb-4">
      <div className="text-base font-semibold text-ink">{pod.name}</div>
      <p className="mt-1 text-sm text-slate-600">
        Pod Lead: {lead ? `${lead.name} (${lead.code})` : "Unassigned"} · Team: {members.length} employees · Accounts: {accounts.length} brands
      </p>
    </Card>
  );
}

function openGap(slot, date, brand, process, conflicts, onGap) {
  if (!slot || !["UNCOVERED", "UNDERSTAFFED"].includes(slot.status)) return;
  onGap({
    date,
    brandId: brand.id,
    processId: process?.id || slot.processId,
    brandName: brand.name,
    processName: process?.name,
    conflict: conflicts.find((row) => row.date === date && row.brandId === brand.id && row.processId === (process?.id || slot.processId) && row.severity === "HARD"),
    slot,
  });
}

function DayGaps({ date, coverage, brands, processes, conflicts, onGap, onClose }) {
  const gaps = coverage.filter((slot) => slot.date === date && (slot.status === "UNCOVERED" || slot.status === "UNDERSTAFFED"));
  return (
    <div className="mt-4 rounded-md border border-line bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-sm font-semibold text-ink">{date} · {gaps.length} open coverage slot{gaps.length === 1 ? "" : "s"}</div>
        <Button variant="secondary" onClick={onClose}>Clear day</Button>
      </div>
      {gaps.length === 0 ? (
        <p className="text-sm text-slate-600">Every operating process is covered on this day.</p>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {gaps.map((slot) => {
            const brand = brands.find((row) => row.id === slot.brandId);
            const process = processes.find((row) => row.id === slot.processId);
            return (
              <button
                key={`${slot.brandId}-${slot.processId}`}
                type="button"
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-xs ${coverageTone(slot)}`}
                onClick={() => brand && openGap(slot, date, brand, process, conflicts, onGap)}
              >
                <span>{brand?.name || slot.brandId} · {process?.code || slot.processId}</span>
                <span className="font-semibold">{coverageLabel(slot)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DateHead({ dates, sticky = false, topClass = "top-0" }) {
  return dates.map((date) => (
    <th key={date} className={`bg-slate-50 px-1 py-2 text-center font-medium ${sticky ? `sticky ${topClass} z-20` : ""}`}>
      <div>{date.slice(8)}</div>
      <div className="text-[10px] font-normal text-slate-500">{weekdayLabel(date)}</div>
    </th>
  ));
}

function EmployeeMatrix({ dates, pods, employees, leads, entryMap, dailyHealth, focusDate, onSelect }) {
  return (
    <div className="roster-scroll rounded-lg border border-line bg-white shadow-sm">
      <table className="roster-table min-w-max text-left text-xs">
        <thead className="bg-slate-50">
          <tr>
            <th className="sticky left-0 top-0 z-30 min-w-[13rem] bg-slate-50 px-3 py-2">Employee / Pod</th>
            <DateHead dates={dates} sticky />
          </tr>
          <tr>
            <th className="sticky left-0 top-11 z-30 min-w-[13rem] bg-slate-50 px-3 py-2">Daily Coverage Health</th>
            {dailyHealth.map((day) => (
              <th key={day.date} className={`sticky top-11 z-20 px-1 py-2 text-center ${focusDate === day.date ? "bg-amber-50" : "bg-slate-50"}`}>
                <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[10px] font-semibold ${day.gaps ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"}`}>
                  {day.gaps || "✓"}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pods.map((pod, index) => {
            const members = employees.filter((employee) => employee.podId === pod.id);
            if (!members.length) return null;
            const color = POD_COLORS[index % POD_COLORS.length];
            const lead = (leads || employees).find((employee) => employee.podId === pod.id && employee.isPodLead);
            return (
              <FragmentPod key={pod.id} pod={pod} color={color} members={members} dates={dates} entryMap={entryMap} lead={lead} focusDate={focusDate} onSelect={onSelect} />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FragmentPod({ pod, color, members, dates, entryMap, lead, focusDate, onSelect }) {
  return (
    <>
      <tr>
        <td className="sticky left-0 z-10 min-w-[13rem] px-3 py-2 text-white" style={{ background: color }}>
          <div className="text-sm font-semibold">{pod.name}</div>
          <div className="text-[10px] font-normal text-white/80">Lead: {lead?.name || "Unassigned"} · {members.length} staff</div>
        </td>
        {dates.map((date) => (
          <td key={date} className="px-0.5 py-2" style={{ background: color }} />
        ))}
      </tr>
      {members.map((employee) => (
        <tr key={employee.id}>
          <td className="sticky left-0 z-10 min-w-[13rem] bg-white px-3 py-2 shadow-[2px_0_0_0_#e2e8f0]">
            <div className="whitespace-nowrap font-medium text-ink">{employee.name}</div>
            <div className="whitespace-nowrap text-[10px] text-slate-500">{employee.code}{employee.isPodLead ? " · LEAD" : ""}{employee.isFloater ? " · FLOATER" : ""}</div>
          </td>
          {dates.map((date) => {
            const entry = entryMap.get(`${employee.id}|${date}`);
            return (
              <td key={date} className={`relative z-0 px-0.5 py-0.5 ${focusDate === date ? "bg-amber-50" : "bg-white"}`}>
                <button
                  type="button"
                  className={`h-8 w-9 rounded border text-[10px] font-semibold ${STATUS_CLASS[entry?.status] || "border-line bg-white"}`}
                  onClick={() => entry && onSelect(entry)}
                >
                  {STATUS_LABEL[entry?.status] || "·"}
                </button>
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function CoverageBoards({ view, filterId, dates, brands, pods, processes, rules, assignments, employees, coverageMap, conflicts, onGap }) {
  const brandRows = brands.filter((brand) => view !== "brand" || !filterId || brand.id === filterId);
  const processFilter = view === "process" ? filterId : "";

  return (
    <div className="space-y-4">
      {brandRows.map((brand) => {
        const pod = pods.find((row) => row.id === brand.podId);
        const brandRules = rules.filter((rule) => rule.brandId === brand.id && (!processFilter || rule.processId === processFilter));
        if (!brandRules.length) return null;
        const primary = assignments.filter((row) => row.brandId === brand.id && row.allocationType === "PRIMARY");
        const backup = assignments.filter((row) => row.brandId === brand.id && row.allocationType === "BACKUP");
        const nameOf = (id) => employees.find((employee) => employee.id === id)?.name || id;
        return (
          <Card key={brand.id} className="roster-scroll-x">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-ink">{brand.name} <span className="font-mono text-xs text-slate-500">{brand.code}</span></h3>
                <p className="text-xs text-slate-500">{pod?.name} · Primary: {primary.map((row) => nameOf(row.employeeId)).filter((name, index, list) => list.indexOf(name) === index).join(", ") || "None"} · Backup: {backup.map((row) => nameOf(row.employeeId)).filter((name, index, list) => list.indexOf(name) === index).join(", ") || "None"}</p>
              </div>
              <StatusPill tone={primary.length > 1 ? "blue" : "slate"}>{primary.length > 1 ? "MULTI RESOURCE" : "SINGLE RESOURCE"}</StatusPill>
            </div>
            <table className="roster-table min-w-max text-left text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-30 min-w-[14rem] bg-white px-2 py-2">Process</th>
                  <DateHead dates={dates} sticky />
                </tr>
              </thead>
              <tbody>
                {brandRules.map((rule) => {
                  const process = processes.find((row) => row.id === rule.processId);
                  return (
                    <tr key={rule.id || `${rule.brandId}-${rule.processId}`}>
                      <td className="sticky left-0 z-10 min-w-[14rem] whitespace-nowrap bg-white px-2 py-2 shadow-[2px_0_0_0_#e2e8f0]">
                        <div className="font-medium">{process?.code} — {process?.name}</div>
                        <div className="text-[10px] text-slate-500">{rule.calendarType} · min {rule.minStaffing}</div>
                      </td>
                      {dates.map((date) => {
                        const slot = coverageMap.get(`${brand.id}|${rule.processId}|${date}`);
                        return (
                          <td key={date} className="px-0.5 py-0.5">
                            <button
                              type="button"
                              className={`min-w-[3.4rem] whitespace-nowrap rounded px-1 py-1 text-[10px] ${coverageTone(slot)}`}
                              onClick={() => openGap(slot, date, brand, process, conflicts, onGap)}
                            >
                              {coverageLabel(slot)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        );
      })}
    </div>
  );
}

function ProcessMatrix({ filterId, dates, brands, processes, rules, coverageMap, conflicts, onGap }) {
  const rows = brands.flatMap((brand) => rules
    .filter((rule) => rule.brandId === brand.id && (!filterId || rule.processId === filterId))
    .map((rule) => ({ brand, rule, process: processes.find((row) => row.id === rule.processId) })));

  return (
    <div className="roster-scroll rounded-lg border border-line bg-white shadow-sm">
      <table className="roster-table min-w-max text-left text-xs">
        <thead className="bg-slate-50">
          <tr>
            <th className="sticky left-0 top-0 z-30 min-w-[14rem] bg-slate-50 px-3 py-2">Brand · Process</th>
            <DateHead dates={dates} sticky />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ brand, rule, process }) => (
            <tr key={rule.id || `${brand.id}-${rule.processId}`}>
              <td className="sticky left-0 z-10 min-w-[14rem] whitespace-nowrap bg-white px-3 py-2 shadow-[2px_0_0_0_#e2e8f0]">
                <div className="font-medium text-ink">{brand.name}</div>
                <div className="text-[10px] text-slate-500">{process?.code} · {rule.calendarType}</div>
              </td>
              {dates.map((date) => {
                const slot = coverageMap.get(`${brand.id}|${rule.processId}|${date}`);
                return (
                  <td key={date} className="px-0.5 py-0.5">
                    <button
                      type="button"
                      className={`min-w-[3.4rem] whitespace-nowrap rounded px-1 py-1 text-[10px] ${coverageTone(slot)}`}
                      onClick={() => openGap(slot, date, brand, process, conflicts, onGap)}
                    >
                      {coverageLabel(slot)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmployeeCalendars({ dates, employees, pods, brands, processes, assignments, entries, onSelect }) {
  const sundayOffs = employees.map((employee) => entries.filter((entry) => entry.employeeId === employee.id && entry.status === "WEEKLY_OFF" && new Date(`${entry.date}T00:00:00Z`).getUTCDay() === 0).length);
  const sortedOffs = [...sundayOffs].sort((a, b) => a - b);
  const median = sortedOffs.length ? sortedOffs[Math.floor(sortedOffs.length / 2)] : 0;

  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">Showing {employees.length} employees · Weekly-off fairness uses Sunday offs against the current median of {median}.</p>
      <div className="grid gap-4 xl:grid-cols-2">
        {employees.map((employee) => {
          const rows = entries.filter((entry) => entry.employeeId === employee.id);
          const counts = Object.fromEntries(Object.keys(STATUS_LABEL).map((status) => [status, rows.filter((entry) => entry.status === status).length]));
          const sunOff = rows.filter((entry) => entry.status === "WEEKLY_OFF" && new Date(`${entry.date}T00:00:00Z`).getUTCDay() === 0).length;
          const pod = pods.find((row) => row.id === employee.podId);
          const assigned = assignments
            .filter((row) => row.employeeId === employee.id)
            .map((row) => `${brands.find((brand) => brand.id === row.brandId)?.name || row.brandId} (${processes.find((process) => process.id === row.processId)?.code || ""})`);
          const blanks = dates.length ? mondayIndex(dates[0]) : 0;
          return (
            <Card key={employee.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-ink">{employee.name}</div>
                  <div className="text-xs text-slate-500">
                    {employee.code}
                    {employee.isPodLead ? " · POD LEAD" : ""}
                    {employee.isFloater ? " · FLOATER" : ""}
                    {" · "}{pod?.name} · {employee.shift || "DAY"} · Pref off {OFF_DAYS[employee.preferredWeeklyOff] || employee.preferredWeeklyOff} ({employee.weeklyOffRule})
                  </div>
                  <div className="mt-1 text-xs text-slate-600">Assigned: {assigned.join(", ") || (employee.isFloater || employee.isPodLead ? "Floater / Unassigned" : "Unassigned")}</div>
                </div>
                <StatusPill tone={sunOff === 0 || sunOff < median ? "amber" : "green"}>{sunOff === 0 || sunOff < median ? "Low Sun Off" : "Fair"}</StatusPill>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <StatusPill tone="green">{counts.WORKING} W</StatusPill>
                <StatusPill>{counts.WEEKLY_OFF} WO</StatusPill>
                <StatusPill tone="blue">{counts.PUBLIC_HOLIDAY} PH</StatusPill>
                <StatusPill tone="amber">{counts.PLANNED_LEAVE} LV</StatusPill>
                <StatusPill>{counts.COMP_OFF} CO</StatusPill>
                <StatusPill tone="teal">{counts.BACKUP_COVERAGE} BC</StatusPill>
                <StatusPill>{sunOff} Sun Off</StatusPill>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day}>{day}</div>)}
                {Array.from({ length: blanks }).map((_, index) => <div key={`blank-${index}`} />)}
                {dates.map((date) => {
                  const entry = rows.find((row) => row.date === date);
                  return (
                    <button
                      key={date}
                      type="button"
                      className={`rounded border px-1 py-2 ${STATUS_CLASS[entry?.status] || "border-line"}`}
                      onClick={() => entry && onSelect(entry)}
                    >
                      <div>{date.slice(8)}</div>
                      <div className="font-semibold">{STATUS_LABEL[entry?.status] || "·"}</div>
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
