/**
 * Patch: glyphworker.js missing id in error response.
 *
 * When a font/icon buffer is empty (because the file returned 404), the worker
 * sends back { error: "Buffer is empty." } without including the message id.
 * The workerTask dispatcher in App3D.js requires every response to have an id
 * and throws "workerTask: message must have an id" otherwise.
 *
 * Fix: include the id in the error response so the main thread can resolve the
 * pending promise cleanly instead of crashing.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const WORKER_FILE = path.join(__dirname, '..', 'public', 'assets', 'glyphworker.js');

const BROKEN = 'if(await fi(e),i.length===0)return postMessage({error:"Buffer is empty."})';
const FIXED  = 'if(await fi(e),i.length===0)return postMessage({id:t,error:"Buffer is empty."})';

const source = fs.readFileSync(WORKER_FILE, 'utf8');

if (!source.includes(BROKEN)) {
  if (source.includes(FIXED)) {
    console.log('glyphworker.js already patched — nothing to do.');
  } else {
    console.error('ERROR: expected pattern not found — file may have changed.');
    process.exit(1);
  }
} else {
  fs.writeFileSync(WORKER_FILE, source.replace(BROKEN, FIXED), 'utf8');
  console.log('glyphworker.js patched: empty-buffer error now includes message id.');
}
