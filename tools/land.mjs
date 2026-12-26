// Makes docs/data/land.json from Natural Earth (public domain) GeoJSON files in the current folder.
import fs from 'fs'; import { STATES } from '../docs/states.js';
const toLL=(x,y)=>[(Math.atan(Math.exp((y-838.0592)/-20.987296*Math.PI/180))-Math.PI/4)*360/Math.PI,(x+1426.1546)/20.918235];
const R=STATES.flatMap(s=>s.d.split('Z').filter(Boolean).map(r=>r.slice(1).split('L').map(p=>toLL(...p.split(' ').map(Number)))));
const inR=(r,la,lo)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[0]>la)!==(b[0]>la)&&lo<(b[1]-a[1])*(la-a[0])/(b[0]-a[0])+a[1])c=!c}return c}, india=(lo,la)=>la>6&&la<37.5&&lo>67&&lo<98&&R.some(r=>inR(r,la,lo));
const load=f=>JSON.parse(fs.readFileSync(f+'.json')).features;
function rdp(p,e){if(p.length<3)return p;let m=0,k=0;const[a,b]=[p[0],p.at(-1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1e-9;for(let i=1;i<p.length-1;i++){const d=a[0]===b[0]&&a[1]===b[1]?Math.hypot(p[i][0]-a[0],p[i][1]-a[1]):Math.abs(dy*(p[i][0]-a[0])-dx*(p[i][1]-a[1]))/l;if(d>m){m=d;k=i}}return m>e?[...rdp(p.slice(0,k+1),e).slice(0,-1),...rdp(p.slice(k),e)]:[a,b]}
const lines=(fs2,e,keep)=>{const out=[];for(const f of fs2){if(!f.geometry||!keep(f))continue;const g=f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.coordinates;for(const l of g){let cur=[];const end=()=>{if(cur.length>1)out.push([f,rdp(cur,e)]);cur=[]};for(const q of l){if(india(q[0],q[1]))cur.push(q);else end()}end()}}return out};
const enc=l=>l.map(([a,b])=>[+b.toFixed(2),+a.toFixed(2)]).filter((p,i,a)=>!i||p[0]!==a[i-1][0]||p[1]!==a[i-1][1]).flat();
const roads=lines(load('ne_10m_roads'),.012,f=>!/ferry/i.test(f.properties.type||'')), T={};for(const[f]of roads)T[f.properties.type+'|'+f.properties.scalerank]=(T[f.properties.type+'|'+f.properties.scalerank]||0)+1;console.log(roads.length,T);
const riv=lines(load('ne_10m_rivers_lake_centerlines'),.012,f=>f.properties.scalerank<=8);console.log('rivers',riv.length);
const lakes=load('ne_10m_lakes').flatMap(f=>(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).map(p=>p[0])).filter(p=>india(...p[0]));console.log('lakes',lakes.length);
const cities=load('ne_10m_populated_places_simple').filter(f=>f.properties.adm0_a3==='IND'&&f.properties.pop_max>900000).map(f=>[f.properties.name,f.properties.pop_max]).sort((a,b)=>b[1]-a[1]);console.log(cities.length,cities.slice(0,30).map(c=>c[0]).join());
const o={roads:roads.map(([f,l])=>[f.properties.scalerank<=5||/Major/.test(f.properties.type)?1:0,enc(l)]).filter(r=>r[1].length>3),rivers:riv.map(r=>enc(r[1])).filter(r=>r.length>3),lakes:lakes.map(l=>enc(rdp(l,.01)))};
fs.writeFileSync(new URL('../docs/data/land.json', import.meta.url),JSON.stringify(o));console.log(fs.statSync(new URL('../docs/data/land.json', import.meta.url)).size,o.roads.filter(r=>r[0]).length);
