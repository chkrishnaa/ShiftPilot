import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiError } from "../api/client";
import { Button, Field, inputClass } from "../components/ui";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit } = useForm({
    defaultValues: { email: "ops@shiftpilot.local", password: "Pilot@2026" },
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden bg-ink px-12 py-16 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="text-sm uppercase tracking-[0.18em] text-teal-200">ShiftPilot</div>
          <h1 className="mt-4 max-w-lg text-4xl font-semibold leading-tight">Plan coverage against real demand, not a blank calendar.</h1>
          <p className="mt-4 max-w-md text-slate-300">
            Generate monthly rosters, surface hard staffing gaps, and resolve leave impact with ranked backup recommendations.
          </p>
        </div>
        <p className="text-sm text-slate-400">Workforce Scheduling & Operations Intelligence</p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <form
          className="w-full max-w-md rounded-xl border border-line bg-white p-8 shadow-sm"
          onSubmit={handleSubmit(async (values) => {
            setBusy(true);
            setError("");
            try {
              await login(values.email, values.password);
              navigate("/");
            } catch (err) {
              setError(apiError(err));
            } finally {
              setBusy(false);
            }
          })}
        >
          <h2 className="text-2xl font-semibold text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-slate-600">Use a seeded operations or pod-lead account.</p>
          <div className="mt-6 space-y-4">
            <Field label="Email">
              <input className={inputClass} type="email" {...register("email", { required: true })} />
            </Field>
            <Field label="Password">
              <input className={inputClass} type="password" {...register("password", { required: true })} />
            </Field>
          </div>
          {error && <p className="mt-4 text-sm text-rose-700">{error}</p>}
          <Button className="mt-6 w-full" disabled={busy} type="submit">
            {busy ? "Signing in…" : "Continue"}
          </Button>
          <p className="mt-4 text-xs text-slate-500">Demo: ops@shiftpilot.local / Pilot@2026</p>
        </form>
      </section>
    </div>
  );
}
