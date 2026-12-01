import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogueQuery } from '../src/solutions/context.js';

test('retrieval follows a full new problem rather than inherited keywords',()=>{
  const previous=[{role:'user',text:'Book meeting rooms'},{role:'assistant',text:'Which kind?'},{role:'user',text:'For students'}];
  assert.equal(catalogueQuery('Actually I need books',previous),'Actually I need books');
  assert.equal(catalogueQuery('I need a door scanner',previous),'I need a door scanner');
  assert.equal(catalogueQuery('I need an automatic ID card scanner to record attendance at a door.',previous),'I need an automatic ID card scanner to record attendance at a door.');
});

test('retrieval keeps recent user refinements but never indexes assistant-invented search terms',()=>{
  const previous=[{role:'user',text:'Book meeting rooms'},{role:'assistant',text:'SECRET assistant text'},{role:'user',text:'For students'}];
  assert.equal(catalogueQuery('With approval',previous),'With approval For students Book meeting rooms');
  assert.equal(catalogueQuery('I need it for staff',previous),'I need it for staff For students Book meeting rooms');
});
