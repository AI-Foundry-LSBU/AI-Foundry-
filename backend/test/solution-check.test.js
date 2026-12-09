import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normaliseSolutionCheck, requestSolutionCheck } from '../src/solutions/check.js';
import { applicationKnowledge } from '../src/solutions/help.js';

const candidates = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Library search',
  description: 'Search books and e-books.', keywords: ['books'], href: 'https://example.com/library',
  verification_notes: 'MANAGER-ONLY VERIFICATION NOTE', verified_by: 'PRIVATE-ACCOUNT-ID' }];
const id=candidates[0].id;
const answer={decision:'match',question:null,matches:[{id,reason:'Searches books and e-books.'}],message:'This verified option covers the book search you described.'};
const completion=(value,extra={})=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]},...extra}]}));

test('generated prose is retained, while candidate IDs, duplicate cards and generated links remain constrained',()=>{
  assert.deepEqual(normaliseSolutionCheck({...answer,matches:[...answer.matches,...answer.matches]},candidates),answer);
  assert.equal(normaliseSolutionCheck({...answer,message:'PRIVATE hidden service',matches:[...answer.matches,{id:'hidden',reason:'Private feature'}]},candidates),undefined);
  assert.equal(normaliseSolutionCheck({...answer,matches:[{id:'hidden',reason:'Private feature'}]},candidates),undefined);
  assert.equal(normaliseSolutionCheck(answer),undefined);
  for(const message of ['', 'x'.repeat(801), 'Use https://evil.example', 'Use javascript:alert(1)', '<a href="x">Go</a>', 'x\0y']) {
    assert.equal(normaliseSolutionCheck({...answer,message},candidates),undefined);
  }
  assert.equal(normaliseSolutionCheck({...answer,matches:[null]},candidates),undefined);
  assert.equal(normaliseSolutionCheck({...answer,decision:'invented'},candidates),undefined);
});

