import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestSolutionCheck } from '../src/solutions/check.js';
import { authenticatedRequest as request } from '../test-support/client.js';
import { solutionFixture,solutionInput,staff,manager } from '../test-support/solution-fixture.js';
const fixture=solutionFixture();
const path='/api/v1/solutions/check';
const ask=(server,text='what can staff do')=>request(server,path,{email:staff,body:{text}});
const reply={decision:'help',helpTopic:'role_permissions',question:null,matches:[],message:'Staff can submit opportunities and track their own requests.'};
const completion=value=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]}));

test('source and unique request IDs come from the server, not model fields, and logs contain no conversation or secrets',async()=>{
  const logs=[];
  const server=await fixture.open({aliceDiagnostics:true,aliceLogger:value=>logs.push(JSON.parse(value)),checkSolutions:async()=>({...reply,responseSource:'fallback',requestId:'spoofed',ai:{attempted:false,status:'not_configured'}})});
  const first=await ask(server,'PRIVATE USER QUESTION');const second=await ask(server);
  for(const response of [first,second]) {
    assert.equal(response.status,200);assert.equal(response.body.responseSource,'gemini');
    assert.equal(response.body.ai.attempted,true);assert.equal(response.body.ai.status,'answered');
    assert.ok(response.body.ai.elapsedMs>=0);
    assert.match(response.body.requestId,/^[0-9a-f-]{36}$/);
  }
  assert.notEqual(first.body.requestId,second.body.requestId);
  assert.equal(logs.length,2);
  assert.equal(logs[0].requestId,first.body.requestId);
  const serialized=JSON.stringify(logs);
  for(const hidden of ['PRIVATE USER QUESTION',reply.message,staff,'spoofed','apiKey','password']) assert.equal(serialized.includes(hidden),false);
});

test('missing-key metadata explicitly reports no provider request and remains a failure',async()=>{
  let calls=0;
  const server=await fixture.open({checkSolutions:(text,options)=>requestSolutionCheck(text,{...options,apiKey:'',fetchImpl:async()=>{calls++;return completion(reply);}})});
  const response=await ask(server,'does gemini work');
  assert.equal(response.status,503);assert.equal(calls,0);
  assert.equal(response.body.responseSource,'fallback');
  assert.equal(response.body.ai.attempted,false);assert.equal(response.body.ai.status,'not_configured');
  assert.equal(response.body.decision,'unavailable');
});

test('quota, timeout and provider-network failures report attempted calls with safe categories',async()=>{
  for(const mode of ['quota','timeout','network']) {
    let calls=0;
    const server=await fixture.open({checkSolutions:(text,options)=>requestSolutionCheck(text,{...options,apiKey:'FAKE-PRIVATE-KEY',fetchImpl:async()=>{
      calls++;
      if(mode==='quota') return new Response('FAKE-PRIVATE-KEY raw quota details',{status:429});
      if(mode==='timeout') throw new DOMException('FAKE-PRIVATE-KEY','TimeoutError');
      throw new Error('FAKE-PRIVATE-KEY raw network details');
    }})});
    const response=await ask(server);
    assert.equal(response.status,mode==='quota'?503:502);assert.equal(calls,1);
    assert.equal(response.body.responseSource,'fallback');assert.equal(response.body.ai.attempted,true);
    assert.equal(response.body.ai.status,mode);assert.equal(response.body.canSubmit,true);
    assert.equal(JSON.stringify(response.body).includes('FAKE-PRIVATE-KEY'),false);
    assert.equal(JSON.stringify(response.body).includes('raw'),false);
  }
});

test('a HTTP-200 provider answer that fails validation is labelled fallback, never Gemini',async()=>{
  const server=await fixture.open({checkSolutions:(text,options)=>requestSolutionCheck(text,{...options,apiKey:'test-key',fetchImpl:async()=>completion({...reply,message:'Use https://invented.example'})})});
  const response=await ask(server);
  assert.equal(response.status,502);
  assert.equal(response.body.responseSource,'fallback');assert.equal(response.body.ai.status,'invalid_response');
  assert.equal(response.body.ai.attempted,true);assert.equal(JSON.stringify(response.body).includes('invented.example'),false);
});

test('withheld prose after a catalogue edit reports fallback even though a generation completed',async()=>{
  let saved;
  const server=await fixture.open({checkSolutions:async()=>{
    await fixture.pool.query('UPDATE solution_catalogue SET active=false,updated_at=clock_timestamp() WHERE id=$1',[saved]);
    return reply;
  }});
  saved=(await request(server,'/api/v1/solutions/catalogue',{email:manager,body:solutionInput})).body.id;
  const response=await ask(server);
  assert.equal(response.status,200);assert.equal(response.body.responseSource,'fallback');
  assert.equal(response.body.ai.status,'catalogue_changed');assert.equal(response.body.ai.attempted,true);
  assert.notEqual(response.body.message,reply.message);
});

test('local rate limits and invalid request bodies are not claimed as provider attempts',async()=>{
  let calls=0;
  const server=await fixture.open({solutionCheckLimit:3,checkSolutions:async()=>{calls++;return reply;}});
  const invalid=await request(server,path,{email:staff,body:{text:'Hi',responseSource:'gemini'}});
  assert.equal(invalid.status,400);assert.equal(invalid.body.ai.attempted,false);assert.equal(invalid.body.ai.status,'request_rejected');
  await ask(server);await ask(server);
  const limited=await ask(server);
  assert.equal(limited.status,429);assert.equal(limited.body.responseSource,'fallback');
  assert.equal(limited.body.ai.attempted,false);assert.equal(limited.body.ai.status,'rate_limited');
  assert.equal(calls,2);
});

test('diagnostics are optional and a failed logger cannot stop a valid reply',async()=>{
  const server=await fixture.open({aliceDiagnostics:true,aliceLogger:()=>{throw new Error('Logger unavailable');},checkSolutions:async()=>reply});
  assert.equal((await ask(server)).status,200);
});

test('database failures are not mislabelled as Gemini failures before or after generation',async()=>{
  const server=await fixture.open({checkSolutions:async()=>reply});
  const original=fixture.pool.query;
  try {
    for(const phase of ['before','after']) {
      fixture.pool.query=function(...args){
        const sql=typeof args[0]==='string'?args[0]:args[0]?.text??'';
        if((phase==='before'&&sql.includes('FROM solution_catalogue'))||(phase==='after'&&sql.includes('id = ANY'))) {
          throw new Error('PRIVATE DATABASE DETAILS');
        }
        return original.apply(this,args);
      };
      const response=await ask(server);
      assert.equal(response.status,502);
      assert.equal(response.body.ai.status,'backend_error');
      assert.equal(response.body.ai.attempted,phase==='after');
      assert.equal(JSON.stringify(response.body).includes('PRIVATE DATABASE DETAILS'),false);
    }
  } finally {fixture.pool.query=original;}
});
