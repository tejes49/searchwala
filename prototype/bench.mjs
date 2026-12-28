// Baseline numbers for the prototype. Run: node bench.mjs [languages, e.g. ta,hi,mr]
import fs from 'node:fs'; import {sounds,similar} from './sound.mjs';
const load=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url),'utf8'));
const products=load('products.json'), pack=load('pack.json'), dev=load('queries-dev.json'), blind=load('queries-blind.json');
const langs=process.argv[2]?.split(',')??['ta','hi','mr','te','kn','ml','bn','gu'];
const index=[];
for(const p of products){ const name=p.name.toLowerCase();
  for(const w of name.match(/[a-z]{3,}/g)) index.push([sounds(w),p.id,1]);
  for(const c of pack) if(c.en.some(a=>a.split(' ').every(x=>name.includes(x)))) for(const l of langs) for(const w of c[l]??[]) index.push([sounds(w),p.id,.98]); }
export function search(q,min=.84){ const best=new Map(), parts=[...new Set([q,...q.split(/\s+/)])].filter(w=>w.length>2).map(sounds);
  for(const s of parts) for(const [t,id,w] of index){ const v=similar(s,t)*w; if(v>=min&&v>(best.get(id)??0)) best.set(id,v); }
  return [...best].sort((a,b)=>b[1]-a[1]).map(([id,score])=>({id,name:products[id].name,score})); }
const right=qs=>qs.filter(({q,id})=>search(q)[0]?.id===id).length;
console.log('languages            ',langs.join(','));
console.log('dev, right first     ',right(dev.regional)+'/'+dev.regional.length);
console.log('blind, right first   ',right(blind)+'/'+blind.length);
console.log('unrelated kept quiet ',dev.unrelated.filter(q=>!search(q).length).length+'/'+dev.unrelated.length);
for(const q of ['kanda','manal','reti','charger','sandal']) console.log('  '+q.padEnd(8),'->',search(q).slice(0,2).map(r=>r.name+' '+r.score.toFixed(2)).join(' | ')||'nothing');
