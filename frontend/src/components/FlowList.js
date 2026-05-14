import React from 'react';
import { StorageService } from '../services/StorageService';
import { LLMService } from '../services/LLMService';

const llmService = new LLMService();

export default function FlowList({ flows, onFlowsChange, onViewFlow }) {
  const deleteFlow = async (flowId) => {
    if (window.confirm('Delete this flow?')) {
      await StorageService.deleteFlow(flowId);
      onFlowsChange();
    }
  };

  const analyzeFlow = async (flow) => {
    try {
      const analysis = await llmService.analyzeFlow(flow);
      showAnalysis(flow.name, analysis);
    } catch (error) {
      alert(`Analysis failed: ${error.message}`);
    }
  };

  const showAnalysis = (flowName, analysis) => {
    const win = window.open('', '_blank', 'width=800,height=600');
    win.document.write(`
      <html>
      <head><title>Analysis - ${flowName}</title>
      <style>body{font-family:system-ui;padding:20px;line-height:1.6}.section{margin:20px 0}h2{color:#2563eb}</style>
      </head>
      <body>
        <h1>🤖 Analysis: ${flowName}</h1>
        <div class="section"><h2>Business Steps</h2><ul>${(analysis.businessSteps || []).map(s => `<li>${s}</li>`).join('')}</ul></div>
        <div class="section"><h2>Preconditions</h2><ul>${(analysis.preconditions || []).map(p => `<li>${p}</li>`).join('')}</ul></div>
        <div class="section"><h2>Validations</h2><ul>${(analysis.validations || []).map(v => `<li>${v}</li>`).join('')}</ul></div>
        ${analysis.insights ? `<div class="section"><h2>Insights</h2><p>${analysis.insights.userJourney}</p><p><strong>Complexity:</strong> ${analysis.insights.complexity}</p></div>` : ''}
      </body>
      </html>
    `);
  };

  const exportFlow = (flow) => {
    const blob = new Blob([JSON.stringify(flow, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${flow.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!flows.length) return <p style={styles.empty}>No flows recorded yet</p>;

  return (
    <div>
      {flows.map(flow => (
        <div key={flow.id} style={styles.flowItem}>
          <div style={styles.flowName}>{flow.name}</div>
          <div style={styles.flowMeta}>{flow.steps.length} steps • {new Date(flow.startTime).toLocaleDateString()}</div>
          <div style={styles.actions}>
            <button onClick={() => onViewFlow(flow)} style={styles.btn}>View</button>
            <button onClick={() => analyzeFlow(flow)} style={styles.btn}>LLM Analyze</button>
            <button onClick={() => exportFlow(flow)} style={styles.btn}>Export</button>
            <button onClick={() => deleteFlow(flow.id)} style={styles.btnDanger}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  );
}

const styles = {
  flowItem: { border: '1px solid #e5e7eb', borderRadius: 6, padding: 16, marginBottom: 12, background: 'white' },
  flowName: { fontWeight: 500, marginBottom: 4 },
  flowMeta: { fontSize: 12, color: '#6b7280', marginBottom: 8 },
  actions: { display: 'flex', gap: 4 },
  btn: { padding: '4px 8px', fontSize: 12, background: '#e5e7eb', border: 'none', borderRadius: 4, cursor: 'pointer' },
  btnDanger: { padding: '4px 8px', fontSize: 12, background: '#ef4444', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' },
  empty: { color: '#6b7280', fontSize: 14 }
};
