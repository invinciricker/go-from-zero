"""Every wrong answer to every puzzle, judged by the web app's own engine and coach -> judged.json. Takes about a minute for each puzzle, only does
the ones that are missing, and can be stopped and started again. After a change to the coach or the engine, delete judged.json first."""
import json, os
from common import JUDGED, run

JUDGE="""async id=>{const z=ALL.find(x=>x.id===id),b0=Go.Board.from(z.rows);if(z.ko)b0.ko=b0.parse(z.ko);
          const game={N:b0.N,komi:z.komi,setup:b0.points().filter(q=>b0.c[q]).map(q=>({p:q,c:b0.c[q]})),moves:[],toMove:1},A0=(await Brain.call('analyze',{game,k:0.7})).A,o={};
          for(const q of b0.points()){if(b0.illegal(q,1)||z.ok.includes(b0.name(q)))continue;const J=(await Brain.call('judge',{game,p:q,A0,memo:{}})).J;
            o[b0.name(q)]={g:J.grade,l:Math.round(J.loss*10)/10,t:J.lines.filter(x=>!/^better/.test(x.k)),y:(J.why||[]).slice(0,7).map(s=>[s.p===Go.PASS?'pass':b0.name(s.p),s.c]),m:J.marks.filter(x=>x.t==='danger').map(x=>b0.name(x.p))}}
          return JSON.parse(JSON.stringify(o))}"""

async def judge(p):
    A=json.load(open(JUDGED,encoding='utf-8')) if os.path.exists(JUDGED) else {}
    await p.evaluate("()=>Brain.boot()"); ids=await p.evaluate("async()=>{self.ALL=(await (await fetch('data/puzzles.json')).json()).filter(p=>p&&p.rows);return ALL.map(z=>z.id)}")
    for i,z in enumerate(ids):
        if z in A: continue
        A[z]=await p.evaluate(JUDGE,z); print(i+1,'of',len(ids),z,len(A[z]),flush=True)
        with open(JUDGED+'.new','w',encoding='utf-8') as f: json.dump(A,f,ensure_ascii=False,separators=(',',':'))
        os.replace(JUDGED+'.new',JUDGED)
run(judge)
