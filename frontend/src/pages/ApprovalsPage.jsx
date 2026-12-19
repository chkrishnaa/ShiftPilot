import { useEffect, useState } from "react";
import api, { apiError } from "../api/client";
import { Button, Card, ErrorState, LoadingState, PageHeader, StatusPill } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export default function ApprovalsPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setData((await api.get("/rosters/2026-12")).data.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function transition(action) {
    setError("");
    try {
      await api.post("/rosters/2026-12/transition", { action });
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div>
      <PageHeader title="Approval and publishing" description="Draft rosters move through pod review and operations approval. Hard conflicts block publication." />
      {error && <div className="mb-4"><ErrorState message={error} /></div>}
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill>{data?.roster?.status || "NOT_GENERATED"}</StatusPill>
          <span className="text-sm text-slate-600">Version {data?.roster?.version || "—"}</span>
          <span className="text-sm text-slate-600">{data?.metrics?.hardConflicts || 0} unresolved hard conflicts</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => transition("SUBMIT_REVIEW")}>Submit for review</Button>
          <Button variant="secondary" onClick={() => transition("POD_APPROVE")}>Record pod review</Button>
          {user.role === "OPS_MANAGER" && <Button variant="secondary" onClick={() => transition("OPS_APPROVE")}>Approve</Button>}
          {user.role === "OPS_MANAGER" && <Button onClick={() => transition("PUBLISH")}>Publish</Button>}
          {user.role === "OPS_MANAGER" && <Button variant="danger" onClick={() => transition("REOPEN")}>Reopen</Button>}
        </div>
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Change history</h2>
        <div className="mt-3 space-y-2 text-sm">
          {(data?.approvals || []).map((item) => (
            <div key={item.id} className="flex justify-between border-b border-line py-2">
              <span>{item.action} · {item.user.name}</span>
              <span className="text-slate-500">{new Date(item.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
