import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authenticatedRequest as request } from '../test-support/client.js';
import { solutionFixture, solutionInput, manager, staff } from '../test-support/solution-fixture.js';
import { reviewedHelp } from '../src/solutions/help.js';

const fixture = solutionFixture();
const path='/api/v1/solutions/check';
const ask=(server,text,previousMessages=[])=>request(server,path,{email:staff,body:{text,previousMessages}});
const create=(server,body)=>request(server,'/api/v1/solutions/catalogue',{email:manager,body:{...solutionInput,...body}});

test('paraphrased website help works without verified entries and ignores model-written navigation', async () => {
  let seen;
  const server=await fixture.open({checkSolutions:async (_text,options)=>{
    seen=options;
    return {decision:'help',helpTopic:'statuses',question:null,matches:[],message:'Go to the imaginary Admin panel and delete records.'};
  }});
  const response=await ask(server,'What happens to an opportunity after I send it?');
  assert.equal(response.status,200);
  assert.equal(response.body.message,reviewedHelp('staff').statuses);
  assert.equal(response.body.helpTopic,'statuses');
  assert.equal(seen.candidates.length,0);
  assert.equal(seen.help.catalogue,reviewedHelp('staff').catalogue);
  assert.equal(JSON.stringify(response.body).includes('imaginary'),false);
});

test('a rejected recommendation reaches the checker with its correction instead of ending the chat', async () => {
  const received=[];
  const server=await fixture.open({checkSolutions:async(text,options)=>{
    received.push({text,previousMessages:options.previousMessages});
    return received.length===1
      ? {decision:'match',question:null,matches:[{id:options.candidates[0].id,reason:'Books a meeting room.'}]}
      : {decision:'clarify',question:'What does the booking service need to do differently?',matches:[]};
  }});
  await create(server,{});
  const first=await ask(server,'Book a meeting room');
  const context=[{role:'user',text:'Book a meeting room'},{role:'assistant',text:first.body.message}];
  const second=await ask(server,"That doesn't cover approvals. I still need approval before booking.",context);
  assert.equal(received.length,2);
  assert.deepEqual(received[1].previousMessages,context);
  assert.equal(second.body.question,'What does the booking service need to do differently?');
  assert.equal(second.body.canSubmit,true);
});

test('changing the problem retrieves the new service even when old matching entries fill the candidate limit', async () => {
  let seen;
  const server=await fixture.open({checkSolutions:async(_text,options)=>{
    seen=options.candidates;
    return {decision:'match',question:null,matches:[{id:seen[0].id,reason:'Searches books and e-books.'}]};
  }});
  for(let i=0;i<9;i++) await create(server,{name:`Room service ${i}`,description:'Book meeting rooms.',keywords:['room','meeting']});
  const library=await create(server,{name:'Library',description:'Search books and e-books.',keywords:['books','library']});
  const reply=await ask(server,'Actually I need books',[{role:'user',text:'Book meeting rooms'},{role:'assistant',text:'Here are room services.'}]);
  assert.deepEqual(seen.map(entry=>entry.id),[library.body.id]);
  assert.equal(reply.body.matches[0].id,library.body.id);
});

test('unknown help topics fail safely and unavailable semantic help falls back without leaking provider errors', async () => {
  let mode='invalid';
  const server=await fixture.open({checkSolutions:async()=>{
    if(mode==='invalid') return {decision:'help',helpTopic:'secret_admin',question:null,matches:[]};
    throw Object.assign(new Error('SECRET PROVIDER KEY'),{status:503});
  }});
  const invalid=await ask(server,'What happens to an opportunity after I send it?');
  assert.equal(invalid.status,502);
  assert.equal(invalid.body.canSubmit,true);
  mode='offline';
  const offline=await ask(server,'What happens to an opportunity after I send it?');
  assert.equal(offline.status,200);
  assert.equal(offline.body.helpTopic,'clarify_help');
  assert.equal(JSON.stringify(offline.body).includes('SECRET'),false);
});
