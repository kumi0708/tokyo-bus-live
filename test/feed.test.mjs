import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFeed,ageClass} from '../feed.mjs';
const varint=n=>{const a=[];while(n>=128){a.push(n%128+128);n=Math.floor(n/128);}return [...a,n];};
const bytes=(n,b)=>[...varint(n*8+2),...varint(b.length),...b];
const s=(n,v)=>bytes(n,new TextEncoder().encode(v));
const ints=(n,v)=>[...varint(n*8),...varint(v)];
const f=(n,v)=>{const out=new Uint8Array(4);new DataView(out.buffer).setFloat32(0,v,true);return [n*8+5,...out];};
function entity({id='TEST01',lat=35.69,lng=139.76,t=1797054284,del=false}={}){
 return bytes(2,[...s(1,id),...ints(2,Number(del)),...bytes(4,[...bytes(1,[...s(1,'trip-A'),...s(5,'route-A')]),...bytes(2,[...f(1,lat),...f(2,lng)]),...ints(3,14),...ints(5,t),...s(7,'stop-A'),...bytes(8,s(1,id))])]);
}
const header=({inc=0,t=1797054289}={})=>bytes(1,[...s(1,'2.0'),...ints(2,inc),...ints(3,t)]);
test('extracts timestamps, positions and joins without using timetable estimates',()=>{
 const feed=parseFeed(Uint8Array.from([...header(),...entity()]));
 assert.equal(feed.timestamp,1797054289);
 assert.equal(feed.vehicles.length,1);
 const [v]=feed.vehicles;
 assert.deepEqual([v.id,v.trip,v.route,v.stop,v.sequence,v.timestamp],['TEST01','trip-A','route-A','stop-A',14,1797054284]);
 assert.ok(Math.abs(v.lat-35.69)<.001 && Math.abs(v.lng-139.76)<.001);
});
test('skips deleted and invalid positions, keeps newest duplicate',()=>{
 const feed=parseFeed(Uint8Array.from([...header(),...entity({lat:35.9,t:1797054282}),...entity(),...entity({id:'DELETED',del:true}),...entity({id:'BAD',lat:102})]));
 assert.equal(feed.vehicles.length,1);
 assert.equal(feed.vehicles[0].timestamp,1797054284);
});
test('supports empty feeds and rejects incorrect or truncated data',()=>{
 assert.deepEqual(parseFeed(Uint8Array.from(header())).vehicles,[]);
 assert.throws(()=>parseFeed(Uint8Array.from(header({inc:1}))),/Unsupported/);
 assert.throws(()=>parseFeed(Uint8Array.from([10,20,1])),/Truncated/);
});
test('distinguishes recent, old, expired and unknown vehicle times',()=>{
 assert.equal(ageClass(1000,1060),'fresh');assert.equal(ageClass(1000,1181),'stale');assert.equal(ageClass(1000,1601),'hidden');
 assert.equal(ageClass(undefined,1060),'unknown');assert.equal(ageClass(3000,1060),'unknown');
});
