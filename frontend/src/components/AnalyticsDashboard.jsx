import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles, Brain, Search, RefreshCw, MessageSquare, Clock3, ShieldCheck, Layers, Database, Cpu, FileText } from 'lucide-react';
import AgentActivityPanel from './AgentActivityPanel';

export default function AnalyticsDashboard({ pipelineData, sessionId, lastResult }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const stageStatus = (stageData) => stageData?.status || 'pending';
  const stageLatency = (stageData) => stageData?.duration ?? stageData?.latency ?? '—';

  const selectedWorkflow = pipelineData?.selectedWorkflow || lastResult?.selectedWorkflow || pipelineData?.intentClassification?.workflow;
  const routerReason = pipelineData?.workflowMetadata?.routerReason || pipelineData?.intentClassification?.reason;

  const processSections = [
    {
      title: 'Question Classification',
      icon: Brain,
      detail: routerReason || pipelineData?.intentClassification?.intent || 'Awaiting classification',
      value: selectedWorkflow || pipelineData?.intentClassification?.selectedRoute || 'Pending'
    },
    {
      title: 'Memory Retrieval',
      icon: Database,
      detail: pipelineData?.memoryRetrieval?.count ? `${pipelineData.memoryRetrieval.count} memories surfaced` : 'No memory retrieved yet',
      value: stageStatus(pipelineData?.memoryRetrieval)
    },
    {
      title: 'Document Retrieval',
      icon: Search,
      detail: pipelineData?.retrieval?.candidates ? `${pipelineData.retrieval.candidates} chunks considered` : 'Waiting for documents',
      value: stageStatus(pipelineData?.retrieval)
    },
    {
      title: 'Reranking',
      icon: RefreshCw,
      detail: pipelineData?.reranking?.after ? `Reduced to ${pipelineData.reranking.after} top selections` : 'No reranking results yet',
      value: stageStatus(pipelineData?.reranking)
    },
    {
      title: 'Response Generation',
      icon: MessageSquare,
      detail: pipelineData?.llmGeneration?.status ? 'Generation requested successfully' : 'Waiting for model output',
      value: stageStatus(pipelineData?.llmGeneration)
    },
    {
      title: 'Latency',
      icon: Clock3,
      detail: 'End-to-end response timing',
      value: pipelineData?.performanceMetrics?.totalResponseTime ? `${pipelineData.performanceMetrics.totalResponseTime} ms` : 'Pending'
    },
    {
      title: 'Confidence',
      icon: ShieldCheck,
      detail: lastResult?.confidence || pipelineData?.confidence || 'Awaiting feedback',
      value: lastResult?.confidenceScore ? `${Math.round(lastResult.confidenceScore * 100)}%` : '—'
    },
    {
      title: 'Agent Execution',
      icon: Cpu,
      detail: pipelineData?.agentExecutions?.length
        ? `${pipelineData.agentExecutions.length} agents executed`
        : 'Multi-agent orchestration in progress',
      value: selectedWorkflow ? `${selectedWorkflow} workflow` : (pipelineData ? 'Live' : 'Idle')
    }
  ];

  const executionStages = [
    { name: 'Orchestrator', status: stageStatus(pipelineData?.intentClassification), latency: stageLatency(pipelineData?.intentClassification), description: 'Routes the request and chooses retrieval strategy.' },
    { name: 'Memory Agent', status: stageStatus(pipelineData?.memoryRetrieval), latency: stageLatency(pipelineData?.memoryRetrieval), description: 'Surfaces persistent memories and conversation history.' },
    { name: 'Retrieval Agent', status: stageStatus(pipelineData?.retrieval), latency: stageLatency(pipelineData?.retrieval), description: 'Fetches grounded document context when available.' },
    { name: 'Response Agent', status: stageStatus(pipelineData?.llmGeneration), latency: stageLatency(pipelineData?.llmGeneration), description: 'Drafts the final answer and packages the response.' },
    { name: 'Completed', status: pipelineData ? 'completed' : 'pending', latency: pipelineData?.performanceMetrics?.totalResponseTime ? `${pipelineData.performanceMetrics.totalResponseTime} ms` : '—', description: 'The run is now ready for review.' }
  ];

  return (
    <div className="flex h-full flex-col">
      <button
        onClick={() => setIsExpanded((value) => !value)}
        className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-cyan-500/10">
            <Sparkles className="h-4 w-4 text-cyan-300" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">AI Process</p>
            <p className="text-[11px] text-slate-500">Explainable orchestration</p>
          </div>
        </div>
        {isExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
      </button>

      {isExpanded ? (
        <div className="mt-3 flex-1 overflow-y-auto pr-1">
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {processSections.map(({ title, icon: Icon, detail, value }) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-cyan-300" />
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-400">{title}</p>
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-200">{detail}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{value}</p>
                </div>
              ))}
            </div>

            <AgentActivityPanel
              selectedWorkflow={selectedWorkflow}
              workflowMetadata={pipelineData?.workflowMetadata || lastResult?.workflowMetadata}
              agentExecutions={pipelineData?.agentExecutions || lastResult?.agentExecutions || []}
            />

            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-3">
              <div className="mb-3 flex items-center gap-2">
                <Layers className="h-4 w-4 text-cyan-300" />
                <p className="text-sm font-semibold text-white">Agent Execution Timeline</p>
              </div>
              <div className="space-y-2">
                {executionStages.map((stage, index) => (
                  <div key={stage.name} className="relative">
                    {index < executionStages.length - 1 && <div className="absolute left-[15px] top-9 h-[calc(100%-8px)] w-px bg-white/10" />}
                    <div className={`flex gap-3 rounded-2xl border p-3 ${stage.status === 'completed' || stage.status === 'running' ? 'border-cyan-500/20 bg-cyan-500/10' : 'border-white/10 bg-white/[0.03]'}`}>
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl ${stage.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300' : stage.status === 'running' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-white/10 text-slate-400'}`}>
                        {stage.status === 'completed' ? <ShieldCheck className="h-4 w-4" /> : <Cpu className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-white">{stage.name}</p>
                          <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500">{stage.latency}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-400">{stage.description}</p>
                        <div className="mt-2 flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                          <span className={`rounded-full px-2 py-1 ${stage.status === 'completed' ? 'bg-emerald-500/15 text-emerald-300' : stage.status === 'running' ? 'bg-cyan-500/15 text-cyan-300' : 'bg-white/10 text-slate-400'}`}>
                            {stage.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4 text-cyan-300" />
                <p className="text-sm font-semibold text-white">Performance Snapshot</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { label: 'Total Latency', value: pipelineData?.performanceMetrics?.totalResponseTime ? `${pipelineData.performanceMetrics.totalResponseTime} ms` : 'Pending' },
                  { label: 'Memory Time', value: pipelineData?.memoryRetrieval?.duration ? `${pipelineData.memoryRetrieval.duration} ms` : 'Pending' },
                  { label: 'Retrieval Time', value: pipelineData?.retrieval?.duration ? `${pipelineData.retrieval.duration} ms` : 'Pending' },
                  { label: 'Generation Time', value: pipelineData?.llmGeneration?.duration ? `${pipelineData.llmGeneration.duration} ms` : 'Pending' }
                ].map((metric) => (
                  <div key={metric.label} className="rounded-2xl border border-white/10 bg-slate-950/70 p-3">
                    <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">{metric.label}</p>
                    <p className="mt-1 text-sm font-semibold text-white">{metric.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.03] p-4 text-sm text-slate-500">
          Run a prompt to reveal the AI process, memory retrieval, and execution timeline.
        </div>
      )}
    </div>
  );
}
