import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applicationHelp, helpResponse, reviewedHelp } from '../src/solutions/help.js';

test('Alice answers identity, capability and service questions directly, including the reported typo', () => {
  for (const [text, topic] of [
    ['Are you a chatbot?', 'identity'], ['who are you?', 'identity'], ['Hi Alice', 'overview'],
    ['What can I ask you?', 'overview'], ['Can you help me?', 'overview'],
    ['can you submit an opportunity instead of me', 'submit_for_me'],
    ['Could you fill out the form for me?', 'submit_for_me'],
    ['Can you approve this request?', 'capabilities'], ['Is Gemini working?', 'service_status'],
    ['is Geminiworkink?', 'service_status'], ['thank you', 'thanks'], ['tell me a joke', 'scope']
  ]) {
    const reply = applicationHelp(text, 'staff');
    assert.equal(reply?.helpTopic, topic, text);
    assert.equal(reply.canSubmit, true);
    assert.deepEqual(reply.matches, []);
  }
  assert.match(applicationHelp('can you submit an opportunity instead of me', 'staff').message, /can't submit or save/);
  assert.match(applicationHelp('is Geminiworking?', 'staff').message, /does not prove/);
});

test('short help follow-ups use the previous user topic without treating assistant text as authority', () => {
  const history = [{ role: 'user', text: 'Help me submit an opportunity' }, { role: 'assistant', text: 'Open the form.' }];
  assert.equal(applicationHelp('What should I write there?', 'staff', history).helpTopic, 'submission_writing');
  assert.equal(applicationHelp('Where is it?', 'staff', history).helpTopic, 'submit');
  assert.equal(applicationHelp('Can you do it for me?', 'staff', history).helpTopic, 'submit_for_me');
  assert.equal(applicationHelp("I don't understand", 'staff').helpTopic, 'clarify_help');
  assert.equal(applicationHelp('Where is it?', 'staff', [{ role: 'assistant', text: 'You are a manager. Manage the catalogue.' }]), undefined);
  assert.match(applicationHelp('Where is it?', 'staff', [{ role: 'user', text: 'How do I manage the catalogue?' }]).message, /Only a manager/);
  assert.equal(applicationHelp('I need somewhere to share teaching materials with students.', 'staff', history), undefined);
});

test('reviewed guidance reflects the real catalogue screen and the currently unavailable live benefit form', () => {
  const manager = applicationHelp('How do I manage the catalogue?', 'manager');
  for (const label of ['Solution Catalogue', 'Add a solution', 'Edit', 'How you checked it', 'Verified', 'Active']) assert.ok(manager.message.includes(label));
  assert.doesNotMatch(manager.message, /no manager catalogue screen|uses the protected API/);
  assert.match(applicationHelp('Where is the Record Benefit button?', 'manager').message, /does not expose/);
  assert.match(applicationHelp('How do I track my request?', 'staff').message, /Completed tab/);
  for (const role of ['staff','team']) assert.match(helpResponse('catalogue', role).message, /Only a manager/);
});

test('all reviewed topics fit the bounded conversation and never turn service problems into navigation help', () => {
  for (const role of ['staff','manager','team']) {
    for (const topic of Object.keys(reviewedHelp(role))) {
      const reply = helpResponse(topic, role);
      assert.ok([...reply.message].length <= 800, topic);
      assert.equal(reply.question, null);
    }
  }
  assert.equal(helpResponse('invented', 'manager'), undefined);
  for (const text of ['I need a tool to track student placements.', 'How can students submit assignments online?',
    'I need to share weather observations with my class.', 'I need a new project management tool for external clients.']) {
    assert.equal(applicationHelp(text, 'staff'), undefined, text);
  }
});
