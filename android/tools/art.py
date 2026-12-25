"""Draws the pieces the widget is made of with the web app's own code: wood, mat, stones, ink marks, bowl lid -> app/assets/art"""
import base64, os
from common import ASSETS, run
OUT=os.path.join(ASSETS,'art')
JS="""()=>{const G=GoBoard,U=2.125,C=57,R=C*0.476,out={};const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c},png=c=>c.toDataURL('image/png'),jpg=(c,q)=>c.toDataURL('image/jpeg',q||0.93);
 for(const [k,night] of [['l',false],['d',true]]){
  out['wood-'+k+'.jpg']=jpg(G.wood(559,559,7+9*31,night));
  document.documentElement.dataset.theme=night?'dark':'light';UI.textures();
  // stones: 3 black ones, then 11 white ones, one row
  const S=Math.ceil(R+2)*2,sh=mk(S*14,S),x=sh.getContext('2d');for(let i=0;i<3;i++)x.drawImage(G.stone(1,R,i*3,night).cv,i*S,0);for(let i=0;i<11;i++)x.drawImage(G.stone(2,R*0.985,i,night).cv,(i+3)*S+(S-G.stone(2,R*0.985,i,night).cv.width)/2,(S-G.stone(2,R*0.985,i,night).cv.height)/2);out['stones-'+k+'.png']=png(sh);out.S=S;
  out['shade-'+k+'.png']=png(G.shade(R,night).cv);out.SH=G.shade(R,night).cv.width;
  // the marks a teacher makes, 64 px each: best good slow mistake blunder
  const m=mk(64*5,64),y=m.getContext('2d');['best','good','slow','mistake','blunder'].forEach((q,i)=>{const o=UI.mark(q,32);y.drawImage(o,0,0,o.width,o.height,i*64,0,64,64)});out['marks-'+k+'.png']=png(m);
 }
 // ink on the board, 76 px each: 3 rings, 3 small rings, 2 crosses
 const T=76,i=mk(T*8,T),z=i.getContext('2d'),w=Math.max(1.6*U,C*0.068);for(let j=0;j<3;j++)G.inkRing(z,T*j+T/2,T/2,C*0.55,w*1.1,G.INK,j*7+3);for(let j=0;j<3;j++)G.inkRing(z,T*(j+3)+T/2,T/2,C*0.36,w*1.2,G.INK,j*5+8);for(let j=0;j<2;j++)G.inkX(z,T*(j+6)+T/2,T/2,C*0.22,w*1.25,G.INK,j*9+2);out['ink.png']=png(i);
 const l=UI.lid(0,1),n=mk(98,49),q=n.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(l,0,0,98,49);out['lid.png']=png(n);out.lid=[l.width,l.height];
 return out}"""
WEAVE="""async()=>{const r=getComputedStyle(document.documentElement).getPropertyValue('--weave');const u=/url\\("?([^")]+)/.exec(r)[1];const im=new Image();im.src=u;await im.decode();const c=document.createElement('canvas');c.width=189;c.height=559;const x=c.getContext('2d');x.imageSmoothingQuality='high';for(let a=0;a<189;a+=510)for(let b=0;b<559;b+=382)x.drawImage(im,a,b,510,382.5);return c.toDataURL('image/jpeg',0.93)}"""
async def draw(p):
    o=await p.evaluate(JS); print({k:v for k,v in o.items() if not isinstance(v,str)})
    for t,k in (('light','l'),('dark','d')): await p.evaluate("t=>{document.documentElement.dataset.theme=t;UI.textures()}",t); o['weave-'+k+'.jpg']=await p.evaluate(WEAVE)
    for k,v in o.items():
        if isinstance(v,str): d=base64.b64decode(v.split(',')[1]); open(os.path.join(OUT,k),'wb').write(d); print(k,len(d)//1024,'KB')
run(draw,352,339,2.125)
