const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sessionRoutes = require('./routes/sessions');
const aiRoutes = require('./routes/ai');
const agentRoutes = require('./routes/agent');
const ragRoutes = require('./routes/rag');

// Load .env file manually
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const match = line.match(/^([^=:#]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  });
}

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploaded screenshots
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/sessions', sessionRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/rag', ragRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend is running' });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📁 Uploads directory: ${path.join(__dirname, 'uploads')}`);
  console.log(`🤖 Gemini API Key: ${process.env.GEMINI_API_KEY ? '✅ Configured' : '❌ Not configured'}`);
  console.log(`🧠 ChromaDB URL: ${process.env.CHROMA_URL || 'http://localhost:8000'}`);
});

// Graceful shutdown — close all browser instances
const BrowserAgentService = require('./services/BrowserAgentService');
const { ragService } = require('./routes/rag');

process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down — closing all browsers...');
  await BrowserAgentService.cleanupAll();
  await ragService.close().catch(() => {});
  server.close(() => process.exit(0));
});
process.on('SIGTERM', async () => {
  await BrowserAgentService.cleanupAll();
  await ragService.close().catch(() => {});
  server.close(() => process.exit(0));
});
