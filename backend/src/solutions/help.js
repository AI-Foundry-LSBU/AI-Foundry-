// Reviewed answers describe real application screens, not private records.
// Gemini may select one of these topics; it cannot write navigation or actions.
export function reviewedHelp(role) {
  const manager = role === 'manager';
  const engineer = role === 'team';
  return {
    overview: "I'm Alice, AI Foundry's assistant. I can look for verified existing solutions, explain the website and help you prepare an opportunity. Tell me what is difficult now and what you want to improve, or ask how to submit or track a request. You can select Submit anyway at any time.",
    identity: "Yes, I'm Alice, the AI Foundry chatbot. I help with using this website and checking verified existing solutions. I'm not a person or an LSBU support agent, and I don't submit forms or change records for you.",
    capabilities: 'I can explain AI Foundry, help you describe a problem and check the verified catalogue for a relevant solution. I cannot submit a form, approve a request, edit records or look up private account information in this chat. You review and save any changes yourself in the website.',
    thanks: "You're welcome. You can ask another question, describe a problem to check, or select Submit anyway to open the opportunity form.",
    service_status: "I can answer common AI Foundry questions without Gemini, so a reply here does not prove that Google's service is available. To check recommendations, describe a problem covered by a verified catalogue entry. If that check is unavailable, you can still open the opportunity form and submit.",
    opportunity: 'An opportunity is a proposed improvement to an LSBU process or service. Describe the problem and the improvement you would like. A Digital Project Manager reviews it. An approved opportunity can later become a delivery project.',
    submit: 'Select Open opportunity form below, or Submit anyway at the top. Enter a title, department, problem description and proposed improvement, then submit. The request starts as Submitted and the confirmation shows its reference. Keep that reference; you can track the saved request in My Opportunities. You can submit even when no existing solution fits or the AI service is unavailable.',
    submit_for_me: "I can't submit or save an opportunity for you. I can help you work out what to write. Tell me who has the problem, what happens now and what should improve. When you're ready, select Open opportunity form, review the details and submit it yourself.",
    submission_writing: 'Use a short title for the problem. In the description, explain who is affected, what happens now and why it causes difficulty. In the proposed improvement, describe the outcome you want; you do not need to design the technical solution. Choose the relevant department and review the required fields before submitting. Use a synthetic example for this coursework chat and leave out personal or confidential details.',
    tracking: manager
      ? 'Open All Opportunities and select the request to view its details, assessment, decision and history. Search or filter the list to find it. Project Delivery shows linked delivery projects. I explain the workflow here; I do not look up a particular request in this conversation.'
      : engineer
        ? 'Open Approved Opportunities for approved requests, or Project Delivery for projects you are working on. Engineers cannot browse every unapproved submission. Completed projects are in History. I do not look up individual records in this conversation.'
        : 'Open My Opportunities and select your request. Use the Completed tab for completed work. You can see its saved details, current status and decision feedback. Staff can only access their own submissions. I can explain where to look, but I do not retrieve a particular request in this chat.',
    statuses: 'The opportunity starts as Submitted, moves to Under Review during assessment, and can be Approved or Rejected. A delivery project has a separate status: Not Started, In Progress, Testing or Completed. Approval does not mean delivery has started. Completed projects move from Project Delivery to History. Open the saved request or project for its actual current status.',
    notifications: 'Use the bell in the top bar to open notifications about your own opportunities. Select a notification to open its opportunity. Dismiss marks it as read. Notifications and read state are saved; these are in-app updates, not emails. I do not read your notifications in this chat.',
    assessment: manager
      ? 'Open All Opportunities and select a request. Review the five assessment criteria, choose priority and category, then use Save Assessment. Use the decision controls and Save Decision to approve or reject it; rejection requires a reason. Review AI suggestions before saving. I can explain these steps, but I cannot assess, approve or reject a request for you.'
      : 'Digital Project Managers assess, prioritise, approve and reject opportunities. Staff can track their own requests; engineers work with approved opportunities and delivery projects. I cannot change your role or approve a request.',
    projects: manager || engineer
      ? 'Open Project Delivery and select a project. Available controls depend on your role, assignment and current stage. Use Save Progress for permitted status and progress-note changes, then refresh to confirm the save. A manager moves an approved opportunity into delivery; an engineer works on assigned projects. Completed projects are in History and cannot be reopened through these controls. I cannot change project records for you.'
      : 'Managers and engineers use Project Delivery to manage approved work. As staff, open your own opportunity in My Opportunities to follow its progress. I cannot create a project or update delivery status for you.',
    benefits: manager
      ? 'Benefits Reporting currently shows a completed-project summary. The live page does not expose the Record Benefit form yet, so you have not missed a button. Benefit storage and the manager saving API exist, but the recording controls and dated US11 report still need frontend integration. See backend/US11-reporting.md for the API handoff. I cannot save a benefit or treat an AI estimate as a measured outcome.'
      : engineer
        ? 'Engineers can read project benefits in Benefits Reporting and associated project details. Only managers can record or edit benefits. I cannot create or edit a benefit for you.'
        : 'Managers record estimated and actual benefits for delivery projects. Staff cannot access the benefits management screens. I cannot record benefits or expose another role\'s records in this conversation.',
    history: manager
      ? 'Open an opportunity to see its chronological activity history, including status changes, decisions, responsible users, dates and recorded reasons. Those entries are read-only. The separate History navigation page lists completed delivery projects.'
      : engineer
        ? 'History in the sidebar lists completed delivery projects. Detailed opportunity audit history is manager-only. I do not retrieve historical records in this conversation.'
        : 'Open your own request in My Opportunities to see its saved details, status and decision feedback. The Completed tab shows completed work. Detailed opportunity audit history is manager-only; I do not retrieve it for you.',
    catalogue: manager
      ? 'Open Solution Catalogue in the sidebar. Use Add a solution for a draft, or Edit beside an existing entry. Enter the confirmed description, keywords and link or How to reach it. After checking the source, enter How you checked it, tick Verified and save with Active enabled. Turn off Active and save to archive it. All, Verified, Draft and Archived tabs help you find entries. No browser Console is needed.'
      : 'Only a manager can maintain and verify the Solution Catalogue. A researcher supplies checked service descriptions and access instructions; the manager publishes them through the catalogue screen. You can use verified recommendations or submit anyway without verifying entries yourself.',
    sign_in: 'Use the coursework application account and its locally configured password, separate from your university password. Sign out with the top-bar button. I cannot reveal or reset passwords, session tokens or API keys. The backend operator keeps the Gemini key in private backend/.env; staff do not enter a key in the website.',
    scope: 'I can help with AI Foundry or check its verified existing-solutions catalogue. I do not have a general university-policy or web-search service. Ask about submitting or tracking an opportunity, or describe the process you want to improve.',
    clarify_help: 'Which part of AI Foundry do you need help with: preparing an opportunity, tracking it, or another screen? Tell me the screen or action you mean and I can explain the next step.'
  };
}

