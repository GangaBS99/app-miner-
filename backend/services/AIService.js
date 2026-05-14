const { GoogleGenerativeAI } = require('@google/generative-ai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AIzaSyBCcUN4jgL-XoaPPtbVdu7N6XCKpyn_G-o';
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

class AIService {
  async generateFlowDocument(session) {
    const simplifiedSteps = session.steps.map((step, i) => ({
      step: i + 1,
      type: step.type,
      element: step.element,
      locators: step.locators,
      url: step.url,
      data: step.data
    }));

    const prompt = `Generate a comprehensive UI Flow Document 

Session: ${session.name}
Total Steps: ${session.steps.length}
Steps: ${JSON.stringify(simplifiedSteps, null, 2)}

Create a structured document that explains how a user navigates and uses the UI as a workflow, written in simple, business-friendly language.

The document should include:

Flow Overview – What is the goal of this user flow and what the user is trying to achieve

User Journey Summary – A short narrative of the overall workflow

Step-by-Step User Actions – Clear, readable description of each UI action taken by the user

UI Elements Involved – Buttons, forms, inputs, pages, etc. used in each step

User Intent Per Step – Why the user performs each action

Final Outcome – What the user successfully completes at the end of the flow , generate a txt document with the above details.`;

    return await this.callGemini(prompt);
  }

  async generateXPathDocument(session) {
    const simplifiedSteps = session.steps.map((step, i) => ({
      step: i + 1,
      type: step.type,
      element: step.element,
      locators: step.locators
    }));

    const prompt = `Generate an XPath Locator Document for test automation:

Session: ${session.name}
Steps: ${JSON.stringify(simplifiedSteps, null, 2)}

Create a document with:
1. All relative XPath locators used
2. Element descriptions
3. Alternative locators (CSS, ID, ClassName)
4. Locator reliability score
5. Recommendations for improvement

Format as JSON with: locators[{xpath, css, id, className, element, reliability, alternatives, recommendations}]`;

    return await this.callGemini(prompt);
  }

  async generateValidatorDocument(session) {
    const simplifiedSteps = session.steps.map((step, i) => ({
      step: i + 1,
      type: step.type,
      element: step.element,
      data: step.data
    }));

    const prompt = `Generate a Validation Document for test automation:

Session: ${session.name}
Steps: ${JSON.stringify(simplifiedSteps, null, 2)}

Create a document with:
1. Validation Points (what to verify at each step)
2. Assertions (expected vs actual)
3. Error Scenarios (negative cases)
4. Edge Cases
5. Data Validation Rules
6. UI State Validations

Format as JSON with: validations[{step, checkpoints[], assertions[], errorScenarios[], edgeCases[]}]`;

    return await this.callGemini(prompt);
  }

  async analyzeFlow(session) {
    const simplifiedSteps = session.steps.map((step, i) => ({
      step: i + 1,
      type: step.type,
      element: step.element
    }));

    const prompt = `Analyze this UI flow comprehensively:

Session: ${session.name}
Steps: ${JSON.stringify(simplifiedSteps, null, 2)}

Provide:
1. User Journey Summary
2. Complexity Assessment (low/medium/high)
3. Risk Areas
4. Test Coverage Recommendations
5. Performance Considerations
6. Accessibility Concerns
7. Security Considerations

Format as JSON`;

    return await this.callGemini(prompt);
  }

  async callGemini(prompt) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your-gemini-api-key-here') {
      throw new Error('Gemini API key not configured. Set GEMINI_API_KEY environment variable.');
    }

    const result = await model.generateContent(prompt);
    let text = result.response.text();
    
    // Remove markdown code blocks
    text = text.replace(/```[a-z]*\n/g, '').replace(/```/g, '');
    
    // Try to extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (e) {
        // If JSON parsing fails, try to fix common issues
        let fixedJson = jsonMatch[0]
          .replace(/,\s*([}\]])/g, '$1')  // Remove trailing commas
          .replace(/([{,])\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":')  // Quote unquoted keys
          .replace(/:\s*'([^']*)'/g, ': "$1"');  // Replace single quotes with double
        
        try {
          return JSON.parse(fixedJson);
        } catch (e2) {
          console.error('JSON parse error:', e2);
          return { content: text.trim() };
        }
      }
    }
    
    // Return as formatted text
    return { content: text.trim() };
  }
}

module.exports = AIService;
