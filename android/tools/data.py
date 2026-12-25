"""Lessons, puzzles and wording for the widget, taken from the web app so that both always say the same thing -> app/assets/data.
The explanations of wrong answers come from judged.json (see judge.py)."""
import glob, json, os, statistics
from common import ASSETS, JUDGED, run
OUT=os.path.join(ASSETS,'data','')
PICK=dict(goal=7,capture=3,atari=2,cant=1,eyes=4,end=2,plan1=0,ko=0,ladder=6,net=1,double=1,connect=5,snap=0,shapes=3,race=2,nine=2,corner=3,lines=4,base=2,shape=2,weak=0,sente=0,joseki=4,endgame=2); PICK['false']=1
PATHS="""PICK=>{const both=f=>{const o=[];for(const c of ['en','fr']){Lang.set(c);o.push(Lang.curly(f()))}Lang.set('en');return o},flat=b=>b.points().map(p=>b.c[p]).join('');
 return GoPath.FLAT.map(it=>{const o={id:it.id,kind:it.kind,t:both(()=>it.title),l:both(()=>it.line)};
  if(it.kind==='lesson'){const cl=GoLessons.get(it.id).steps.find(s=>s.t==='clip'),s=new GoScene.Scene(cl);cl.frames.slice(0,PICK[it.id]+1).forEach(f=>s.run(f[1]));o.n=cl.n||9;if(cl.crop)o.crop=cl.crop;o.c=flat(s.b);const m=[...s.marks].map(([p,v])=>[s.b.x(p)+s.b.y(p)*o.n,v.t]);if(m.length)o.m=m;const z=[...s.zones].filter(([p])=>!s.b.c[p]).map(([p,c])=>[s.b.x(p)+s.b.y(p)*o.n,c]);if(z.length)o.z=z;if(s.last&&s.b.c[s.last])o.last=s.b.x(s.last)+s.b.y(s.last)*o.n;}
  else if(it.kind==='game'){o.n=it.n;const b=new Go.Board(it.n);if(it.hc>1)GoPlay.HC[it.n].slice(0,it.hc).forEach(([x,y])=>{b.c[b.p(x,y)]=1});o.c=flat(b);o.bot=it.bot}
  else{const b=new Go.Board(19);let c=1;for(const k of GoPath.GAME){b.play(b.p(k.charCodeAt(0)-97,k.charCodeAt(1)-97),c);c=3-c}o.n=19;o.c=flat(b)}
  return o})}"""
