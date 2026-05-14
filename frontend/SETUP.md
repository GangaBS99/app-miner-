# Quick Setup Guide

## Prerequisites
- Node.js 16+ installed
- Chrome browser
- Gemini API key (optional, for AI features)

## Step-by-Step Setup

### 1. Install Backend Dependencies
```bash
cd backend
npm install
```

### 2. Install Frontend Dependencies
```bash
cd ..
npm install
```

### 3. Create Icon Placeholders (Temporary)
The extension needs icons. Create simple 16x16, 48x48, and 128x128 PNG files in `chrome-extension/icons/` or use any PNG images.

For now, you can skip this and the extension will still work (just no icon).

### 4. Start Backend
```bash
cd backend
npm start
```

You should see:
```
🚀 Backend server running on http://localhost:5000
```

### 5. Start Frontend (New Terminal)
```bash
npm start
```

Browser opens at `http://localhost:3000`

### 6. Load Chrome Extension

1. Open Chrome
2. Go to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top-right)
4. Click "Load unpacked"
5. Navigate to and select: `d:\Test Wizard\react-ui-flow-recorder\chrome-extension`
6. Extension loads (you'll see it in the toolbar)

### 7. Test the System

**Record a Flow:**
1. Click extension icon
2. Enter flow name: "Test Flow"
3. Click "Start Recording"
4. Click around on the current page
5. Type in any input fields
6. Click "Stop Recording"

**View in Dashboard:**
1. Go to `http://localhost:3000`
2. You should see your recorded flow
3. Click "View" to see steps with screenshots
4. Try generating AI documents (requires API key)

## Optional: Configure AI

### Get Gemini API Key
1. Go to https://makersuite.google.com/app/apikey
2. Create API key
3. Copy it

### Set Environment Variable

**Windows (Command Prompt):**
```cmd
set GEMINI_API_KEY=your-api-key-here
cd backend
npm start
```

**Windows (PowerShell):**
```powershell
$env:GEMINI_API_KEY="your-api-key-here"
cd backend
npm start
```

**Linux/Mac:**
```bash
export GEMINI_API_KEY=your-api-key-here
cd backend
npm start
```

## Verify Everything Works

✅ Backend running on port 5000
✅ Frontend running on port 3000
✅ Extension loaded in Chrome
✅ Can record flows
✅ Flows appear in dashboard
✅ Screenshots captured
✅ Can generate AI documents (if API key set)

## Common Issues

**Port 5000 already in use:**
```bash
# Change port in backend/server.js
const PORT = 5001; // Use different port
```

**Extension not capturing:**
- Refresh the page after starting recording
- Check browser console for errors
- Verify backend is running

**No screenshots:**
- Extension needs `activeTab` permission
- Try reloading the extension

## Next Steps

- Record real user flows on your application
- Generate test documentation with AI
- Export flows as JSON for test automation
- Customize document templates in `backend/services/AIService.js`

---

Need help? Check ARCHITECTURE.md for detailed documentation.
