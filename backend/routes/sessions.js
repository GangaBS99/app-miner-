const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

// In-memory session storage (active recordings only)
const sessions = new Map();

// Create new session
router.post('/', async (req, res) => {
  const { name, userId } = req.body;
  const session = {
    id: uuidv4(),
    name: name || `Flow_${Date.now()}`,
    startTime: new Date().toISOString(),
    steps: [],
    status: 'recording',
    userId: userId || 'anonymous'
  };
  
  sessions.set(session.id, session);
  res.json(session);
});

// Add step to session
router.post('/:sessionId/steps', async (req, res) => {
  const { sessionId } = req.params;
  const stepData = req.body;
  
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  // Save screenshot if provided
  let screenshotPath = null;
  if (stepData.screenshot) {
    const screenshotFilename = `${sessionId}_${Date.now()}.png`;
    screenshotPath = path.join(__dirname, '../uploads', screenshotFilename);
    
    // Convert base64 to file
    const base64Data = stepData.screenshot.replace(/^data:image\/png;base64,/, '');
    await fs.writeFile(screenshotPath, base64Data, 'base64');
    
    stepData.screenshotUrl = `/uploads/${screenshotFilename}`;
    delete stepData.screenshot; // Remove base64 data
  }
  
  const step = {
    id: uuidv4(),
    ...stepData,
    stepNumber: session.steps.length + 1
  };
  
  session.steps.push(step);
  res.json(step);
});

// End session
router.post('/:sessionId/end', async (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  session.endTime = new Date().toISOString();
  session.status = 'completed';
  
  // Auto-index into RAG (non-blocking)
  try {
    const { ragService } = require('./rag');
    ragService.indexFlow(session).then(result => {
      console.log(`📊 RAG indexed session ${sessionId}:`, result);
    }).catch(err => {
      console.warn(`⚠️ RAG indexing failed for ${sessionId}:`, err.message);
    });
  } catch (e) {
    console.warn('⚠️ RAG service not available:', e.message);
  }
  
  res.json(session);
});

// Get all sessions — filtered by userId
router.get('/', (req, res) => {
  const { userId } = req.query;
  let allSessions = Array.from(sessions.values());
  if (userId) {
    allSessions = allSessions.filter(s => s.userId === userId);
  }
  allSessions.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
  res.json(allSessions);
});

// Get single session
router.get('/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  res.json(session);
});

// Delete session
router.delete('/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  // Delete associated screenshots
  for (const step of session.steps) {
    if (step.screenshotUrl) {
      const filepath = path.join(__dirname, '..', step.screenshotUrl);
      try {
        await fs.unlink(filepath);
      } catch (err) {
        console.error('Failed to delete screenshot:', err);
      }
    }
  }
  
  // Remove from RAG indexes (non-blocking)
  try {
    const { ragService } = require('./rag');
    ragService.deleteFlow(sessionId).catch(err => {
      console.warn(`⚠️ RAG delete failed for ${sessionId}:`, err.message);
    });
  } catch (e) {}

  sessions.delete(sessionId);
  res.json({ success: true });
});

// Export session with AI docs
router.get('/:sessionId/export', async (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  // Load screenshots as base64
  const sessionWithScreenshots = { ...session, steps: [] };
  for (const step of session.steps) {
    const stepCopy = { ...step };
    if (step.screenshotUrl) {
      try {
        const filepath = path.join(__dirname, '..', step.screenshotUrl);
        const imageBuffer = await fs.readFile(filepath);
        stepCopy.screenshot = `data:image/png;base64,${imageBuffer.toString('base64')}`;
      } catch (err) {
        console.error('Failed to load screenshot:', err);
      }
    }
    sessionWithScreenshots.steps.push(stepCopy);
  }
  
  const AIService = require('../services/AIService');
  const aiService = new AIService();
  
  try {
    const [flowDoc, xpathDoc, validatorDoc] = await Promise.allSettled([
      aiService.generateFlowDocument(sessionWithScreenshots),
      aiService.generateXPathDocument(sessionWithScreenshots),
      aiService.generateValidatorDocument(sessionWithScreenshots)
    ]);
    
    res.json({
      session: sessionWithScreenshots,
      flowDoc: flowDoc.status === 'fulfilled' ? flowDoc.value : null,
      xpathDoc: xpathDoc.status === 'fulfilled' ? xpathDoc.value : null,
      validatorDoc: validatorDoc.status === 'fulfilled' ? validatorDoc.value : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
