const multer = require('multer');
const pdf = require('pdf-parse');
const { generateEmbedding } = require('../embedding');
const COLLECTIONS = require('../config/collections');
const { invalidateBm25Cache } = require('../retrieval/bm25RetrieverAdapter');

const upload = multer({ storage: multer.memoryStorage() });

function chunkText(text, size = 500, overlap = 50) {
  const chunks = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + size));
    i += size - overlap;
  }
  return chunks;
}

/**
 * Upload PDF/TXT → chunk → embed → store in Documents (+ legacy LearningDocuments).
 */
function createUploadRouter(client) {
  const router = require('express').Router();

  router.post('/', upload.single('file'), async (req, res) => {
    try {
      const { sessionId, userId = 'default-user' } = req.body;
      if (!sessionId) return res.status(400).json({ error: 'Missing sessionId' });
      if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

      const text = req.file.mimetype === 'application/pdf'
        ? (await pdf(req.file.buffer)).text
        : req.file.buffer.toString('utf8');

      const chunks = chunkText(text);
      const documentId = Date.now().toString();

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        let vector = await generateEmbedding(chunk);
        if (vector instanceof Float32Array) vector = Array.from(vector);

        const props = {
          content: chunk,
          fileName: req.file.originalname,
          sessionId,
          documentId,
          chunkIndex: i,
          uploadedAt: new Date().toISOString()
        };

        // Primary Documents collection
        await client.collections.get(COLLECTIONS.DOCUMENTS).data.insert({
          properties: props,
          vectors: vector
        });

        // Legacy compat
        await client.collections.get(COLLECTIONS.LEGACY_DOCUMENTS).data.insert({
          properties: props,
          vectors: vector
        });
      }

      console.log(`✅ Upload: ${req.file.originalname} → ${chunks.length} chunks → Documents`);
      invalidateBm25Cache(sessionId);

      res.json({
        success: true,
        fileName: req.file.originalname,
        totalChunks: chunks.length
      });
    } catch (err) {
      console.error('❌ Upload error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = { createUploadRouter, chunkText };
