import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { apiError } from "../api/client";
import { Card, ErrorState, LoadingState, PageHeader, StatusPill } from "../components/ui";

const MONTH = "2026-12";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/dashboard", { params: { month: MONTH } })
      .then((response) => setData(response.data.data))
      .catch((err) => setError(apiError(err)));
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!data) return <LoadingState />;

  const cards = [
    ["Total employees", data.totalEmployees],
    ["Active employees", data.activeEmployees],
    ["Brands", data.totalBrands],
    ["Operational pods", data.operationalPods],
    ["Processes", data.totalProcesses],
    ["Monthly coverage", data.monthlyCoveragePercent == null ? "Not generated" : `${data.monthlyCoveragePercent}%`],
    ["Hard conflicts", data.hardConflicts],
    ["Soft warnings", data.softWarnings],
    ["Pending leaves", data.pendingLeaveRequests],
    ["Roster status", data.rosterPublicationStatus],
  ];

  return (
    <div>
      <PageHeader
        title="Operations dashboard"
        description="Every figure is calculated from MySQL records and the latest generated roster."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([label, value]) => (
          <Card key={label}>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-2 text-2xl font-semibold text-ink">{value}</div>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Daily coverage fill</h2>
          <StatusPill tone={data.hardConflicts ? "red" : "green"}>{data.hardConflicts} hard conflicts</StatusPill>
        </div>
        {data.coverageByDay.length === 0 ? (
          <p className="text-sm text-slate-600">Generate the December roster to populate coverage.</p>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.coverageByDay}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="required" fill="#cbd5e1" name="Required" />
                <Bar dataKey="filled" name="Filled">
                  {data.coverageByDay.map((day) => (
                    <Cell key={day.date} fill={day.filled >= day.required ? "#0F6E6B" : day.filled === 0 ? "#BE123C" : "#D97706"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
