const fs = require('fs');
const path = require('path');

const GRAPH_FILE = path.join(__dirname, '../data/graph.json');

/**
 * Graph structure:
 * - goals: { goalId: { name, description, flows: [sessionId...] } }
 * - sessions: { sessionId: { name, goal, stepCount, steps[], startPage, endPage, timestamp } }
 * - elements: { xpath: { type, text, sessions[] } }
 * - pages: { url: { sessions[], goals[] } }
 * - transitions: { "pageA->pageB": { sessions[], count } }
 *
 * Key concept: Multiple flows can achieve the same GOAL via different PATHS.
 * The graph identifies alternative routes and ranks them.
 */
class GraphRAGService {
  constructor() {
    this.graph = { goals: {}, sessions: {}, elements: {}, pages: {}, transitions: {} };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(GRAPH_FILE)) {
        this.graph = JSON.parse(fs.readFileSync(GRAPH_FILE, 'utf8'));
      }
    } catch (e) {
      console.warn('⚠️ Failed to load graph:', e.message);
    }
  }

  _save() {
    fs.mkdirSync(path.dirname(GRAPH_FILE), { recursive: true });
    fs.writeFileSync(GRAPH_FILE, JSON.stringify(this.graph, null, 2));
  }

  async storeFlowAsGraph(session) {
    const steps = session.steps.map((step, i) => {
      const xpath = step.locators?.xpath || '';
      const css = step.locators?.css || '';
      const element = step.element?.tagName || 'UNKNOWN';
      const action = step.type || step.action || 'unknown';
      const text = step.element?.text || step.description || '';
      const url = step.url || '';
      const screenshotUrl = step.screenshotUrl || '';

      // Track elements
      if (xpath) {
        if (!this.graph.elements[xpath]) {
          this.graph.elements[xpath] = { type: element, text, css, sessions: [] };
        }
        if (!this.graph.elements[xpath].sessions.includes(session.id)) {
          this.graph.elements[xpath].sessions.push(session.id);
        }
      }

      // Track pages
      if (url) {
        if (!this.graph.pages[url]) {
          this.graph.pages[url] = { sessions: [], goals: [] };
        }
        if (!this.graph.pages[url].sessions.includes(session.id)) {
          this.graph.pages[url].sessions.push(session.id);
        }
      }

      return { index: i, action, element, xpath, css, text, url, screenshotUrl, value: step.data?.value || '' };
    });

    // Track page transitions
    for (let i = 1; i < steps.length; i++) {
      if (steps[i].url && steps[i - 1].url && steps[i].url !== steps[i - 1].url) {
        const key = `${steps[i - 1].url}->${steps[i].url}`;
        if (!this.graph.transitions[key]) {
          this.graph.transitions[key] = { sessions: [], count: 0 };
        }
        if (!this.graph.transitions[key].sessions.includes(session.id)) {
          this.graph.transitions[key].sessions.push(session.id);
        }
        this.graph.transitions[key].count++;
      }
    }

    const urls = steps.map(s => s.url).filter(Boolean);

    this.graph.sessions[session.id] = {
      name: session.name,
      goal: session.goal || null,
      timestamp: session.startTime || new Date().toISOString(),
      stepCount: steps.length,
      startPage: urls[0] || '',
      endPage: urls[urls.length - 1] || '',
      steps
    };

    // Auto-assign to goal if provided
    if (session.goal) {
      this._assignToGoal(session.id, session.goal);
    }

    this._save();
  }

  // Assign a flow to a goal (e.g., "Login", "Add to Cart", "Checkout")
  _assignToGoal(sessionId, goalName) {
    const goalId = goalName.toLowerCase().replace(/\s+/g, '_');
    if (!this.graph.goals[goalId]) {
      this.graph.goals[goalId] = { name: goalName, description: '', flows: [] };
    }
    if (!this.graph.goals[goalId].flows.includes(sessionId)) {
      this.graph.goals[goalId].flows.push(sessionId);
    }
  }

  // Manually tag a flow with a goal
  async tagFlowWithGoal(sessionId, goalName, description) {
    const goalId = goalName.toLowerCase().replace(/\s+/g, '_');
    if (!this.graph.goals[goalId]) {
      this.graph.goals[goalId] = { name: goalName, description: description || '', flows: [] };
    }
    if (!this.graph.goals[goalId].flows.includes(sessionId)) {
      this.graph.goals[goalId].flows.push(sessionId);
    }
    if (this.graph.sessions[sessionId]) {
      this.graph.sessions[sessionId].goal = goalName;
    }
    this._save();
  }

  // Find all alternative flows that achieve the same goal
  async getAlternativeFlows(goalName) {
    const goalId = goalName.toLowerCase().replace(/\s+/g, '_');
    const goal = this.graph.goals[goalId];
    if (!goal) return { goal: goalName, alternatives: [] };

    const alternatives = goal.flows
      .map(id => {
        const session = this.graph.sessions[id];
        if (!session) return null;
        return {
          flowId: id,
          flowName: session.name,
          stepCount: session.stepCount,
          startPage: session.startPage,
          endPage: session.endPage,
          steps: session.steps.map(s => ({
            action: s.action,
            element: s.element,
            text: s.text,
            url: s.url,
            screenshotUrl: s.screenshotUrl
          }))
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.stepCount - b.stepCount); // Shortest (easiest) first

    return {
      goal: goalName,
      totalAlternatives: alternatives.length,
      recommended: alternatives[0] || null,
      alternatives
    };
  }

  // Find flows that share the same start/end pages (likely same goal, different paths)
  async findFlowsWithSameOutcome(sessionId) {
    const session = this.graph.sessions[sessionId];
    if (!session) return [];

    const results = [];
    for (const [id, s] of Object.entries(this.graph.sessions)) {
      if (id === sessionId) continue;
      // Same end page = likely same goal
      if (s.endPage && s.endPage === session.endPage) {
        results.push({
          flowId: id,
          flowName: s.name,
          stepCount: s.stepCount,
          startPage: s.startPage,
          sharedEndPage: s.endPage,
          fewerSteps: s.stepCount < session.stepCount
        });
      }
    }

    return results.sort((a, b) => a.stepCount - b.stepCount);
  }

  // Find similar flows by shared elements (existing logic enhanced)
  async findSimilarFlows(sessionId) {
    const session = this.graph.sessions[sessionId];
    if (!session) return [];

    const myXpaths = new Set(session.steps.map(s => s.xpath).filter(Boolean));
    const myPages = new Set(session.steps.map(s => s.url).filter(Boolean));
    const scores = {};

    // Score by shared elements
    for (const xpath of myXpaths) {
      const el = this.graph.elements[xpath];
      if (!el) continue;
      for (const otherId of el.sessions) {
        if (otherId === sessionId) continue;
        scores[otherId] = (scores[otherId] || { elements: 0, pages: 0 });
        scores[otherId].elements++;
      }
    }

    // Score by shared pages
    for (const url of myPages) {
      const page = this.graph.pages[url];
      if (!page) continue;
      for (const otherId of page.sessions) {
        if (otherId === sessionId) continue;
        scores[otherId] = scores[otherId] || { elements: 0, pages: 0 };
        scores[otherId].pages++;
      }
    }

    return Object.entries(scores)
      .sort((a, b) => (b[1].elements + b[1].pages) - (a[1].elements + a[1].pages))
      .slice(0, 10)
      .map(([id, score]) => ({
        flowId: id,
        flowName: this.graph.sessions[id]?.name || 'Unknown',
        goal: this.graph.sessions[id]?.goal || null,
        stepCount: this.graph.sessions[id]?.stepCount || 0,
        commonElements: score.elements,
        commonPages: score.pages
      }));
  }

  // Get all goals with their flow counts
  async getAllGoals() {
    return Object.entries(this.graph.goals).map(([id, goal]) => ({
      goalId: id,
      name: goal.name,
      description: goal.description,
      flowCount: goal.flows.length,
      flows: goal.flows.map(fid => ({
        id: fid,
        name: this.graph.sessions[fid]?.name || 'Unknown',
        stepCount: this.graph.sessions[fid]?.stepCount || 0
      }))
    }));
  }

  async getFlowGraph(sessionId) {
    const session = this.graph.sessions[sessionId];
    if (!session) return [];

    return session.steps.map((step, i) => ({
      stepIndex: i,
      action: step.action,
      element: step.element,
      text: step.text,
      xpath: step.xpath,
      url: step.url,
      screenshotUrl: step.screenshotUrl,
      nextStep: i < session.steps.length - 1 ? i + 1 : null
    }));
  }

  async getAllSessions() {
    return Object.entries(this.graph.sessions).map(([id, s]) => ({
      id,
      name: s.name,
      goal: s.goal,
      timestamp: s.timestamp,
      stepCount: s.stepCount
    }));
  }

  async deleteFlowGraph(sessionId) {
    const session = this.graph.sessions[sessionId];

    // Remove from goals
    if (session?.goal) {
      const goalId = session.goal.toLowerCase().replace(/\s+/g, '_');
      if (this.graph.goals[goalId]) {
        this.graph.goals[goalId].flows = this.graph.goals[goalId].flows.filter(id => id !== sessionId);
        if (this.graph.goals[goalId].flows.length === 0) delete this.graph.goals[goalId];
      }
    }

    // Remove from elements
    for (const xpath of Object.keys(this.graph.elements)) {
      const el = this.graph.elements[xpath];
      el.sessions = el.sessions.filter(id => id !== sessionId);
      if (el.sessions.length === 0) delete this.graph.elements[xpath];
    }

    // Remove from pages
    for (const url of Object.keys(this.graph.pages)) {
      const page = this.graph.pages[url];
      page.sessions = page.sessions.filter(id => id !== sessionId);
      if (page.sessions.length === 0) delete this.graph.pages[url];
    }

    // Remove from transitions
    for (const key of Object.keys(this.graph.transitions)) {
      const t = this.graph.transitions[key];
      t.sessions = t.sessions.filter(id => id !== sessionId);
      if (t.sessions.length === 0) delete this.graph.transitions[key];
    }

    delete this.graph.sessions[sessionId];
    this._save();
  }

  async close() {}
}

module.exports = GraphRAGService;
