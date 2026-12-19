import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import api, { apiError } from "../api/client";
import { Button, Card, ErrorState, Field, LoadingState, PageHeader, StatusPill, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export default function ProcessesPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset } = useForm();

  async function load() {
    try {
      const response = await api.get("/processes");
      setRows(response.data.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title="Processes"
        description="Customer support, cart conversion, retention, delivery exceptions, escalations, and custom queues."
        actions={user.role === "OPS_MANAGER" && <Button onClick={() => { reset({ isCustom: true }); setOpen(true); }}>Add process</Button>}
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((process) => (
          <Card key={process.id}>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-ink">{process.name}</h2>
              <StatusPill tone={process.isCustom ? "blue" : "slate"}>{process.code}</StatusPill>
            </div>
            <p className="mt-2 text-sm text-slate-600">{process.description}</p>
          </Card>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <form
            className="w-full max-w-md rounded-lg bg-white p-6"
            onSubmit={handleSubmit(async (values) => {
              await api.post("/processes", values);
              setOpen(false);
              await load();
            })}
          >
            <h2 className="text-lg font-semibold">Add process</h2>
            <div className="mt-4 space-y-3">
              <Field label="Code"><input className={inputClass} {...register("code", { required: true })} /></Field>
              <Field label="Name"><input className={inputClass} {...register("name", { required: true })} /></Field>
              <Field label="Description"><textarea className={inputClass} rows={3} {...register("description")} /></Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
