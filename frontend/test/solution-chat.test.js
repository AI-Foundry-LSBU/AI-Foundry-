import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardsFor, greetingMessage, solutionReply, solutionFailure } from '../src/data/solutionChat.js';

const card = { id: 'a-dynamic-database-id', name: 'New verified service', description: 'A newly added capability.', reason: 'Matches the workflow.', href: 'https://example.com/new', accessInstructions: null };

test('US10 cards use dynamic server records rather than a hard-coded browser catalogue', () => {
  assert.deepEqual(cardsFor([card, card]), [card]);
  assert.equal(cardsFor([{ ...card, href: null, accessInstructions: 'Ask the service owner.' }])[0].href, null);
  assert.deepEqual(cardsFor([{ ...card, href: 'javascript:alert(1)' }]), []);
  assert.deepEqual(cardsFor([{ ...card, href: 'https://user:password@example.com' }]), []);
  assert.deepEqual(cardsFor([{ id: card.id }]), []);
});

test('US10 specific follow-up and failure/no-match replies preserve the submission route', () => {
  assert.equal(solutionReply({ decision: 'clarify', question: 'Which team does the work?' }).text, 'Which team does the work?');
  assert.equal(solutionReply({ decision: 'none', message: 'You can submit.' }).kind, 'none');
  assert.equal(solutionReply({ decision: 'unavailable', message: 'Continue to the form.' }).kind, 'none');
  assert.deepEqual(solutionReply({ decision: 'match', message: 'Check this service.', matches: [card] }).solutions, [card]);
  assert.match(greetingMessage().text, /submit an opportunity at any time/);
});

test('application help shows a form action only for submission instructions', () => {
  assert.deepEqual(solutionReply({ decision: 'help', helpTopic: 'submit', message: 'Open the form.' }), {
    kind: 'help', text: 'Open the form.', showFormAction: true
  });
  assert.equal(solutionReply({ decision: 'help', helpTopic: 'tracking', message: 'Use My Opportunities.' }).showFormAction, false);
  assert.match(greetingMessage().text, /submit or track/);
});

// The same helpers are used by the React chat, so failures do not silently
// become catalogue no-matches or poison a later context window.
test('all submission-help variants open the real form and unrelated help does not', () => {
  for (const helpTopic of ['submit','submit_for_me','submission_writing']) {
    assert.equal(solutionReply({decision:'help',helpTopic,message:'Reviewed guidance'}).showFormAction,true);
  }
  for (const helpTopic of ['identity','catalogue','service_status']) {
    assert.equal(solutionReply({decision:'help',helpTopic,message:'Reviewed guidance'}).showFormAction,false);
  }
});

test('request context is bounded, omits failures and avoids duplicating a retried turn', async () => {
  const {conversationForRequest}=await import('../src/data/solutionChat.js');
  const messages=[{role:'assistant',kind:'greeting',text:'Hi'},
    {role:'user',text:'Books'}, {role:'assistant',kind:'error',text:'Unavailable'},
    {role:'assistant',text:'x'.repeat(900)}, {role:'user',text:'Try again'}];
  const context=conversationForRequest(messages,'Try again');
  assert.deepEqual(context.map(item=>item.role),['user','assistant']);
  assert.equal(context[1].text.length,800);
  assert.equal(conversationForRequest(Array.from({length:20},()=>({role:'user',text:'Hi'})),'Other').length,8);
});

test('network, quota, provider and session failures have distinct messages and keep the error kind', async () => {
  const {solutionFailure}=await import('../src/data/solutionChat.js');
  for(const status of [400,401,403,429,502,503,undefined]) assert.equal(solutionFailure({status}).kind,'error');
  assert.match(solutionFailure({status:429}).text,/chat limit/);
  assert.match(solutionFailure({status:401}).text,/Sign in again/);
  assert.match(solutionFailure({status:503}).text,/open the opportunity form/);
  assert.match(solutionFailure({status:502}).text,/send the message again/);
  assert.match(solutionFailure({}).text,/backend/);
});

test('generated clarification retains its acknowledgement and backend-verified source',()=>{
  const reply=solutionReply({decision:'clarify',question:'Who approves it?',message:'Understood: approval matters. Who approves it?',
    responseSource:'gemini',ai:{attempted:true,status:'answered'},requestId:'request-one'});
  assert.equal(reply.text,'Understood: approval matters. Who approves it?');
  assert.equal(reply.sourceLabel,'Gemini');
  assert.equal(reply.requestId,'request-one');
});

test('source labels distinguish real validated AI replies, fallback and unknown transport',async()=>{
  const {replySource}=await import('../src/data/solutionChat.js');
  assert.deepEqual(replySource({responseSource:'gemini',ai:{attempted:false,status:'not_configured'}}),{});
  assert.equal(replySource({responseSource:'fallback',ai:{status:'not_configured'}}).sourceLabel,'Fallback · not configured');
  assert.equal(replySource({responseSource:'fallback',ai:{status:'quota'}}).sourceLabel,'Fallback · quota reached');
  assert.equal(replySource({responseSource:'fallback',ai:{status:'catalogue_changed'}}).sourceLabel,'Fallback · catalogue changed');
  assert.equal(solutionFailure({}).sourceLabel,'Connection error');
});

test('configuration and quota errors say what failed without pretending to answer as Gemini',()=>{
  const missing=solutionFailure({status:503,responseSource:'fallback',ai:{attempted:false,status:'not_configured'},requestId:'local-request'});
  assert.match(missing.text,/Gemini is not configured/);
  assert.equal(missing.sourceLabel,'Fallback · not configured');
  const quota=solutionFailure({status:503,responseSource:'fallback',ai:{attempted:true,status:'quota'}});
  assert.match(quota.text,/quota was reached/);
  assert.notEqual(quota.sourceLabel,'Gemini');
});
