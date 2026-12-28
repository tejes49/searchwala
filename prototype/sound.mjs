// Spike: turn a word in ANY of 9 Indian scripts, or Latin letters, into one sequence of sounds.
// Trick: Unicode laid the 9 Brahmic blocks out in parallel, so a single offset table covers all of them.
const START = [0x0900,0x0980,0x0A00,0x0A80,0x0B00,0x0B80,0x0C00,0x0C80,0x0D00];
const CONS = {0x15:'K',0x16:'K',0x17:'K',0x18:'K',0x19:'N',0x1A:'S',0x1B:'S',0x1C:'S',0x1D:'S',0x1E:'N',
 0x1F:'T',0x20:'T',0x21:'T',0x22:'T',0x23:'N',0x24:'T',0x25:'T',0x26:'T',0x27:'T',0x28:'N',0x29:'N',
 0x2A:'P',0x2B:'P',0x2C:'P',0x2D:'P',0x2E:'M',0x2F:'Y',0x30:'R',0x31:'R',0x32:'L',0x33:'L',0x34:'L',0x35:'V',
 0x36:'S',0x37:'S',0x38:'S',0x39:'H',0x58:'K',0x59:'K',0x5A:'K',0x5B:'S',0x5C:'R',0x5D:'R',0x5E:'P',0x5F:'Y',
 0x7A:'N',0x7B:'N',0x7C:'R',0x7D:'L',0x7E:'L',0x7F:'K',0x70:'R',0x71:'V'};
const VIND = {0x05:'a',0x06:'a',0x07:'i',0x08:'i',0x09:'u',0x0A:'u',0x0B:'ri',0x0D:'e',0x0E:'e',0x0F:'e',0x10:'e',0x11:'o',0x12:'o',0x13:'o',0x14:'o'};
const VSGN = {0x3E:'a',0x3F:'i',0x40:'i',0x41:'u',0x42:'u',0x43:'ri',0x45:'e',0x46:'e',0x47:'e',0x48:'e',0x49:'o',0x4A:'o',0x4B:'o',0x4C:'o',0x57:'o'};
const VIRAMA=0x4D, NUKTA=0x3C;
const isIndic = cp => cp>=0x0900 && cp<0x0D80;
export function sounds(word){
  word = word.normalize('NFC').toLowerCase();
  const out=[]; const cps=[...word].map(c=>c.codePointAt(0));
  if (cps.some(isIndic)) {
    for (let i=0;i<cps.length;i++){
      const cp=cps[i]; if(!isIndic(cp)) continue;
      const b=START.findLast(s=>cp>=s), o=cp-b, taml=b===0x0B80, guru=b===0x0A00;
      if (guru && o===0x70){ out.push('N'); continue; }
      if (guru && o===0x71) continue;
      if (o===0x01||o===0x02){ out.push('N'); continue; }
      if (VIND[o]){ for(const v of VIND[o]) out.push(v==='r'?'R':v); continue; }
      if (CONS[o]){
        // Tamil "tr" cluster is written as a doubled hard R
        if (taml && o===0x31 && cps[i+1]===b+VIRAMA && cps[i+2]===b+0x31){ out.push('T'); i+=1; continue; }
        let c=CONS[o], j=i+1;
        if (cps[j]===b+NUKTA){ if(o===0x21||o===0x22) c='R'; if(o===0x1C) c='S'; j++; }
        out.push(c);
        const n=cps[j]!==undefined?cps[j]-b:-1;
        if (n===VIRAMA){ i=j; continue; }
        if (VSGN[n]){ for(const v of VSGN[n]) out.push(v==='r'?'R':v); i=j; if(taml&&cps[j+1]===b+0x57) i++; continue; }
        if (o<0x7A) out.push('a'); i=j-1; continue;
      }
    }
  } else {
    let s=word.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/g,'');
    const R=[[/^(ksh|x)/,['K','S']],[/^(chh|ch|sh|ssh)/,['S']],[/^zh/,['L']],[/^(kh|gh|ck|q)/,['K']],[/^(th|dh|tth|ddh)/,['T']],
      [/^(ph|bh|f)/,['P']],[/^jh/,['S']],[/^c(?=[eiy])/,['S']],[/^[ckg]/,['K']],[/^[td]/,['T']],[/^[pb]/,['P']],[/^z/,['Z']],[/^[sj]/,['S']],
      [/^[vw]/,['V']],[/^n/,['N']],[/^m/,['M']],[/^r/,['R']],[/^l/,['L']],[/^h/,['H']],
      [/^(ai|ay|ei|ey|ae)/,['e']],[/^(au|ow|ou)/,['o']],[/^(ee|ii|ie)/,['i']],[/^(oo|uu)/,['u']],[/^aa/,['a']],[/^oa/,['o']],
      [/^y/,['Y']],[/^a/,['a']],[/^i/,['i']],[/^u/,['u']],[/^e/,['e']],[/^o/,['o']]];
    while(s){ const r=R.find(([re])=>re.test(s)); if(!r){s=s.slice(1);continue;} out.push(...r[1]); s=s.slice(s.match(r[0])[0].length); }
  }
  // collapse doubles; m before a p/b sound behaves like n (sambar / saanbar)
  const t=[]; for(let i=0;i<out.length;i++){ let c=out[i]; if(c==='M'&&out[i+1]==='P') c='N'; if(t.at(-1)!==c) t.push(c); }
  if (t.length>2 && t.at(-1)==='a') t.pop();           // trailing inherent vowel is rarely typed
  return t;
}
const V=new Set('aeiou'), pair={};
const P=(a,b,c)=>{pair[a+b]=c;pair[b+a]=c;};
P('P','V',.4);P('N','M',.35);P('L','R',.6);P('Z','S',0);P('Z','L',.2);P('T','R',.5);P('K','H',.4);P('S','H',.6);P('S','T',.7);P('K','S',.7);
P('e','i',.12);P('o','u',.12);P('a','e',.22);P('a','o',.22);P('a','i',.35);P('a','u',.35);P('i','u',.4);P('e','o',.4);P('e','u',.4);P('i','o',.4);
P('Y','i',.1);P('Y','e',.15);P('V','u',.15);P('V','o',.2);
const gap=c=>c==='a'?.1:V.has(c)?.25:(c==='H'||c==='Y')?.35:c==='N'?.6:1;
const sub=(a,b)=>a===b?0:(pair[a+b]??(V.has(a)&&V.has(b)?.4:1.2));
export function similar(a,b){
  const n=a.length,m=b.length; let p=new Float64Array(m+1),q=new Float64Array(m+1);
  for(let j=1;j<=m;j++)p[j]=p[j-1]+gap(b[j-1]);
  for(let i=1;i<=n;i++){ q[0]=p[0]+gap(a[i-1]); for(let j=1;j<=m;j++) q[j]=Math.min(p[j]+gap(a[i-1]),q[j-1]+gap(b[j-1]),p[j-1]+sub(a[i-1],b[j-1])); [p,q]=[q,p]; }
  const w=x=>x.reduce((s,c)=>s+(V.has(c)?.35:1),0);
  return Math.max(0,1-p[m]/Math.max(w(a),w(b),1));
}
