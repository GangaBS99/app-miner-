const { ChromaClient } = require('chromadb');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');

class VectorDBService {
  constructor() {
    const chromaUrl = process.env.CHROMA_URL;
    if (chromaUrl) {
      const url = new URL(chromaUrl);
      this.client = new ChromaClient({
        host: url.hostname,
        port: parseInt(url.port) || 8000,
        ssl: url.protocol === 'https:'
      });
    } else {
      this.client = new ChromaClient({ host: 'localhost', port: 8000 });
    }
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.embeddingModel = this.genAI.getGenerativeModel({ model: 'embedding-001' });
    this.collectionName = 'ui_flows';
    this.collection = null;
  }

  async initialize() {
    this.collection = await this.client.getOrCreateCollection({
      name: this.collectionName,
      metadata: { 'hnsw:space': 'cosine' },
      embeddingFunction: null
    });
    console.log('📊 ChromaDB collection ready:', this.collectionName);
  }

  async embedText(text) {
    const result = await this.embeddingModel.embedContent(text);
    return result.embedding.values;
  }

  async storeFlow(session) {
    if (!this.collection) await this.initialize();

    const chunks = this.createChunks(session);
    const ids = [];
    const embeddings = [];
    const documents = [];
    const metadatas = [];

    for (const chunk of chunks) {
      ids.push(chunk.id);
      embeddings.push(await this.embedText(chunk.text));
      documents.push(chunk.text);
      metadatas.push(chunk.metadata);
    }

    await this.collection.add({ ids, embeddings, documents, metadatas });
  }

  createChunks(session) {
    const chunks = [];
    const urls = [...new Set(session.steps.map(s => s.url).filter(Boolean))];

    // Session overview chunk
    chunks.push({
      id: `${session.id}_overview`,
      text: `Flow: "${session.name}". Total steps: ${session.steps.length}. Pages visited: ${urls.join(', ') || 'N/A'}. This flow ${session.steps.map(s => `${s.type || 'interacts with'} ${s.element?.tagName || 'element'}${s.element?.text ? ' "' + s.element.text + '"' : ''}`).join(', then ')}.`,
      metadata: { type: 'overview', sessionId: session.id, sessionName: session.name }
    });

    // Step chunks with surrounding context
    session.steps.forEach((step, idx) => {
      const element = step.element?.tagName || step.element || 'unknown';
      const action = step.type || step.action || 'unknown';
      const xpath = step.locators?.xpath || '';
      const css = step.locators?.css || '';
      const text = step.element?.text || step.description || '';
      const url = step.url || '';
      const prev = idx > 0 ? session.steps[idx - 1] : null;
      const next = idx < session.steps.length - 1 ? session.steps[idx + 1] : null;

      let chunkText = `Flow "${session.name}" - Step ${idx + 1}/${session.steps.length}: ${action} on <${element}>${text ? ' with text "' + text + '"' : ''}. URL: ${url}.`;
      if (xpath) chunkText += ` XPath: ${xpath}.`;
      if (css) chunkText += ` CSS: ${css}.`;
      if (prev) chunkText += ` Previous: ${prev.type || 'action'} on ${prev.element?.tagName || 'element'}.`;
      if (next) chunkText += ` Next: ${next.type || 'action'} on ${next.element?.tagName || 'element'}.`;

      chunks.push({
        id: `${session.id}_step_${idx}`,
        text: chunkText,
        metadata: {
          type: 'step',
          sessionId: session.id,
          sessionName: session.name,
          stepIndex: idx,
          action,
          element,
          url,
          screenshotUrl: step.screenshotUrl || ''
        }
      });
    });

    return chunks;
  }

  async search(query, limit = 5) {
    if (!this.collection) await this.initialize();
    const queryEmbedding = await this.embedText(query);
    return await this.collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: limit
    });
  }

  async deleteFlow(sessionId) {
    if (!this.collection) await this.initialize();
    try {
      const results = await this.collection.get({ where: { sessionId } });
      if (results.ids.length > 0) {
        await this.collection.delete({ ids: results.ids });
      }
    } catch (e) {
      console.error('VectorDB delete error:', e.message);
    }
  }
}

module.exports = VectorDBService;
