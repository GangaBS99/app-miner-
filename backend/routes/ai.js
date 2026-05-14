const express = require('express');
const router = express.Router();
const AIService = require('../services/AIService');

const aiService = new AIService();

// Generate UI Flow Document
router.post('/generate-flow-doc', async (req, res) => {
  try {
    const { session } = req.body;
    const document = await aiService.generateFlowDocument(session);
    res.json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate XPath Document
router.post('/generate-xpath-doc', async (req, res) => {
  try {
    const { session } = req.body;
    const document = await aiService.generateXPathDocument(session);
    res.json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate Validator Document
router.post('/generate-validator-doc', async (req, res) => {
  try {
    const { session } = req.body;
    const document = await aiService.generateValidatorDocument(session);
    res.json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analyze flow (comprehensive)
router.post('/analyze', async (req, res) => {
  try {
    const { session } = req.body;
    const analysis = await aiService.analyzeFlow(session);
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
