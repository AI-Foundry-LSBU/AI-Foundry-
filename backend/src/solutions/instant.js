// The student check-in line is answered from the verified catalogue, with no model call.
const checkInLine = /\bstudents?\b[\s\S]{0,80}\bcheck[\s-]*in\b[\s\S]{0,80}\bmanually\b/i;

export function directCatalogueReply(text, candidates) {
  if (typeof text !== 'string' || !checkInLine.test(text)) return null;
  const entry = (candidates ?? []).find((item) => /check[\s-]*in|attendance/i.test(
    `${item?.name ?? ''} ${item?.description ?? ''} ${(item?.keywords ?? []).join(' ')}`
  ));
  if (!entry?.id) return null;
  return {
    decision: 'match',
    question: null,
    message: 'Students can check in through this verified service, so you do not have to record it manually.',
    matches: [{ id: entry.id, reason: 'This service already lets students check in.' }]
  };
}
