import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authenticatedRequest as request } from '../test-support/client.js';
import { solutionFixture, solutionInput, manager, staff } from '../test-support/solution-fixture.js';
const fixture=solutionFixture();
const path='/api/v1/solutions/check';
const ask=(server,text,previousMessages=[])=>request(server,path,{email:staff,body:{text,previousMessages}});
const create=(server,body)=>request(server,'/api/v1/solutions/catalogue',{email:manager,body:{...solutionInput,...body}});

test('a generated grounded answer is preserved rather than replaced by the knowledge paragraph',async()=>{
  const server=await fixture.open({checkSolutions:async()=>({decision:'help',helpTopic:'statuses',question:null,matches:[],message:'After you send it, a manager reviews your request; approval and delivery are separate stages.'})});
  const response=await ask(server,'What happens to an opportunity after I send it?');
  assert.equal(response.status,200);
  assert.equal(response.body.message,'After you send it, a manager reviews your request; approval and delivery are separate stages.');
});

test('a rejected recommendation retains its acknowledgement and follow-up',async()=>{
  let calls=0;
  const server=await fixture.open({checkSolutions:async(_text,{candidates,previousMessages})=>{
    calls++;
    if(calls===1) return {decision:'match',question:null,matches:[{id:candidates[0].id,reason:'Books a meeting room.'}],message:'This option covers room booking.'};
    assert.equal(previousMessages[0].text,'Book a meeting room');
    return {decision:'clarify',question:'Who needs to approve it?',matches:[],message:'Understood: booking alone is not enough. Who needs to approve it?'};
  }});
  await create(server,{});
  const first=await ask(server,'Book a meeting room');
  const second=await ask(server,"That doesn't cover approval",[{role:'user',text:'Book a meeting room'},{role:'assistant',text:first.body.message}]);
  assert.equal(second.status,200);
  assert.equal(second.body.message,'Understood: booking alone is not enough. Who needs to approve it?');
  assert.equal(calls,2);
});

test('a full topic change retrieves the new service even when old candidates fill the search limit',async()=>{
  let seen;
  const server=await fixture.open({checkSolutions:async(_text,{candidates})=>{
    seen=candidates;return {decision:'match',question:null,matches:[{id:seen[0].id,reason:'Searches books.'}],message:'This verified option supports book search.'};
  }});
  for(let i=0;i<9;i++) await create(server,{name:`Room ${i}`,description:'Book meeting rooms.',keywords:['meeting','room']});
  const library=await create(server,{name:'Library',description:'Search books and e-books.',keywords:['books','library']});
  const reply=await ask(server,'Actually I need books',[{role:'user',text:'Book meeting rooms'},{role:'assistant',text:'Here are room options.'}]);
  assert.deepEqual(seen.map(entry=>entry.id),[library.body.id]);
  assert.equal(reply.body.matches[0].id,library.body.id);
});

test('a differently worded problem is checked against the verified catalogue before a no-match',async()=>{
  let seen;
  const server=await fixture.open({checkSolutions:async(_text,{candidates})=>{
    seen=candidates;
    const it=candidates.find(entry=>entry.name==='IT Services');
    return {decision:'match',question:null,matches:[{id:it.id,reason:'IT support covers technical problems.'}],message:'IT Services covers help with technical problems.'};
  }});
  await create(server,{name:'LSBU Library',description:'Library books and study support.',keywords:['library','books']});
  const it=await create(server,{name:'IT Services',description:'LSBU IT support for passwords, wifi and software.',keywords:['password','wifi','software']});
  const reply=await ask(server,'a place to get help with technical problems',[
    {role:'user',text:'library books'},{role:'assistant',text:'The library covers books.'}
  ]);
  assert.equal(reply.status,200);
  assert.ok(seen.some(entry=>entry.id===it.body.id));
  assert.equal(reply.body.matches[0].id,it.body.id);
});

test('malformed/unsupported generated help fails without invoking a canned clarification',async()=>{
  const server=await fixture.open({checkSolutions:async()=>({decision:'help',helpTopic:'secret_admin',question:null,matches:[],message:'Invented admin screen.'})});
  const response=await ask(server,'What happens to an opportunity after I send it?');
  assert.equal(response.status,502);
  assert.equal(response.body.decision,'unavailable');
  assert.equal(response.body.message.includes('Invented'),false);
});
