// the French lessons must have every caption, answer and reply that the English ones have, and name the same points
globalThis.Lang=require('../js/lang.js');require('../js/coach-en.js');require('../js/coach-fr.js');const G=require('../js/lessons.js'),F=require('../js/lessons-fr.js');let bad=0;const say=(...a)=>{bad++;console.log('!!',...a);};
const pts=t=>[...String(t).matchAll(/\b([A-HJ-T](?:1[0-9]|[1-9]))\b/g)].map(m=>m[1]).sort().join(' ');let we=0,wf=0;const W=t=>String(t).split(/\s+/).length;
const pair=(id,i,k,e,f)=>{if(e===undefined&&f===undefined)return;if(typeof f!=='string'||!f)return say(id,i+1,k,'missing',e);if(e===undefined)return say(id,i+1,k,'extra',f);we+=W(e);wf+=W(f);if(pts(e)!==pts(f))say(id,i+1,k,'points differ:',pts(e),'|',pts(f),'\n   ',e,'\n   ',f);const ne=(e.match(/\b\d+\b/g)||[]).join(),nf=(f.match(/\b\d+\b/g)||[]).join();if(ne!==nf)say(id,i+1,k,'numbers differ:',ne,'|',nf);};
for(const L of G.LESSONS){const f=F.LESSONS[L.id];if(!f){say('no French for',L.id);continue;}pair(L.id,-1,'title',L.title,f[0]);pair(L.id,-1,'line',L.line,f[1]);if(f[2].length!==L.steps.length)say(L.id,'steps',L.steps.length,f[2].length);
 L.steps.forEach((s,i)=>{const g=f[2][i]||{};if(s.t==='clip'){if(!Array.isArray(g)||g.length!==s.frames.length)return say(L.id,i+1,'captions',s.frames.length,g.length);s.frames.forEach((q,k)=>pair(L.id,i,'caption '+(k+1),q[0],g[k]));return;}
  for(const k of ['ask','miss','hint','why','thenText','alsoText','done','fail'])pair(L.id,i,k,s[k],g[k]);
  for(const k of ['ok','bad','notes']){const e=s[k]||{},h=g[k]||{};for(const j of new Set([...Object.keys(e),...Object.keys(h)]))pair(L.id,i,k+' '+j,e[j]===undefined?undefined:k==='bad'?e[j][1]:e[j],h[j]);}
  if(s.t==='choice'){if(!g.opts||g.opts.length!==s.opts.length)say(L.id,i+1,'options',s.opts);}else if(g.opts)say(L.id,i+1,'options not expected');});}
for(const s of G.STAGES)if(!F.STAGES[s.id])say('stage',s.id);
Lang.set('fr');for(const L of G.LESSONS){const g=G.get(L.id);if(g===L)say('not merged',L.id);}
console.log(bad,'problems;',we,'English words,',wf,'French words');
