import { useEffect, useState } from "react";
import api, { apiError } from "../api/client";
import { Card, ErrorState, LoadingState, PageHeader } from "../components/ui";

export default function AuditPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/audit")
      .then((response) => setRows(response.data.data))
      .catch((err) => setError(apiError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="Audit log" description="Authentication, roster, leave, and configuration changes are recorded here." />
      <Card className="overflow-x-auto p-0">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className="px-4 py-3">{new Date(row.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3">{row.user?.name || "System"}</td>
                <td className="px-4 py-3">{row.action}</td>
                <td className="px-4 py-3">{row.entityType} {row.entityId}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
