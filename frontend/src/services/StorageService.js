const API_URL = 'http://localhost:5000/api';

export class StorageService {
  static async getFlows() {
    try {
      const response = await fetch(`${API_URL}/sessions`);
      return await response.json();
    } catch (error) {
      console.error('Failed to fetch flows:', error);
      return [];
    }
  }

  static async getFlow(flowId) {
    try {
      const response = await fetch(`${API_URL}/sessions/${flowId}`);
      return await response.json();
    } catch (error) {
      console.error('Failed to fetch flow:', error);
      return null;
    }
  }

  static async deleteFlow(flowId) {
    try {
      await fetch(`${API_URL}/sessions/${flowId}`, { method: 'DELETE' });
      return true;
    } catch (error) {
      console.error('Failed to delete flow:', error);
      return false;
    }
  }
}
