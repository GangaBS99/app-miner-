const express = require('express');
const router = express.Router();
const HybridRAGService = require('../services/HybridRAGService');

const rag = new HybridRAGService();

// Index a session into Vector DB + Graph DB
router.post('/index', async (req, res) => {
  try {
    const { session } = req.body;
    if (!session || !session.id) {
      return res.status(400).json({ error: 'Session data with id is required' });
    }
    const result = await rag.indexFlow(session);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Query RAG — natural language question over all indexed flows
router.post('/query', async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }
    const { answer, screenshots, alternatives } = await rag.queryRAG(question);
    res.json({ answer, screenshots, alternatives });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Tag a flow with a goal (e.g., "Login", "Add to Cart")
router.post('/tag-goal', async (req, res) => {
  try {
    const { sessionId, goal, description } = req.body;
    if (!sessionId || !goal) {
      return res.status(400).json({ error: 'sessionId and goal are required' });
    }
    await rag.tagFlowGoal(sessionId, goal, description);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all goals and their flows
router.get('/goals', async (req, res) => {
  try {
    const goals = await rag.getGoals();
    res.json(goals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get alternative flows for a specific goal
router.get('/alternatives/:goalName', async (req, res) => {
  try {
    const result = await rag.getAlternatives(req.params.goalName);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Semantic search over indexed flows
router.post('/search', async (req, res) => {
  try {
    const { query, limit } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }
    const results = await rag.searchFlows(query, limit || 5);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Find similar flows by session ID (graph-based)
router.get('/similar/:sessionId', async (req, res) => {
  try {
    const results = await rag.getSimilarFlows(req.params.sessionId);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get flow graph structure
router.get('/graph/:sessionId', async (req, res) => {
  try {
    const results = await rag.getFlowGraph(req.params.sessionId);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a flow from RAG indexes
router.delete('/:sessionId', async (req, res) => {
  try {
    const result = await rag.deleteFlow(req.params.sessionId);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
module.exports.ragService = rag;