export function helpResponse(topic, role) {
  const message = reviewedHelp(role)[topic];
  if (!message) return undefined;
  return { decision: 'help', helpTopic: topic, question: null, matches: [], canSubmit: true, message };
}

const normalise = text => text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');

function directTopic(question) {
  const asking = /^(how|where|what|why|who|which|can|could|would|will|please|help|show|tell|explain|i (?:want|need|would like) to)\b/.test(question);
  if (/^(?:(?:hi|hello|hey)[, ]*)?(?:alice)?$/.test(question) || /^(help|help me|i need help|can you help(?: me)?|what can (?:you do|i ask(?: you)?)|what do you do|how can you help(?: me)?|what is ai foundry|what does ai foundry do)$/.test(question)) return 'overview';
  if (/\b(?:are you|r u)\b.*\b(?:chat ?bot|ai|human|real person|robot)\b|\b(?:who are you|what are you|your name)\b/.test(question)) return 'identity';
  if (/^(?:thanks?(?: you)?|thank you|cheers|great thanks|okay thanks|ok thanks)(?: alice)?$/.test(question)) return 'thanks';
  if (/\bgemini\s*(?:working|workink)\b|\b(?:gemini|google|ai service)\b.*\b(?:working|workink|work|available|online|down|broken)\b|\b(?:are you working|is the ai working)\b/.test(question)) return 'service_status';
  if (/\b(?:can|could|would|will) you\b.*\b(?:submit|save|send|fill (?:in|out))\b.*\b(?:opportunit(?:y|ies)|form|request|for me|instead of me|on my behalf)\b/.test(question)) return 'submit_for_me';
  if (/\b(?:can|could|would|will) you\b.*\b(?:approve|reject|delete|edit|change my role|reset|look up|check my status)\b/.test(question)) return 'capabilities';
  if (asking && /\b(?:api key|api credentials?|passwords?|sign[ -]?in|log[ -]?in|login|sign[ -]?out|log[ -]?out)\b/.test(question)) return 'sign_in';
  if (asking && /\b(?:catalogue|catalog)\b/.test(question) && /\b(?:manage|add|edit|verify|verified|approve|archive|maintain|find|open|where)\b/.test(question)) return 'catalogue';
  if (asking && /\b(?:notification|notifications|bell|unread)\b/.test(question)) return 'notifications';
  if (asking && /\b(?:history|previous decisions?|previous changes?)\b/.test(question)) return 'history';
  if (asking && /\b(?:benefits?|estimated|actual|savings)\b/.test(question) && /\b(?:record|add|edit|find|open|see|view|report|compare|dashboard|calculate|work|works|save|update|button)\b/.test(question)) return 'benefits';
  if (asking && /\b(?:assess|assessment|assessments|prioritise|prioritize|approve|reject|decision)\b/.test(question) && /\b(?:opportunit(?:y|ies)|requests?|assessment|assessments|decision)\b/.test(question)) return 'assessment';
  if (asking && /\bprojects?\b/.test(question) && /\b(?:delivery|progress|update|status|notes?|create|open|view|track)\b/.test(question)) return 'projects';
  if (asking && /\b(?:status|statuses|submitted|under review|approved|rejected|in progress|completed|testing)\b/.test(question) && /\b(?:opportunit(?:y|ies)|requests?|status|statuses)\b/.test(question)) return 'statuses';
  if (asking && /\b(?:track|find|view|open|see|follow|check)\b/.test(question) && /\b(?:my (?:submitted )?(?:opportunit(?:y|ies)|requests?|submissions?)|(?:an?|the) (?:opportunity|request)|(?:all|approved|submitted) opportunities)\b/.test(question)) return 'tracking';
  if (asking && /\b(?:write|word|describe|description|title|put|include)\b/.test(question) && /\b(?:opportunity|form|problem|improvement|submission)\b/.test(question)) return 'submission_writing';
  if (question === 'submit anyway' || (asking && /\b(?:submit|submission|form|create|save)\b/.test(question) && /\b(?:opportunit(?:y|ies)|request|submission|form)\b/.test(question))) return 'submit';
  if (asking && /\b(?:what is|what does .* mean|explain)\b/.test(question) && /\b(?:opportunity|opportunities)\b/.test(question)) return 'opportunity';
  if (/^(?:(?:what's|what is|how is).*\bweather\b|.*\bfootball scores?\b|.*\bhoroscope\b|write (?:me )?a poem\b|tell (?:me )?a joke\b)/.test(question)) return 'scope';
}

export function applicationHelp(text, role, previousMessages = []) {
  const question = normalise(text);
  let topic = directTopic(question);
  if (!topic && /^(?:what (?:should|do|can) i (?:write|put|include)(?: (?:there|here|in it))?|how (?:do|can) i do (?:that|it)|where (?:is|do i find) (?:it|that)|what next|can you do (?:that|it)(?: for me)?|i (?:don't|do not) understand)$/.test(question)) {
    // Only use an earlier user request as a hint. A forged assistant message
    // cannot turn into trusted instructions, and the real session role is used.
    const previous = [...previousMessages].reverse().find(entry => entry.role === 'user');
    const context = previous && directTopic(normalise(previous.text));
    const submissionContext = ['submit', 'submit_for_me', 'submission_writing', 'opportunity'].includes(context);
    if (context) topic = /^(?:what (?:should|do|can) i (?:write|put|include))/.test(question) && submissionContext
      ? 'submission_writing' : /^can you do/.test(question) ? submissionContext ? 'submit_for_me' : 'capabilities' : context;
    else if (!previousMessages.length) topic = 'clarify_help';
  }
  return topic ? helpResponse(topic, role) : undefined;
}
