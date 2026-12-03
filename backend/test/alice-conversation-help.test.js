import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applicationKnowledge } from '../src/solutions/help.js';

test('the knowledge describes staff permissions separately from Alice capabilities',()=>{
  const knowledge=applicationKnowledge('staff');
  assert.match(knowledge.role_permissions,/Staff/);
  assert.match(knowledge.role_permissions,/only their own/);
  assert.match(knowledge.role_permissions,/cannot assess/);
  assert.match(knowledge.capabilities,/no tools to submit/);
  assert.match(knowledge.roles,/Digital Project Managers/);
});

test('knowledge follows the real catalogue screen and does not invent a live benefit form',()=>{
  const manager=applicationKnowledge('manager');
  for(const label of ['Solution Catalogue','Add a solution','Edit','How you checked it','Verified','Active']) assert.ok(manager.catalogue.includes(label));
  assert.match(manager.benefits,/bypasses its older Record Benefit form/);
  assert.match(applicationKnowledge('staff').tracking,/Completed in the sidebar/);
  assert.match(applicationKnowledge('team').role_permissions,/assigned delivery projects/);
  for(const role of ['staff','team']) assert.match(applicationKnowledge(role).catalogue,/Only managers/);
});

test('application context contains no private user records or credentials and service status describes this request only',()=>{
  for(const role of ['staff','manager','team']) {
    const knowledge=applicationKnowledge(role);
    assert.ok(Object.values(knowledge).every(value=>typeof value==='string'&&value.length<1000));
    assert.match(knowledge.service_status,/specific round trip/);
    assert.match(knowledge.service_status,/cannot monitor future/);
    assert.doesNotMatch(JSON.stringify(knowledge),/password_hash|SESSION_SECRET|Bearer /);
  }
});
