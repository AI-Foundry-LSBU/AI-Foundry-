import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardsFor, greetingMessage, solutionReply } from '../src/data/solutionChat.js';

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
  assert.match(solutionFailure({status:503}).text,/Basic AI Foundry help still works/);
  assert.match(solutionFailure({status:502}).text,/send the message again/);
  assert.match(solutionFailure({}).text,/backend/);
});
