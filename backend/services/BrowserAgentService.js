const puppeteer = require('puppeteer');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AIzaSyBCcUN4jgL-XoaPPtbVdu7N6XCKpyn_G-o';
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

const delay = (ms) => new Promise(r => setTimeout(r, ms));
const activeBrowsers = new Map();

class BrowserAgentService {
  constructor() {
    this.browser = null;
    this.page = null;
    this.sessionId = null;
    this.actionHistory = [];
  }

  async run(url, action, sessionId, onStep) {
    this.sessionId = sessionId;
    try {
      this.browser = await puppeteer.launch({
        headless: false,
        defaultViewport: null,
        args: ['--start-maximized', '--no-sandbox', '--disable-setuid-sandbox']
      });
      activeBrowsers.set(sessionId, this.browser);

      const pages = await this.browser.pages();
      this.page = pages[0] || await this.browser.newPage();
      await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

      const initScreenshot = await this.takeScreenshot(sessionId);
      await onStep({
        type: 'navigate', url,
        description: `Navigate to ${url}`,
        screenshotUrl: initScreenshot,
        element: { tagName: 'PAGE', text: url },
        locators: { xpath: null, css: null, id: null }
      });

      let completed = false;
      let iteration = 0;
      const maxIterations = 25;

      while (!completed && iteration < maxIterations) {
        iteration++;

        // Scrape fresh page state every iteration
        const pageState = await this.getPageState();
        const aiPlan = await this.askAI(action, pageState, iteration);

        if (aiPlan.done) {
          completed = true;
          const screenshotUrl = await this.takeScreenshot(sessionId);
          await onStep({
            type: 'done', url: this.page.url(),
            description: `Completed: ${aiPlan.reasoning || action}`,
            screenshotUrl,
            element: { tagName: 'DONE', text: aiPlan.reasoning || '' },
            locators: { xpath: null, css: null, id: null }
          });
          break;
        }

        for (const step of aiPlan.steps) {
          // Re-scrape before each step to get fresh element list
          const freshState = await this.getPageState();
          try {
            await this.executeStep(step, freshState);
            await delay(1000);
            try { await this.page.waitForNetworkIdle({ timeout: 3000 }); } catch {}

            const screenshotUrl = await this.takeScreenshot(sessionId);
            this.actionHistory.push({
              iteration, description: step.description,
              success: true, elementIndex: step.elementIndex
            });
            await onStep({
              type: step.action, url: this.page.url(),
              description: step.description, screenshotUrl,
              element: {
                tagName: step.elementIndex !== undefined
                  ? (freshState.elements[step.elementIndex]?.tag || 'UNKNOWN')
                  : 'UNKNOWN',
                text: step.value || step.description
              },
              locators: {
                xpath: null,
                css: step.elementIndex !== undefined
                  ? (freshState.elements[step.elementIndex]?.id ? `#${freshState.elements[step.elementIndex].id}` : null)
                  : null,
                id: step.elementIndex !== undefined
                  ? (freshState.elements[step.elementIndex]?.id || null)
                  : null
              },
              data: step.value ? { value: step.value } : {}
            });
          } catch (err) {
            console.error(`[${sessionId}] Step failed: ${step.description}`, err.message);
            this.actionHistory.push({
              iteration, description: step.description,
              success: false, error: err.message, elementIndex: step.elementIndex
            });
            const screenshotUrl = await this.takeScreenshot(sessionId);
            await onStep({
              type: 'error', url: this.page.url(),
              description: `Failed: ${step.description} - ${err.message}`,
              screenshotUrl,
              element: { tagName: 'ERROR', text: err.message },
              locators: { xpath: null, css: null, id: null }
            });
          }
        }
      }

      return { success: true, iterations: iteration };
    } finally {
      await this.cleanup();
    }
  }

  async cleanup() {
    try { if (this.browser) await this.browser.close(); } catch {}
    activeBrowsers.delete(this.sessionId);
    this.browser = null;
    this.page = null;
  }

