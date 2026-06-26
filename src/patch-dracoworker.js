/**
 * One-off patch script: fixes dracoworker.js to use importScripts() instead of
 * dynamic import() when loading draco_wasm_wrapper.js.
 *
 * Root cause: draco_wasm_wrapper.js is a UMD bundle, not an ES module.
 * When loaded via dynamic import() in a classic Worker, the browser treats it
 * as an ES module and produces an empty namespace — c[0].default is undefined.
 *
 * Fix: use importScripts(), which executes the UMD script into the worker's
 * global scope, making DracoDecoderModule available as a global variable.
 *
 * Run once with: node src/patch-dracoworker.js
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const WORKER_FILE = path.join(__dirname, '..', 'public', 'assets', 'dracoworker.js');

const BROKEN_LOADER =
  'c=await Promise.all([await import(`${s}draco/draco_wasm_wrapper.js`),' +
  'fetch(`${s}draco/draco_decoder.wasm`,{credentials:"same-origin"}).then(t=>t.arrayBuffer())]);' +
  'c[0].default({wasmBinary:c[1]}).then(t=>{a=t,r()})';

const FIXED_LOADER =
  'dracoWasmBuffer=await fetch(`${s}draco/draco_decoder.wasm`,{credentials:"same-origin"}).then(t=>t.arrayBuffer());' +
  'importScripts(`${s}draco/draco_wasm_wrapper.js`);' +
  'DracoDecoderModule({wasmBinary:dracoWasmBuffer}).then(t=>{a=t,r()})';

const source = fs.readFileSync(WORKER_FILE, 'utf8');

if (!source.includes(BROKEN_LOADER)) {
  if (source.includes('importScripts')) {
    console.log('dracoworker.js already patched — nothing to do.');
  } else {
    console.error('ERROR: expected pattern not found in dracoworker.js. File may have changed.');
    process.exit(1);
  }
} else {
  const patched = source.replace(BROKEN_LOADER, FIXED_LOADER);
  fs.writeFileSync(WORKER_FILE, patched, 'utf8');
  console.log('dracoworker.js patched successfully.');
  console.log('  Removed : dynamic import() of UMD module');
  console.log('  Added   : importScripts() + DracoDecoderModule global');
}
