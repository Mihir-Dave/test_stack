const express = require('express');
const router = express.Router();
const { QdrantClient } = require('@qdrant/js-client-rest');
const fs = require('fs');
const path = require('path');
const { encode } = require('gpt-3-encoder');

const qdrantUrl = process.env.QDRANT_URL || 'http://localhost:6333';
let client;
try {
  client = new QdrantClient({ url: qdrantUrl });
} catch (e) {
  console.log("Qdrant client init failed, continuing without it.");
}

const COLLECTION_NAME = 'knowledge_base';
const VECTOR_SIZE = 1536;

function tokenize(text) {
  try {
    return encode(text);
  } catch (error) {
    return text.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(token => token.length > 0);
  }
}

function generateMockEmbedding(text) {
  const tokens = tokenize(text);
  const tokenValues = tokens.map(token => {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = ((hash << 5) - hash) + token.charCodeAt(i);
      hash = hash & hash;
    }
    return hash;
  });
  const vector = new Array(VECTOR_SIZE).fill(0);
  for (let i = 0; i < tokenValues.length; i++) {
    const hash = tokenValues[i];
    const idx = Math.abs(hash) % VECTOR_SIZE;
    vector[idx] = Math.sin(hash) * 0.5 + 0.5;
  }
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  return vector.map(val => val / magnitude);
}

// POST /api/vector/search
router.post('/search', async (req, res, next) => {
  try {
    const { query, knowledgeBases, limit = 3 } = req.body;
    
    if (!client) {
      return res.json({ results: [] });
    }

    const vector = generateMockEmbedding(query);

    let filter = undefined;
    if (knowledgeBases && knowledgeBases.length > 0) {
      filter = {
        must: [
          {
            key: "knowledge_base_id",
            match: {
              any: knowledgeBases
            }
          }
        ]
      };
    }

    try {
      const searchResult = await client.search(COLLECTION_NAME, {
        vector: vector,
        limit: limit,
        filter: filter,
        with_payload: true
      });

      const results = searchResult.map(hit => ({
        text: hit.payload.text,
        source: hit.payload.knowledge_base_id,
        section: hit.payload.section_path,
        relevance: hit.score
      }));

      res.json({ results });
    } catch (e) {
      // If Qdrant is down, return empty results
      res.json({ results: [] });
    }
  } catch (err) {
    next(err);
  }
});

// GET /api/vector/kb/:id
router.get('/kb/:id', (req, res, next) => {
  try {
    const kbId = req.params.id;
    const kbPath = path.join(__dirname, `../data/knowledge_base/${kbId}.md`);
    
    if (fs.existsSync(kbPath)) {
      const content = fs.readFileSync(kbPath, 'utf8');
      // Infer name from ID (e.g. kb-shipping-policy -> Shipping Policy)
      const name = kbId.replace('kb-', '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      res.json({
        id: kbId,
        name: name,
        content: content
      });
    } else {
      res.status(404).json({ message: 'Knowledge base not found' });
    }
  } catch (err) {
    next(err);
  }
});

module.exports = router;
