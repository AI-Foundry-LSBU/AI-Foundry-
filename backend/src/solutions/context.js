// Retrieval only: this does not route questions or choose answers. Full new
// problems use their own terms; short refinements keep recent user context.
export function catalogueQuery(text, previousMessages = []) {
  const words = text.trim().split(/\s+/);
  const newTopic = /^(?:actually|new question|different (?:question|problem)|instead|forget|switch)\b/i.test(text)
    || (/^(?:i|we) (?:need|want|would like)\b/i.test(text) && !/\b(?:it|that|this|those|them)\b/i.test(text));
  if (words.length > 8 || newTopic) return text;
  const context = previousMessages.filter(entry => entry.role === 'user').slice(-2).reverse().map(entry => entry.text);
  return [text, ...context].join(' ');
}
