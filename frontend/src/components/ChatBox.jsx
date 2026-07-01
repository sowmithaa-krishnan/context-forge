import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Loader2, Sparkles, Paperclip } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ChatBox({ activeSessionId, onMessageProcess, onResult, activeFile, userId, onSessionUpdated }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeStage, setActiveStage] = useState(null);
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (activeSessionId) {
      loadHistory();
    }
  }, [activeSessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      });
    }
  }, [messages, isLoading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const loadHistory = async () => {
    try {
      const response = await fetch(`/api/history/${activeSessionId}`);
      const data = await response.json();
      setMessages(data);
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  };

  const mapStageToStateKey = (stage) => {
    switch (stage) {
      case 'Intent Classification': return 'intentClassification';
      case 'Memory Retrieval': return 'memoryRetrieval';
      case 'Conversation Retrieval': return 'conversationRetrieval';
      case 'Document Retrieval': return 'documentRetrieval';
      case 'Vector Search': return 'vectorSearch';
      case 'Reranker': return 'reranker';
      case 'Prompt Builder': return 'promptBuilder';
      case 'LLM Generation': return 'llmGeneration';
      case 'Post Processing': return 'postProcessing';
      case 'Save Response': return 'saveResponse';
      case 'Store Memory': return 'storeMemory';
      case 'Update Conversation': return 'updateConversation';
      default: return null;
    }
  };

  const handleSend = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading || !activeSessionId) return;

    const currentInput = trimmedInput;
    const conversationWasEmpty = messages.length === 0;
    const userMsg = { role: 'user', content: currentInput, timestamp: new Date().toISOString() };

    const updatedWithUser = [...messages, userMsg];
    setMessages(updatedWithUser);
    setInput('');
    setIsLoading(true);
    setActiveStage('Initializing Pipeline');
    onMessageProcess(null);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentInput,
          sessionId: activeSessionId,
          userId,
          activeFile: activeFile
        })
      });

      if (!response.ok) {
        throw new Error('Pipeline request failed');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let assistantAnswer = '';
      let currentPipeline = {};
      let agentExecutionsMap = {}; // stage-name → event data (for dynamic dashboard)

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine || !trimmedLine.startsWith('data: ')) continue;

          const dataStr = trimmedLine.slice(6);
          if (dataStr === '[DONE]') continue;

          try {
            const event = JSON.parse(dataStr);

            if (event.type === 'chunk') {
              assistantAnswer += event.content;
              setActiveStage('Generating Answer');

              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === 'assistant') {
                  return [...updated.slice(0, -1), { ...last, content: assistantAnswer }];
                }
                return [...updated, { role: 'assistant', content: assistantAnswer, timestamp: new Date().toISOString() }];
              });
            } else if (event.type === 'result') {
              const {
                answer,
                evaluation,
                pipeline,
                sources,
                confidence,
                confidenceScore,
                confidenceBreakdown,
                sourceAttribution,
                sourceSummary,
                verifiedConfidence,
                selectedWorkflow,
                agentExecutions,
                workflowMetadata
              } = event.data;

              onResult?.({
                confidenceScore,
                confidence,
                confidenceBreakdown,
                sourceAttribution,
                sourceSummary,
                verifiedConfidence,
                selectedWorkflow,
                agentExecutions,
                workflowMetadata
              });

              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                const meta = {
                  sources,
                  confidence,
                  confidenceScore,
                  confidenceBreakdown,
                  sourceAttribution,
                  verifiedConfidence
                };
                if (last && last.role === 'assistant') {
                  return [...updated.slice(0, -1), { ...last, content: answer, ...meta }];
                }
                return [...updated, { role: 'assistant', content: answer, timestamp: new Date().toISOString(), ...meta }];
              });

              onMessageProcess({
                ...currentPipeline,
                ...pipeline,
                evaluation,
                confidenceScore,
                confidenceBreakdown,
                sourceAttribution,
                selectedWorkflow,
                agentExecutions,
                workflowMetadata
              });

              if (conversationWasEmpty) {
                onSessionUpdated();
              }
            } else {
              const { stage, status, startTime, endTime, duration } = event;

              if (status === 'running') {
                setActiveStage(stage);
              }

              // Populate the stage-keyed map for the dynamic dashboard
              if (stage) {
                agentExecutionsMap = {
                  ...agentExecutionsMap,
                  [stage]: { stage, status, startTime, endTime, duration, ...event }
                };
              }

              // Also legacy flat map for backward compat
              const stateKey = mapStageToStateKey(stage);
              if (stateKey) {
                currentPipeline = {
                  ...currentPipeline,
                  [stateKey]: { status, startTime, endTime, duration, ...event }
                };
              }

              onMessageProcess({ ...currentPipeline, agentExecutions: agentExecutionsMap });
            }
          } catch (jsonErr) {
            console.error('Failed to parse SSE event JSON:', jsonErr, dataStr);
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg = {
        role: 'assistant',
        content: 'I hit a temporary issue while generating the answer. Please try again in a moment.',
        timestamp: new Date().toISOString()
      };
      setMessages([...updatedWithUser, errorMsg]);
    } finally {
      setIsLoading(false);
      setActiveStage(null);
    }
  };

  return (
    <div className="flex h-[calc(100vh-240px)] min-h-[640px] flex-col overflow-hidden rounded-[28px] border border-white/10 bg-slate-900/70 shadow-2xl shadow-black/20 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-3">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-slate-400">
            Active Session {activeSessionId?.slice(0, 8)}...
          </span>
        </div>
        {activeFile && (
          <div className="flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
            <Paperclip className="h-3 w-3" />
            {activeFile}
          </div>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <AnimatePresence initial={false}>
          {messages.length === 0 && !isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex h-full min-h-[420px] flex-col items-center justify-center px-8 text-center"
            >
              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-3xl border border-cyan-500/20 bg-cyan-500/10">
                <Bot className="h-8 w-8 text-cyan-300" />
              </div>
              <h3 className="text-2xl font-semibold text-white">Hello 👋</h3>
              <p className="mt-2 max-w-xl text-sm leading-7 text-slate-400">
                I&apos;m your AI assistant. I can answer using my general knowledge, and whenever you upload PDFs or TXT files, I&apos;ll use them as additional context to provide grounded answers.
              </p>
              <div className="mt-4 flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                Ask me anything to get started.
              </div>
            </motion.div>
          )}

          {messages.map((msg, i) => {
            const hasGrounding = Boolean(msg.sources?.length || msg.sourceAttribution?.length);
            const hasConfidence = msg.confidence || msg.confidenceScore != null;
            const confidenceLabel = (msg.confidence || 'Medium').toLowerCase();

            return (
              <motion.div
                key={`${msg.role}-${i}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mb-4 flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex max-w-[78%] gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl shadow-lg ${msg.role === 'user' ? 'bg-cyan-500' : 'bg-violet-500'}`}>
                    {msg.role === 'user' ? <User className="h-4.5 w-4.5 text-white" /> : <Bot className="h-4.5 w-4.5 text-white" />}
                  </div>
                  <div className={`rounded-[24px] border px-4 py-3.5 shadow-sm ${msg.role === 'user' ? 'border-cyan-500/20 bg-cyan-500/15 text-slate-100' : 'border-white/10 bg-white/[0.04] text-slate-200'}`}>
                    <div className="whitespace-pre-wrap text-[15px] leading-7">
                      {msg.content}
                    </div>

                    {msg.role === 'assistant' && !hasGrounding && (
                      <div className="mt-3 rounded-2xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[12px] leading-6 text-amber-200">
                        I&apos;m answering using my general knowledge because no documents are attached. If you upload PDFs or TXT files, I&apos;ll use them as additional context.
                      </div>
                    )}

                    {msg.role === 'assistant' && hasGrounding && (
                      <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3 text-[12px] text-slate-400">
                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">Knowledge Source</span>
                          <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300">
                            {hasGrounding ? 'Grounded Context' : 'General Knowledge'}
                          </span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">Grounding {hasGrounding ? 'Attached' : 'None'}</span>
                          {hasConfidence && (
                            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                              Confidence {confidenceLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className={`mt-2 text-[10px] uppercase tracking-[0.2em] ${msg.role === 'user' ? 'text-right text-cyan-200/80' : 'text-left text-slate-500'}`}>
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {isLoading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-3 rounded-[24px] border border-white/10 bg-white/[0.04] px-4 py-3.5">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-400">
                {activeStage ? `Running: ${activeStage}...` : 'Preparing your answer...'}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-white/10 bg-slate-950/70 p-3 sm:p-4">
        <div className="rounded-[24px] border border-white/10 bg-slate-900/80 p-2 shadow-inner shadow-black/20">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={activeSessionId ? 'Ask anything...' : 'Select a session to start...'}
            disabled={!activeSessionId || isLoading}
            rows={1}
            className="max-h-[200px] min-h-[56px] w-full resize-none overflow-y-auto bg-transparent px-4 py-3 text-[15px] text-slate-100 outline-none placeholder:text-slate-500"
          />
          <div className="flex items-center justify-between gap-3 px-2 pb-2 pt-1">
            <p className="text-[11px] text-slate-500">
              Upload PDFs anytime for grounded answers. Press Enter to send. Shift + Enter for a new line.
            </p>
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim() || !activeSessionId}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-500 text-white transition-all hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
