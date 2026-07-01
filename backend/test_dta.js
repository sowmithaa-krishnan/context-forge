/**
 * DTA TEST HARNESS (test_dta.js)
 * ──────────────────────────────
 * Use this script to programmatically trigger the RAG pipeline with inputs
 * designed to classify into each of the primary intents:
 *   1. GENERAL_CHAT     ("How are you?")
 *   2. DOCUMENT_QA      ("Summarize the uploaded document features")
 *   3. MEMORY_QUESTION  ("What did I tell you yesterday?")
 *
 * This version automatically uploads a dummy text file to seed the session
 * so that the DOCUMENT_QA intent runs through the complete RAG pipeline
 * rather than short-circuiting.
 */

const http = require('http');

function post(url, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const u = new URL(url);
    const options = {
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = http.request(options, (res) => {
      let rawData = '';
      res.on('data', (chunk) => { rawData += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(rawData));
        } catch (e) {
          resolve({ error: rawData || 'Empty response' });
        }
      });
    });

    req.on('error', (e) => { reject(e); });
    req.write(data);
    req.end();
  });
}

function uploadFile(url, sessionId, userId, fileName, fileContent) {
  return new Promise((resolve, reject) => {
    const boundary = '----DtaTestBoundary' + Date.now().toString(16);
    
    // Construct raw multipart request body
    const bodyParts = [
      Buffer.from(`--${boundary}\r\n`),
      Buffer.from(`Content-Disposition: form-data; name="sessionId"\r\n\r\n${sessionId}\r\n`),
      Buffer.from(`--${boundary}\r\n`),
      Buffer.from(`Content-Disposition: form-data; name="userId"\r\n\r\n${userId}\r\n`),
      Buffer.from(`--${boundary}\r\n`),
      Buffer.from(`Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n`),
      Buffer.from(`Content-Type: text/plain\r\n\r\n`),
      Buffer.from(fileContent),
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ];

    const bodyBuffer = Buffer.concat(bodyParts);
    const u = new URL(url);
    const options = {
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': bodyBuffer.length
      }
    };

    const req = http.request(options, (res) => {
      let rawData = '';
      res.on('data', (chunk) => { rawData += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(rawData));
        } catch (e) {
          resolve({ error: rawData || 'Empty response' });
        }
      });
    });

    req.on('error', (e) => { reject(e); });
    req.write(bodyBuffer);
    req.end();
  });
}

async function runTests() {
  const BASE_URL = 'http://localhost:3001';
  console.log(`Starting DTA Verification Script...\n`);

  try {
    // 1. Create a session
    console.log('Creating test session via /api/session...');
    const sessionRes = await post(`${BASE_URL}/api/session`, { userId: 'demo-user-123' });
    if (sessionRes.error || !sessionRes.sessionId) {
      console.error('Failed to create session. Is backend running on port 3001?', sessionRes);
      return;
    }
    const sessionId = sessionRes.sessionId;
    console.log(`Session Created: ${sessionId}`);

    // 2. Upload dummy text document
    console.log('Uploading dummy document to seed session documents...');
    const dummyText = `This is a test document containing specifications for ContextForge.
The core features of the system include:
1. Dynamic Token Allocation: Automatically weights and splits context budgets.
2. Context Compression: Compresses raw retrieved chunks to fit small token limits.
3. Multi-Session Episodic Recall: Stores facts from previous session chats.
4. Cosine Similarity Indexing: Weaviate semantic search capabilities.
5. Re-ranking: Second-stage keyword overlap re-ranking.
This document contains the authoritative text for proving document questions.`;

    const uploadRes = await uploadFile(
      `${BASE_URL}/api/upload`,
      sessionId,
      'demo-user-123',
      'specifications.txt',
      dummyText
    );

    if (uploadRes.error) {
      console.warn('⚠️ Warning: File upload failed, DOCUMENT_QA might short-circuit:', uploadRes.error);
    } else {
      console.log(`✅ Upload Succeeded: ${uploadRes.fileName} (${uploadRes.totalChunks} chunks)\n`);
    }

    // 3. Define test cases
    const testCases = [
      {
        name: 'Case A: GENERAL_CHAT',
        message: 'How are you doing today?',
        expectedIntent: 'GENERAL_CHAT'
      },
      {
        name: 'Case B: DOCUMENT_QA',
        message: 'Summarize the uploaded document features.',
        expectedIntent: 'DOCUMENT_QUESTION / DOCUMENT_QA'
      },
      {
        name: 'Case C: MEMORY_QUESTION',
        message: 'Do you remember what I told you yesterday about my programming tools?',
        expectedIntent: 'MEMORY_QUESTION'
      }
    ];

    // 4. Execute test cases sequentially
    for (const tc of testCases) {
      console.log(`==================================================`);
      console.log(`Executing ${tc.name}`);
      console.log(`Query: "${tc.message}"`);
      console.log(`Expected Intent: ${tc.expectedIntent}`);
      console.log(`==================================================`);

      const startTime = Date.now();
      const response = await post(`${BASE_URL}/api/chat`, {
        message: tc.message,
        sessionId: sessionId,
        userId: 'demo-user-123'
      });

      console.log(`Response Status: SUCCESS (took ${Date.now() - startTime}ms)`);
      if (response.error) {
        console.error(`Error:`, response.error);
      } else {
        console.log(`Pipeline Intent Classified As: ${response.pipeline?.intent}`);
        console.log(`Short-term History Count: ${response.pipeline?.shortTermCount}`);
        console.log(`Memories Retrieved Count: ${response.pipeline?.memoryCount}`);
        console.log(`Documents Retrieved Count: ${response.pipeline?.documentCount}`);
      }
      console.log(`\n(Check your backend server console to inspect the DTA Logs!)\n`);
      
      // Delay to make log inspection easier
      await new Promise(r => setTimeout(r, 2500));
    }

  } catch (error) {
    console.error('Test Execution Failed. Verify server is running on port 3001:', error.message);
  }
}

runTests();
