import type { ClmRecord } from "../../api/clm";
import { ArrowRight, Check, Circle } from "lucide-react";
import { rfqClmLifecycleView, rfqClmWorkflowView } from "../../utils/rfqClmWorkflow";

export const rfqContractPhase = (record: ClmRecord) => rfqClmWorkflowView(record)?.phase;

export default function RfqContractWorkflow({ record }: { record: ClmRecord }) {
  const lifecycle = rfqClmLifecycleView(record);
  if (!lifecycle) return null;
  const { current, next, steps, paused } = lifecycle;
  return (
    <section aria-label="RFQ contract workflow" className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="text-sm font-bold text-slate-900">Contract Lifecycle</h2>
        <span className="text-xs text-slate-500 font-medium">Stage progression and responsibility</span>
      </div>

      <dl aria-live="polite" aria-atomic="true" className="mt-3.5 grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 border-b border-slate-100 pb-4 text-xs">
        <div className="min-w-0">
          <dt className="text-slate-500 font-medium">Current status</dt>
          <dd className="mt-1 break-words text-sm font-bold text-slate-900">{current.status}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-slate-500 font-medium">Current stage</dt>
          <dd className="mt-1 break-words text-sm font-bold text-slate-900">{current.stage}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-slate-500 font-medium">Current responsibility</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{current.owner}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-slate-500 font-medium">Next status / stage</dt>
          <dd className="mt-1 break-words text-sm font-medium text-slate-800">
            {next?.stage || (current.phase === "completed" ? "No further stages" : "No next stage scheduled")}
            {next && (
              <>
                <span className="mt-0.5 block text-xs font-normal text-slate-500">
                  {next.status !== next.stage ? next.status : "Final stage"}
                </span>
                <span className="mt-0.5 block text-xs font-normal text-slate-500">
                  Responsible: {next.owner}
                </span>
              </>
            )}
          </dd>
        </div>
      </dl>

      {/* Horizontal Stepper (Desktop / Tablet) & Vertical Stack (Mobile) */}
      <ol
        aria-label="Contract lifecycle stages"
        className="mt-5 grid min-w-0 grid-cols-1 md:grid-cols-6 gap-3 md:gap-2 relative"
      >
        {steps.map((step) => {
          const active = step.state === "current";
          const done = step.state === "completed" || (active && step.phase === "completed");
          const Icon = done ? Check : active ? ArrowRight : Circle;

          return (
            <li
              key={step.phase}
              data-phase={step.phase}
              data-state={step.state}
              aria-current={active ? "step" : undefined}
              className={`flex flex-col justify-between rounded-lg border p-3 transition-all relative ${
                active
                  ? "border-[#1554D1] bg-[#EEF4FF]/50 ring-1 ring-blue-200"
                  : step.state === "next"
                  ? "border-blue-200 bg-white shadow-2xs"
                  : done
                  ? "border-slate-200 bg-slate-50/50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? "bg-emerald-600 text-white"
                        : active
                        ? "bg-[#1554D1] text-white ring-2 ring-blue-200"
                        : step.state === "next"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  {active ? (
                    <span className="rounded bg-[#1554D1] px-1.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                      CURRENT
                    </span>
                  ) : step.state === "next" ? (
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800 uppercase tracking-wider">
                      NEXT
                    </span>
                  ) : (
                    <span className="sr-only">
                      {step.state === "completed" ? "Completed" : step.state === "blocked" ? "Blocked" : "Upcoming"}
                    </span>
                  )}
                </div>

                <span
                  className={`block text-xs font-bold leading-tight ${
                    active ? "text-[#1554D1]" : done ? "text-slate-900" : "text-slate-700"
                  }`}
                >
                  {step.stage}
                </span>
              </div>

              <p className="mt-2 text-[11px] text-slate-500 font-medium truncate" title={step.owner}>
                {step.owner}
              </p>
            </li>
          );
        })}
      </ol>

      {current.instruction && (
        <div className={`mt-4 rounded-lg p-3 text-xs font-medium border ${
          paused ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-600"
        }`}>
          {current.instruction}
        </div>
      )}
    </section>
  );
}
