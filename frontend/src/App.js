import React, { useState, useEffect, useMemo } from 'react';
import Recorder from './components/Recorder';
import FlowList from './components/FlowList';
import FlowViewer from './components/FlowViewer';
import DocumentGenerator from './components/DocumentGenerator';
import RAGQuery from './components/RAGQuery';

const API_URL = 'http://localhost:5000/api';

function getUserId() {
  let id = localStorage.getItem('ui_flow_user_id');
  if (!id) {
    id = 'user_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now();
    localStorage.setItem('ui_flow_user_id', id);
  }
  return id;
}

export default function App() {
  const userId = useMemo(() => getUserId(), []);
  const [flows, setFlows] = useState([]);
  const [selectedFlow, setSelectedFlow] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFlows();
    const interval = setInterval(loadFlows, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadFlows = async () => {
    try {
      const [sessions, agentSessions] = await Promise.all([
        fetch(`${API_URL}/sessions?userId=${userId}`).then(r => r.json()).catch(() => []),
        fetch(`${API_URL}/agent?userId=${userId}`).then(r => r.json()).catch(() => [])
      ]);
      setFlows([...agentSessions, ...sessions]);
    } catch {
      setFlows([]);
    }
    setLoading(false);
  };

  return (
    <div style={styles.app}>
      <div style={styles.container}>
        <header style={styles.header}>
          <h1 style={styles.title}>🎬 UI Flow Intelligence Dashboard</h1>
          <p style={styles.subtitle}>AI-powered browser agent records flows automatically</p>
        </header>

        <Recorder userId={userId} onFlowSaved={loadFlows} />

        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Recorded Flows ({flows.length})</h2>
          {loading ? (
            <p style={styles.loading}>Loading flows...</p>
          ) : (
            <FlowList flows={flows} onFlowsChange={loadFlows} onViewFlow={setSelectedFlow} />
          )}
        </div>

        {selectedFlow && (
          <>
            <FlowViewer flow={selectedFlow} onClose={() => setSelectedFlow(null)} />
            <DocumentGenerator flow={selectedFlow} />
          </>
        )}

        <RAGQuery />
      </div>
    </div>
  );
}

const styles = {
  app: { minHeight: '100vh', background: '#f9fafb', padding: 20 },
  container: { maxWidth: 1200, margin: '0 auto' },
  header: { background: 'white', padding: 24, borderRadius: 8, marginBottom: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  title: { margin: 0, color: '#111827', fontSize: 28 },
  subtitle: { margin: '8px 0 0 0', color: '#6b7280', fontSize: 14 },
  section: { background: 'white', padding: 20, borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  sectionTitle: { margin: '0 0 16px 0', fontSize: 18, fontWeight: 600, color: '#111827' },
  loading: { color: '#6b7280', fontSize: 14, textAlign: 'center', padding: 20 }
};
