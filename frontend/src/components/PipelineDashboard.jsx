import React from 'react';
import {
  Terminal, Search, Layers, Cpu, FileJson,
  MessageSquare, CheckCircle2, Wrench,
  Activity, Zap, Map, History, Clock, AlertCircle
} from 'lucide-react';
import MetricsCard from './MetricsCard';

// Dynamically pick an icon for each node name
const STAGE_ICONS = {
  'Intent Classification': Map,
  'Memory Retrieval': History,
  'Conversation Retrieval': MessageSquare,
  'Document Retrieval': Search,
  'Vector Search': Layers,
  'Reranker': Zap,
  'Tool Agent': Wrench,
  'Prompt Builder': FileJson,
  'LLM Generation': Cpu,
  'Post Processing': Activity,
  'Save Response': CheckCircle2,
  'Store Memory': History,
};

const STAGE_COLORS = {
  'Intent Classification': 'text-purple-400',
  'Memory Retrieval': 'text-emerald-400',
  'Conversation Retrieval': 'text-blue-400',
  'Document Retrieval': 'text-orange-400',
  'Vector Search': 'text-cyan-400',
  'Reranker': 'text-yellow-400',
  'Tool Agent': 'text-rose-400',
  'Prompt Builder': 'text-indigo-400',
  'LLM Generation': 'text-pink-400',
  'Post Processing': 'text-gray-400',
  'Save Response': 'text-green-400',
  'Store Memory': 'text-teal-400',
};

function StatusDot({ status }) {
  if (status === 'running') {
    return <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse inline-block" />;
  }
  if (status === 'completed') {
    return <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />;
  }
  if (status === 'skipped') {
    return <span className="w-2 h-2 rounded-full bg-gray-600 inline-block" />;
  }
  return <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />;
}

function NodeCard({ stage, data = {}, color, Icon }) {
  const isSkipped = data.skipped === true || stage.status === 'skipped';
  return (
    <div className={`bg-white/5 border border-white/10 rounded-2xl p-3 transition-all ${isSkipped ? 'opacity-40' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {Icon && <Icon className={`w-3.5 h-3.5 ${color}`} />}
          <span className="text-[11px] font-bold text-white uppercase tracking-wider">{stage.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <StatusDot status={stage.status} />
          {stage.duration !== undefined && (
            <span className={`text-[10px] font-mono font-bold ${color}`}>{stage.duration} ms</span>
          )}
        </div>
      </div>
      {Object.keys(data).length > 0 && !isSkipped && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[10px]">
          {Object.entries(data).filter(([k]) => k !== 'skipped').map(([k, v]) => (
            <div key={k} className="flex gap-1 items-center">
              <span className="text-gray-500 capitalize">{k}:</span>
              <span className="text-gray-200 font-mono truncate max-w-[80px]">{String(v)}</span>
            </div>
          ))}
        </div>
      )}
      {isSkipped && (
        <div className="flex items-center gap-1 text-[10px] text-gray-500">
          <AlertCircle className="w-3 h-3" /> {data.reason || 'Skipped — not required for this intent'}
        </div>
      )}
    </div>
  );
}

export default function PipelineDashboard({ pipelineData }) {
  if (!pipelineData) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-600 gap-4 opacity-50 p-8">
        <Activity className="w-12 h-12 animate-pulse" />
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-widest mb-1">Explainable AI Pipeline Idle</p>
          <p className="text-[10px]">Awaiting query to start execution...</p>
        </div>
      </div>
    );
  }

  // Build stage list from SSE events (agentExecutions map) OR from legacy flat structure
  const agentExecutions = pipelineData.agentExecutions || {};

  // Normalise: each key in agentExecutions maps to { stage, status, duration, ...extraData }
  // Stage order follows the actual DAG path taken
  const executedStages = Object.entries(agentExecutions).map(([key, val]) => ({
    name: val.stage || key,
    status: val.status || 'completed',
    duration: val.duration,
    data: val
  }));

  const totalTime = executedStages.reduce((acc, s) => acc + (s.duration || 0), 0);
  const intentStage = executedStages.find(s => s.name === 'Intent Classification');
  const confidence = intentStage?.data?.confidence || pipelineData.confidenceScore || '—';

  return (
    <div className="space-y-6 h-full overflow-y-auto custom-scroll pr-4 pb-10">

      {/* ── Top Metrics ── */}
      <div className="grid grid-cols-2 gap-3">
        <MetricsCard label="Total Latency" value={totalTime} unit="ms" icon={Activity} color="yellow" />
        <MetricsCard label="Routing Confidence" value={confidence} unit="" icon={CheckCircle2} color="emerald" />
      </div>

      {/* ── Latency Breakdown ── */}
      {executedStages.length > 0 && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-3">
            <Clock className="w-4 h-4 text-yellow-400" />
            <h3 className="text-xs font-bold text-yellow-400 uppercase tracking-widest">Per-Node Latency (ms)</h3>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {executedStages.map((s, idx) => {
              const color = STAGE_COLORS[s.name] || 'text-gray-300';
              return (
                <div key={idx} className="bg-white/2 p-2 rounded-xl border border-white/5">
                  <div className="text-[8px] text-gray-500 uppercase font-bold truncate">{s.name.replace(' Agent', '').replace(' Retrieval', '')}</div>
                  <div className={`text-xs font-mono font-bold ${color}`}>
                    {s.duration !== undefined ? `${s.duration}` : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Dynamic DAG Execution Trace ── */}
      <div className="flex items-center gap-2 px-2 mt-8 mb-4">
        <Terminal className="w-4 h-4 text-blue-500" />
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">
          Conditional Execution Path ({executedStages.length} nodes fired)
        </h2>
      </div>

      {executedStages.length === 0 ? (
        <div className="text-center py-10 text-gray-600 text-xs">No pipeline stages recorded yet.</div>
      ) : (
        <div className="space-y-3 relative">
          {/* Vertical timeline connector */}
          <div className="absolute left-4 top-0 bottom-0 w-px bg-white/5 z-0" />
          {executedStages.map((stage, idx) => {
            const Icon = STAGE_ICONS[stage.name] || Activity;
            const color = STAGE_COLORS[stage.name] || 'text-gray-300';
            return (
              <div key={idx} className="relative pl-8">
                <div className={`absolute left-3 top-3.5 w-2.5 h-2.5 rounded-full border-2 border-current ${color} bg-[#0d1117] z-10`} />
                <NodeCard stage={stage} data={stage.data} color={color} Icon={Icon} />
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
