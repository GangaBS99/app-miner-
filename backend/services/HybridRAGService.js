const VectorDBService = require('./VectorDBService');
const GraphRAGService = require('./GraphRAGService');
const AIService = require('./AIService');

class HybridRAGService {
  constructor() {
    this.vectorDB = new VectorDBService();
    this.graphDB = new GraphRAGService();
    this.aiService = new AIService();
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;
    await this.vectorDB.initialize();
    this.initialized = true;
  }

  async indexFlow(session) {
    await this.initialize();
    const results = await Promise.allSettled([
      this.vectorDB.storeFlow(session),
      this.graphDB.storeFlowAsGraph(session)
    ]);

    return {
      vector: results[0].status === 'fulfilled' ? 'ok' : results[0].reason?.message,
      graph: results[1].status === 'fulfilled' ? 'ok' : results[1].reason?.message
    };
  }

  async deleteFlow(sessionId) {
    await this.initialize();
    const results = await Promise.allSettled([
      this.vectorDB.deleteFlow(sessionId),
      this.graphDB.deleteFlowGraph(sessionId)
    ]);
    return {
      vector: results[0].status === 'fulfilled' ? 'ok' : results[0].reason?.message,
      graph: results[1].status === 'fulfilled' ? 'ok' : results[1].reason?.message
    };
  }

  async queryRAG(question) {
    await this.initialize();

    // 1. Vector search for relevant chunks
    const vectorResults = await this.vectorDB.search(question, 8);

    // 2. Extract session IDs and screenshots from results
    const metadatas = vectorResults.metadatas?.[0] || [];
    const sessionIds = [...new Set(metadatas.map(m => m.sessionId).filter(Boolean))];
    const screenshots = metadatas
      .filter(m => m.screenshotUrl)
      .map(m => ({
        url: m.screenshotUrl,
        sessionId: m.sessionId,
        sessionName: m.sessionName,
        stepIndex: m.stepIndex,
        action: m.action,
        element: m.element
      }));

    // 3. Find alternative flows (same goal, different paths)
    const [similarFlows, sameOutcomeFlows, flowGraphs, goals] = await Promise.all([
      Promise.all(sessionIds.map(id => this.graphDB.findSimilarFlows(id).catch(() => []))),
      Promise.all(sessionIds.map(id => this.graphDB.findFlowsWithSameOutcome(id).catch(() => []))),
      Promise.all(sessionIds.map(id => this.graphDB.getFlowGraph(id).catch(() => []))),
      this.graphDB.getAllGoals().catch(() => [])
    ]);

    // 4. Find goal-based alternatives
    const relevantGoals = [];
    for (const id of sessionIds) {
      const session = this.graphDB.graph.sessions[id];
      if (session?.goal) {
        const alternatives = await this.graphDB.getAlternativeFlows(session.goal);
        if (alternatives.alternatives.length > 1) {
          relevantGoals.push(alternatives);
        }
      }
    }

    // 5. Also check if any goal name matches the question
    for (const goal of goals) {
      if (question.toLowerCase().includes(goal.name.toLowerCase())) {
        const alternatives = await this.graphDB.getAlternativeFlows(goal.name);
        if (!relevantGoals.find(g => g.goal === goal.name)) {
          relevantGoals.push(alternatives);
        }
      }
    }

    // 6. Build context for LLM
    const context = {
      vectorChunks: vectorResults.documents?.[0] || [],
      similarFlows: similarFlows.flat(),
      sameOutcomeFlows: sameOutcomeFlows.flat(),
      flowStructures: flowGraphs,
      alternativesByGoal: relevantGoals,
      screenshots,
      question
    };

    // 7. Generate answer
    const answer = await this.generateAnswer(context);

    return { answer, screenshots, alternatives: relevantGoals };
  }

  async generateAnswer(context) {
    const screenshotInfo = context.screenshots.length > 0
      ? `\n\nAvailable Screenshots:\n${context.screenshots.map(s => `- Step ${s.stepIndex + 1} of "${s.sessionName}": ${s.action} on ${s.element}`).join('\n')}`
      : '';

    const alternativesInfo = context.alternativesByGoal.length > 0
      ? `\n\nALTERNATIVE WAYS TO ACHIEVE THE SAME GOAL:\n${context.alternativesByGoal.map(g => {
        return `Goal: "${g.goal}" (${g.totalAlternatives} ways found)\n` +
          g.alternatives.map((alt, i) => {
            const label = i === 0 ? '⭐ RECOMMENDED (fewest steps)' : `Option ${i + 1}`;
            return `  ${label}: "${alt.flowName}" - ${alt.stepCount} steps\n` +
              alt.steps.map((s, j) => `    ${j + 1}. ${s.action} on <${s.element}>${s.text ? ' "' + s.text + '"' : ''} [${s.url}]`).join('\n');
          }).join('\n');
      }).join('\n\n')}`
      : '';

    const sameOutcomeInfo = context.sameOutcomeFlows.length > 0
      ? `\n\nFlows reaching the same end page (possible alternative paths):\n${context.sameOutcomeFlows.slice(0, 5).map(f => `- "${f.flowName}": ${f.stepCount} steps${f.fewerSteps ? ' (SHORTER!)' : ''}`).join('\n')}`
      : '';

    const prompt = `You are a UI flow expert assistant. Your job is to help users find the BEST and EASIEST way to accomplish tasks, while also showing alternative paths.

RELEVANT FLOW STEPS (from semantic search):
${context.vectorChunks.join('\n\n')}

FLOW STRUCTURES (step-by-step sequences):
${context.flowStructures.map((steps, i) => 
  steps.length > 0 ? `Flow ${i + 1}:\n${steps.map(s => `  Step ${s.stepIndex + 1}: ${s.action} on <${s.element}>${s.text ? ' "' + s.text + '"' : ''}`).join('\n')}` : ''
).filter(Boolean).join('\n\n')}
${alternativesInfo}
${sameOutcomeInfo}
${screenshotInfo}

USER QUESTION: ${context.question}

INSTRUCTIONS:
1. First, give the BEST/EASIEST way to accomplish the task (fewest steps, most direct path)
2. Then list OTHER AVAILABLE OPTIONS to do the same thing
3. For each option, show the step-by-step flow with element details and XPaths
4. Mention "see screenshot for Step X" when visual reference would help
5. If multiple flows achieve the same goal, explain the trade-offs (speed vs. visibility, etc.)
6. If no relevant data exists, say so clearly

Format your response clearly with sections for "Recommended Way" and "Alternative Options".`;

    return await this.aiService.callGemini(prompt);
  }

  // Tag a flow with a goal
  async tagFlowGoal(sessionId, goalName, description) {
    return await this.graphDB.tagFlowWithGoal(sessionId, goalName, description);
  }

  // Get all alternative flows for a goal
  async getAlternatives(goalName) {
    return await this.graphDB.getAlternativeFlows(goalName);
  }

  // Get all goals
  async getGoals() {
    return await this.graphDB.getAllGoals();
  }

  async getSimilarFlows(sessionId) {
    return await this.graphDB.findSimilarFlows(sessionId);
  }

  async getFlowGraph(sessionId) {
    return await this.graphDB.getFlowGraph(sessionId);
  }

  async searchFlows(query, limit) {
    await this.initialize();
    return await this.vectorDB.search(query, limit);
  }

  async close() {
    await this.graphDB.close();
  }
}

module.exports = HybridRAGService;
