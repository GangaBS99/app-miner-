export class RecorderService {
  constructor() {
    this.isRecording = false;
    this.currentFlow = null;
    this.steps = [];
  }

  startRecording(flowName) {
    this.isRecording = true;
    this.currentFlow = {
      id: Date.now(),
      name: flowName || `Flow_${Date.now()}`,
      startTime: new Date().toISOString(),
      steps: [],
      screenshots: [],
      url: window.location.href
    };
    this.attachEventListeners();
    return this.currentFlow;
  }

  stopRecording() {
    this.isRecording = false;
    this.detachEventListeners();
    if (this.currentFlow) {
      this.currentFlow.endTime = new Date().toISOString();
    }
    return this.currentFlow;
  }

  attachEventListeners() {
    document.addEventListener('click', this.handleClick, true);
    document.addEventListener('input', this.handleInput, true);
    document.addEventListener('change', this.handleChange, true);
  }

  detachEventListeners() {
    document.removeEventListener('click', this.handleClick, true);
    document.removeEventListener('input', this.handleInput, true);
    document.removeEventListener('change', this.handleChange, true);
  }

  handleClick = (event) => {
    if (!this.isRecording) return;
    const step = this.createStep('click', event.target, { text: event.target.textContent?.trim() });
    this.addStep(step);
  };

  handleInput = (event) => {
    if (!this.isRecording) return;
    clearTimeout(this.actionTimeout);
    this.actionTimeout = setTimeout(() => {
      const step = this.createStep('input', event.target, { value: event.target.value });
      this.addStep(step);
    }, 500);
  };

  handleChange = (event) => {
    if (!this.isRecording) return;
    const step = this.createStep('change', event.target, { value: event.target.value });
    this.addStep(step);
  };

  createStep(type, element, data = {}) {
    return {
      type,
      timestamp: Date.now(),
      url: window.location.href,
      element: this.getElementInfo(element),
      locators: this.generateLocators(element),
      data,
      description: this.generateDescription(type, element, data),
      intent: this.inferIntent(type, element)
    };
  }

  addStep(step) {
    this.currentFlow.steps.push(step);
  }

  getElementInfo(element) {
    return {
      tagName: element.tagName,
      id: element.id,
      className: element.className,
      text: element.textContent?.trim().substring(0, 50),
      type: element.type,
      placeholder: element.placeholder
    };
  }

  generateLocators(element) {
    return {
      id: element.id ? `#${element.id}` : null,
      xpath: this.getXPath(element),
      css: this.getCSSSelector(element)
    };
  }

  getXPath(element) {
    if (element.id) return `//*[@id="${element.id}"]`;
    const parts = [];
    while (element && element.nodeType === Node.ELEMENT_NODE) {
      let index = 0;
      let sibling = element.previousSibling;
      while (sibling) {
        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === element.nodeName) index++;
        sibling = sibling.previousSibling;
      }
      const tagName = element.nodeName.toLowerCase();
      parts.unshift(`${tagName}${index > 0 ? `[${index + 1}]` : ''}`);
      element = element.parentNode;
    }
    return `/${parts.join('/')}`;
  }

  getCSSSelector(element) {
    if (element.id) return `#${element.id}`;
    const path = [];
    while (element && element.nodeType === Node.ELEMENT_NODE) {
      let selector = element.nodeName.toLowerCase();
      if (element.className) selector += '.' + element.className.split(' ').join('.');
      path.unshift(selector);
      if (element.id) break;
      element = element.parentNode;
    }
    return path.join(' > ');
  }

  generateDescription(type, element, data) {
    const elementName = element.placeholder || element.id || element.tagName.toLowerCase();
    switch (type) {
      case 'click': return `Click ${elementName}`;
      case 'input': return `Enter text in ${elementName}`;
      case 'change': return `Change ${elementName}`;
      default: return `${type} on ${elementName}`;
    }
  }

  inferIntent(type, element) {
    if (element.type === 'password' || element.id?.includes('password')) return 'Authentication';
    if (element.type === 'submit' || element.tagName === 'BUTTON') return 'Form Submission';
    if (element.tagName === 'A') return 'Navigation';
    if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') return 'Data Entry';
    return 'User Action';
  }
}
