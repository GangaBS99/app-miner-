const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const BrowserAgentService = require('../services/BrowserAgentService');

const agentSessions = new Map();

// Start a new agent session — each gets its own browser
router.post('/run', async (req, res) => {
  const { url, action, flowName, userId } = req.body;

  if (!url || !action) {
    return res.status(400).json({ error: 'URL and action are required' });
  }

  const sessionId = uuidv4();
  const session = {
    id: sessionId,
    name: flowName || `Agent_${Date.now()}`,
    startTime: new Date().toISOString(),
    steps: [],
    status: 'recording',
    agentAction: action,
    agentUrl: url,
    userId: userId || 'anonymous'
  };

  agentSessions.set(sessionId, session);
  res.json({ sessionId, status: 'started', message: 'Agent is running...' });

  // Run in background — fully isolated per session
  const agent = new BrowserAgentService();
  try {
    await agent.run(url, action, sessionId, async (stepData) => {
      const step = {
        id: uuidv4(),
        ...stepData,
        stepNumber: session.steps.length + 1,
        timestamp: Date.now()
      };
      session.steps.push(step);
    });
    session.status = 'completed';
    session.endTime = new Date().toISOString();
  } catch (err) {
    console.error(`[${sessionId}] Agent error:`, err.message);
    session.status = 'error';
    session.error = err.message;
    session.endTime = new Date().toISOString();
  }
});

// Cancel a running session
router.post('/:sessionId/cancel', async (req, res) => {
  const session = agentSessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  await BrowserAgentService.cancelSession(req.params.sessionId);
  session.status = 'cancelled';
  session.endTime = new Date().toISOString();
  res.json({ success: true });
});

// Get agent session status
router.get('/:sessionId', (req, res) => {
  const session = agentSessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

// Get all agent sessions — filtered by userId
router.get('/', (req, res) => {
  const { userId } = req.query;
  let all = Array.from(agentSessions.values());
  if (userId) {
    all = all.filter(s => s.userId === userId);
  }
  all.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
  res.json(all);
});

// Delete agent session
router.delete('/:sessionId', async (req, res) => {
  await BrowserAgentService.cancelSession(req.params.sessionId);
  agentSessions.delete(req.params.sessionId);
  res.json({ success: true });
});

module.exports = router;
module.exports.agentSessions = agentSessions;
