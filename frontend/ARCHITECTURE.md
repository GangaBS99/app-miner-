# UI Flow Intelligence Recorder - Full Architecture

Complete test automation system with Chrome Extension, Node.js Backend, and React Dashboard.

## 🏗️ Architecture

```
User tests UI in Browser
        |
        | (Chrome Extension records clicks + screenshots)
        ↓
Chrome Extension (Content Script)
        |
        | REST API
        ↓
Node.js Backend (Session API + AI Service)
        |
        | Stores steps + images
        ↓
React Dashboard (Workflow Viewer + AI Generator)
        |
        ↓
AI → UI Flow Doc | XPath Doc | Validator Doc
```

## 📁 Project Structure

```
react-ui-flow-recorder/
├── chrome-extension/          # Chrome Extension
│   ├── manifest.json         # Extension config
│   ├── popup.html/js         # Extension UI
│   ├── content.js            # Interaction capture
│   ├── background.js         # Screenshot service
│   └── icons/                # Extension icons
├── backend/                   # Node.js API Server
│   ├── server.js             # Express server
│   ├── routes/
│   │   ├── sessions.js       # Session CRUD
│   │   └── ai.js             # AI document generation
│   ├── services/
│   │   └── AIService.js      # Gemini integration
│   └── uploads/              # Screenshot storage
└── src/                       # React Dashboard
    ├── components/
    │   ├── FlowList.js       # Flow management
    │   ├── FlowViewer.js     # Flow details + screenshots
    │   └── DocumentGenerator.js # AI doc generator
    └── services/
        ├── StorageService.js # API client
        └── LLMService.js     # AI analysis
```

## 🚀 Quick Start

### 1. Start Backend Server

```bash
cd backend
npm install
npm start
```

Backend runs on `http://localhost:5000`

### 2. Start React Dashboard

```bash
cd ..
npm install
npm start
```

Dashboard opens at `http://localhost:3000`

### 3. Install Chrome Extension

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (top right)
3. Click "Load unpacked"
4. Select the `chrome-extension/` folder
5. Extension icon appears in toolbar

### 4. Configure AI (Optional)

Set your Gemini API key:

```bash
# Windows
set GEMINI_API_KEY=your-api-key-here

# Linux/Mac
export GEMINI_API_KEY=your-api-key-here
```

Or edit `backend/services/AIService.js` directly.

## 📖 Usage Guide

### Recording a Flow

1. Click the extension icon in Chrome
2. Enter a flow name (e.g., "Login Flow")
3. Click "Start Recording"
4. Perform actions on any webpage (clicks, inputs, etc.)
5. Click "Stop Recording"
6. Flow is saved with screenshots

### Viewing Flows

1. Open Dashboard at `http://localhost:3000`
2. See all recorded flows with step counts
3. Click "View" to see detailed steps with screenshots
4. Click "Export" to download JSON

### Generating AI Documents

When viewing a flow:

1. Click **"📋 UI Flow Doc"** - Comprehensive test documentation
   - Flow overview and user journey
   - Preconditions and setup
   - Step-by-step actions
   - Expected results
   - Test data requirements

2. Click **"🎯 XPath Doc"** - Locator analysis
   - All XPath locators
   - Alternative selectors (CSS, ID)
   - Reliability scores
   - Improvement recommendations

3. Click **"✅ Validator Doc"** - Validation guide
   - Validation checkpoints
   - Assertions for each step
   - Negative test scenarios
   - Edge cases
   - Data validation rules

## 🔧 API Endpoints

### Sessions

- `POST /api/sessions` - Create new recording session
- `POST /api/sessions/:id/steps` - Add step with screenshot
- `POST /api/sessions/:id/end` - End session
- `GET /api/sessions` - Get all sessions
- `GET /api/sessions/:id` - Get single session
- `DELETE /api/sessions/:id` - Delete session

### AI Documents

- `POST /api/ai/generate-flow-doc` - Generate UI Flow Document
- `POST /api/ai/generate-xpath-doc` - Generate XPath Document
- `POST /api/ai/generate-validator-doc` - Generate Validator Document
- `POST /api/ai/analyze` - Comprehensive flow analysis

## 🎯 Features

### Chrome Extension
- ✅ Captures clicks, inputs, form changes
- ✅ Takes screenshots for each action
- ✅ Generates multiple locator strategies (XPath, CSS, ID)
- ✅ Works on any webpage
- ✅ Real-time sync with backend

### Backend API
- ✅ RESTful session management
- ✅ Screenshot storage
- ✅ AI document generation (3 types)
- ✅ Flow analysis with Gemini
- ✅ CORS enabled for local development

### React Dashboard
- ✅ Real-time flow updates (auto-refresh)
- ✅ Screenshot viewer
- ✅ Detailed step inspection
- ✅ AI document generation UI
- ✅ JSON export
- ✅ Flow deletion

## 🔐 Environment Variables

```bash
GEMINI_API_KEY=your-gemini-api-key-here
PORT=5000  # Backend port (optional)
```

## 📦 Dependencies

### Backend
- express - Web server
- cors - Cross-origin support
- uuid - Unique IDs
- ws - WebSocket support (future)

### Frontend
- react - UI framework
- react-dom - React rendering

### Extension
- No dependencies (vanilla JS)

## 🛠️ Development

### Backend Development
```bash
cd backend
npm install
npm run dev  # Uses nodemon for auto-reload
```

### Frontend Development
```bash
npm start  # React hot reload enabled
```

### Extension Development
- Make changes to files in `chrome-extension/`
- Go to `chrome://extensions/`
- Click reload icon on your extension

## 🚢 Production Deployment

### Backend
```bash
cd backend
npm install --production
node server.js
```

Deploy to: AWS EC2, Heroku, DigitalOcean, etc.

### Frontend
```bash
npm run build
```

Deploy `build/` folder to: Netlify, Vercel, S3, etc.

### Extension
1. Zip the `chrome-extension/` folder
2. Upload to Chrome Web Store

## 🎨 Customization

### Add More Document Types
Edit `backend/services/AIService.js` and add new methods:

```javascript
async generateCustomDoc(session) {
  const prompt = `Your custom prompt...`;
  return await this.callGemini(prompt);
}
```

### Change Backend URL
Update API_URL in:
- `chrome-extension/popup.js`
- `chrome-extension/content.js`
- `src/services/StorageService.js`
- `src/components/DocumentGenerator.js`

## 📝 Notes

- Screenshots are stored in `backend/uploads/`
- Sessions are stored in memory (add database for production)
- Extension requires `<all_urls>` permission to work on any site
- AI features require valid Gemini API key

## 🐛 Troubleshooting

**Extension not recording:**
- Check if backend is running on port 5000
- Check browser console for errors
- Verify extension has permissions

**Dashboard not showing flows:**
- Ensure backend is running
- Check Network tab for API errors
- Verify CORS is enabled

**AI generation fails:**
- Set GEMINI_API_KEY environment variable
- Check API key is valid
- Review backend logs for errors

## 📄 License

MIT License

---

**Built for Test Automation Teams** 🚀
