import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import api, { apiError } from "../api/client";
import { Button, Card, ErrorState, Field, LoadingState, PageHeader, StatusPill, inputClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export default function BrandsPage() {
  const { user } = useAuth();
  const [brands, setBrands] = useState([]);
  const [pods, setPods] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset } = useForm();

  async function load() {
    try {
      const [brandRows, podRows, processRows] = await Promise.all([api.get("/brands"), api.get("/pods"), api.get("/processes")]);
      setBrands(brandRows.data.data);
      setPods(podRows.data.data);
      setProcesses(processRows.data.data);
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
        title="Brands"
        description="Each brand carries its own operating calendar, processes, and minimum staffing."
        actions={user.role === "OPS_MANAGER" && <Button onClick={() => { reset({ podId: pods[0]?.id, staffingModel: "DEDICATED" }); setOpen(true); }}>Add brand</Button>}
      />
      <div className="grid gap-4 xl:grid-cols-2">
        {brands.map((brand) => (
          <Card key={brand.id}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">{brand.name}</h2>
                <p className="text-sm text-slate-500">{brand.code} · {brand.pod.name}</p>
              </div>
              <StatusPill>{brand.staffingModel}</StatusPill>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              {brand.rules.map((rule) => (
                <div key={rule.id} className="flex justify-between rounded-md bg-slate-50 px-3 py-2">
                  <span>{rule.process.code} · {rule.calendarType.replaceAll("_", " ")}</span>
                  <span>Min {rule.minStaffing}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Assigned: {[...new Set(brand.assignments.map((row) => row.employee.name))].join(", ") || "None"}
            </p>
          </Card>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4">
          <form
            className="w-full max-w-lg rounded-lg bg-white p-6"
            onSubmit={handleSubmit(async (values) => {
              const brand = await api.post("/brands", values);
              if (values.processId) {
                await api.post("/rules", {
                  brandId: brand.data.data.id,
                  processId: values.processId,
                  calendarType: values.calendarType,
                  minStaffing: Number(values.minStaffing || 1),
                  dayMinStaffingOverrides: {},
                });
              }
              setOpen(false);
              await load();
            })}
          >
            <h2 className="text-lg font-semibold">Add brand</h2>
            <div className="mt-4 grid gap-3">
              <Field label="Brand name"><input className={inputClass} {...register("name", { required: true })} /></Field>
              <Field label="Brand code"><input className={inputClass} {...register("code", { required: true })} /></Field>
              <Field label="Pod">
                <select className={inputClass} {...register("podId")}>{pods.map((pod) => <option key={pod.id} value={pod.id}>{pod.name}</option>)}</select>
              </Field>
              <Field label="First process">
                <select className={inputClass} {...register("processId")}>{processes.map((process) => <option key={process.id} value={process.id}>{process.name}</option>)}</select>
              </Field>
              <Field label="Calendar">
                <select className={inputClass} {...register("calendarType")}>
                  <option value="ALWAYS_OPEN">Always open</option>
                  <option value="DAILY_EXCEPT_HOLIDAY">Daily except holiday</option>
                  <option value="MON_SAT_EXCEPT_HOLIDAY">Mon-Sat except holiday</option>
                </select>
              </Field>
              <Field label="Minimum staffing"><input className={inputClass} type="number" defaultValue={1} {...register("minStaffing")} /></Field>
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
