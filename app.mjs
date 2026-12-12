import {parseFeed,ageClass} from './feed.mjs';
const URL='https://api-public.odpt.org/api/v4/gtfs/realtime/ToeiBus';
const $=id=>document.getElementById(id);
const L=window.L;
const map=L.map('map',{zoomControl:false,preferCanvas:true,worldCopyJump:false,fadeAnimation:false}).setView([35.694,139.760],12);
L.control.zoom({position:'topleft',zoomInTitle:'拡大',zoomOutTitle:'縮小'}).addTo(map);
const tileURL=type=>'https://cyberjapandata.gsi.go.jp/xyz/'+type+'/{z}/{x}/{y}.png';
const legendMessage='数字を押すと拡大、車両を押すと詳細を表示。';
const tiles=L.tileLayer(tileURL('std'),{
  minZoom:5,maxZoom:19,maxNativeZoom:18,attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html">国土地理院</a>'
}).addTo(map);
let tileWarn=false;
tiles.on('tileerror',()=>{tileWarn=true;$('map-note').textContent='背景地図を一部読み込めません。';});
tiles.on('loading',()=>{tileWarn=false;});tiles.on('load',()=>{if(!tileWarn)$('map-note').textContent=legendMessage;});
$('basemap').onchange=e=>{const type=e.target.value==='pale'?'pale':'std';$('map-note').textContent=legendMessage;tiles.setUrl(tileURL(type));};
const clusters=L.markerClusterGroup({
  maxClusterRadius:zoom=>zoom<=12?56:zoom<=14?39:26,
  showCoverageOnHover:false,animate:false,animateAddingMarkers:false,spiderfyDistanceMultiplier:1.45,
  iconCreateFunction(cluster){
    const count=cluster.getChildCount(), span=create('span',String(count)), size=count>=50?41:count>=10?36:30;
    return L.divIcon({html:span,className:'fleet-cluster',iconSize:[size,size]});
  }
}).addTo(map);
clusters.on('clusterclick',e=>e.layer.getElement()?.setAttribute('aria-label',e.layer.getChildCount()+'台のグループ'));
const fmt=new Intl.NumberFormat('ja-JP');
const clock=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const seconds=()=>Math.floor(Date.now()/1000);
const when=t=>Number.isSafeInteger(t)&&t>0&&t<1e11?date.format(t*1000)+' JST':'不明';
const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().trim();
const safe=(entries,key)=>key!=null&&Object.hasOwn(entries,key)?entries[key]:null;
const create=(tag,t)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;return x;};
const markers=new Map();
let visible=[], feed=null, labels={routes:{},trips:{},stops:{}}, error=false, picked=null, cap=45;
let lastStarted=0,lastSuccess=0,inflight=false,timer;
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
const pollMs=30000,minRefreshMs=15000;
function labelsFor(v){
  const trip=safe(labels.trips,v.trip);
  const id=trip?.[0]??v.route;
  return {route:safe(labels.routes,id)??null,routeId:id,head:trip?.[1]??null,stop:safe(labels.stops,v.stop)};
}
function title(record){return record.meta.route??(record.meta.routeId?'系統ID '+record.meta.routeId:'系統不明');}
const query=$('query'), byBounds=$('bounds-only');
function detail(record){
  const {v,meta,age}=record, content=create('div');
  content.append(create('h3',title(record)+(meta.head?'　'+meta.head+'方面':'')),
    create('p','車両 '+v.id+' ／ 測位 '+when(v.timestamp)),
    create('p',meta.stop?'配信の停留所：'+meta.stop:v.stop?'停留所ID：'+v.stop:'停留所情報なし'),
    create('p','緯度 '+v.lat.toFixed(5)+' ／ 経度 '+v.lng.toFixed(5)));
  if(age!=='fresh')content.append(create('p',age==='stale'?'古い位置（3分以上前）':'測位時刻不明'));
  return content;
}
function icon(record){
  const wide=map.getZoom()>=14, value=wide&&record.meta.route?record.meta.route.normalize('NFKC').split('(')[0].slice(0,9):'';
  const span=create('span',value);
  const w=value?Math.max(24,Math.min(95,12+value.length*11)):12, h=value?22:12;
  return [L.divIcon({className:value?'bus-icon':'bus-icon bus-dot',html:span,iconSize:[w,h],iconAnchor:[w/2,h/2],popupAnchor:[0,-h/2]}),value];
}
function select(id,{center=false}={}){
  const entry=markers.get(id);
  if(!entry)return;
  if(picked!==id){
    picked=id;
    for(const other of markers.values())style(other);
    for(const b of $('vehicles').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.id===id));
  }
  if(center){
    const latlng=entry.marker.getLatLng();
    map.setView(latlng,Math.max(map.getZoom(),15),{animate:!reduce.matches});
    if(matchMedia('(max-width:710px)').matches)$('map').scrollIntoView({block:'nearest',behavior:reduce.matches?'instant':'smooth'});
  }
  clusters.zoomToShowLayer(entry.marker,()=>{if(markers.get(id)===entry && picked===id)entry.marker.openPopup();});
}
function style(entry){
  const e=entry.marker.getElement(); if(!e)return;
  e.dataset.age=entry.record.age;e.dataset.picked=String(entry.record.v.id===picked);
  e.setAttribute('aria-label',title(entry.record)+' '+entry.record.v.id);
  entry.marker.setZIndexOffset(entry.record.v.id===picked?500:entry.record.age==='fresh'?50:0);
}
function syncMarkers(){
  const keep=new Set(visible.map(x=>x.v.id));
  for(const [id,ent] of markers)if(!keep.has(id)){clusters.removeLayer(ent.marker);markers.delete(id);if(picked===id)picked=null;}
  for(const record of visible){
    const {v}=record;
    let ent=markers.get(v.id);
    const [styleIcon,text]=icon(record);
    if(!ent){
      const marker=L.marker([v.lat,v.lng],{icon:styleIcon,title:v.id,keyboard:true,riseOnHover:true});
      ent={marker,record,text};markers.set(v.id,ent);
      marker.on('add',()=>style(ent));
      marker.bindPopup(()=>detail(ent.record),{maxWidth:255,autoPanPadding:[18,18]});
      marker.on('click',()=>{picked=v.id;for(const e of markers.values())style(e);for(const b of $('vehicles').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.id===v.id));});
      clusters.addLayer(marker);
    }else{
      if(ent.record.v.lat!==v.lat||ent.record.v.lng!==v.lng)ent.marker.setLatLng([v.lat,v.lng]);
      ent.record=record;
      if(ent.text!==text){ent.marker.setIcon(styleIcon);ent.text=text;}
      if(ent.marker.isPopupOpen())ent.marker.setPopupContent(()=>detail(ent.record));
    }
    style(ent);
  }
}
function renderList(){
  const bounds=map.getBounds(), center=map.getCenter(), focused=document.activeElement?.dataset?.id;
  const subset=(byBounds.checked?visible.filter(x=>bounds.contains([x.v.lat,x.v.lng])):[...visible])
    .map(x=>[x,center.distanceTo([x.v.lat,x.v.lng])]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  $('list-count').textContent=fmt.format(subset.length)+'台';
  $('list-status').hidden=!!subset.length;
  $('list-status').textContent=!feed?(error?'まだ車両位置を取得できていません。':'取得中…'):
    !visible.length?(query.value?'検索条件に一致する位置情報はありません。':'現在表示できる位置情報はありません。'):
    'この範囲に表示対象の車両はありません。地図を移動するか、範囲の絞り込みを解除してください。';
  const list=$('vehicles');
  const existing=new Map([...list.children].map(li=>[li.firstChild.dataset.id,li]));
  const ordered=subset.slice(0,cap).map(record=>{
    const {v,meta,age}=record;
    let li=existing.get(v.id);
    if(!li){li=create('li');const b=create('button');b.type='button';b.dataset.id=v.id;b.append(create('b'),create('small'));li.append(b);b.onclick=()=>select(v.id,{center:true});}
    const b=li.firstChild;
    b.setAttribute('aria-current',String(v.id===picked));
    b.firstChild.textContent=title(record)+(meta.head?' ｜ '+meta.head+'方面':'');
    b.lastChild.textContent='車両 '+v.id+' ｜ '+(age==='stale'?'古い位置':age==='unknown'?'時刻不明':when(v.timestamp));
    return li;
  });
  for(let i=0;i<ordered.length;i++)if(list.children[i]!==ordered[i])list.insertBefore(ordered[i],list.children[i]??null);
  while(list.children.length>ordered.length)list.lastElementChild.remove();
  if(focused&&document.activeElement===document.body)for(const li of ordered)if(li.firstChild.dataset.id===focused)li.firstChild.focus({preventScroll:true});
  $('more').hidden=subset.length<=cap;
}
function status(state,title,description){
  const node=$('connection');node.dataset.state=state;if(node.textContent!==title)node.textContent=title;
  $('reason').textContent=description;
}
function render(){
  const now=seconds(), search=normalize(query.value).split(/\s+/).filter(Boolean);
  const sourceAge=ageClass(feed?.timestamp,now);
  const rows=(sourceAge==='hidden'?[]:feed?.vehicles??[]).map(v=>({v,meta:labelsFor(v),age:ageClass(v.timestamp,now)})).filter(x=>x.age!=='hidden');
  visible=rows.filter(({v,meta})=>{const hay=normalize([v.id,meta.route,meta.routeId,meta.head,meta.stop].join(' '));return search.every(q=>hay.includes(q));});
  $('count').textContent=feed?fmt.format(visible.length):'—';
  $('counts-detail').textContent=feed?'検索対象 / 受信 '+fmt.format(feed.vehicles.length)+'台（10分超を除外）':'表示対象 / 受信総数';
  $('source-clock').textContent=feed?.timestamp?clock.format(feed.timestamp*1000):'—';
  $('refresh-clock').textContent=(lastSuccess?'取得 '+clock.format(lastSuccess)+' ／ ':'')+'30秒ごと・日本時間';
  $('fit').disabled=!visible.length;
  $('refresh').disabled=inflight||Date.now()-lastStarted<minRefreshMs;
  if(error)status('error','接続できません',feed?'再取得を待機中。残っているピンは最後に受信した位置です。':'配信に接続できません。30秒後に再試行します。');
  else if(!feed)status('loading','接続中','位置データを取得しています');
  else if(sourceAge==='hidden')status('old','配信が古いため非表示','配信時刻から10分を超えたため位置を表示しません。');
  else if(sourceAge==='stale'||sourceAge==='unknown')status('old',sourceAge==='unknown'?'配信時刻不明':'配信が遅れています','車両ごとの測位時刻をご確認ください。');
  else if(!feed.vehicles.length)status('empty','車両データなし','配信は受信済み。現在、位置が含まれていません。');
  else status('live','受信中','東京都交通局の車両位置フィード');
  syncMarkers();renderList();
}
async function refresh(){
  clearTimeout(timer);
  if(document.hidden||inflight)return;
  const delay=minRefreshMs-(Date.now()-lastStarted);
  if(delay>0){timer=setTimeout(refresh,delay);return;}
  inflight=true;lastStarted=Date.now();$('refresh').disabled=true;
  try{
    const r=await fetch(URL,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error('Feed HTTP '+r.status);
    const data=parseFeed(await r.arrayBuffer());
    if(feed?.timestamp&&data.timestamp&&data.timestamp<feed.timestamp)throw Error('Snapshot is older than current');
    feed=data;lastSuccess=Date.now();error=false;
  }catch(e){error=true;console.warn(e.message);}
  finally {
    inflight=false;render();
    timer=setTimeout(refresh,pollMs);
    setTimeout(()=>{$('refresh').disabled=inflight||Date.now()-lastStarted<minRefreshMs;},Math.max(0,minRefreshMs-(Date.now()-lastStarted))+5);
  }
}
async function getLabels(){
  try{
    const response=await fetch('./data/toei-labels.json.gz');
    if(!response.ok)throw Error('GTFS labels unavailable');
    labels=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    render();
  }catch(e){console.warn(e.message);}
}
$('refresh').onclick=refresh;
$('fit').onclick=()=>{if(visible.length)map.fitBounds(visible.map(({v})=>[v.lat,v.lng]),{padding:[20,20],maxZoom:16,animate:!reduce.matches});};
query.oninput=()=>{cap=45;render();};
byBounds.onchange=()=>{cap=45;renderList();};
$('more').onclick=()=>{cap+=45;renderList();};
map.on('moveend',renderList);
map.on('zoomend',syncMarkers);
const locationLayer=L.layerGroup().addTo(map);
const locButton=$('locate'), geoStatus=$('geo-status');
function geoMessage(message,isError=false){geoStatus.hidden=false;geoStatus.textContent=message;geoStatus.dataset.error=String(isError);}
locButton.onclick=()=>{
  if(!navigator.geolocation){geoMessage('このブラウザは現在地の取得に対応していません。',true);return;}
  locButton.disabled=true; geoMessage('現在地を取得中…');
  const fail=error=>{
    locButton.disabled=false;
    const reason=error.code===1?'現在地が許可されていません。ブラウザのサイト設定で位置情報を許可してください。':error.code===3?'測位がタイムアウトしました。電波のよい場所で再度お試しください。':'現在地を取得できませんでした。端末の位置情報設定をご確認ください。';
    geoMessage(reason,true);
  };
  navigator.geolocation.getCurrentPosition(({coords})=>{
    locButton.disabled=false;
    const {latitude:lat,longitude:lng,accuracy}=coords;
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){fail({code:2});return;}
    const ll=[lat,lng], precise=Number.isFinite(accuracy)&&accuracy>0;
    locationLayer.clearLayers();
    if(precise)L.circle(ll,{radius:accuracy,color:'#0861de',weight:2,fillOpacity:.12,dashArray:'5 5',interactive:false}).addTo(locationLayer);
    const icon=L.divIcon({className:'here-marker',iconSize:[22,22],iconAnchor:[11,11]});
    const here=L.marker(ll,{icon,zIndexOffset:1200,title:'現在地',alt:'現在地'}).addTo(locationLayer);
    here.getElement()?.setAttribute('aria-label','現在地');
    const detail=precise?'現在地（精度 約'+fmt.format(Math.ceil(accuracy))+' m）':'現在地（精度不明）';
    const zoom=!precise?14:accuracy<=200?16:accuracy<=900?14:12;
    map.setView(ll,zoom,{animate:!reduce.matches});
    geoMessage(detail+(precise?'。点線の円は測位の目安です。':'。青い点で表示。'));
  },fail,{enableHighAccuracy:true,timeout:12000,maximumAge:0});
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else{render();refresh();}});
window.addEventListener('online',refresh);
setInterval(()=>{if(!document.hidden&&feed)render();},15000);
render();getLabels();refresh();
