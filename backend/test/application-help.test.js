import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authenticatedRequest as request, login, rawRequest } from '../test-support/client.js';
import { solutionFixture, manager, engineer, staff } from '../test-support/solution-fixture.js';
import { applicationKnowledge } from '../src/solutions/help.js';
const fixture=solutionFixture();
const path='/api/v1/solutions/check';

test('ordinary questions reach the AI even without a catalogue and their generated answers are displayed verbatim',async()=>{
  const calls=[];
  const server=await fixture.open({checkSolutions:async(text,options)=>{
    calls.push({text,...options});
    return {decision:'help',helpTopic:'role_permissions',question:null,matches:[],message:`Generated response ${calls.length}: staff can submit and follow their own opportunities.`};
  }});
  for(const text of ['Are you a chatbot?','but does gemini work','what can staff do']) {
    const response=await request(server,path,{email:staff,body:{text}});
    assert.equal(response.status,200);
    assert.equal(response.body.message,`Generated response ${calls.length}: staff can submit and follow their own opportunities.`);
    assert.deepEqual(response.body.matches,[]);
    assert.equal(response.body.canSubmit,true);
  }
  assert.equal(calls.length,3);
  assert.ok(calls.every(call=>call.candidates.length===0&&call.role==='staff'));
});

test('knowledge uses the authenticated role while login, CSRF and caller-supplied role protection remain enforced',async()=>{
  const roles=[];
  const server=await fixture.open({checkSolutions:async(_text,{role,knowledge})=>{
    roles.push(role);
    assert.equal(knowledge.role_permissions,applicationKnowledge(role).role_permissions);
    return {decision:'help',helpTopic:'role_permissions',question:null,matches:[],message:`This answer is grounded in the ${role} permissions.`};
  }});
  const text='What can staff do?';
  assert.equal((await request(server,path,{body:{text}})).status,401);
  const session=await login(server,staff);
  assert.equal((await rawRequest(server,path,{cookie:session.cookie,body:{text}})).status,403);
  assert.equal((await request(server,path,{email:staff,body:{text,role:'manager'}})).status,400);
  for(const email of [staff,manager,engineer]) assert.equal((await request(server,path,{email,body:{text}})).status,200);
  assert.deepEqual(roles,['staff','manager','team']);
});

test('a short follow-up is generated with the preceding conversation instead of being mapped to a canned topic',async()=>{
  let seen;
  const server=await fixture.open({checkSolutions:async(text,options)=>{
    seen={text,...options};
    return {decision:'help',helpTopic:'submission_writing',question:null,matches:[],message:'For the process you described, explain who repeats the manual work and what should happen instead.'};
  }});
  const previousMessages=[{role:'user',text:'Help me submit an opportunity about repetitive room booking.'},{role:'assistant',text:'Tell me what staff do manually now.'}];
  const response=await request(server,path,{email:staff,body:{text:'What should I write there?',previousMessages}});
  assert.equal(response.status,200);
  assert.deepEqual(seen.previousMessages,previousMessages);
  assert.match(response.body.message,/process you described/);
  assert.notEqual(response.body.message,applicationKnowledge('staff').submission_writing);
});

test('failed website help is an explicit AI failure, never a fake successful template answer',async()=>{
  const server=await fixture.open({checkSolutions:async()=>{throw Object.assign(new Error('PRIVATE-KEY'),{status:503,reason:'not_configured'});}});
  const response=await request(server,path,{email:staff,body:{text:'Does Gemini work?'}});
  assert.equal(response.status,503);
  assert.equal(response.body.decision,'unavailable');
  assert.equal(response.body.canSubmit,true);
  assert.equal(JSON.stringify(response.body).includes('PRIVATE-KEY'),false);
});
