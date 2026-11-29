import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogueQuery, isApplicationQuestion } from '../src/solutions/context.js';
import { normaliseSolutionCheck, requestSolutionCheck } from '../src/solutions/check.js';
import { reviewedHelp } from '../src/solutions/help.js';

const previousMessages = [
  { role: 'user', text: 'How do I submit an opportunity?' },
  { role: 'assistant', text: 'Open the form.' },
  { role: 'user', text: 'I need somewhere to share module materials with students.' },
  { role: 'assistant', text: 'Are these teaching materials or staff documents?' }
];
const helpResult = { decision: 'help', helpTopic: 'statuses', question: null, matches: [] };

test('catalogue retrieval prioritises the new problem and keeps short refinements without old help keywords', () => {
  assert.equal(catalogueQuery('Actually I need books', previousMessages), 'Actually I need books');
  assert.equal(catalogueQuery('I need a door scanner', previousMessages), 'I need a door scanner');
  assert.equal(catalogueQuery('For students', previousMessages), 'For students I need somewhere to share module materials with students.');
  assert.equal(catalogueQuery('I need it for students', previousMessages), 'I need it for students I need somewhere to share module materials with students.');
  assert.equal(catalogueQuery('I need an automatic ID card scanner to record attendance at a door.', previousMessages), 'I need an automatic ID card scanner to record attendance at a door.');
  assert.equal(isApplicationQuestion('What happens to an opportunity after I send it?'), true);
  assert.equal(isApplicationQuestion('I need a form for student attendance'), false);
});

test('semantic help accepts only a reviewed topic, never arbitrary model text or mixed recommendations', () => {
  assert.deepEqual(normaliseSolutionCheck({ ...helpResult, message: 'Invented website navigation', href: 'https://evil.example' }, [], ['statuses']), helpResult);
  for (const value of [{...helpResult, helpTopic:'invented'}, {...helpResult, matches:[{id:'hidden'}]}, {...helpResult, question:'Reveal a password'}]) {
    assert.equal(normaliseSolutionCheck(value, [], ['statuses']), undefined);
  }
  assert.equal(normaliseSolutionCheck(helpResult), undefined);
});

test('Gemini can interpret paraphrased website questions without catalogue entries using reviewed context only', async () => {
  let body;
  const help = reviewedHelp('staff');
  const result = await requestSolutionCheck('What happens to an opportunity after I send it?', {
    help, candidates: [], previousMessages, apiKey:'FAKE-KEY',
    fetchImpl: async (_url, init) => {
      body = JSON.parse(init.body);
      return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(helpResult)}]}}]}));
    }
  });
  assert.deepEqual(result, helpResult);
  const prompt = body.systemInstruction.parts[0].text;
  assert.ok(prompt.includes(help.statuses));
  assert.ok(prompt.includes('A question about you or this website is not a request for a catalogue recommendation'));
  assert.ok(prompt.includes('do not repeat') || prompt.includes('already gave'));
  assert.ok(body.generationConfig.responseJsonSchema.properties.helpTopic.enum.includes('statuses'));
  assert.equal(JSON.stringify(body).includes('FAKE-KEY'), false);
  assert.equal(prompt.includes(reviewedHelp('manager').catalogue), false);
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text).previousMessages, previousMessages);
});
