import React from 'react';
import {
  Terminal, Search, Layers, Cpu, FileJson,
  MessageSquare, History, RefreshCw, Zap,
  Activity, Database, ShieldCheck, Shield,
  GitBranch, FileText, BookOpen, Eye, CheckCircle2, TrendingDown
} from 'lucide-react';
import PipelineStage from './PipelineStage';
import MetricsCard from './MetricsCard';

export default function PipelineDashboard({ pipelineData }) {
  const [benchmarks, setBenchmarks] = React.useState(null);
  const [isBenchmarking, setIsBenchmarking] = React.useState(false);

  const runBenchmark = async () => {
    setIsBenchmarking(true);
    try {
      const r = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ k: 5, topK: 15 })
      });
      const data = await r.json();
      setBenchmarks(data);
    } catch (e) {
      console.error("Benchmark failed", e);
    } finally {
      setIsBenchmarking(false);
    }
  };

  if (!pipelineData) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-600 gap-4 opacity-50 p-8">
        <Activity className="w-12 h-12 animate-pulse" />
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-widest mb-1">RAG Pipeline Idle</p>
          <p className="text-[10px]">Awaiting query to start transparency engine...</p>
        </div>
      </div>
    );
  }

  const {
    intentClassification, queryRewrite, memoryRetrieval,
    retrieval, reranking, compression, tokenBudget,
    promptBuilder, llmGeneration, memoryUpdate, evaluation,
    // New features
    answerVerification, parallelRetrieval, summaryMemory, explainability
  } = pipelineData;

  // ── Timing computations ──
  const retrievalTime = retrieval?.duration || retrieval?.timeMs || 0;
  const rerankTime = reranking?.duration || 0;
  const compressionTime = compression?.duration || 0;
  const memoryTime = (memoryRetrieval?.duration || 0) + (memoryUpdate?.duration || 0);
  const llmTime = llmGeneration?.duration || llmGeneration?.generationTime || 0;
  const verificationTime = answerVerification?.duration || 0;

  const totalTime = (intentClassification?.duration || 0) +
    (queryRewrite?.duration || 0) +
    (memoryRetrieval?.duration || 0) +
    (retrieval?.duration || 0) +
    (reranking?.duration || 0) +
    (compression?.duration || 0) +
    (tokenBudget?.duration || 0) +
    (promptBuilder?.duration || 0) +
    (llmGeneration?.duration || 0) +
    (answerVerification?.duration || 0) +
    (memoryUpdate?.duration || 0);

  const tokenUsage = tokenBudget?.usage?.totalTokens || 0;
  const retrievedChunks = retrieval?.candidates || 0;
  const retrievedMemories = memoryRetrieval?.count || 0;

  // Feature 1: Verified confidence
  const verifiedConfidence = answerVerification?.verifiedConfidence ?? pipelineData?.verifiedConfidence ?? null;
  const confColor = verifiedConfidence >= 70 ? 'text-emerald-400' : verifiedConfidence >= 40 ? 'text-yellow-400' : 'text-red-400';
  const confBg = verifiedConfidence >= 70 ? 'from-emerald-500/10 to-teal-500/10 border-emerald-500/20' : verifiedConfidence >= 40 ? 'from-yellow-500/10 to-amber-500/10 border-yellow-500/20' : 'from-red-500/10 to-rose-500/10 border-red-500/20';

  // Feature 2: Parallel gain
  const parallelGainPct = parallelRetrieval?.latencyReductionPct || 0;
  const parallelGainMs = parallelRetrieval?.latencyReductionMs || 0;

  // Feature 3: Summary memory
  const summaryCount = summaryMemory?.summaryCount || 0;
  const savedTokens = summaryMemory?.savedTokens || 0;
  const reductionPct = summaryMemory?.reductionPct || 0;

  const getDecisionText = (route) => {
    switch (route) {
      case 'DIRECT_LLM': return 'Skip Retrieval (Direct LLM)';
      case 'MEMORY_RETRIEVAL': return 'Retrieve Memory';
      case 'DOCUMENT_RETRIEVAL': return 'Retrieve Documents';
      case 'MIXED_RETRIEVAL': return 'Retrieve Memory & Documents';
      case 'WEB_RETRIEVAL': return 'Website Ingestion (Skip Document Retrieval)';
      default: return route || 'Awaiting Routing...';
    }
  };

  const getRiskStyle = (risk) => {
    switch ((risk || '').toUpperCase()) {
      case 'LOW': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'MEDIUM': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30';
      case 'HIGH': return 'bg-red-500/10 text-red-400 border-red-500/30';
      default: return 'bg-white/5 text-gray-500 border-white/10';
    }
  };

  const getMethodStyle = (method) => {
    if (!method) return 'bg-white/5 text-gray-400 border-white/10';
    const m = method.toLowerCase();
    if (m.includes('vector')) return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    if (m.includes('bm25') || m.includes('keyword')) return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    if (m.includes('memory') || m.includes('cross')) return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    if (m.includes('summary')) return 'bg-teal-500/10 text-teal-400 border-teal-500/20';
    return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
  };

  return (
    <div className="space-y-6 h-full overflow-y-auto custom-scroll pr-4 pb-10">

      {/* ══════════════════════════════════════════
          EXPLAINABILITY DECISION ENGINE
         ══════════════════════════════════════════ */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/5 pb-3">
          <Activity className="w-4 h-4 text-purple-400" />
          <h3 className="text-xs font-bold text-purple-400 uppercase tracking-widest">Explainability Decision Engine</h3>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1 bg-white/2 p-3 rounded-xl border border-white/5">
            <span className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Classification Intent</span>
            <div className="text-sm font-semibold text-gray-200">{intentClassification?.intent || 'Awaiting...'}</div>
          </div>
          <div className="space-y-1 bg-white/2 p-3 rounded-xl border border-white/5">
            <span className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Routing Decision</span>
            <div className="text-sm font-semibold text-blue-400">{getDecisionText(intentClassification?.selectedRoute)}</div>
          </div>
          <div className="space-y-1 bg-white/2 p-3 rounded-xl border border-white/5">
            <span className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Strategy Route</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20 font-mono mt-1">
              {intentClassification?.selectedRoute || 'Awaiting...'}
            </span>
          </div>
          <div className="space-y-1 bg-white/2 p-3 rounded-xl border border-white/5">
            <span className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Intent Confidence</span>
            <div className="text-sm font-mono font-bold text-emerald-400">
              {intentClassification?.confidence ? `${(intentClassification.confidence * 100).toFixed(0)}%` : 'Awaiting...'}
            </div>
          </div>
        </div>

        {intentClassification?.reason && (
          <div className="bg-black/30 p-3 rounded-xl border border-white/5 text-xs text-gray-400 leading-relaxed">
            <span className="text-purple-400 font-bold">Decision Reason:</span> {intentClassification.reason}
          </div>
        )}

        <div className="pt-3 border-t border-white/5">
          <span className="text-[9px] text-gray-500 uppercase font-bold tracking-wider mb-2 block">Decision Context Metrics</span>
          <div className="grid grid-cols-5 gap-2 text-center text-[10px] font-mono">
            {[
              { label: 'Memories', val: retrievedMemories, col: 'text-gray-300' },
              { label: 'Documents', val: retrievedChunks, col: 'text-gray-300' },
              { label: 'Reranked', val: reranking?.after || 0, col: 'text-gray-300' },
              { label: 'Selected', val: (pipelineData?.documentCount || 0) + (pipelineData?.memoryCount || 0), col: 'text-gray-300' },
              { label: 'Summaries', val: summaryCount, col: 'text-teal-400' }
            ].map(({ label, val, col }) => (
              <div key={label} className="bg-white/2 p-2 rounded-lg border border-white/5">
                <div className="text-[8px] text-gray-500 uppercase">{label}</div>
                <div className={`font-bold mt-0.5 ${col}`}>{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════
          FEATURE 1: VERIFIED ANSWER CONFIDENCE
         ══════════════════════════════════════════ */}
      {verifiedConfidence !== null && (
        <div className={`bg-gradient-to-r ${confBg} border rounded-2xl p-5`}>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-widest text-gray-300">Verified Answer Confidence</span>
              </div>
              <div className="text-[10px] text-gray-500">
                avg(Relevance + Faithfulness + Context Utilization) × 10
              </div>
            </div>
            <div className={`text-4xl font-black font-mono ${confColor}`}>
              {verifiedConfidence}%
            </div>
          </div>
          <div className="mt-3 w-full h-2 bg-black/30 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${verifiedConfidence >= 70 ? 'bg-emerald-500' : verifiedConfidence >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
              style={{ width: `${verifiedConfidence}%` }}
            />
          </div>
          <div className="flex justify-between mt-2">
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded border ${getRiskStyle(answerVerification?.hallucinationRisk)}`}>
              Hallucination: {answerVerification?.hallucinationRisk || 'N/A'}
            </span>
            <span className="text-[9px] text-gray-500 font-mono">{verificationTime}ms verification</span>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════
          PERFORMANCE DASHBOARD
         ══════════════════════════════════════════ */}
      {pipelineData?.performanceMetrics && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-white/5 pb-3">
            <Zap className="w-4 h-4 text-yellow-400 animate-pulse" />
            <h3 className="text-xs font-bold text-yellow-400 uppercase tracking-widest">Performance Dashboard</h3>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Classification', val: pipelineData.performanceMetrics.intentClassificationTime, color: 'text-blue-400' },
              { label: 'Parallel Retrieval', val: pipelineData.performanceMetrics.retrievalTime, color: 'text-cyan-400' },
              { label: 'Reranking', val: pipelineData.performanceMetrics.rerankTime, color: 'text-yellow-400' },
              { label: 'Compression', val: pipelineData.performanceMetrics.contextCompressionTime, color: 'text-purple-400' },
              { label: 'Token Budgeting', val: pipelineData.performanceMetrics.tokenBudgetTime, color: 'text-emerald-400' },
              { label: 'LLM Generation', val: pipelineData.performanceMetrics.generationTime, color: 'text-pink-400' },
              { label: 'Verification', val: pipelineData.performanceMetrics.verificationTime || verificationTime, color: 'text-orange-400' },
              { label: 'Parallel Gain', val: parallelGainMs > 0 ? `-${parallelGainMs}` : '0', color: 'text-teal-400', suffix: 'ms saved' }
            ].map(({ label, val, color, suffix }) => (
              <div key={label} className="bg-white/2 p-3 rounded-xl border border-white/5 text-center">
                <div className="text-[8px] text-gray-500 uppercase font-bold tracking-wider">{label}</div>
                <div className={`text-sm font-mono font-bold mt-1 ${color}`}>
                  {val}{suffix || ' ms'}
                </div>
              </div>
            ))}
          </div>

          {/* Feature 2: Parallel Retrieval Stats */}
          {parallelRetrieval?.parallelEnabled && (
            <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <GitBranch className="w-3 h-3 text-cyan-400" />
                <span className="text-[9px] font-bold text-cyan-400 uppercase tracking-widest">RunnableParallel Retrieval Stats</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Mem Branch</div>
                  <div className="font-mono font-bold text-purple-400">{parallelRetrieval.memoryMs}ms</div>
                </div>
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Doc Branch</div>
                  <div className="font-mono font-bold text-blue-400">{parallelRetrieval.documentMs}ms</div>
                </div>
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Parallel Total</div>
                  <div className="font-mono font-bold text-cyan-400">{parallelRetrieval.parallelMs}ms</div>
                </div>
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Latency Saved</div>
                  <div className="font-mono font-bold text-teal-400">~{parallelGainPct}%</div>
                </div>
              </div>
            </div>
          )}

          {/* Feature 3: Summary Memory Stats */}
          {summaryMemory && (
            <div className="bg-teal-500/5 border border-teal-500/20 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <BookOpen className="w-3 h-3 text-teal-400" />
                <span className="text-[9px] font-bold text-teal-400 uppercase tracking-widest">Summary Memory Compression</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Summaries</div>
                  <div className="font-mono font-bold text-teal-400">{summaryCount}</div>
                </div>
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Raw Tokens</div>
                  <div className="font-mono font-bold text-gray-300">{summaryMemory.rawTokens || 0}</div>
                </div>
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Summary Tokens</div>
                  <div className="font-mono font-bold text-teal-400">{summaryMemory.summaryTokens || 0}</div>
                </div>
                <div className="bg-white/5 p-2 rounded-lg">
                  <div className="text-gray-500 text-[8px] uppercase">Tokens Saved</div>
                  <div className="font-mono font-bold text-emerald-400">{savedTokens} ({reductionPct}%)</div>
                </div>
              </div>
              <div className="mt-2 w-full h-1.5 bg-black/30 rounded-full overflow-hidden">
                <div className="h-full bg-teal-500 transition-all duration-1000" style={{ width: `${reductionPct}%` }} />
              </div>
              <div className="flex justify-between mt-1 text-[8px] text-gray-600">
                <span>Raw History: {summaryMemory.rawTokens || 0} tokens</span>
                <span>Summary Memory: {summaryMemory.summaryTokens || 0} tokens — {reductionPct}% reduction</span>
              </div>
            </div>
          )}

          <div className="bg-gradient-to-r from-yellow-500/10 to-amber-500/10 p-4 rounded-xl border border-yellow-500/20 flex justify-between items-center mt-2">
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Total End-to-End Latency</span>
            <span className="text-lg font-mono font-bold text-yellow-400">
              {pipelineData.performanceMetrics.totalResponseTime} ms
            </span>
          </div>
        </div>
      )}

      {/* Header Metrics */}
      <div className="grid grid-cols-2 gap-3">
        <MetricsCard label="Total Latency" value={totalTime || llmGeneration?.totalTime || 0} unit="ms" icon={Activity} color="blue" />
        <MetricsCard label="Usage" value={tokenUsage} unit="tokens" icon={ShieldCheck} color="emerald" />
      </div>

      {/* Key Metrics */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3">
        <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-white/5 pb-2">Pipeline Key Metrics</h3>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: 'Retrieval', val: retrievalTime, col: 'text-blue-400' },
            { label: 'Rerank', val: rerankTime, col: 'text-yellow-400' },
            { label: 'Compress', val: compressionTime, col: 'text-purple-400' },
            { label: 'Memory', val: memoryTime, col: 'text-emerald-400' },
            { label: 'LLM', val: llmTime, col: 'text-pink-400' },
            { label: 'Verify', val: verificationTime, col: 'text-orange-400' }
          ].map(({ label, val, col }) => (
            <div key={label} className="bg-white/2 p-2 rounded-xl border border-white/5">
              <div className="text-[8px] text-gray-500 uppercase font-bold">{label}</div>
              <div className={`text-xs font-mono font-bold ${col}`}>{val} ms</div>
            </div>
          ))}
          <div className="bg-white/2 p-2 rounded-xl col-span-3 grid grid-cols-4 gap-1 pt-2 border-t border-white/5">
            <div>
              <div className="text-[8px] text-gray-500 uppercase font-bold">Tokens</div>
              <div className="text-[11px] font-mono text-emerald-400 font-bold">{tokenUsage}</div>
            </div>
            <div>
              <div className="text-[8px] text-gray-500 uppercase font-bold">Chunks</div>
              <div className="text-[11px] font-mono text-blue-400 font-bold">{retrievedChunks}</div>
            </div>
            <div>
              <div className="text-[8px] text-gray-500 uppercase font-bold">Memories</div>
              <div className="text-[11px] font-mono text-purple-400 font-bold">{retrievedMemories}</div>
            </div>
            <div>
              <div className="text-[8px] text-gray-500 uppercase font-bold">Summaries</div>
              <div className="text-[11px] font-mono text-teal-400 font-bold">{summaryCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════
          BENCHMARKS
         ══════════════════════════════════════════ */}
      <div className="flex items-center justify-between px-2 mt-8 mb-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-500" />
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">Retrieval Benchmarks</h2>
        </div>
        <button
          onClick={runBenchmark}
          disabled={isBenchmarking}
          className={`text-[10px] font-bold uppercase py-1 px-3 rounded-full border transition-all ${isBenchmarking ? 'bg-white/10 text-gray-500 border-white/5' : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 active:scale-95'}`}
        >
          {isBenchmarking ? 'Running...' : 'Run Benchmark'}
        </button>
      </div>

      {benchmarks && (() => {
        const m = benchmarks.metrics || benchmarks;
        const hit = m.hitRate ?? 0;
        const mrr = m.mrr ?? 0;
        const p5 = m.precisionAtK ?? m.precisionAt5 ?? 0;
        const r5 = m.recallAtK ?? m.recallAt5 ?? 0;
        return (
        <div className="grid grid-cols-2 gap-3 mb-6 bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-4">
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 uppercase font-bold">Hit Rate</span>
            <div className="text-lg font-mono text-emerald-400 font-bold">{(hit * 100).toFixed(0)}%</div>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 uppercase font-bold">MRR</span>
            <div className="text-lg font-mono text-blue-400 font-bold">{mrr.toFixed(2)}</div>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 uppercase font-bold">Precision@5</span>
            <div className="text-lg font-mono text-yellow-400 font-bold">{(p5 * 100).toFixed(0)}%</div>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 uppercase font-bold">Recall@5</span>
            <div className="text-lg font-mono text-purple-400 font-bold">{(r5 * 100).toFixed(0)}%</div>
          </div>
        </div>
        );
      })()}

      {/* ══════════════════════════════════════════
          RESPONSE EVALUATION (existing + enhanced)
         ══════════════════════════════════════════ */}
      {evaluation && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-emerald-400">Response Evaluation</h3>
            </div>
            <div className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${getRiskStyle(evaluation.hallucinationRisk || evaluation.hallucination_risk)}`}>
              Risk: {evaluation.hallucinationRisk || evaluation.hallucination_risk || 'N/A'}
            </div>
          </div>

          <div className="space-y-3">
            {[
              { label: 'Relevance', val: evaluation.relevanceScore ?? evaluation.relevance ?? 0, color: 'bg-blue-500' },
              { label: 'Faithfulness', val: evaluation.faithfulnessScore ?? evaluation.faithfulness ?? 0, color: 'bg-emerald-500' },
              { label: 'Context Utilization', val: evaluation.contextUtilizationScore ?? evaluation.context_utilization ?? 0, color: 'bg-purple-500' }
            ].map(({ label, val, color }) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-[10px] text-gray-500 font-bold uppercase">
                  <span>{label}</span>
                  <span>{val}/10</span>
                </div>
                <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div className={`h-full ${color} transition-all duration-1000`} style={{ width: `${val * 10}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-black/40 p-3 rounded-xl border border-white/5">
            <p className="text-[10px] leading-relaxed text-gray-400 italic">
              <span className="text-emerald-500 font-bold not-italic">Evaluator Reasoning:</span> {evaluation.reasoning}
            </p>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════
          FEATURE 4: RETRIEVAL EXPLAINABILITY
         ══════════════════════════════════════════ */}
      {explainability && (explainability.chunks?.length > 0 || explainability.memories?.length > 0) && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-white/5 pb-3">
            <Eye className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest">Retrieval Explainability</h3>
          </div>

          {explainability.chunks?.length > 0 && (
            <div>
              <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider mb-2 flex items-center gap-1">
                <FileText className="w-3 h-3" /> Top Retrieved Document Chunks
              </div>
              <div className="space-y-2">
                {explainability.chunks.map((chunk, i) => (
                  <div key={i} className="bg-black/30 rounded-xl border border-white/5 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold text-gray-300">Chunk #{i + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-mono bg-white/5 px-1.5 py-0.5 rounded text-gray-400">
                          Score: {chunk.similarity_score?.toFixed(3) || '—'}
                        </span>
                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-tight ${getMethodStyle(chunk.retrieval_method)}`}>
                          {chunk.retrieval_method || 'Hybrid'}
                        </span>
                      </div>
                    </div>
                    <div className="text-[9px] text-gray-500 mb-1 italic truncate">
                      {chunk.fileName || 'Unknown file'} — chunk {chunk.chunkIndex}
                    </div>
                    <div className="text-[10px] text-gray-300 leading-relaxed border-l-2 border-cyan-500/40 pl-2">
                      <span className="text-cyan-400 font-bold not-italic">Reason: </span>
                      {chunk.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {explainability.memories?.length > 0 && (
            <div>
              <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider mb-2 flex items-center gap-1 mt-3">
                <Database className="w-3 h-3" /> Top Retrieved Memories
              </div>
              <div className="space-y-2">
                {explainability.memories.map((mem, i) => (
                  <div key={i} className="bg-black/30 rounded-xl border border-white/5 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold text-gray-300">Memory #{i + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-mono bg-white/5 px-1.5 py-0.5 rounded text-gray-400">
                          Score: {mem.similarity_score?.toFixed(3) || '—'}
                        </span>
                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-tight ${getMethodStyle(mem.retrieval_method)}`}>
                          {mem.retrieval_method || 'Memory'}
                        </span>
                      </div>
                    </div>
                    <div className="text-[10px] text-gray-300 leading-relaxed border-l-2 border-purple-500/40 pl-2">
                      <span className="text-purple-400 font-bold not-italic">Reason: </span>
                      {mem.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════
          LIVE PIPELINE LOGS (11 stages)
         ══════════════════════════════════════════ */}
      <div className="flex items-center gap-2 px-2 mt-8 mb-4">
        <Terminal className="w-4 h-4 text-blue-500" />
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">Live Pipeline Logs</h2>
      </div>

      <div className="space-y-4 relative">
        {/* Stage 1: Intent Classification */}
        <PipelineStage title="1. Intent Classification" status={intentClassification?.status} icon={Cpu} lcComponent={intentClassification?.lcComponent}>
          <div className="space-y-2">
            <div><span className="text-blue-400">DETECTED INTENT:</span> {intentClassification?.intent || 'Awaiting...'}</div>
            <div><span className="text-emerald-400">CONFIDENCE:</span> {intentClassification?.confidence ? `${(intentClassification.confidence * 100).toFixed(0)}%` : 'Awaiting...'}</div>
            {intentClassification?.selectedRoute && (
              <div className="pt-1 mt-1 border-t border-white/10">
                <span className="text-purple-400 font-bold uppercase tracking-wider text-[9px]">Route:</span> <span className="text-gray-300 font-bold">{intentClassification.selectedRoute}</span>
              </div>
            )}
          </div>
        </PipelineStage>

        {/* Stage 2: Query Rewrite */}
        <PipelineStage title="2. Query Rewrite" status={queryRewrite?.status} icon={RefreshCw} lcComponent={queryRewrite?.lcComponent}>
          <div className="space-y-2">
            <div><span className="text-blue-400">ORIGINAL:</span> {queryRewrite?.original || 'Awaiting...'}</div>
            <div><span className="text-emerald-400">REWRITTEN:</span> {queryRewrite?.rewritten || 'Awaiting...'}</div>
          </div>
        </PipelineStage>

        {/* Stage 3: RunnableParallel Retrieval (Feature 2) — Visual fork */}
        <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/3 overflow-hidden">
          <div className="flex items-center gap-3 p-4 border-b border-cyan-500/10">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">3. RunnableParallel Retrieval</h3>
              <div className="text-[9px] text-cyan-600 mt-0.5">Memory & Documents retrieved concurrently</div>
            </div>
            {parallelRetrieval?.parallelEnabled && (
              <span className="ml-auto text-[8px] font-bold px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded font-mono uppercase">
                LC: RunnableParallel
              </span>
            )}
          </div>
          <div className="p-3 space-y-2">
            {/* Branch A: Memory */}
            <PipelineStage title="↳ Branch A: Memory Retrieval" status={memoryRetrieval?.status} icon={History} lcComponent="WeaviateChatMessageHistory">
              <div className="space-y-2">
                <div className="flex gap-3">
                  <div><span className="text-blue-400">RETRIEVED:</span> {memoryRetrieval?.count ?? 0}</div>
                  <div><span className="text-gray-500">Branch time:</span> <span className="text-cyan-400 font-bold">{memoryRetrieval?.branchMs || 0}ms</span></div>
                </div>
                {memoryRetrieval?.memories?.length > 0 && (
                  <div className="space-y-1.5 mt-2 max-h-40 overflow-y-auto custom-scroll pr-1">
                    {memoryRetrieval.memories.map((m, idx) => (
                      <div key={idx} className="p-1.5 bg-white/5 rounded text-[10px] border border-white/5">
                        <div className="flex justify-between font-bold text-gray-500 mb-0.5">
                          <span>Score: {(m.similarityScore || 0).toFixed(2)}</span>
                          <span>Priority: {(m.priorityScore || 0).toFixed(1)}</span>
                        </div>
                        {m.content?.slice(0, 100)}...
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </PipelineStage>

            {/* Branch B: Documents */}
            <PipelineStage title="↳ Branch B: Hybrid Retrieval" status={retrieval?.status} icon={Search} lcComponent="ContextForgeRetriever">
              <div className="space-y-3">
                <div className="flex gap-3">
                  <div>Chunks: <span className="text-blue-400 font-bold">{retrieval?.candidates ?? 0}</span></div>
                  <div><span className="text-gray-500">Branch time:</span> <span className="text-cyan-400 font-bold">{retrieval?.branchMs || 0}ms</span></div>
                </div>
                {retrieval?.scores?.length > 0 && (
                  <div>
                    <div className="text-gray-500 mb-1 uppercase text-[9px] font-bold">Top Similarity Scores</div>
                    <div className="flex flex-wrap gap-1">
                      {retrieval.scores.map((s, i) => (
                        <span key={i} className="bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">
                          {(s || 0).toFixed(2)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {retrieval?.sources?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {retrieval.sources.map((s, i) => (
                      <span key={i} className="bg-white/5 text-gray-300 px-1.5 py-0.5 rounded border border-white/10 italic">{s}</span>
                    ))}
                  </div>
                )}
              </div>
            </PipelineStage>

            {/* Parallel merge summary */}
            {parallelRetrieval && (
              <div className="bg-cyan-500/5 rounded-lg border border-cyan-500/10 p-2 flex items-center justify-between text-[9px]">
                <span className="text-cyan-600 font-bold uppercase">⟶ Merge</span>
                <span className="text-gray-500">Parallel wall-clock: <span className="text-cyan-400 font-mono font-bold">{parallelRetrieval.parallelMs}ms</span></span>
                <span className="text-teal-400 font-bold">~{parallelGainPct}% faster than sequential</span>
              </div>
            )}
          </div>
        </div>

        {/* Stage 5: Reranking */}
        <PipelineStage title="5. Reranking" status={reranking?.status} icon={Zap} lcComponent={reranking?.lcComponent}>
          <div className="space-y-2">
            <div className="flex justify-between items-center bg-white/5 p-2 rounded">
              <span>Pool Size: {reranking?.before ?? 0}</span>
              <span className="text-gray-600">→</span>
              <span>Final: {reranking?.after ?? 0}</span>
            </div>
            {reranking?.topChunks?.length > 0 && (
              <>
                <div className="text-gray-500 mb-1 uppercase text-[9px] font-bold mt-3">Top Ranked Content</div>
                <div className="space-y-2">
                  {reranking.topChunks.map((c, i) => (
                    <div key={i} className="p-2 bg-white/5 rounded border-l-2 border-yellow-500/50">
                      {c.content?.slice(0, 80)}...
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </PipelineStage>

        {/* Stage 6: Context Compression */}
        <PipelineStage title="6. Context Compression" status={compression?.status} icon={Layers} lcComponent={compression?.lcComponent}>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500" style={{ width: `${100 - (compression?.ratio || 0)}%` }} />
              </div>
              <span className="text-emerald-400 font-bold">{compression?.ratio ?? 0}% Removed</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-white/5 p-2 rounded">Raw: {compression?.beforeTokens ?? 0}</div>
              <div className="bg-white/5 p-2 rounded">Compressed: {compression?.afterTokens ?? 0}</div>
            </div>
          </div>
        </PipelineStage>

        {/* Stage 7: Token Budgeting */}
        <PipelineStage title="7. Token Budgeting" status={tokenBudget?.status} icon={ShieldCheck} lcComponent={tokenBudget?.lcComponent}>
          <div className="space-y-3">
            <div className="flex justify-between font-bold">
              <span>Remaining: <span className="text-emerald-400">{tokenBudget?.remaining ?? 0}</span></span>
              <span className="text-gray-600">/ {tokenBudget?.limit ?? 8000}</span>
            </div>
            {[
              { label: 'Docs', val: tokenBudget?.usage?.retrievalTokens ?? 0, color: 'bg-blue-400', limit: tokenBudget?.limit || 8000 },
              { label: 'Memory', val: tokenBudget?.usage?.memoryTokens ?? 0, color: 'bg-emerald-400', limit: tokenBudget?.limit || 8000 },
              { label: 'History', val: tokenBudget?.usage?.historyTokens ?? 0, color: 'bg-purple-400', limit: tokenBudget?.limit || 8000 }
            ].map(({ label, val, color, limit }) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-[10px]"><span>{label}</span><span>{val}</span></div>
                <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className={`h-full ${color}`} style={{ width: `${(val / limit) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </PipelineStage>

        {/* Stage 8: Prompt Building */}
        <PipelineStage title="8. Prompt Building" status={promptBuilder?.status} icon={FileJson} lcComponent={promptBuilder?.lcComponent}>
          <div className="space-y-2">
            <div className="p-2 bg-black/30 rounded border border-white/5 italic text-gray-500 whitespace-pre-wrap max-h-32 overflow-y-auto custom-scroll">
              {promptBuilder?.preview || 'Awaiting...'}
            </div>
            <div className="grid grid-cols-3 gap-1 text-center text-[9px] uppercase font-mono">
              <div className="bg-white/5 p-1 rounded">Sys: {promptBuilder?.systemSize ?? 0}</div>
              <div className="bg-white/5 p-1 rounded">Hist: {promptBuilder?.historySize ?? 0}</div>
              <div className="bg-white/5 p-1 rounded">Docs: {promptBuilder?.docSize ?? 0}</div>
            </div>
          </div>
        </PipelineStage>

        {/* Stage 9: LLM Generation */}
        <PipelineStage title="9. LLM Generation" status={llmGeneration?.status} icon={MessageSquare} lcComponent={llmGeneration?.lcComponent}>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-emerald-400 font-bold uppercase tracking-tighter">Live Synthesis</span>
            </div>
            <div>Model: <span className="text-blue-400 font-bold">{llmGeneration?.model || 'Awaiting...'}</span></div>
            <div className="text-gray-500">Generation Latency: {llmTime}ms</div>
          </div>
        </PipelineStage>

        {/* Stage 9.5: Answer Verification (Feature 1) */}
        <PipelineStage title="9.5. Answer Verification" status={answerVerification?.status || (verifiedConfidence !== null ? 'completed' : undefined)} icon={CheckCircle2} lcComponent={answerVerification?.lcComponent}>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Verified Confidence</span>
              <span className={`text-lg font-mono font-black ${confColor}`}>{verifiedConfidence !== null ? `${verifiedConfidence}%` : 'Awaiting...'}</span>
            </div>
            {answerVerification && (
              <>
                <div className="grid grid-cols-3 gap-1 text-center text-[9px] font-mono">
                  <div className="bg-white/5 p-1.5 rounded"><div className="text-gray-500">Relevance</div><div className="text-blue-400 font-bold">{answerVerification.relevance ?? '—'}/10</div></div>
                  <div className="bg-white/5 p-1.5 rounded"><div className="text-gray-500">Faithfulness</div><div className="text-emerald-400 font-bold">{answerVerification.faithfulness ?? '—'}/10</div></div>
                  <div className="bg-white/5 p-1.5 rounded"><div className="text-gray-500">Ctx Util</div><div className="text-purple-400 font-bold">{answerVerification.contextUtilization ?? '—'}/10</div></div>
                </div>
                <div className={`text-[9px] font-bold px-2 py-1 rounded border w-fit ${getRiskStyle(answerVerification.hallucinationRisk)}`}>
                  Hallucination Risk: {answerVerification.hallucinationRisk}
                </div>
                <div className="text-[9px] text-gray-500 leading-relaxed">Time: {answerVerification.duration}ms</div>
              </>
            )}
          </div>
        </PipelineStage>

        {/* Stage 10: Memory Update */}
        <PipelineStage title="10. Memory Update" status={memoryUpdate?.status} icon={Database} lcComponent={memoryUpdate?.lcComponent}>
          <div className="space-y-2">
            <div><span className="text-blue-400">EXTRACTED FACTS:</span> {memoryUpdate?.extracted ?? 0}</div>
            <div><span className="text-emerald-400">SAVED MEMORIES:</span> {memoryUpdate?.saved ?? 0}</div>
          </div>
        </PipelineStage>

        {/* Stage 11: Summary Memory (Feature 3) */}
        <PipelineStage title="11. Summary Memory Generation" status={summaryMemory?.status || (summaryMemory ? 'completed' : undefined)} icon={BookOpen} lcComponent={summaryMemory?.lcComponent}>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${summaryMemory?.triggered ? 'bg-teal-500 animate-pulse' : 'bg-gray-600'}`} />
              <span className={`font-bold uppercase tracking-tighter text-[10px] ${summaryMemory?.triggered ? 'text-teal-400' : 'text-gray-500'}`}>
                {summaryMemory?.triggered ? 'Summary Generated This Turn' : `Next Summary In: ${summaryMemory?.nextSummaryIn ?? '—'} Messages`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 text-[9px] font-mono">
              <div className="bg-white/5 p-1.5 rounded">
                <div className="text-gray-500">Summaries Stored</div>
                <div className="text-teal-400 font-bold">{summaryCount}</div>
              </div>
              <div className="bg-white/5 p-1.5 rounded">
                <div className="text-gray-500">Tokens Saved</div>
                <div className="text-emerald-400 font-bold">{savedTokens} ({reductionPct}%)</div>
              </div>
            </div>
            {(summaryMemory?.rawTokens > 0 || summaryMemory?.summaryTokens > 0) && (
              <div className="text-[9px] text-gray-500 space-y-0.5">
                <div>Raw History: {summaryMemory.rawTokens} tokens → Summary Memory: {summaryMemory.summaryTokens} tokens</div>
                <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden mt-1">
                  <div className="h-full bg-teal-500 transition-all duration-1000" style={{ width: `${reductionPct}%` }} />
                </div>
              </div>
            )}
          </div>
        </PipelineStage>
      </div>
    </div>
  );
}
