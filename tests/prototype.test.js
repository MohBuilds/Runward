import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountPrototype } from '../src/features/prototype/mount.js';

test('client renderer remounts cleanly, handles navigation and escapes input', () => {
 const dom = new JSDOM('<div id="root"><div id="phone"><div id="app"></div><div id="toast"></div><nav id="nav"></nav></div></div>', {url:'http://localhost:5055/#home'});
 const previous = {};
 for (const [key,value] of Object.entries({window:dom.window,document:dom.window.document,location:dom.window.location})) {
   previous[key]=Object.getOwnPropertyDescriptor(globalThis,key);
   Object.defineProperty(globalThis,key,{configurable:true,value});
 }
 const root=dom.window.document.querySelector('#root');
 let dispose;
 try {
   dispose=mountPrototype(root);
   assert.match(root.textContent,/Your saved demo runs/);
   dispose();
   dispose=mountPrototype(root);
   dom.window.location.hash='boards';
   dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
   root.querySelector('[data-act="seg"][data-i="2"]').click();
   assert.ok(root.querySelector('#fi'));
   root.querySelector('#fi').value='<img src=x onerror=alert(1)>';
   root.querySelector('[data-act="add"]').click();
   assert.equal(root.querySelector('img'),null);
   assert.match(root.textContent,/<img src=x onerror=alert\(1\)>/);
   dispose();
   root.querySelector('#app').textContent='Unmounted';
   dom.window.location.hash='home';
   dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
   assert.equal(root.querySelector('#app').textContent,'Unmounted');
 } finally {
   dispose?.(); dom.window.close();
   for (const [key,descriptor] of Object.entries(previous)) {
     if (descriptor) Object.defineProperty(globalThis,key,descriptor); else delete globalThis[key];
   }
 }
});
