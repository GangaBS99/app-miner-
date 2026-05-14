import React, { useState } from 'react';

const API_URL = 'http://localhost:5000/api';

export default function DocumentGenerator({ flow }) {
  const [generating, setGenerating] = useState(false);
  const [docType, setDocType] = useState(null);

  const generateDocument = async (type) => {
    setGenerating(true);
    setDocType(type);

    try {
      let endpoint;
      let title;

      switch (type) {
        case 'flow':
          endpoint = '/ai/generate-flow-doc';
          title = 'UI Flow Document';
          break;
        case 'xpath':
          endpoint = '/ai/generate-xpath-doc';
          title = 'XPath Locator Document';
          break;
        case 'validator':
          endpoint = '/ai/generate-validator-doc';
          title = 'Validation Document';
          break;
        default:
          return;
      }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: flow })
      });

      const document = await response.json();
      displayDocument(title, document);
    } catch (error) {
      alert(`Failed to generate document: ${error.message}`);
    } finally {
      setGenerating(false);
      setDocType(null);
    }
  };

  const displayDocument = (title, doc) => {
    const win = window.open('', '_blank', 'width=900,height=700');
    const content = doc.content || JSON.stringify(doc, null, 2);
    const isJson = !doc.content;
    const filename = `${flow.name}_${title.replace(/\s+/g, '_')}.${isJson ? 'json' : 'txt'}`;
    
    win.document.write(`
      <html>
      <head>
        <title>${title} - ${flow.name}</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; line-height: 1.6; max-width: 900px; margin: 0 auto; }
          h1 { color: #111827; border-bottom: 3px solid #3b82f6; padding-bottom: 10px; }
          h2 { color: #1f2937; margin-top: 30px; }
          h3 { color: #374151; }
          pre { background: #f3f4f6; padding: 16px; border-radius: 6px; overflow-x: auto; white-space: pre-wrap; }
          code { background: #e5e7eb; padding: 2px 6px; border-radius: 3px; font-family: 'Courier New', monospace; }
          .section { margin: 20px 0; padding: 20px; background: #f9fafb; border-left: 4px solid #3b82f6; border-radius: 4px; }
          ul { margin: 10px 0; }
          li { margin: 8px 0; }
          .meta { color: #6b7280; font-size: 14px; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e5e7eb; }
          th { background: #f3f4f6; font-weight: 600; }
          .btn { background: #3b82f6; color: white; padding: 10px 20px; border: none; border-radius: 6px; cursor: pointer; margin: 10px 5px 0 0; }
          .btn:hover { background: #2563eb; }
        </style>
      </head>
      <body>
        <h1>📄 ${title}</h1>
        <div class="meta">Flow: <strong>${flow.name}</strong> | Generated: ${new Date().toLocaleString()}</div>
        <pre id="content">${content}</pre>
        <button class="btn" onclick="window.print()">Print</button>
        <button class="btn" onclick="navigator.clipboard.writeText(document.getElementById('content').textContent)">Copy</button>
        <button class="btn" onclick="downloadDoc()">Download</button>
        <script>
          function downloadDoc() {
            const content = document.getElementById('content').textContent;
            const blob = new Blob([content], { type: '${isJson ? 'application/json' : 'text/plain'}' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '${filename}';
            a.click();
            URL.revokeObjectURL(url);
          }
        </script>
      </body>
      </html>
    `);
  };

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>🤖 AI Document Generator</h3>
      <div style={styles.buttons}>
        <button 
          onClick={() => generateDocument('flow')} 
          disabled={generating}
          style={styles.btn}
        >
          {generating && docType === 'flow' ? 'Generating...' : '📋 Generate UI Flow Doc'}
        </button>
        <button 
          onClick={() => generateDocument('xpath')} 
          disabled={generating}
          style={styles.btn}
        >
          {generating && docType === 'xpath' ? 'Generating...' : '🎯 Generate XPath Doc'}
        </button>
        <button 
          onClick={() => generateDocument('validator')} 
          disabled={generating}
          style={styles.btn}
        >
          {generating && docType === 'validator' ? 'Generating...' : '✅ Generate Validator Doc'}
        </button>
      </div>
      <p style={styles.note}>
        Generate AI-powered test documentation from this flow
      </p>
    </div>
  );
}

const styles = {
  container: { 
    position: 'fixed', 
    bottom: 20, 
    right: 20, 
    background: 'white', 
    padding: 20, 
    borderRadius: 8, 
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
    maxWidth: 400,
    zIndex: 10000
  },
  title: { margin: '0 0 12px 0', fontSize: 16, color: '#111827' },
  buttons: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  btn: { 
    padding: '8px 16px', 
    background: '#3b82f6', 
    color: 'white', 
    border: 'none', 
    borderRadius: 6, 
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500
  },
  note: { margin: '12px 0 0 0', fontSize: 12, color: '#6b7280' }
};
