# LangGraph Agentic Workflow

## Node responsibilities

- orchestrator: preserves the existing startup behavior and passes the request to the classifier.
- intentClassifier: classifies each request into a high-level agent workflow.
- generalAgent: handles general conversational, educational, and conceptual requests.
- programmingAgent: placeholder branch for programming-focused handling.
- documentAgent: preserves the existing document retrieval path for document questions.
- searchAgent: placeholder route for future search integration.
- memoryAgent: placeholder branch for memory-centric handling.
- reasoningAgent: placeholder branch for reasoning-focused handling.
- mathAgent: placeholder branch for math-focused handling.
- contextBuilder: existing prompt builder for assembling the final context.
- retrievalSubgraph: existing document retrieval pipeline.
- responseGenerator: existing answer generation node.
- verificationSubgraph: existing verification graph.
- attributionSubgraph: existing source attribution graph.
- postProcess: existing final state assembly and metrics.

## Migration notes

- The existing document RAG path remains intact through the document branch.
- The workflow now enters through an intent-classifier node first.
- Agent routes are implemented as lightweight branches that reuse the existing prompt, response, verification, attribution, and post-processing flow.
- The search route is intentionally a placeholder so future search integration can be added without structural changes.
