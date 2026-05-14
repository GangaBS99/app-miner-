const API_URL = 'http://localhost:5000/api';

export class LLMService {
  async analyzeFlow(flow) {
    try {
      const response = await fetch(`${API_URL}/ai/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: flow })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || `API error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      throw new Error(error.message || 'Failed to analyze flow');
    }
  }
}
