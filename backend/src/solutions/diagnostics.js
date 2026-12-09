import { randomUUID } from 'node:crypto';

export function startConversationTrace() {
  return { requestId: randomUUID(), started: performance.now() };
}

export function aiFailureState(reason, checkInvoked = false) {
  const states = {
    not_configured: [false, 'not_configured'], private_only: [false, 'disabled'],
    unsupported_model: [false, 'unsupported_model'], quota: [true, 'quota'],
    timeout: [true, 'timeout'], network: [true, 'network'], provider: [true, 'provider_error'],
    incomplete_or_blocked: [true, 'invalid_response'], invalid_json: [true, 'invalid_response'],
    invalid_response: [true, 'invalid_response']
  };
  const [attempted, status] = states[reason] ?? [checkInvoked, checkInvoked ? 'provider_error' : 'backend_error'];
  return { attempted, status };
}

// Only server-created metadata is returned/logged. No message text, catalogue
// content, account identifiers, configuration values or raw provider errors.
export function conversationResponse(res, httpStatus, body, trace, state, options = {}) {
  const metadata = {
    responseSource: state.status === 'answered' ? 'gemini' : state.status === 'catalogue' ? 'catalogue' : 'fallback',
    requestId: trace.requestId,
    ai: { attempted: state.attempted, status: state.status, elapsedMs: Math.max(0, Math.round(performance.now() - trace.started)) }
  };
  if (options.aliceDiagnostics ?? process.env.ALICE_DIAGNOSTICS === 'true') {
    try { (options.aliceLogger ?? console.info)(JSON.stringify({ event: 'alice_ai', httpStatus, ...metadata })); }
    catch { /* Diagnostics must not prevent a response. */ }
  }
  return res.status(httpStatus).json({ ...body, ...metadata });
}
