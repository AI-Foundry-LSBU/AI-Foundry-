export function greetingMessage() {
  return {
    id: 'greeting', role: 'assistant', kind: 'greeting',
    text: "Hi, I'm Alice. Describe a problem and I'll check verified catalogue entries. I can also help you prepare an opportunity or explain how to submit or track a request. You can submit an opportunity at any time."
  };
}

// Cards are supplied by the authenticated backend, never a second browser catalogue.
export function cardsFor(matches) {
  const seen = new Set();
  return (Array.isArray(matches) ? matches : []).flatMap((entry) => {
    if (!entry || !entry.id || seen.has(entry.id) || !entry.name || !entry.description || !entry.reason) return [];
    let href = null;
    try {
      const url = new URL(entry.href);
      if (url.protocol === 'https:' && !url.username && !url.password) href = url.href;
    } catch { /* An entry can instead contain access instructions. */ }
    if (!href && !entry.accessInstructions) return [];
    seen.add(entry.id);
    return [{ id: entry.id, name: entry.name, description: entry.description,
      reason: entry.reason, href, accessInstructions: entry.accessInstructions ?? null }];
  });
}

export function solutionReply(result) {
  const source = replySource(result);
  if (result.decision === 'help') return {
    kind: 'help', text: result.message, showFormAction: ['submit', 'submit_for_me', 'submission_writing'].includes(result.helpTopic), ...source
  };
  const cards = result.decision === 'match' ? cardsFor(result.matches) : [];
  if (cards.length) return { kind: 'found', text: result.message, solutions: cards, ...source };
  if (result.decision === 'clarify' && result.question) return { kind: 'clarify', text: result.message || result.question, ...source };
  return { kind: 'none', text: result.message || 'No suitable verified solution was found. You can submit an opportunity.', ...source };
}

export function replySource(result) {
  if (result.responseSource === 'gemini' && result.ai?.attempted === true && result.ai.status === 'answered') {
    return { sourceLabel: 'Gemini', requestId: result.requestId };
  }
  if (result.responseSource === 'fallback') {
    const descriptions = { not_configured: 'not configured', disabled: 'AI disabled', unsupported_model: 'unsupported model',
      quota: 'quota reached', timeout: 'timed out', network: 'provider connection failed', provider_error: 'provider error',
      invalid_response: 'answer could not be validated', catalogue_changed: 'catalogue changed',
      rate_limited: 'chat limit reached', request_rejected: 'request rejected', backend_error: 'server error' };
    return { sourceLabel: `Fallback · ${descriptions[result.ai?.status] ?? 'AI reply unavailable'}`, requestId: result.requestId };
  }
  return {};
}

export const starterQuestions = ['What can you do?', 'Help me describe my problem', 'How do I track my request?'];

export function conversationForRequest(messages, currentText) {
  const context = messages.filter(message => !['greeting', 'error'].includes(message.kind))
    .slice(-8).map(({ role, text }) => ({ role, text: [...text].slice(0, 800).join('') }));
  // Resending after an error should not make the same user turn appear twice.
  if (context.at(-1)?.role === 'user' && context.at(-1).text === currentText) context.pop();
  return context;
}

export function solutionFailure(error) {
  const diagnosticMessages = {
    not_configured: 'Gemini is not configured on this server. Ask the project developer to check the backend settings. You can still select Submit anyway.',
    disabled: 'AI replies are disabled for this setup. You can still select Submit anyway to open the form.',
    unsupported_model: 'The configured AI model is not supported by this setup. Ask the project developer to check it. You can still open the form.',
    quota: 'Gemini\'s request quota was reached. Try again later, or select Submit anyway.',
    timeout: 'Gemini took too long to reply. You can send the message again later or select Submit anyway.',
    invalid_response: 'Gemini returned an answer Alice could not validate. You can send the message again or select Submit anyway.'
  };
  const message = error.responseSource === 'fallback' && diagnosticMessages[error.ai?.status]
    ? diagnosticMessages[error.ai.status]
    : error.status === 429
    ? 'You have reached the chat limit for now. Wait a few minutes before sending again, or select Submit anyway.'
    : error.status === 401
      ? 'Your session has ended. Sign in again to continue.'
      : error.status === 403
        ? 'Your session could not be verified. Refresh the page and sign in again if needed.'
        : error.status === 400
          ? 'That message could not be sent. Check the text and try again, or select Submit anyway.'
          : error.status === 503
            ? 'The AI is unavailable right now. You can try again later or select Submit anyway to open the opportunity form.'
            : error.status === 502
              ? "I couldn't finish that solution check. You can send the message again or select Submit anyway."
              : "I couldn't reach AI Foundry. Check that the website and backend are running, then send again. You can still open the opportunity form.";
  const source = replySource(error);
  return { kind: 'error', text: message, ...source,
    ...(!source.sourceLabel && error.status === undefined ? { sourceLabel: 'Connection error' } : {}) };
}
