const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdf = require('pdf-parse');
const weaviate = require('weaviate-client');
const Groq = require('groq-sdk');
const { generateEmbedding } = require('./embedding');
const { applyMemoryDecay } = require('./services/memoryService');
const { saveMessage, loadMessages } = require('./services/historyService');
const { createSession, getSessions, deleteSession, updateSessionTitle } = require('./services/sessionService');
const { rewriteQuery } = require('./services/queryRewriteService');
const { retrieve } = require('./services/retrieverService');
const { rerank } = require('./services/rerankerService');
const { compressContext } = require('./services/compressionService');
const { buildPrompt } = require('./services/promptBuilderService');

require('dotenv').config({ override: true });

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const server = app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});

server.timeout = 600000;

const upload = multer({
  storage: multer.memoryStorage()
});

// --------------------
// CLIENTS
// --------------------
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

let client;

async function initWeaviate() {
  try {
    client = await weaviate.connectToLocal();
    console.log("✅ Connected to Weaviate");

    // Collection 1: Learning Documents
    const existsDocs = await client.collections.exists('LearningDocuments');
    if (!existsDocs) {
      await client.collections.create({
        name: 'LearningDocuments',
        vectorizer: 'none',
        properties: [
          { name: 'content', dataType: 'text' },
          { name: 'fileName', dataType: 'text' },
          { name: 'uploadedAt', dataType: 'text' }
        ]
      });
      console.log("📦 Created LearningDocuments collection");
    }

    // Collection 2: Chat Sessions
    const existsSessions = await client.collections.exists('ChatSessions');
    if (!existsSessions) {
      await client.collections.create({
        name: 'ChatSessions',
        vectorizer: 'none',
        properties: [
          { name: 'sessionId', dataType: 'text' },
          { name: 'title', dataType: 'text' },
          { name: 'createdAt', dataType: 'text' }
        ]
      });
      console.log("📦 Created ChatSessions collection");
    }

    // Collection 3: Chat Messages
    const existsMessages = await client.collections.exists('ChatMessages');
    if (!existsMessages) {
      await client.collections.create({
        name: 'ChatMessages',
        vectorizer: 'none',
        properties: [
          { name: 'sessionId', dataType: 'text' },
          { name: 'role', dataType: 'text' },
          { name: 'content', dataType: 'text' },
          { name: 'timestamp', dataType: 'text' },
          { name: 'fileName', dataType: 'text' }
        ]
      });
      console.log("📦 Created ChatMessages collection");
    }

  } catch (err) {
    console.error("❌ Weaviate Init Error:", err);
  }
}

initWeaviate();

// --------------------
// UTILS
// --------------------
function chunkText(text, size = 500, overlap = 50) {
  const chunks = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + size));
    i += size - overlap;
  }
  return chunks;
}

// --------------------
// API ROUTES
// --------------------

// 1. UPLOAD
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    
    let text = req.file.mimetype === 'application/pdf' 
      ? (await pdf(req.file.buffer)).text 
      : req.file.buffer.toString('utf8');

    const chunks = chunkText(text);
    const collection = client.collections.get('LearningDocuments');
    const processedChunks = [];

    console.log(`📂 Starting upload for ${req.file.originalname} (${chunks.length} chunks)`);

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      let vector = await generateEmbedding(chunk);
      if (vector instanceof Float32Array) vector = Array.from(vector);

      await collection.data.insert({
        properties: {
          content: chunk,
          fileName: req.file.originalname,
          uploadedAt: new Date().toISOString()
        },
        vectors: vector
      });

      // Keep a few for preview
      if (i < 3) {
        processedChunks.push({ content: chunk, vector: vector.slice(0, 5) });
      }
    }

    console.log(`✅ Upload complete for ${req.file.originalname}`);

    res.json({ 
      success: true, 
      fileName: req.file.originalname, 
      totalChunks: chunks.length,
      chunks: processedChunks 
    });
  } catch (err) {
    console.error("❌ UPLOAD ERROR:", err);
    res.status(500).json({ error: err.message });
  }
});

// 2. CHAT (Persistent Pipeline)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId, activeFile } = req.body;
    if (!sessionId) return res.status(400).json({ error: "Missing sessionId" });

    // A. Save User Message
    await saveMessage(client, sessionId, 'user', message, activeFile);

    // B. Apply Memory Decay (Loads from Weaviate)
    const { memoryBeforeDecay, memoryAfterDecay } = await applyMemoryDecay(client, sessionId);

    // C. RAG Flow
    const rewrittenQuery = await rewriteQuery(groq, memoryAfterDecay, message);
    const candidateChunks = await retrieve(client, rewrittenQuery, activeFile);
    const rerankedChunks = await rerank(groq, rewrittenQuery, candidateChunks);
    const compressedContext = await compressContext(groq, rerankedChunks, rewrittenQuery);
    const finalMessages = buildPrompt(compressedContext, memoryAfterDecay, message);

    // D. Generate Response
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: finalMessages,
      temperature: 0.1
    });

    const answer = completion.choices[0]?.message?.content;
    
    // E. Save Assistant Message
    await saveMessage(client, sessionId, 'assistant', answer);

    // F. Auto-update title if it's the first message
    if (memoryBeforeDecay.length === 1) { 
      const newTitle = message.slice(0, 30) + (message.length > 30 ? '...' : '');
      await updateSessionTitle(client, sessionId, newTitle);
    }

    return res.json({ 
      answer, 
      pipeline: {
        memoryBeforeDecay,
        memoryAfterDecay,
        rewrittenQuery,
        candidateChunks,
        rerankedChunks,
        compressedContext,
        finalPrompt: finalMessages.find(m => m.role === 'system')?.content || "",
      } 
    });

  } catch (err) {
    console.error("🔥 PIPELINE ERROR:", err);
    return res.status(500).json({ error: err.message });
  }
});

// 3. SESSIONS
app.post('/api/session', async (req, res) => {
  try {
    const session = await createSession(client);
    res.json({ ...session, sessionId: session.id }); 
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/sessions', async (req, res) => {
  try {
    const sessions = await getSessions(client);
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/history/:sessionId', async (req, res) => {
  try {
    const history = await loadMessages(client, req.params.sessionId);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/session/:sessionId', async (req, res) => {
  try {
    await deleteSession(client, req.params.sessionId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. MISC
app.get('/api/health', (req, res) => {
  res.json({ status: client ? "ok" : "error" });
});

app.get('/api/debug', async (req, res) => {
  try {
    const collection = client.collections.get('LearningDocuments');
    const docs = await collection.query.fetchObjects({ limit: 10 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/clear', async (req, res) => {
  try {
    await client.collections.delete('LearningDocuments');
    await initWeaviate();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});