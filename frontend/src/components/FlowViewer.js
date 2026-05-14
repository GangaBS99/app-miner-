import React from 'react';

export default function FlowViewer({ flow, onClose }) {
  if (!flow) return null;

  const duration = flow.endTime 
    ? Math.round((new Date(flow.endTime) - new Date(flow.startTime)) / 1000) + 's'
    : 'In Progress';

  const downloadFlow = async () => {
    try {
      // Fetch full session data with screenshots, fallback to local flow
      let fullFlow = flow;
      const response = await fetch(`http://localhost:5000/api/sessions/${flow.id}`);
      if (response.ok) {
        fullFlow = await response.json();
      }
      
      // Load screenshots from URLs
      const stepsWithScreenshots = await Promise.all(
        (fullFlow.steps || []).map(async (step) => {
          if (step.screenshotUrl) {
            try {
              const imgResponse = await fetch(`http://localhost:5000${step.screenshotUrl}`);
              const blob = await imgResponse.blob();
              const base64 = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(blob);
              });
              return { ...step, screenshot: base64 };
            } catch (e) {
              return step;
            }
          }
          return step;
        })
      );
      
      let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${fullFlow.name} - UI Flow</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 1200px; margin: 20px auto; padding: 20px; }
    h1 { color: #111827; border-bottom: 3px solid #3b82f6; padding-bottom: 10px; }
    .info { background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .step { border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .step-header { background: #3b82f6; color: white; padding: 10px; border-radius: 6px; margin-bottom: 15px; font-weight: bold; }
    .step-details { margin: 10px 0; }
    .locator { background: #f9fafb; padding: 8px; margin: 5px 0; border-left: 3px solid #3b82f6; font-family: monospace; font-size: 12px; }
    .screenshot { margin: 15px 0; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
    .screenshot img { width: 100%; display: block; }
  </style>
</head>
<body>
  <h1>📋 UI Flow: ${fullFlow.name}</h1>
  <div class="info">
    <strong>Duration:</strong> ${duration} | <strong>Total Steps:</strong> ${stepsWithScreenshots.length}
  </div>
`;

      for (let i = 0; i < stepsWithScreenshots.length; i++) {
        const step = stepsWithScreenshots[i];
        html += `
  <div class="step">
    <div class="step-header">Step ${i + 1}: ${step.type.toUpperCase()}</div>
    <div class="step-details">
      <strong>Element:</strong> ${step.element?.tagName || 'N/A'}<br>
      <strong>Text:</strong> ${step.element?.text || 'N/A'}<br>
      <strong>URL:</strong> ${step.url || 'N/A'}
    </div>
    <div style="margin-top: 10px;">
      <strong>Locators:</strong>
`;
        
        Object.entries(step.locators || {}).forEach(([type, value]) => {
          if (value) {
            html += `      <div class="locator"><strong>${type.toUpperCase()}:</strong> ${value}</div>\n`;
          }
        });
        
        if (step.screenshot) {
          html += `    </div>
    <div class="screenshot">
      <img src="${step.screenshot}" alt="Step ${i + 1} Screenshot">
    </div>
`;
        } else {
          html += `    </div>\n`;
        }
        
        html += `  </div>\n`;
      }
      
      html += `</body>\n</html>`;
      
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fullFlow.name}_${Date.now()}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download error:', error);
      alert('Download failed: ' + error.message);
    }
  };

  const exportZip = async () => {
    try {
      console.log('Exporting flow:', flow.id);
      const response = await fetch(`http://localhost:5000/api/sessions/${flow.id}/export`);
      
      let session, flowDoc, xpathDoc, validatorDoc;
      
      if (response.ok) {
        ({ session, flowDoc, xpathDoc, validatorDoc } = await response.json());
      } else {
        // Fallback: use local flow data without AI docs
        session = flow;
      }
      
      const JSZip = window.JSZip;
      const zip = new JSZip();
      
      if (flowDoc) zip.file('UIFlow.txt', flowDoc.content || JSON.stringify(flowDoc, null, 2));
      if (xpathDoc) zip.file('XPath.json', JSON.stringify(xpathDoc, null, 2));
      if (validatorDoc) zip.file('Validator.json', JSON.stringify(validatorDoc, null, 2));
      
      // Always include session JSON
      zip.file('session.json', JSON.stringify(session, null, 2));
      
      const screenshotsFolder = zip.folder('screenshots');
      for (let i = 0; i < (session.steps || []).length; i++) {
        const step = session.steps[i];
        if (step.screenshot) {
          const base64Data = step.screenshot.split(',')[1];
          screenshotsFolder.file(`Step_${i + 1}.png`, base64Data, { base64: true });
        } else if (step.screenshotUrl) {
          try {
            const imgResp = await fetch(`http://localhost:5000${step.screenshotUrl}`);
            if (imgResp.ok) {
              const blob = await imgResp.blob();
              screenshotsFolder.file(`Step_${i + 1}.png`, blob);
            }
          } catch (e) {}
        }
      }
      
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${session.name}_${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export error:', error);
      alert('Export failed: ' + error.message);
    }
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <h2>{flow.name}</h2>
          <div>
            <button onClick={exportZip} style={styles.exportBtn}>📦 Export Zip</button>
            <button onClick={downloadFlow} style={styles.downloadBtn}>📥 Download HTML</button>
            <button onClick={onClose} style={styles.closeBtn}>×</button>
          </div>
        </div>
        
        <div style={styles.info}>
          <div><strong>Steps:</strong> {flow.steps.length}</div>
          <div><strong>Duration:</strong> {duration}</div>
          <div><strong>URL:</strong> {flow.url}</div>
        </div>

        <div style={styles.steps}>
          {flow.steps.map((step, i) => (
            <div key={i} style={styles.step}>
              <div style={styles.stepHeader}>
                <span style={styles.stepNum}>{i + 1}</span>
                <span style={styles.stepDesc}>{step.description || `${step.type} on ${step.element?.tagName}`}</span>
                <span style={styles.stepIntent}>{step.intent || step.type}</span>
              </div>
              {step.screenshotUrl && (
                <div style={styles.screenshot}>
                  <img src={`http://localhost:5000${step.screenshotUrl}`} alt="Screenshot" style={styles.screenshotImg} />
                </div>
              )}
              <div style={styles.locators}>
                {Object.entries(step.locators || {}).map(([type, value]) => value && (
                  <div key={type} style={styles.locator}>
                    <div style={styles.locatorType}>{type.toUpperCase()}</div>
                    <div style={styles.locatorValue}>{value}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const styles = {
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal: { background: 'white', borderRadius: 8, width: '90%', maxWidth: 800, maxHeight: '90vh', overflow: 'auto', padding: 20 },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '2px solid #e5e7eb', paddingBottom: 10 },
  exportBtn: { background: '#10b981', color: 'white', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontSize: 14, marginRight: 8 },
  downloadBtn: { background: '#3b82f6', color: 'white', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontSize: 14, marginRight: 8 },
  closeBtn: { background: 'none', border: 'none', fontSize: 32, cursor: 'pointer', color: '#6b7280' },
  info: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 20, padding: 12, background: '#f3f4f6', borderRadius: 6 },
  steps: { maxHeight: 400, overflow: 'auto' },
  step: { border: '1px solid #e5e7eb', borderRadius: 6, padding: 12, marginBottom: 12 },
  stepHeader: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 },
  stepNum: { background: '#3b82f6', color: 'white', width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 },
  stepDesc: { flex: 1, fontWeight: 500 },
  stepIntent: { background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: 12, fontSize: 12 },
  locators: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 8 },
  locator: { background: '#f9fafb', padding: 8, borderRadius: 4, borderLeft: '3px solid #3b82f6' },
  locatorType: { fontSize: 11, color: '#6b7280', fontWeight: 500 },
  locatorValue: { fontFamily: 'monospace', fontSize: 12, wordBreak: 'break-all', marginTop: 2 },
  screenshot: { margin: '12px 0', borderRadius: 6, overflow: 'hidden', border: '1px solid #e5e7eb' },
  screenshotImg: { width: '100%', display: 'block' }
};
