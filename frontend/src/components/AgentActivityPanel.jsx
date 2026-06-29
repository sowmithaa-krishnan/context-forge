import React from 'react';
import { Bot, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const AGENT_COLORS = {
  'Orchestrator Agent': 'text-blue-400 border-blue-500/30 bg-blue-500/10',
  'Router Agent': 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
  'Memory Agent': 'text-purple-400 border-purple-500/30 bg-purple-500/10',
  'Retrieval Agent': 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  'Programming Agent': 'text-orange-400 border-orange-500/30 bg-orange-500/10',
  'Document Agent': 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
  'General Agent': 'text-gray-400 border-gray-500/30 bg-gray-500/10',
  'Response Agent': 'text-pink-400 border-pink-500/30 bg-pink-500/10'
};

export default function AgentActivityPanel({ agentExecutions = [], workflowMetadata, selectedWorkflow }) {
  const workflow = selectedWorkflow || workflowMetadata?.routerWorkflow;

  if (!agentExecutions?.length && !workflow) {
    return (
      <div className="text-center py-8 text-gray-600 text-xs">
        Agent activity appears after a chat message runs through LangGraph.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Bot className="w-4 h-4 text-blue-400" />
        <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Agent Activity</h3>
      </div>

      {workflow && (
        <div className="p-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5">
          <div className="text-[10px] text-gray-500 uppercase">Selected Workflow</div>
          <div className="text-lg font-bold text-cyan-300 capitalize">{workflow}</div>
          {workflowMetadata?.routerReason && (
            <p className="text-[10px] text-gray-500 mt-1">{workflowMetadata.routerReason}</p>
          )}
          {workflowMetadata?.routerMethod && (
            <span className="inline-block mt-2 text-[9px] px-2 py-0.5 rounded bg-white/5 text-gray-400 uppercase">
              via {workflowMetadata.routerMethod}
            </span>
          )}
        </div>
      )}

      <div className="space-y-2 max-h-72 overflow-y-auto custom-scroll">
        {agentExecutions.map((exec, i) => {
          const style = AGENT_COLORS[exec.agent] || 'text-gray-300 border-white/10 bg-white/5';
          const isError = exec.status === 'error';
          return (
            <div key={i} className={`p-3 rounded-lg border text-xs ${style}`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">{exec.agent}</span>
                {isError ? (
                  <AlertCircle className="w-3 h-3 text-red-400" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                )}
              </div>
              <div className="text-[10px] opacity-70 mt-1">{exec.role}</div>
              {exec.durationMs != null && (
                <div className="text-[10px] mt-1 font-mono">{exec.durationMs}ms</div>
              )}
              {exec.workflow && (
                <div className="text-[10px] mt-1">workflow: {exec.workflow}</div>
              )}
              {exec.error && <div className="text-[10px] text-red-400 mt-1">{exec.error}</div>}
            </div>
          );
        })}
        {agentExecutions.length === 0 && (
          <div className="flex items-center gap-2 text-gray-500 text-xs">
            <Loader2 className="w-3 h-3 animate-spin" /> Waiting for agent executions...
          </div>
        )}
      </div>
    </div>
  );
}
