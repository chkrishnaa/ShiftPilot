import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import api, { apiError } from "../api/client";
import { Button, Card, EmptyState, ErrorState, Field, LoadingState, PageHeader, StatusPill, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function EmployeesPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [pods, setPods] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const { register, handleSubmit, reset } = useForm();

  async function load() {
    setLoading(true);
    try {
      const [employees, podRows, processRows] = await Promise.all([
        api.get("/employees"),
        api.get("/pods"),
        api.get("/processes"),
      ]);
      setRows(employees.data.data);
      setPods(podRows.data.data);
      setProcesses(processRows.data.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openForm(employee) {
    setEditing(employee || {});
    reset(
      employee || {
        code: "",
        name: "",
        email: "",
        phone: "",
        podId: pods[0]?.id,
        jobTitle: "Associate",
        defaultWeeklyOff: 6,
        preferredWeeklyOff: 6,
        weeklyOffRule: "FIXED",
        employmentStatus: "ACTIVE",
        skillProcessIds: [],
      },
    );
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title="Employees"
        description="Manage people, weekly-off preferences, skills, and multi-brand assignments."
        actions={user.role === "OPS_MANAGER" && <Button onClick={() => openForm(null)}>Add employee</Button>}
      />
      {rows.length === 0 ? (
        <EmptyState title="No employees" description="Create the first employee record to start planning coverage." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Pod</th>
                <th className="px-4 py-3">Weekly off</th>
                <th className="px-4 py-3">Skills</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((employee) => (
                <tr key={employee.id} className="border-t border-line">
                  <td className="px-4 py-3 font-medium">{employee.code}</td>
                  <td className="px-4 py-3">
                    <div>{employee.name}</div>
                    <div className="text-xs text-slate-500">{employee.email}</div>
                  </td>
                  <td className="px-4 py-3">{employee.pod?.name}</td>
                  <td className="px-4 py-3">{WEEKDAYS[employee.preferredWeeklyOff]} · {employee.weeklyOffRule}</td>
                  <td className="px-4 py-3">{employee.skills.map((skill) => skill.process.code).join(", ")}</td>
                  <td className="px-4 py-3">
                    <StatusPill tone={employee.employmentStatus === "ACTIVE" ? "green" : "slate"}>{employee.employmentStatus}</StatusPill>
                  </td>
                  <td className="px-4 py-3">
                    {user.role === "OPS_MANAGER" && (
                      <button className="text-sm font-medium text-tide" onClick={() => openForm({ ...employee, skillProcessIds: employee.skills.map((skill) => skill.processId) })}>
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {editing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <form
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6"
            onSubmit={handleSubmit(async (values) => {
              const payload = {
                ...values,
                defaultWeeklyOff: Number(values.defaultWeeklyOff),
                preferredWeeklyOff: Number(values.preferredWeeklyOff),
                isFloater: Boolean(values.isFloater),
                skillProcessIds: Array.isArray(values.skillProcessIds) ? values.skillProcessIds : [values.skillProcessIds].filter(Boolean),
              };
              if (editing.id) await api.patch(`/employees/${editing.id}`, payload);
              else await api.post("/employees", payload);
              setEditing(null);
              await load();
            })}
          >
            <h2 className="text-lg font-semibold">{editing.id ? "Edit employee" : "Add employee"}</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <Field label="Employee ID"><input className={inputClass} {...register("code", { required: true })} /></Field>
              <Field label="Name"><input className={inputClass} {...register("name", { required: true })} /></Field>
              <Field label="Email"><input className={inputClass} {...register("email", { required: true })} /></Field>
              <Field label="Phone"><input className={inputClass} {...register("phone", { required: true })} /></Field>
              <Field label="Pod">
                <select className={inputClass} {...register("podId")}>
                  {pods.map((pod) => <option key={pod.id} value={pod.id}>{pod.name}</option>)}
                </select>
              </Field>
              <Field label="Job title"><input className={inputClass} {...register("jobTitle")} /></Field>
              <Field label="Default weekly off">
                <select className={inputClass} {...register("defaultWeeklyOff")}>{WEEKDAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}</select>
              </Field>
              <Field label="Preferred weekly off">
                <select className={inputClass} {...register("preferredWeeklyOff")}>{WEEKDAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}</select>
              </Field>
              <Field label="Weekly off rule">
                <select className={inputClass} {...register("weeklyOffRule")}><option>FIXED</option><option>ROTATIONAL</option></select>
              </Field>
              <Field label="Employment status">
                <select className={inputClass} {...register("employmentStatus")}><option>ACTIVE</option><option>ON_LEAVE</option><option>INACTIVE</option></select>
              </Field>
            </div>
            <div className="mt-3">
              <div className="mb-1 text-sm font-medium">Skills</div>
              <div className="flex flex-wrap gap-3">
                {processes.map((process) => (
                  <label key={process.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" value={process.id} {...register("skillProcessIds")} />
                    {process.code}
                  </label>
                ))}
              </div>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" {...register("isFloater")} /> Cross-trained floater</label>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
