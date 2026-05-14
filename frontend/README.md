# UI Flow Intelligence Recorder - Full Architecture

A complete test automation system that captures real user interactions with **AI-powered analysis** to create comprehensive functional flow documents.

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

## 🚀 Quick Start

### 1. Install Backend
```bash
cd backend
npm install
npm start
```

### 2. Install Frontend
```bash
cd ..
npm install
npm start
```

### 3. Load Chrome Extension
1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select `chrome-extension/` folder

### 4. Start Recording!
- Click extension icon
- Enter flow name
- Click "Start Recording"
- Perform actions on any webpage
- Click "Stop Recording"
- View in dashboard at `http://localhost:3000`

## 📖 Full Documentation

- **[SETUP.md](SETUP.md)** - Detailed setup instructions
- **[ARCHITECTURE.md](ARCHITECTURE.md)** - Complete architecture guide

## ✨ Features

### Chrome Extension
- ✅ Captures clicks, inputs, form changes
- ✅ Takes screenshots for each action
- ✅ Generates XPath, CSS, ID locators
- ✅ Works on any webpage

### Backend API
- ✅ RESTful session management
- ✅ Screenshot storage
- ✅ AI document generation (3 types)
- ✅ Gemini LLM integration

### React Dashboard
- ✅ Real-time flow updates
- ✅ Screenshot viewer
- ✅ AI document generator
- ✅ JSON export

## 🤖 AI Document Types

1. **UI Flow Document** - Comprehensive test documentation
2. **XPath Document** - Locator analysis and recommendations
3. **Validator Document** - Validation checkpoints and assertions

## 🔧 Configuration

### Optional: Enable AI Features

Get Gemini API key from https://makersuite.google.com/app/apikey

```bash
# Windows
set GEMINI_API_KEY=your-api-key-here

# Linux/Mac
export GEMINI_API_KEY=your-api-key-here
```

Then restart backend.

## 📁 Project Structure

```
react-ui-flow-recorder/
├── chrome-extension/     # Chrome Extension
├── backend/              # Node.js API Server
└── src/                  # React Dashboard
```

## 🎯 Use Cases

- Generate test automation documentation
- Capture user workflows for analysis
- Create test data from real interactions
- Document complex user journeys
- Generate locator strategies
- Build test validation checklists

## 📝 License

MIT License
