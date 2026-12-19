import { useEffect, useState } from "react";
import api, { apiError } from "../api/client";
import { Card, ErrorState, LoadingState, PageHeader, StatusPill } from "../components/ui";

export default function PodsPage() {
  const [pods, setPods] = useState([]);
  const [roster, setRoster] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get("/pods"), api.get("/rosters/2026-12", { params: { view: "company" } })])
      .then(([podResponse, rosterResponse]) => {
        setPods(podResponse.data.data);
        setRoster(rosterResponse.data.data);
      })
      .catch((err) => setError(apiError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="Pods" description="Pod leads, membership, and coverage pressure from the current roster." />
      <div className="grid gap-4 xl:grid-cols-2">
        {pods.map((pod) => {
          const brandIds = new Set(pod.brands.map((brand) => brand.id));
          const gaps = (roster?.coverage || []).filter((slot) => brandIds.has(slot.brandId) && ["UNCOVERED", "UNDERSTAFFED"].includes(slot.status));
          return (
            <Card key={pod.id}>
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-ink">{pod.name}</h2>
                  <p className="text-sm text-slate-500">Lead: {pod.lead?.name || "Unassigned"}</p>
                </div>
                <StatusPill tone={gaps.length ? "amber" : "green"}>{gaps.length} open gaps</StatusPill>
              </div>
              <p className="mt-3 text-sm text-slate-600">{pod.employees.length} employees · {pod.brands.length} brands</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {pod.employees.map((employee) => (
                  <StatusPill key={employee.id} tone={employee.isFloater ? "teal" : "slate"}>{employee.name}</StatusPill>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
