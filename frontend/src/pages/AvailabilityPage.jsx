import { useEffect, useState } from "react";
import api, { apiError } from "../api/client";
import { Button, Card, ErrorState, LoadingState, PageHeader, StatusPill } from "../components/ui";

export default function AvailabilityPage() {
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const [leaveRows, holidayRows] = await Promise.all([api.get("/leaves"), api.get("/holidays")]);
      setLeaves(leaveRows.data.data);
      setHolidays(holidayRows.data.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function decide(id, action) {
    setMessage("");
    try {
      const response = await api.post(`/leaves/${id}/${action}`);
      if (action === "approve") {
        const data = response.data.data;
        setMessage(
          `Leave approved for ${data.leave.employee.name}. Affected brands: ${data.affectedBrands.join(", ")}. Hard conflicts now ${data.roster?.metrics?.hardConflicts ?? "n/a"}.`,
        );
      }
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="Availability and leave" description="Approving leave after roster generation immediately recalculates coverage and conflicts." />
      {message && <Card className="mb-4 border-teal-200 bg-teal-50 text-sm text-teal-900">{message}</Card>}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Request</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((leave) => (
                <tr key={leave.id} className="border-t border-line">
                  <td className="px-4 py-3 font-medium">{leave.code}</td>
                  <td className="px-4 py-3">{leave.employee.name}</td>
                  <td className="px-4 py-3">{leave.startDate} → {leave.endDate}</td>
                  <td className="px-4 py-3">{leave.type.replaceAll("_", " ")}</td>
                  <td className="px-4 py-3"><StatusPill tone={leave.status === "PENDING" ? "amber" : leave.status === "APPROVED" ? "green" : "slate"}>{leave.status}</StatusPill></td>
                  <td className="px-4 py-3">
                    {leave.status === "PENDING" && (
                      <div className="flex gap-2">
                        <Button variant="tide" onClick={() => decide(leave.id, "approve")}>Approve</Button>
                        <Button variant="secondary" onClick={() => decide(leave.id, "reject")}>Reject</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <h2 className="font-semibold text-ink">Public holidays</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {holidays.map((holiday) => (
              <li key={holiday.id} className="flex justify-between border-b border-line py-2">
                <span>{holiday.name}</span>
                <span className="text-slate-500">{holiday.date}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