  async getPageState() {
    return await this.page.evaluate(() => {
      const interactable = [];
      const selectors = [
        'a', 'button', 'input', 'textarea', 'select',
        '[role="button"]', '[role="link"]', '[role="tab"]', '[role="menuitem"]',
        '[onclick]', '[type="submit"]', '[contenteditable="true"]',
        'label', 'summary', '[tabindex]'
      ].join(', ');

      document.querySelectorAll(selectors).forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        if (rect.top > window.innerHeight * 2) return;

        const computedStyle = window.getComputedStyle(el);
        if (computedStyle.display === 'none' || computedStyle.visibility === 'hidden') return;

        interactable.push({
          index: interactable.length,
          tag: el.tagName.toLowerCase(),
          type: el.type || null,
          id: el.id || null,
          name: el.name || null,
          text: (el.innerText || el.textContent || '').trim().substring(0, 100),
          placeholder: el.placeholder || null,
          value: el.value !== undefined ? (el.value || '').substring(0, 50) : null,
          href: el.href || null,
          ariaLabel: el.getAttribute('aria-label') || null,
          role: el.getAttribute('role') || null,
          className: (el.className || '').toString().substring(0, 80),
          isVisible: rect.top >= 0 && rect.top <= window.innerHeight,
          isEditable: el.isContentEditable || ['input', 'textarea', 'select'].includes(el.tagName.toLowerCase())
        });
      });

      return {
        url: window.location.href,
        title: document.title,
        bodyText: document.body.innerText.substring(0, 500),
        elementCount: interactable.length,
        elements: interactable.slice(0, 80)
      };
    });
  }

  async askAI(userAction, pageState, iteration) {
    const historyStr = this.actionHistory.length > 0
      ? `\n\nACTION HISTORY (what has been done so far):\n${this.actionHistory.map((a, i) => `  ${i + 1}. [${a.success ? 'SUCCESS' : 'FAILED: ' + a.error}] ${a.description} (elementIndex: ${a.elementIndex})`).join('\n')}`
      : '';

    const prompt = `You are a browser automation agent. Your job is to perform actions on a webpage to accomplish the user's goal.

USER'S GOAL: "${userAction}"

CURRENT PAGE STATE (iteration ${iteration} of 25):
- URL: ${pageState.url}
- Title: ${pageState.title}
- Page content preview: ${pageState.bodyText.substring(0, 300)}
- Total interactive elements found: ${pageState.elementCount}
${historyStr}

AVAILABLE ELEMENTS ON THE PAGE (this is the COMPLETE list — these are the ONLY elements you can interact with):
${JSON.stringify(pageState.elements, null, 2)}

INSTRUCTIONS:
1. Study the elements list carefully. Pick the element that BEST matches what you need.
2. If an exact match doesn't exist, find the CLOSEST match. For example:
   - If looking for "Loans" but only "Personal Loans" or "Home Loans" exists, use that.
   - If looking for a submit button but only "Apply Now" exists, use that.
   - Match by text content, aria-label, placeholder, or href — whatever is closest.
3. You MUST use "elementIndex" to target elements. This is the "index" field from the elements list above.
4. DO NOT invent selectors. DO NOT guess CSS selectors or IDs that are not in the list.
5. Return only 1 step per response for maximum reliability.
6. If a previous action FAILED, analyze why and try a DIFFERENT element or approach.
7. Set "done": true ONLY when the goal is fully accomplished.
8. If the goal seems impossible with available elements, set "done": true with reasoning.

RESPOND WITH ONLY VALID JSON (no markdown, no code blocks):
{
  "done": false,
  "reasoning": "I see element at index X with text 'Y' which matches the goal because...",
  "steps": [
    {
      "action": "click",
      "elementIndex": 5,
      "value": null,
      "description": "Click on 'Personal Loans' link to navigate to loans page"
    }
  ]
}

VALID ACTIONS:
- "click" — click an element (use elementIndex)
- "type" — type text into an input/textarea (use elementIndex + value)
- "select" — select an option from dropdown (use elementIndex + value)
- "scroll" — scroll the page down to reveal more elements (no elementIndex needed)
- "wait" — wait for page to load (value = milliseconds)`;

    const result = await model.generateContent(prompt);
    let text = result.response.text();
    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    try {
      return JSON.parse(text);
    } catch (e) {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try { return JSON.parse(jsonMatch[0]); } catch {}
      }
      return { done: true, reasoning: 'Failed to parse AI response', steps: [] };
    }
  }

  async executeStep(step, pageState) {
    const action = step.action;

    if (action === 'scroll') {
      await this.page.evaluate(() => window.scrollBy(0, 500));
      return;
    }

    if (action === 'wait') {
      await delay(parseInt(step.value) || 1000);
      return;
    }

    const elementIndex = step.elementIndex;
    if (elementIndex === undefined || elementIndex === null) {
      throw new Error('No elementIndex provided — cannot target element');
    }

    if (elementIndex < 0 || elementIndex >= pageState.elementCount) {
      throw new Error(`elementIndex ${elementIndex} out of range (0-${pageState.elementCount - 1})`);
    }

    // Execute action by finding the element at the given index in the DOM
    const result = await this.page.evaluate((action, elementIndex, value) => {
      const selectors = [
        'a', 'button', 'input', 'textarea', 'select',
        '[role="button"]', '[role="link"]', '[role="tab"]', '[role="menuitem"]',
        '[onclick]', '[type="submit"]', '[contenteditable="true"]',
        'label', 'summary', '[tabindex]'
      ].join(', ');

      const allEls = [];
      document.querySelectorAll(selectors).forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        if (rect.top > window.innerHeight * 2) return;
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        allEls.push(el);
      });

      const el = allEls[elementIndex];
      if (!el) return { success: false, error: `Element at index ${elementIndex} not found in DOM` };

      el.scrollIntoView({ block: 'center', behavior: 'instant' });

      if (action === 'click') {
        el.focus();
        el.click();
        return { success: true };
      }

      if (action === 'type') {
        el.focus();
        if (el.isContentEditable) {
          el.innerText = value || '';
          el.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          el.value = '';
          for (let i = 0; i < (value || '').length; i++) {
            el.value += value[i];
            el.dispatchEvent(new Event('input', { bubbles: true }));
          }
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return { success: true };
      }

      if (action === 'select') {
        el.value = value || '';
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { success: true };
      }

      return { success: false, error: `Unknown action: ${action}` };
    }, action, elementIndex, step.value);

    if (!result.success) {
      throw new Error(result.error);
    }
  }

  async takeScreenshot(sessionId) {
    const filename = `${sessionId}_${Date.now()}.png`;
    const filepath = path.join(__dirname, '../uploads', filename);
    await this.page.screenshot({ path: filepath, fullPage: false });
    return `/uploads/${filename}`;
  }
}

BrowserAgentService.cancelSession = async (sessionId) => {
  const browser = activeBrowsers.get(sessionId);
  if (browser) {
    try { await browser.close(); } catch {}
    activeBrowsers.delete(sessionId);
  }
};

BrowserAgentService.cleanupAll = async () => {
  for (const [, browser] of activeBrowsers) {
    try { await browser.close(); } catch {}
  }
  activeBrowsers.clear();
};

module.exports = BrowserAgentService;
