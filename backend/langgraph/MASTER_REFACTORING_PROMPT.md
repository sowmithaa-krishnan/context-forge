# Master Refactoring Prompt: Convert the Current LangGraph RAG into an Intent-Driven Agentic AI Assistant

You are a Principal AI Architect specializing in LangGraph JS, LangChain JS, Multi-Agent Systems, Agentic AI, RAG, Weaviate, Groq LLMs, Node.js, and Production AI Systems.

## Current Situation
The existing application was originally designed as a Document RAG chatbot.

The backend already contains:
- LangGraph StateGraph
- Shared GraphState
- Retrieval Subgraph
- Verification Subgraph
- Attribution Subgraph
- Query Analysis
- Query Rewrite
- Memory Retrieval
- Hybrid Retrieval
- Parallel Retrieval
- Compression
- Prompt Builder
- Response Generator
- Confidence Node
- Explainability
- Source Attribution
- Session Memory
- Weaviate Integration

The project works correctly as a RAG system. However, the product vision has changed.

The application should now behave like ChatGPT, Claude, or Perplexity while still supporting uploaded documents.

Do NOT rewrite the project.
Do NOT remove existing LangGraph components.
Instead, refactor the architecture while preserving all existing features.

## The Core Problem
The current workflow makes decisions based on retrieval strategy.

Example:
Question -> Should I retrieve documents? -> Answer

This causes inconsistent behaviour.

Example:
- "Tell me about tea" -> answered directly
- "Tell me about camera" -> "No documents uploaded"

These are both General Knowledge questions.

The routing logic is therefore incorrect.
The system is classifying retrieval instead of classifying user intent.
This architectural issue must be corrected.

## New Philosophy
The application must become Intent Driven.

The first decision should always be:
What does the user actually want?

NOT:
Should I retrieve documents?

Retrieval is only one capability of the assistant.
It should never be the center of the workflow.

## New Architecture
The LangGraph should follow this design:

START -> Intent Classifier -> Capability Selector -> Possible capabilities
- General Knowledge
- Programming
- Documents
- Memory
- Reasoning
- Mathematics
- Search (future)

Each capability performs its own work.

Shared Context Builder -> Response Generator -> Verification -> Confidence -> Explainability -> Source Attribution -> Post Process -> END

## Intent Classifier
Create a proper intent classifier.

Possible intents:
- GENERAL
- PROGRAMMING
- DOCUMENT
- MEMORY
- GREETING
- SMALL_TALK
- MATH
- REASONING
- SEARCH
- CONVERSATION

The classifier must output:
- intent
- confidence
- reason
- selected capability

## Capability Selection
Do NOT decide based on uploaded documents.

Instead:
- GENERAL -> General Agent
- PROGRAMMING -> Programming Agent
- DOCUMENT -> Retrieval Graph
- MEMORY -> Memory Retrieval
- SEARCH -> Search Agent (placeholder)
- MATH -> Math Agent

All capabilities merge into the same generation pipeline.

## Document Behaviour
Document Retrieval should only occur when intent == DOCUMENT.

Examples:
- Summarize my PDF.
- Explain section 3.
- Compare two uploaded documents.
- Find where the contract mentions payment.

Everything else should bypass retrieval.

## General Behaviour
Questions like:
- Tell me about cameras.
- Tell me about tea.
- Explain Java.
- Write Python code.
- What is recursion?
- What is machine learning?

must never fail because documents are missing.
These should go directly to the General Agent.

## Verification
Reuse the existing Verification Graph.

Improve it to:
- Identify unsupported claims
- Detect hallucinations
- Regenerate when confidence is too low
- Clearly distinguish verified information, model knowledge, and uncertain information
- Never fabricate evidence

## Confidence
Expand the existing Confidence Node.

Return:
- confidence score
- confidence level
- reason
- verification status
- retrieval quality
- source count

## Explainability
Explain:
- Why this capability was selected
- Whether retrieval occurred
- Whether memory was used
- Whether verification passed
- Which nodes executed

This information should be available for streaming.

## Workflow Changes
The workflow should no longer revolve around Retrieval.
Instead it should revolve around Intent.

Current:
Question -> Retrieve -> Generate -> Verify

Target:
Question -> Intent -> Capability -> Context -> Generate -> Verify -> Confidence -> Answer

## Preserve Existing Work
Do not remove:
- Retrieval Graph
- Verification Graph
- Attribution Graph
- Compression
- Reranking
- Streaming
- Memory
- Weaviate
- Prompt Builder
- Source Attribution

Instead reuse them.
The Retrieval Graph simply becomes one capability among many.

## Deliverables
Produce:
1. Updated LangGraph workflow
2. Updated GraphState
3. Intent Classifier node
4. Capability Selector node
5. General Agent
6. Programming Agent
7. Search Agent placeholder
8. Updated conditional edges
9. Updated workflow diagram
10. Migration notes
11. Explanation of every architectural decision
12. Ensure no existing features regress

The final system should behave like an intelligent AI assistant that happens to support document retrieval, rather than a document retrieval system that occasionally behaves like an AI assistant.

## One Additional Improvement
The frontend should reflect the new philosophy.

The first thing users see should encourage general questions, with document upload presented as an optional enhancement rather than the main entry point.
