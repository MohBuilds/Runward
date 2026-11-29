import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreZone } from '../src/domain/territory.js';
import { readRuns, saveRun } from '../src/features/runs/storage.js';
test('only accepted positive finite contributions count, aggregated per club', () => {
 assert.deepEqual(scoreZone([{clubId:'a',distanceMeters:100,verified:true},{clubId:'a',distanceMeters:150,verified:true},{clubId:'b',distanceMeters:200,verified:true},{clubId:'b',distanceMeters:900,verified:false},{clubId:'b',distanceMeters:Infinity,verified:true},{clubId:'a',distanceMeters:-10,verified:true}]), {owner:'a',ranking:[['a',250],['b',200]]});
});
test('ties are contested and empty zones are unclaimed', () => {
 assert.equal(scoreZone([]).owner,null);
 assert.equal(scoreZone([{clubId:'a',distanceMeters:100,verified:true},{clubId:'b',distanceMeters:100,verified:true}]).owner,null);
});
test('demo runs survive a storage round trip and malformed data recovers', () => {
 let value='broken'; const storage={getItem:()=>value,setItem:(_,v)=>{value=v;}};
 assert.deepEqual(readRuns(storage),[]);
 const run={id:'r1',distanceKm:1.2,durationSeconds:400};
 assert.equal(saveRun(run,storage),true); assert.deepEqual(readRuns(storage),[run]);
 value='{}'; assert.deepEqual(readRuns(storage),[]);
 assert.equal(saveRun(run,{getItem(){throw Error();},setItem(){throw Error();}}),false);
});
