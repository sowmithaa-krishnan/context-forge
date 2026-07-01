import React from 'react';
import { Cpu, Route, Clock3, CheckCircle2, AlertCircle } from 'lucide-react';

const WORKFLOW_LABELS = {
  general: 'General',
  programming: 'Programming',
  document: 'Document',
  search: 'Search',
  memory: 'Memory',
  reasoning: 'Reasoning',
  math: 'Math'
};

const WORKFLOW_COLORS = {
  general: 'border-slate-500/30 bg-slate-500/10 text-slate-200',
  programming: 'border-violet-500/30 bg-violet-500/10 text-violet-200',
  document: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200',
  search: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
  memory: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  reasoning: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  math: 'border-rose-500/30 bg-rose-500/10 text-rose-200'
};

export default function AgentActivityPanel({ selectedWorkflow, workflowMetadata, agentExecutions = [] }) {
  const workflow = selectedWorkflow || workflowMetadata?.routerWorkflow;
  const reason = workflowMetadata?.routerReason;
  const method = workflowMetadata?.routerMethod;
  const applicable = workflowMetadata?.applicableWorkflows || [];

  if (!workflow && agentExecutions.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-sm text-slate-500">
        Router Agent activity will appear here after you send a message.
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-3">
      <div className="mb-3 flex items-center gap-2">
        <Route className="h-4 w-4 text-cyan-300" />
        <p className="text-sm font-semibold text-white">Router & Agent Activity</p>
      </div>

      {workflow && (
        <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-500">Selected Workflow</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${WORKFLOW_COLORS[workflow] || WORKFLOW_COLORS.general}`}>
              {WORKFLOW_LABELS[workflow] || workflow}
            </span>
            {method && (
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-400">
                {method}
              </span>
            )}
          </div>
          {reason && <p className="mt-2 text-sm text-slate-400">{reason}</p>}
          {applicable.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {applicable.map((item) => (
                <span
                  key={item}
                  className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.15em] ${
                    item === workflow ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200' : 'border-white/10 bg-white/5 text-slate-500'
                  }`}
                >
                  {WORKFLOW_LABELS[item] || item}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {agentExecutions.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-500">Agent Executions</p>
          {agentExecutions.map((exec, index) => {
            const isError = exec.status === 'error';
            return (
              <div key={`${exec.agent}-${index}`} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl ${isError ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                  {isError ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Cpu className="h-3.5 w-3.5 text-slate-400" />
                      <p className="text-sm font-semibold text-white">{exec.agent}</p>
                    </div>
                    {exec.durationMs != null && (
                      <span className="flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                        <Clock3 className="h-3 w-3" />
                        {exec.durationMs} ms
                      </span>
                    )}
                  </div>
                  {exec.role && <p className="mt-0.5 text-[11px] text-slate-500">{exec.role}</p>}
                  {exec.workflow && (
                    <p className="mt-1 text-[11px] text-cyan-300">Workflow: {WORKFLOW_LABELS[exec.workflow] || exec.workflow}</p>
                  )}
                  {exec.error && <p className="mt-1 text-[11px] text-rose-300">{exec.error}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
