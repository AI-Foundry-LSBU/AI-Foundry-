import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireRole } from '../middleware/requireRole.js';
import { normaliseSolutionCheck, requestSolutionCheck } from './check.js';
import { findPublishedSolutions, publicSolution, searchSolutions } from './queries.js';
import { applicationKnowledge } from './help.js';
import { catalogueQuery } from './context.js';
import { directCatalogueReply } from './instant.js';
import { searchTerms } from './validation.js';
import { aiFailureState, conversationResponse, startConversationTrace } from './diagnostics.js';

const unavailable = {
  code: 'SOLUTION_CHECK_UNAVAILABLE', decision: 'unavailable', question: null, matches: [], canSubmit: true,
  message: 'Alice could not get an AI response. You can still open the form and submit an opportunity.'
};

function validateCheck(body) {
  const fields = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { fields: { body: 'Send a JSON object.' } };
  if (Object.keys(body).some((key) => !['text', 'previousMessages'].includes(key))) fields.body = 'Send only text and previousMessages.';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text || [...text].length > 800 || text.includes('\0')) fields.text = 'Describe the problem in 1 to 800 characters.';
  const previousMessages = body.previousMessages === undefined ? [] : body.previousMessages;
  if (!Array.isArray(previousMessages) || previousMessages.length > 8 || previousMessages.some((entry) =>
    !entry || typeof entry !== 'object' || Array.isArray(entry) ||
    Object.keys(entry).some((key) => !['role', 'text'].includes(key)) ||
    !['user', 'assistant'].includes(entry.role) || typeof entry.text !== 'string' ||
    !entry.text.trim() || [...entry.text].length > 800 || entry.text.includes('\0')
  )) fields.previousMessages = 'Provide up to eight user/assistant messages of 1 to 800 characters.';
  return { fields, text, previousMessages };
}

export function solutionRoutes(pool, options = {}) {
  const router = express.Router();
  const check = options.checkSolutions ?? requestSolutionCheck;
  const limiter = rateLimit({
    windowMs: 5 * 60 * 1000, limit: options.solutionCheckLimit ?? 20,
    keyGenerator: (req) => req.user.id, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (req, res) => conversationResponse(res, 429, { ...unavailable, code: 'TOO_MANY_CHECKS',
      message: 'Too many chat requests. Try again later, or submit an opportunity now.' }, req.aliceTrace,
      { attempted: false, status: 'rate_limited' }, options)
  });
  router.post('/solutions/check', requireRole('staff', 'manager', 'team'), (req, _res, next) => { req.aliceTrace = startConversationTrace(); next(); }, limiter, express.json({ limit: '32kb' }), async (req, res) => {
    const { fields, text, previousMessages } = validateCheck(req.body);
    if (Object.keys(fields).length) return conversationResponse(res, 400, { code: 'VALIDATION_ERROR', message: 'Check the conversation fields.', fields }, req.aliceTrace, { attempted: false, status: 'request_rejected' }, options);
    const role = req.user.role;
    let checkInvoked = false;
    let phase = 'catalogue';
    try {
      const query = catalogueQuery(text, previousMessages);
      let { rows: candidates } = await searchSolutions(pool, { role, q: query, limit: 8 });
      // A new sentence can name the same job in different words. Hits inherited
      // from the previous topic must not hide the rest of the verified catalogue.
      const ownTerms = searchTerms(text);
      if (ownTerms.length) {
        const { rows: own } = await searchSolutions(pool, { role, q: text, limit: 8 });
        if (!own.length) ({ rows: candidates } = await searchSolutions(pool, { role, limit: 8 }));
      }
      // A bounded fallback set permits semantic checks and clarification when
      // the user used different vocabulary. It obeys exactly the same ACL.
      if (!candidates.length) ({ rows: candidates } = await searchSolutions(pool, { role, limit: 8 }));
      let directCandidates = candidates;
      if (/\bstudents?\b[\s\S]{0,80}\bcheck[\s-]*in\b/i.test(text)) {
        const { rows } = await searchSolutions(pool, { role, q: 'student check-in attendance', limit: 8 });
        if (rows.length) directCandidates = rows;
      }
      const direct = directCatalogueReply(text, directCandidates);
      if (direct) {
        const published = await findPublishedSolutions(pool, direct.matches.map((entry) => entry.id), role);
        const entry = published.find((item) => item.id === direct.matches[0].id);
        if (entry) {
          return conversationResponse(res, 200, {
            decision: 'match', question: null, canSubmit: true, message: direct.message,
            matches: [{ ...publicSolution(entry), reason: direct.matches[0].reason }]
          }, req.aliceTrace, { attempted: false, status: 'catalogue' }, options);
        }
      }
      const knowledge = applicationKnowledge(role);
      checkInvoked = true;
      phase = 'provider';
      const result = normaliseSolutionCheck(await check(text, { candidates, previousMessages, role, knowledge }), candidates, Object.keys(knowledge));
      if (!result) throw Object.assign(new Error('Invalid AI response'), { status: 502, reason: 'invalid_response' });
      // A manager might withdraw/change a solution while the provider is busy.
      // Recheck publication, ACL and the content version before returning cards.
      // Generated prose may refer to any prompt candidate, not just selected
      // cards. Withdraw the entire answer if any candidate changed meanwhile.
      phase = 'catalogue_recheck';
      const current = await findPublishedSolutions(pool, candidates.map(entry => entry.id), role);
      const snapshots = new Map(candidates.map(entry => [entry.id, entry.content_version]));
      if (current.length !== candidates.length || current.some(entry => snapshots.get(entry.id) !== entry.content_version)) {
        return conversationResponse(res, 200, { decision: 'none', question: null, matches: [], canSubmit: true,
          message: 'The catalogue changed while I was checking. Please send your question again, or submit an opportunity.' }, req.aliceTrace, { attempted: true, status: 'catalogue_changed' }, options);
      }
      const allowed = new Map(current.map(entry => [entry.id, entry]));
      const matches = result.matches.map(entry => ({ ...publicSolution(allowed.get(entry.id)), reason: entry.reason }));
      return conversationResponse(res, 200, { ...result, matches, canSubmit: true }, req.aliceTrace, { attempted: true, status: 'answered' }, options);
    } catch (error) {
      // Do not forward provider errors, response bodies, keys or hidden records.
      const state = phase === 'catalogue' || phase === 'catalogue_recheck'
        ? { attempted: checkInvoked, status: 'backend_error' } : aiFailureState(error.reason, checkInvoked);
      return conversationResponse(res, error.status === 503 ? 503 : 502, { ...unavailable,
        code: error.status === 503 ? 'SOLUTION_CHECK_UNAVAILABLE' : 'SOLUTION_CHECK_FAILED' }, req.aliceTrace, state, options);
    }
  });
  return router;
}
