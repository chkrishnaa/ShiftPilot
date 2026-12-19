import { useEffect, useState } from "react";
import api, { apiError } from "../api/client";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusPill } from "../components/ui";

export default function ConflictsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);

  async function load() {
    try {
      const response = await api.get("/rosters/2026-12");
      setData(response.data.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  if (!data?.roster) return <EmptyState title="No roster yet" description="Generate a roster before reviewing conflicts." />;

  return (
    <div>
      <PageHeader title="Conflict engine" description="Hard constraints block publication. Soft warnings record preference overrides." />
      <div className="space-y-3">
        {data.conflicts.map((conflict) => (
          <Card key={conflict.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusPill tone={conflict.severity === "HARD" ? "red" : "amber"}>{conflict.severity}</StatusPill>
                  <span className="text-sm font-semibold text-ink">{conflict.conflictType.replaceAll("_", " ")}</span>
                  <span className="text-xs text-slate-500">{conflict.date}</span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{conflict.message}</p>
              </div>
              {conflict.suggestedResolutions?.length > 0 && (
                <Button variant="secondary" onClick={() => setActive(conflict)}>Resolve</Button>
              )}
            </div>
          </Card>
        ))}
      </div>
      {active && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <Card className="w-full max-w-lg">
            <h2 className="text-lg font-semibold">Recommended backups</h2>
            <p className="mt-1 text-sm text-slate-600">{active.message}</p>
            <div className="mt-4 space-y-2">
              {active.suggestedResolutions.map((candidate) => (
                <div key={candidate.employeeId} className="flex items-center justify-between rounded-md border border-line px-3 py-2">
                  <div>
                    <div className="text-sm font-medium">{candidate.name}</div>
                    <div className="text-xs text-slate-500">{candidate.reason}</div>
                  </div>
                  <Button
                    variant="tide"
                    onClick={async () => {
                      await api.post("/rosters/2026-12/assign-backup", {
                        date: active.date,
                        brandId: active.brandId,
                        processId: active.processId,
                        employeeId: candidate.employeeId,
                      });
                      setActive(null);
                      await load();
                    }}
                  >
                    Assign
                  </Button>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="secondary" onClick={() => setActive(null)}>Close</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
