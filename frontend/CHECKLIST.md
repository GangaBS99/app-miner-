# ✅ Setup Checklist

Follow these steps in order:

## 1. Backend Setup
```bash
cd backend
npm install
npm start
```
✅ Backend running on http://localhost:5000

## 2. Frontend Setup (New Terminal)
```bash
cd d:\Test Wizard\react-ui-flow-recorder
npm install
npm start
```
✅ Dashboard opens at http://localhost:3000

## 3. Chrome Extension Setup
1. Open Chrome browser
2. Navigate to: `chrome://extensions/`
3. Toggle "Developer mode" ON (top-right corner)
4. Click "Load unpacked" button
5. Browse to: `d:\Test Wizard\react-ui-flow-recorder\chrome-extension`
6. Click "Select Folder"
✅ Extension appears in toolbar

## 4. Test Recording
1. Click extension icon in Chrome toolbar
2. Enter flow name: "Test Login"
3. Click "Start Recording"
4. Navigate to any website
5. Click buttons, fill forms, etc.
6. Click "Stop Recording"
✅ Recording saved

## 5. View in Dashboard
1. Go to http://localhost:3000
2. See your recorded flow
3. Click "View" to see steps with screenshots
✅ Flow visible with screenshots

## 6. Generate AI Documents (Optional)
1. Get API key: https://makersuite.google.com/app/apikey
2. Set environment variable:
   ```bash
   set GEMINI_API_KEY=your-key-here
   ```
3. Restart backend
4. In dashboard, click flow "View"
5. Click "📋 UI Flow Doc" or other document types
✅ AI documents generated

## Troubleshooting

**Backend won't start:**
- Check if port 5000 is available
- Run: `netstat -ano | findstr :5000`
- Kill process or change port in server.js

**Extension not loading:**
- Check manifest.json is valid
- Create dummy icon files (any PNG images)
- Reload extension after changes

**No screenshots:**
- Extension needs activeTab permission
- Try on a different website
- Check browser console for errors

**Dashboard shows no flows:**
- Verify backend is running
- Check http://localhost:5000/api/health
- Look for CORS errors in browser console

## Next Steps

✅ System is ready!
- Record real user flows
- Generate test documentation
- Export flows as JSON
- Customize AI prompts in backend/services/AIService.js
