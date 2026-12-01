import { pathToFileURL } from 'node:url';
import { requestSolutionCheck } from '../src/solutions/check.js';
import { aiFailureState } from '../src/solutions/diagnostics.js';

// One explicit diagnostic request, no database and no private user records.
export async function checkAlice({ check = requestSolutionCheck, log = console.log } = {}) {
  try {
    const reply = await check('What can staff do in AI Foundry?', { role: 'staff', candidates: [], previousMessages: [] });
    log('Gemini returned a validated answer.');
    log(reply.message);
    return 0;
  } catch (error) {
    const state = aiFailureState(error.reason, true);
    log(`Gemini check failed: ${state.status}. Provider request attempted: ${state.attempted}.`);
    log('Check your private backend configuration/quota. No key or raw provider error is printed.');
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await checkAlice();
