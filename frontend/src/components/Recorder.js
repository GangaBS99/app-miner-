import React, { useState, useRef, useEffect } from 'react';

const API_URL = 'http://localhost:5000/api';

export default function Recorder({ userId, onFlowSaved }) {
  const [url, setUrl] = useState('');
  const [action, setAction] = useState('');
  const [flowName, setFlowName] = useState('');
  const [activeSessions, setActiveSessions] = useState([]);
  const pollTimers = useRef({});

  useEffect(() => {
    return () => Object.values(pollTimers.current).forEach(clearInterval);
  }, []);

  const startAgent = async () => {
    if (!url || !action) return;

    const name = flowName || `Agent_${Date.now()}`;
    try {
      const res = await fetch(`${API_URL}/agent/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, action, flowName: name, userId })
      });
      const data = await res.json();
      if (!data.sessionId) return;

      const session = { id: data.sessionId, name, url, action, status: 'recording', steps: 0 };
      setActiveSessions(prev => [...prev, session]);
      setUrl('');
      setAction('');
      setFlowName('');

      pollTimers.current[data.sessionId] = setInterval(async () => {
        try {
          const pollRes = await fetch(`${API_URL}/agent/${data.sessionId}`);
          const s = await pollRes.json();
          setActiveSessions(prev => prev.map(a =>
            a.id === data.sessionId ? { ...a, steps: s.steps?.length || 0, status: s.status } : a
          ));
          if (s.status === 'completed' || s.status === 'error' || s.status === 'cancelled') {
            clearInterval(pollTimers.current[data.sessionId]);
            delete pollTimers.current[data.sessionId];
            onFlowSaved?.();
          }
        } catch {}
      }, 2000);
    } catch (err) {
      console.error('Failed to start agent:', err);
    }
  };

  const running = activeSessions.filter(s => s.status === 'recording');

  return (
    <div style={styles.container}>
      <div style={running.length > 0 ? styles.statusRecording : styles.statusStopped}>
        {running.length > 0 ? `🤖 ${running.length} agent(s) running...` : '🎯 Ready - Enter URL and action to start'}
      </div>

      <div style={styles.form}>
        <input type="text" placeholder="Flow name (optional)" value={flowName}
          onChange={(e) => setFlowName(e.target.value)} style={styles.input} />
        <input type="text" placeholder="URL (e.g. https://example.com)" value={url}
          onChange={(e) => setUrl(e.target.value)} style={styles.input} />
        <textarea placeholder="Action to perform (e.g. Search for 'puppeteer' and click the first result)"
          value={action} onChange={(e) => setAction(e.target.value)} style={styles.textarea} rows={3} />
        <button onClick={startAgent} disabled={!url || !action} style={styles.btnPrimary}>
          🚀 Start Recording
        </button>
      </div>

      {activeSessions.length > 0 && (
        <div style={styles.sessionList}>
          {activeSessions.map(s => (
            <div key={s.id} style={styles.sessionItem}>
              <span style={s.status === 'recording' ? styles.dot : s.status === 'completed' ? styles.dotDone : styles.dotErr} />
              <span style={styles.sessionName}>{s.name}</span>
              <span style={styles.sessionInfo}>{s.steps} steps</span>
              <span style={styles.sessionStatus}>
                {s.status === 'recording' ? '⏳ Running' : s.status === 'completed' ? '✅ Done' : s.status === 'cancelled' ? '🛑 Cancelled' : '❌ Error'}
              </span>
              {s.status === 'recording' && (
                <button style={styles.btnCancel} onClick={async () => {
                  await fetch(`${API_URL}/agent/${s.id}/cancel`, { method: 'POST' });
                  setActiveSessions(prev => prev.map(a => a.id === s.id ? { ...a, status: 'cancelled' } : a));
                }}>Cancel</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { padding: 16, background: 'white', borderRadius: 8, marginBottom: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  statusRecording: { padding: 8, borderRadius: 4, marginBottom: 12, background: '#fef3c7', color: '#92400e', fontWeight: 600 },
  statusStopped: { padding: 8, borderRadius: 4, marginBottom: 12, background: '#f3f4f6', color: '#374151' },
  form: { display: 'flex', flexDirection: 'column', gap: 8 },
  input: { padding: 10, border: '1px solid #d1d5db', borderRadius: 4, fontSize: 14 },
  textarea: { padding: 10, border: '1px solid #d1d5db', borderRadius: 4, fontSize: 14, resize: 'vertical', fontFamily: 'inherit' },
  btnPrimary: { padding: '10px 16px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 15, fontWeight: 600 },
  sessionList: { marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 },
  sessionItem: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: '#f9fafb', borderRadius: 4, fontSize: 13 },
  sessionName: { fontWeight: 600, flex: 1 },
  sessionInfo: { color: '#6b7280' },
  sessionStatus: { minWidth: 80, textAlign: 'right' },
  dot: { width: 8, height: 8, borderRadius: '50%', background: '#f59e0b', flexShrink: 0 },
  dotDone: { width: 8, height: 8, borderRadius: '50%', background: '#22c55e', flexShrink: 0 },
  dotErr: { width: 8, height: 8, borderRadius: '50%', background: '#ef4444', flexShrink: 0 },
  btnCancel: { padding: '2px 8px', background: '#ef4444', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12 }
};