test('Gemini writes a grounded answer using server role, knowledge and conversation without private metadata or credentials',async()=>{
  let seen;
  const previousMessages=[{role:'user',text:'I need resources.'},{role:'assistant',text:'What resources?'}];
  const result=await requestSolutionCheck('online books',{candidates,previousMessages,role:'staff',apiKey:'unit-test-private-key',fetchImpl:async(url,init)=>{
    seen={url,init,body:JSON.parse(init.body)}; return completion(answer);
  }});
  assert.deepEqual(result,answer);
  assert.equal(seen.url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(seen.init.headers['x-goog-api-key'],'unit-test-private-key');
  assert.equal(seen.url.includes('unit-test-private-key'),false);
  assert.equal(seen.body.generationConfig.maxOutputTokens,8192);
  assert.equal(seen.body.generationConfig.candidateCount,1);
  assert.equal(seen.body.generationConfig.responseMimeType,'application/json');
  assert.equal(seen.body.generationConfig.thinkingConfig.thinkingLevel,'MINIMAL');
  assert.ok(seen.body.systemInstruction.parts[0].text.includes('Before decision=none, compare the request with every supplied candidate.'));
  assert.equal(seen.body.tools,undefined);
  assert.ok(seen.init.signal instanceof AbortSignal);
  const prompt=JSON.stringify([seen.body.systemInstruction,seen.body.contents]);
  for(const secret of ['unit-test-private-key','MANAGER-ONLY VERIFICATION NOTE','PRIVATE-ACCOUNT-ID',candidates[0].href]) assert.equal(prompt.includes(secret),false);
  assert.ok(seen.body.systemInstruction.parts[0].text.includes(applicationKnowledge('staff').role_permissions));
  assert.ok(seen.body.systemInstruction.parts[0].text.includes('The message field is YOUR answer'));
  assert.deepEqual(JSON.parse(seen.body.contents[0].parts[0].text).previousMessages,previousMessages);
  assert.deepEqual(seen.body.generationConfig.responseJsonSchema.properties.matches.items.properties.id.enum,[id]);
});

test('even identity/role questions with an empty catalogue call Gemini and preserve its newly generated wording',async()=>{
  let calls=0;
  for(const text of ['Are you a chatbot?','but does gemini work','what can staff do']) {
    const expected={decision:'help',helpTopic:text.includes('staff')?'role_permissions':'identity',question:null,matches:[],message:`A newly generated, grounded response to: ${text}`};
    assert.deepEqual(await requestSolutionCheck(text,{candidates:[],apiKey:'test-key',fetchImpl:async()=>{calls++;return completion(expected);}}),expected);
  }
  assert.equal(calls,3);
});

test('a generated acknowledgement and follow-up survive together, and mixed or unsupported help output is rejected',()=>{
  const clarify={decision:'clarify',question:'Who needs access?',matches:[],message:'That changes the requirement. Who needs access?'};
  assert.deepEqual(normaliseSolutionCheck(clarify),clarify);
  assert.equal(normaliseSolutionCheck({...clarify,question:'Use https://evil.example'}),undefined);
  assert.equal(normaliseSolutionCheck({...clarify,matches:answer.matches},candidates),undefined);
  assert.equal(normaliseSolutionCheck({decision:'help',helpTopic:'secret',question:null,matches:[],message:'Invented policy'},[],['roles']),undefined);
});

test('provider failures retain safe categories and never forward raw content',async()=>{
  await assert.rejects(()=>requestSolutionCheck('Hello',{apiKey:''}),e=>e.status===503&&e.reason==='not_configured');
  const failures=[
    [async()=>new Response('API-SECRET body',{status:401}),'provider'],
    [async()=>{throw new Error('API-SECRET network');},'network'],
    [async()=>{throw new DOMException('API-SECRET timeout','TimeoutError');},'timeout'],
    [async()=>new Response('not JSON'),'incomplete_or_blocked'],
    [async()=>completion({decision:'invalid',matches:[],message:'Bad'}),'invalid_response'],
    [async()=>completion(answer,{finishReason:'SAFETY'}),'incomplete_or_blocked'],
    [async()=>completion(answer,{finishReason:'MAX_TOKENS'}),'incomplete_or_blocked'],
    [async()=>new Response(JSON.stringify({promptFeedback:{blockReason:'SAFETY'}})),'incomplete_or_blocked'],
    [async()=>completion(answer,{content:{parts:[{text:'not JSON'}]}}),'invalid_json']
  ];
  for(const [fetchImpl,reason] of failures) await assert.rejects(()=>requestSolutionCheck('books',{candidates,apiKey:'API-SECRET',fetchImpl}),
    e=>e.status===502&&e.reason===reason&&!e.message.includes('API-SECRET'));
});

test('a brief provider outage is tried once more, while a rejected key is not',async()=>{
  let calls=0;
  const help={decision:'help',helpTopic:'tracking',question:null,matches:[],message:'Open My Opportunities and select the request.'};
  const result=await requestSolutionCheck('How do I track my request?',{apiKey:'test-key',fetchImpl:async()=>{
    calls++;
    return calls===1?new Response('busy',{status:503}):completion(help);
  }});
  assert.equal(calls,2);
  assert.equal(result.message,help.message);
  calls=0;
  await assert.rejects(()=>requestSolutionCheck('Hi',{apiKey:'test-key',fetchImpl:async()=>{calls++;return new Response('no',{status:401});}}),e=>e.reason==='provider');
  assert.equal(calls,1);
});

test('quota makes one call without retries, model switching or OpenAI fallback',async()=>{
  const urls=[];
  await assert.rejects(()=>requestSolutionCheck('books',{candidates,apiKey:'PRIVATE-KEY',fetchImpl:async url=>{
    urls.push(url);return new Response('PRIVATE-KEY quota details',{status:429});
  }}),e=>e.status===503&&e.reason==='quota'&&!e.message.includes('PRIVATE-KEY'));
  assert.equal(urls.length,1);
  assert.match(urls[0],/models\/gemini-3.5-flash-lite:generateContent$/);
});

test('unsupported models are rejected before a network request, and production uses the supplied Gemini key',async()=>{
  let calls=0;
  const fetchImpl=async()=>{calls++;return completion(answer);};
  for(const model of ['gemini-unknown','gpt-4o-mini','https://evil.example/model']) {
    await assert.rejects(()=>requestSolutionCheck('Hi',{apiKey:'test-key',model,fetchImpl}),e=>e.reason==='unsupported_model');
  }
  assert.equal(calls,0);
  const old=process.env.NODE_ENV;
  try {
    process.env.NODE_ENV='production';
    assert.equal((await requestSolutionCheck('Hi',{candidates,apiKey:'test-key',fetchImpl})).decision,'match');
  } finally {if(old===undefined) delete process.env.NODE_ENV;else process.env.NODE_ENV=old;}
  assert.equal(calls,1);
});

test('an OpenAI key is not used when Gemini is unconfigured',async()=>{
  const old=process.env.GEMINI_API_KEY, oldOpen=process.env.OPENAI_API_KEY;
  let calls=0;
  try {
    delete process.env.GEMINI_API_KEY;process.env.OPENAI_API_KEY='FAKE-OPENAI-KEY';
    await assert.rejects(()=>requestSolutionCheck('Hi',{fetchImpl:async()=>{calls++;return completion(answer);}}),e=>e.reason==='not_configured');
  } finally {
    if(old===undefined) delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=old;
    if(oldOpen===undefined) delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldOpen;
  }
  assert.equal(calls,0);
});

test('provider thought parts never become the user reply',async()=>{
  assert.deepEqual(await requestSolutionCheck('books',{candidates,apiKey:'test-key',model:'gemini-3.1-flash-lite',fetchImpl:async()=>completion(answer,{content:{parts:[{thought:true,text:'Internal provider reasoning'},{text:JSON.stringify(answer)}]}})}),answer);
});
