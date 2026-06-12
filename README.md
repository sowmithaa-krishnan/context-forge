# Context Forge: Context Engineering & RAG Demo

A visually impressive demonstration of the RAG (Retrieval-Augmented Generation) pipeline using Weaviate and OpenAI.

## Features
- **Document Chunking & Embedding**: Upload PDF or TXT files and watch them get processed into vectors.
- **Weaviate Integration**: Semantic search powered by Weaviate vector database.
- **RAG Visualizer**: Real-time side panel showing exactly how the context is retrieved and injected into the prompt.
- **Modern UI**: Dark mode, Framer Motion animations, and Tailwind CSS.

## Prerequisites
- Docker & Docker Compose
- Node.js (v18+)
- OpenAI API Key

## Quick Start

### 1. Infrastructure
Spin up the Weaviate vector database:
```bash
docker compose up -d
```

### 2. Backend Setup
```bash
cd backend
npm install
```
Create a `.env` file in the `backend` folder:
```env
OPENAI_API_KEY=your_key_here
PORT=3001
```
Run the backend:
```bash
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

### 4. Demo
1. Open `http://localhost:5173`.
2. Upload a document (e.g., a technical paper or text file).
3. Wait for chunks to appear.
4. Ask a question about the document content.
5. Watch the **RAG Pipeline Visualizer** on the right to see the inner workings!

## Project Structure
- `backend/`: Node.js/Express server handling file processing, embeddings, and chat logic.
- `frontend/`: React components for chatting, uploading, and visualizing the pipeline.
- `docker-compose.yml`: Weaviate infrastructure.
```
