// Minimal read-only GTFS-Realtime wire decoder for the fields this app uses.
// GTFS schema: https://gtfs.org/documentation/realtime/proto/
const decoder = new TextDecoder('utf-8');
function fields(bytes, fn) {
  let i=0;
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const end=bytes.byteLength;
  function number(){
    let n=0,p=1;
    for(let k=0;k<10;k++){
      if(i>=end)throw Error('Truncated varint');
      const b=bytes[i++];n+=(b&127)*p;
      if(!(b&128))return n;
      p*=128;
    }
    throw Error('Invalid varint');
  }
  function take(n){if(!Number.isSafeInteger(n)||n<0||i+n>end)throw Error('Truncated field');const pos=i;i+=n;return pos;}
  while(i<end){
    const tag=number(), id=Math.floor(tag/8), wire=tag%8;
    if(!id||!Number.isSafeInteger(tag))throw Error('Invalid tag');
    if(wire===0)fn(id,wire,number());
    else if(wire===1)take(8);
    else if(wire===2){const n=number(),start=take(n);fn(id,wire,bytes.subarray(start,start+n));}
    else if(wire===5)fn(id,wire,dv.getFloat32(take(4),true));
    else throw Error('Unsupported wire type');
  }
}
const text=xs=>decoder.decode(xs);
function parseEntity(bytes){
  const p={};let deleted=false;
  fields(bytes,(k,w,v)=>{
    if(k===1&&w===2)p.entity=text(v);
    if(k===2&&w===0)deleted=Boolean(v);
    if(k!==4||w!==2)return;
    fields(v,(id,wt,val)=>{
      if(id===1&&wt===2)fields(val,(n,t,x)=>{if(t===2){if(n===1)p.trip=text(x);if(n===5)p.route=text(x);}});
      if(id===2&&wt===2)fields(val,(n,t,x)=>{if(t===5){if(n===1)p.lat=x;if(n===2)p.lng=x;if(n===3)p.bearing=x;if(n===5)p.speed=x*3.6;}});
      if(id===3&&wt===0)p.sequence=val;
      if(id===5&&wt===0)p.timestamp=val;
      if(id===7&&wt===2)p.stop=text(val);
      if(id===8&&wt===2)fields(val,(n,t,x)=>{if(t===2){if(n===1)p.vehicle=text(x);if(n===2)p.label=text(x);}});
    });
  });
  p.id=p.vehicle||p.entity;
  if(!deleted&&p.id&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180&&(p.lat||p.lng))return p;
  return null;
}
export function parseFeed(input){
  const positions=new Map();let timestamp,version,incrementality;
  fields(input instanceof Uint8Array?input:new Uint8Array(input),(n,w,x)=>{
    if(n===1&&w===2)fields(x,(p,t,y)=>{if(p===1&&t===2)version=text(y);if(p===2&&t===0)incrementality=y;if(p===3&&t===0)timestamp=y;});
    if(n===2&&w===2){const v=parseEntity(x);if(v&&(!positions.has(v.id)||(v.timestamp??0)>=(positions.get(v.id).timestamp??0)))positions.set(v.id,v);}
  });
  if(!version||!/^\d+(\.\d+)?$/.test(version)||incrementality===1)throw Error('Unsupported GTFS-Realtime snapshot');
  return {timestamp,vehicles:[...positions.values()]};
}
export function ageClass(vehicleTimestamp, now){
  if(!Number.isSafeInteger(vehicleTimestamp)||vehicleTimestamp<=0||vehicleTimestamp>now+60)return 'unknown';
  const seconds=now-vehicleTimestamp;
  if(seconds>600)return 'hidden';
  return seconds>180?'stale':'fresh';
}
