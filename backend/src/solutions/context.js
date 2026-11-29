import { applicationHelp } from './help.js';

// A new full problem should not inherit every keyword from an earlier service
// or help question. Short refinements retain the latest relevant user context.
export function catalogueQuery(text, previousMessages = [], role = 'staff') {
  const words = text.trim().split(/\s+/);
  const newTopic = /^(?:actually|new question|different (?:question|problem)|instead|forget|switch)\b/i.test(text)
    || (/^(?:i|we) (?:need|want|would like)\b/i.test(text) && !/\b(?:it|that|this|those|them)\b/i.test(text));
  if (words.length > 8 || newTopic) return text;
  const context = previousMessages.filter(entry => entry.role === 'user' && !applicationHelp(entry.text, role))
    .slice(-2).reverse().map(entry => entry.text);
  return [text, ...context].join(' ');
}

export function isApplicationQuestion(text) {
  return /\b(?:ai foundry|this (?:website|site|app|screen)|opportunit(?:y|ies)|notifications?|catalogue|form)\b/i.test(text)
    && /^(?:how|where|what|why|who|which|can|could|would|will|please|help|show|tell|explain)\b/i.test(text.trim());
}