WORDS="""K=>{const o={};for(const k of K){const e=k;Lang.set('fr');const v=T(k);Lang.set('en');o[k]=[Lang.curly(e),0];Lang.set('fr');o[k][1]=Lang.curly(typeof v==='string'?v:k);Lang.set('en')}return o}"""
PUZ="""async A=>{const all=(await (await fetch('data/puzzles.json')).json()).filter(p=>p&&p.rows),HINT={capture:"Some of White's stones can be taken right now.",trap:"One of White's chains can be shut in, so that running doesn't help.",double:'One move threatens two things.',atari:'You can put something in atari.',rescue:'Some of your stones have one liberty left.',guard:'Some of your stones are about to be trapped.',join:'Two of your chains can be cut apart.',live:'One of your groups needs to be made safe.',kill:"One of White's groups is short of eyes.",press:"One of White's groups is weak.",cut:"Two of White's chains aren't connected.",claim:'Look for the biggest part of the board nobody owns.',block:'White is about to spread out.',invade:"White's area isn't closed yet.",secure:'There is a gap in the fence around your area.',border:'Only borders are left. Find the biggest one.'},SET={take:['capture','trap','double','atari'],save:['rescue','guard','join'],life:['live','kill','press'],big:['claim','block','invade','secure','cut','border','open','ko']};
 const W={W:2},both=f=>{const o=[];for(const c of ['en','fr']){Lang.set(c);o.push(Lang.curly(f()))}Lang.set('en');return o},w=(m,v)=>UI.words(m,v),out=[];
 for(const z of all){const b0=Go.Board.from(z.rows);if(z.ko)b0.ko=b0.parse(z.ko);const i=k=>k==='pass'?-1:(p=>b0.x(p)+b0.y(p)*b0.N)(b0.parse(k)),o={id:z.id,n:b0.N,c:b0.points().map(p=>b0.c[p]).join(''),set:Object.keys(SET).find(s=>SET[s].includes(z.k)),k:z.k,ok:z.ok.map(i),pv:(z.pv||[]).slice(0,7).map(i)};
  if(z.ko)o.ko=i(z.ko);if(z.last&&z.last!=='pass'&&b0.c[b0.parse(z.last)])o.last=i(z.last);const t=b0.parse(z.ok[0]);
  o.h=[both(()=>T(HINT[z.k]||'Look for the biggest move on the board.')),both(()=>w({k:'hint.look',a:{z:Go.place(b0,t)}},W)),both(()=>T('{0}. Play it.',z.ok[0]))];
  o.g={};for(const k of z.ok)o.g[i(k)]=both(()=>(z.sug&&k===z.ok[0]?w({k:'puz',a:{q:k,s:z.sug}},W):T('That works.'))+(k!==z.ok[0]?' '+T('{0} is just as good.',z.ok[0]):''));o.a=both(()=>z.sug?w({k:'puz',a:{q:z.ok[0],s:z.sug}},W):z.ok[0]+'.');
  const jd=A[z.id];if(jd){o.w={};for(const [k,x] of Object.entries(jd)){const fine=x.g==='best'||x.g==='good';o.w[i(k)]={t:both(()=>fine?T("It's playable, but there is something clearly better."):x.t.length?w(x.t[0],W):T('{0} gives up about {1} points.',k,Math.max(2,Math.round(x.l)))),l:Math.max(2,Math.round(x.l)),y:fine?[]:x.y.map(([m,c])=>[i(m),c]),m:x.m.map(i)}}}
  out.push(o)}
 return out}"""
KEYS=['Black to play.','Hint','Skip','Next','Try again','Why?','Play here','Your move','You start.','{0} is thinking.','Waiting for {0}','Start','Play','Practice','Not this one.','{0} won','A draw','Finished','Show the answer','You finished the path',"That's the ko. Play somewhere else first, and then you can take it back.","That stone wouldn't have any liberties, so the rules don't allow it.",'That would bring back an earlier position. Play somewhere else first.','{0} of {1} done','Black','White','{0} passes']
async def collect(p):
    path=await p.evaluate(PATHS,PICK); json.dump(path,open(OUT+'path.json','w'),ensure_ascii=False,separators=(',',':'))
    words=await p.evaluate(WORDS,KEYS); json.dump(words,open(OUT+'words.json','w'),ensure_ascii=False,indent=0)
    A=json.load(open(JUDGED,encoding='utf-8')); puz=await p.evaluate(PUZ,A)
    for x in glob.glob(OUT+'p/*.json'): os.remove(x)
    idx=[]
    for o in puz: json.dump(o,open(OUT+'p/'+o['id']+'.json','w'),ensure_ascii=False,separators=(',',':')); idx.append([o['id'],o['set'],o['k']])
    json.dump(idx,open(OUT+'puzzles.json','w'),separators=(',',':'))
    print(len(path),'steps',len(words),'words',len(puz),'puzzles, judged:',len(A)); miss=[k for k,v in words.items() if v[0]==v[1]]; print('same in French:',miss)
    L=[]
    for o in puz:
        for v in o.get('w',{}).values(): L.append(max(v['t'],key=len))
        for v in o['g'].values(): L.append(max(v,key=len))
        L+= [max(h,key=len) for h in o['h']]
    L.sort(key=len); print('lengths: median',len(L[len(L)//2]),'95%',len(L[int(len(L)*.95)]),'longest',len(L[-1])); print('\n'.join(L[-6:]))
    print(sum(os.path.getsize(x) for x in glob.glob(OUT+'p/*'))//1024,'KB')
run(collect)
