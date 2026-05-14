import React, { useState } from 'react';

const API_URL = 'http://localhost:5000/api';

export default function RAGQuery() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('query'); // 'query' or 'search'

  const handleSubmit = async () => {
    if (!question.trim()) return;
    setLoading(true);
    setAnswer(null);

    try {
      const endpoint = mode === 'query' ? '/rag/query' : '/rag/search';
      const body = mode === 'query' ? { question } : { query: question, limit: 5 };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Request failed');
      }

      const data = await res.json();
      setAnswer(data);
    } catch (err) {
      setAnswer({ error: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>🧠 RAG Knowledge Query</h3>

      <div style={styles.tabs}>
        <button
          onClick={() => setMode('query')}
          style={mode === 'query' ? styles.tabActive : styles.tab}
        >
          AI Answer
        </button>
        <button
          onClick={() => setMode('search')}
          style={mode === 'search' ? styles.tabActive : styles.tab}
        >
          Semantic Search
        </button>
      </div>

      <div style={styles.inputRow}>
        <input
          type="text"
          placeholder={mode === 'query' ? 'Ask about your recorded flows...' : 'Search flows by description...'}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          style={styles.input}
        />
        <button onClick={handleSubmit} disabled={loading || !question.trim()} style={styles.btn}>
          {loading ? '...' : '🔍'}
        </button>
      </div>

      {answer && (
        <div style={styles.result}>
          {answer.error ? (
            <p style={styles.error}>❌ {answer.error}</p>
          ) : mode === 'query' ? (
            <div>
              <pre style={styles.pre}>{answer.answer?.content || answer.answer || JSON.stringify(answer, null, 2)}</pre>
              {answer.screenshots && answer.screenshots.length > 0 && (
                <div style={styles.screenshots}>
                  <strong style={styles.screenshotTitle}>📸 Related Screenshots:</strong>
                  {answer.screenshots.map((s, i) => (
                    <div key={i} style={styles.screenshotItem}>
                      <div style={styles.screenshotLabel}>
                        Step {s.stepIndex + 1} — {s.action} on &lt;{s.element}&gt; ({s.sessionName})
                      </div>
                      <img
                        src={`http://localhost:5000${s.url}`}
                        alt={`Step ${s.stepIndex + 1}`}
                        style={styles.screenshotImg}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              {(answer.documents?.[0] || []).map((doc, i) => (
                <div key={i} style={styles.searchItem}>
                  <div style={styles.searchText}>{doc}</div>
                  <div style={styles.searchMeta}>
                    Session: {answer.metadatas?.[0]?.[i]?.sessionName || answer.metadatas?.[0]?.[i]?.sessionId || 'N/A'}
                  </div>
                </div>
              ))}
              {(!answer.documents?.[0] || answer.documents[0].length === 0) && (
                <p style={styles.empty}>No results found. Index some flows first.</p>
              )}
            </div>
          )}
        </div>
      )}

      <p style={styles.hint}>
        Flows are auto-indexed when recording stops. Use this to query across all recorded flows.
      </p>
    </div>
  );
}

const styles = {
  container: { background: 'white', padding: 20, borderRadius: 8, marginTop: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  title: { margin: '0 0 12px 0', fontSize: 18, fontWeight: 600, color: '#111827' },
  tabs: { display: 'flex', gap: 4, marginBottom: 12 },
  tab: { padding: '6px 14px', background: '#e5e7eb', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 13 },
  tabActive: { padding: '6px 14px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 13 },
  inputRow: { display: 'flex', gap: 8 },
  input: { flex: 1, padding: 10, border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14 },
  btn: { padding: '10px 16px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 16 },
  result: { marginTop: 12, padding: 12, background: '#f9fafb', borderRadius: 6, maxHeight: 500, overflow: 'auto' },
  pre: { margin: 0, whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.5 },
  error: { color: '#ef4444', margin: 0 },
  screenshots: { marginTop: 12, borderTop: '1px solid #e5e7eb', paddingTop: 12 },
  screenshotTitle: { fontSize: 13, color: '#374151', display: 'block', marginBottom: 8 },
  screenshotItem: { marginBottom: 12, border: '1px solid #e5e7eb', borderRadius: 6, overflow: 'hidden' },
  screenshotLabel: { fontSize: 11, color: '#6b7280', padding: '6px 10px', background: '#f3f4f6' },
  screenshotImg: { width: '100%', display: 'block' },
  searchItem: { padding: 8, borderBottom: '1px solid #e5e7eb' },
  searchText: { fontSize: 13, marginBottom: 4 },
  searchMeta: { fontSize: 11, color: '#6b7280' },
  empty: { color: '#6b7280', fontSize: 13 },
  hint: { margin: '12px 0 0 0', fontSize: 12, color: '#9ca3af' }
};
