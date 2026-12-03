import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aiFailureState } from '../src/solutions/diagnostics.js';
import { checkAlice } from '../scripts/check-alice.js';
import { requestSolutionCheck } from '../src/solutions/check.js';

const reply={decision:'help',helpTopic:'role_permissions',question:null,matches:[],message:'Staff can submit and track their own opportunities and read their notifications.'};
const completion=()=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(reply)}]}}]}));

test('diagnostics distinguish preflight configuration from attempted provider failures',()=>{
  for(const reason of ['not_configured','private_only','unsupported_model']) assert.equal(aiFailureState(reason,true).attempted,false);
  for(const reason of ['quota','network','timeout','provider','invalid_json','invalid_response']) assert.equal(aiFailureState(reason,false).attempted,true);
  assert.deepEqual(aiFailureState('arbitrary secret provider body'),{attempted:false,status:'backend_error'});
});

test('standalone Alice check makes one validated request with no database or catalogue requirement',async()=>{
  const output=[];let calls=0;
  const exit=await checkAlice({log:text=>output.push(text),check:(text,options)=>{
    assert.equal(text,'What can staff do in AI Foundry?');
    assert.deepEqual(options.candidates,[]);
    return requestSolutionCheck(text,{...options,apiKey:'FAKE-PRIVATE-KEY',fetchImpl:async()=>{calls++;return completion();}});
  }});
  assert.equal(exit,0);assert.equal(calls,1);
  assert.ok(output.includes(reply.message));
  assert.equal(output.join(' ').includes('FAKE-PRIVATE-KEY'),false);
});

test('standalone missing-key and quota checks fail safely without printing secrets',async()=>{
  for(const mode of ['missing','quota']) {
    const output=[];let calls=0;
    const exit=await checkAlice({log:text=>output.push(text),check:(text,options)=>requestSolutionCheck(text,{...options,
      apiKey:mode==='missing'?'':'FAKE-PRIVATE-KEY',fetchImpl:async()=>{calls++;return new Response('FAKE-PRIVATE-KEY raw details',{status:429});}})});
    assert.equal(exit,1);assert.equal(calls,mode==='missing'?0:1);
    assert.match(output[0],mode==='missing'?/not_configured.*false/:/quota.*true/);
    assert.equal(output.join(' ').includes('FAKE-PRIVATE-KEY'),false);
    assert.equal(output.join(' ').includes('raw details'),false);
  }
});
