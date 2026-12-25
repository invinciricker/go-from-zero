/* Tiny KataGo-v8 network inference for WebAssembly SIMD.
   NHWC float32, 3x3 convolutions via Winograd F(3x3,3x3). */
#include <wasm_simd128.h>
#include <stdint.h>
#include <stddef.h>
typedef v128_t V;
#define LD(p) wasm_v128_load(p)
#define ST(p,v) wasm_v128_store(p,v)
#define ADD wasm_f32x4_add
#define SUB wasm_f32x4_sub
#define MUL wasm_f32x4_mul
#define SPL wasm_f32x4_splat
#ifdef __wasm_relaxed_simd__
#define MADD(acc,a,b) wasm_f32x4_relaxed_madd(a,b,acc)
#else
#define MADD(acc,a,b) wasm_f32x4_add(acc, wasm_f32x4_mul(a,b))
#endif
#define EXPORT(n) __attribute__((export_name(#n)))

extern unsigned char __heap_base;
static uint32_t hp = 0;
static void *alloc(size_t n){
  if(!hp) hp = ((uint32_t)&__heap_base + 63) & ~63u;
  uint32_t p = hp; hp = (hp + n + 63) & ~63u;
  uint32_t need = hp, have = __builtin_wasm_memory_size(0) * 65536u;
  if(need > have) __builtin_wasm_memory_grow(0, (need - have + 65535) / 65536);
  return (void*)p;
}
EXPORT(alloc_bytes) uint32_t alloc_bytes(uint32_t n){ return (uint32_t)alloc(n); }

#define MAXN 19
#define MAXA (MAXN*MAXN)
#define NIN 22
#define NGL 19

typedef struct { int ic, oc; float *w; } Wino;   /* w[25][oc/16][ic][16] */
typedef struct { int ic, oc; float *w; } Mat;    /* w[oc/16][ic][16] (oc multiple of 16) */
typedef struct { int n; float *s, *b; } BN;
typedef struct { int gp; BN b1; Wino c1; Wino gc; BN gb; float *gm; int gi, go; BN b2; Wino c2; } Block;

static int C, NB;
static float *conv1w;  /* [5][5][22][C] */
static float *gin;     /* [19][C] */
static Block blk[24];
static BN tip, g1b, p1b, v1b;
static Mat p1, g1, v1;
static float *g2b, *p2, *g2p, *v2, *v2bias, *v3, *v3b, *sv3, *sv3b, *own;
static int v2n;

static float *in_sp, *in_gl, *out_pol, *out_val, *out_own;
static float *trunk, *t1, *t2, *t3, *wi, *wo;
static float *mp; /* read pointer during load */

static float *take(int n){ float *r = mp; mp += n; return r; }
static BN takeBN(int n){ BN b; b.n = n; b.s = alloc(n*4); b.b = alloc(n*4); float *s = take(n), *o = take(n); for(int i=0;i<n;i++){ b.s[i]=s[i]; b.b[i]=o[i]; } return b; }
static float *takeCopy(int n){ float *s = take(n), *d = alloc(n*4); for(int i=0;i<n;i++) d[i]=s[i]; return d; }

static const float G[5][3] = {{0.5f,0,0},{-0.5f,-0.5f,-0.5f},{-1.f/6,1.f/6,-1.f/6},{1.f/6,1.f/3,2.f/3},{0,0,1}};
static Wino takeWino(int ic, int oc){
  float *k = take(9*ic*oc); /* y,x,ic,oc */
  Wino W; W.ic = ic; W.oc = oc; W.w = alloc(25*ic*oc*4);
  for(int i=0;i<ic;i++) for(int o=0;o<oc;o++){
    float t[5][3];
    for(int a=0;a<5;a++) for(int x=0;x<3;x++){ float s=0; for(int y=0;y<3;y++) s += G[a][y]*k[((y*3+x)*ic+i)*oc+o]; t[a][x]=s; }
    for(int a=0;a<5;a++) for(int b=0;b<5;b++){ float s=0; for(int x=0;x<3;x++) s += t[a][x]*G[b][x];
      W.w[(size_t)(a*5+b)*ic*oc + (o/16)*ic*16 + i*16 + (o&15)] = s; }
  }
  return W;
}
static Mat takeMat(int ic, int oc){
  float *k = take(ic*oc); Mat M; M.ic=ic; M.oc=oc; M.w = alloc(ic*oc*4);
  for(int i=0;i<ic;i++) for(int o=0;o<oc;o++) M.w[(o/16)*ic*16 + i*16 + (o&15)] = k[i*oc+o];
  return M;
}

/* out[r][oc] = in[r][ic] * w ; strides in floats */
static void gemm(const float *in, int rows, int ic, const float *w, int oc, float *out){
  int nb = oc/16;
  for(int b=0;b<nb;b++){
    const float *wb = w + (size_t)b*ic*16; int r = 0;
    for(; r+3<=rows; r+=3){
      const float *i0=in+(size_t)r*ic, *i1=i0+ic, *i2=i1+ic; const float *ww=wb;
      V a0=SPL(0),a1=a0,a2=a0,a3=a0,b0=a0,b1=a0,b2=a0,b3=a0,c0=a0,c1=a0,c2=a0,c3=a0;
      for(int i=0;i<ic;i++, ww+=16){
        V w0=LD(ww),w1=LD(ww+4),w2=LD(ww+8),w3=LD(ww+12);
        V x=wasm_v128_load32_splat(i0+i);
        a0=MADD(a0,x,w0);a1=MADD(a1,x,w1);a2=MADD(a2,x,w2);a3=MADD(a3,x,w3);
        x=wasm_v128_load32_splat(i1+i);
        b0=MADD(b0,x,w0);b1=MADD(b1,x,w1);b2=MADD(b2,x,w2);b3=MADD(b3,x,w3);
        x=wasm_v128_load32_splat(i2+i);
        c0=MADD(c0,x,w0);c1=MADD(c1,x,w1);c2=MADD(c2,x,w2);c3=MADD(c3,x,w3);
      }
      float *o=out+(size_t)r*oc+b*16; ST(o,a0);ST(o+4,a1);ST(o+8,a2);ST(o+12,a3);
      o+=oc; ST(o,b0);ST(o+4,b1);ST(o+8,b2);ST(o+12,b3);
      o+=oc; ST(o,c0);ST(o+4,c1);ST(o+8,c2);ST(o+12,c3);
    }
    for(; r<rows; r++){
      const float *i0=in+(size_t)r*ic; const float *ww=wb; V a0=SPL(0),a1=a0,a2=a0,a3=a0;
      for(int i=0;i<ic;i++, ww+=16){ V x=wasm_v128_load32_splat(i0+i);
        a0=MADD(a0,x,LD(ww));a1=MADD(a1,x,LD(ww+4));a2=MADD(a2,x,LD(ww+8));a3=MADD(a3,x,LD(ww+12)); }
      float *o=out+(size_t)r*oc+b*16; ST(o,a0);ST(o+4,a1);ST(o+8,a2);ST(o+12,a3);
    }
  }
}

static V zpad[64]; /* zero row for off-board reads, up to 256 channels */

static inline void fwd(V d0,V d1,V d2,V d3,V d4,V*o,int s){
  V two=SPL(2.f), thr=SPL(3.f);
  V a=SUB(d3,d1);                       /* d3-d1 */
  o[0]=ADD(a, MUL(two,SUB(d0,d2)));     /* 2d0-d1-2d2+d3 */
  o[s]=SUB(SUB(d3,d2),MUL(two,d1));
  o[2*s]=ADD(SUB(d3,MUL(thr,d2)),MUL(two,d1));
  o[3*s]=a;
  o[4*s]=SUB(SUB(d4,d2),MUL(two,a));    /* 2d1-d2-2d3+d4 */
}

/* 3x3 same-padding conv, out = conv(in) (or out += when add) */
static void conv3(const float *in, int N, const Wino *W, float *out, int add){
  int ic=W->ic, oc=W->oc, T=(N+2)/3, nt=T*T;
  for(int ty=0;ty<T;ty++) for(int tx=0;tx<T;tx++){
    int t=ty*T+tx; const float *src[25];
    for(int a=0;a<5;a++) for(int b=0;b<5;b++){ int y=ty*3-1+a, x=tx*3-1+b;
      src[a*5+b] = (y<0||x<0||y>=N||x>=N) ? 0 : in+(size_t)(y*N+x)*ic; }
    for(int c=0;c<ic;c+=4){
      V d[25], e[25], z=SPL(0);
      for(int k=0;k<25;k++) d[k] = src[k] ? LD(src[k]+c) : z;
      for(int b=0;b<5;b++) fwd(d[b],d[5+b],d[10+b],d[15+b],d[20+b],e+b,5);
      for(int a=0;a<5;a++){ V o[5]; fwd(e[a*5],e[a*5+1],e[a*5+2],e[a*5+3],e[a*5+4],o,1);
        for(int b=0;b<5;b++) ST(wi+((size_t)(a*5+b)*nt+t)*ic+c, o[b]); }
    }
  }
  for(int f=0;f<25;f++) gemm(wi+(size_t)f*nt*ic, nt, ic, W->w+(size_t)f*ic*oc, oc, wo+(size_t)f*nt*oc);
  V two=SPL(2.f), four=SPL(4.f);
  for(int ty=0;ty<T;ty++) for(int tx=0;tx<T;tx++){
    int t=ty*T+tx;
    for(int c=0;c<oc;c+=4){
      V m[25], u[15];
      for(int f=0;f<25;f++) m[f]=LD(wo+((size_t)f*nt+t)*oc+c);
      for(int b=0;b<5;b++){ V m0=m[b],m1=m[5+b],m2=m[10+b],m3=m[15+b],m4=m[20+b]; V s=ADD(m1,m2);
        u[b]=ADD(ADD(m0,s),m3); u[5+b]=ADD(SUB(m1,m2),MUL(two,m3)); u[10+b]=ADD(ADD(s,MUL(four,m3)),m4); }
      for(int a=0;a<3;a++){ int y=ty*3+a; if(y>=N) break;
        V m0=u[a*5],m1=u[a*5+1],m2=u[a*5+2],m3=u[a*5+3],m4=u[a*5+4]; V s=ADD(m1,m2); V o[3];
        o[0]=ADD(ADD(m0,s),m3); o[1]=ADD(SUB(m1,m2),MUL(two,m3)); o[2]=ADD(ADD(s,MUL(four,m3)),m4);
        for(int b=0;b<3;b++){ int x=tx*3+b; if(x>=N) break; float *p=out+(size_t)(y*N+x)*oc+c;
          ST(p, add ? ADD(LD(p),o[b]) : o[b]); } }
    }
  }
}

static void bnrelu(const float *in, int A, const BN *b, float *out){
  int n=b->n; V z=SPL(0);
  for(int i=0;i<A;i++){ const float *p=in+(size_t)i*n; float *q=out+(size_t)i*n;
    for(int c=0;c<n;c+=4) ST(q+c, wasm_f32x4_pmax(z, ADD(MUL(LD(p+c),LD(b->s+c)),LD(b->b+c)))); }
}
static void gpool(const float *in, int A, int n, int N, float *out, int vh){
  /* [mean, mean*scale, max]  (value head: third is 0..., handled by caller) */
  for(int c=0;c<n;c++){ float s=0,m=-1; for(int i=0;i<A;i++){ float x=in[(size_t)i*n+c]; s+=x; if(x>m) m=x; }
    float mean=s/A, d=(float)N-14.f; out[c]=mean; out[n+c]=mean*d*0.1f;
    out[2*n+c]= vh ? mean*(d*d*0.01f-0.1f) : m; }
}
static void matmul(const float *in, int ic, const float *w, int oc, float *out){
  for(int o=0;o<oc;o++) out[o]=0;
  for(int i=0;i<ic;i++){ float x=in[i]; if(x==0) continue; for(int o=0;o<oc;o++) out[o]+=x*w[i*oc+o]; }
}

EXPORT(load_model) int load_model(float *p, int nb, int ch, const int32_t *kinds, int v2n_){
  mp=p; NB=nb; C=ch; v2n=v2n_;
  conv1w=takeCopy(5*5*NIN*C); gin=takeCopy(NGL*C);
  for(int i=0;i<nb;i++){ Block *b=&blk[i]; int gpn=kinds[i]; b->gp=gpn;
    int mid = gpn ? C-gpn : C;
    b->b1=takeBN(C); b->c1=takeWino(C,mid);
    if(gpn){ b->gc=takeWino(C,gpn); b->gb=takeBN(gpn); b->gi=3*gpn; b->go=mid; b->gm=takeCopy(3*gpn*mid); }
    b->b2=takeBN(mid); b->c2=takeWino(mid,C); }
  tip=takeBN(C);
  p1=takeMat(C,32); g1=takeMat(C,32); g1b=takeBN(32); g2b=takeCopy(96*32); p1b=takeBN(32); p2=takeCopy(32); g2p=takeCopy(96);
  v1=takeMat(C,32); v1b=takeBN(32); v2=takeCopy(96*v2n); v2bias=takeCopy(v2n); v3=takeCopy(v2n*3); v3b=takeCopy(3); sv3=takeCopy(v2n*4); sv3b=takeCopy(4); own=takeCopy(32);
  in_sp=alloc(MAXA*NIN*4); in_gl=alloc(NGL*4); out_pol=alloc((MAXA+1)*4); out_val=alloc(16*4); out_own=alloc(MAXA*4);
  trunk=alloc(MAXA*C*4); t1=alloc(MAXA*C*4); t2=alloc(MAXA*C*4); t3=alloc(MAXA*C*4);
  wi=alloc((size_t)25*49*C*4); wo=alloc((size_t)25*49*C*4);
  return (int)(mp-p);
}
EXPORT(p_in) float *p_in(void){return in_sp;}
EXPORT(p_gl) float *p_gl(void){return in_gl;}
EXPORT(p_pol) float *p_pol(void){return out_pol;}
EXPORT(p_val) float *p_val(void){return out_val;}
EXPORT(p_own) float *p_own(void){return out_own;}

EXPORT(evaluate) void evaluate(int N){
  int A=N*N; float bias[256], pool[400], g[256];
  matmul(in_gl,NGL,gin,C,bias);
  for(int i=0;i<A;i++) for(int c=0;c<C;c+=4) ST(trunk+(size_t)i*C+c, LD(bias+c));
  /* sparse 5x5 first conv */
  for(int y=0;y<N;y++) for(int x=0;x<N;x++){ const float *f=in_sp+(y*N+x)*NIN;
    for(int k=0;k<NIN;k++){ float v=f[k]; if(v==0) continue; V vv=SPL(v);
      for(int dy=-2;dy<=2;dy++){ int oy=y-dy; if(oy<0||oy>=N) continue;
        for(int dx=-2;dx<=2;dx++){ int ox=x-dx; if(ox<0||ox>=N) continue;
          const float *w=conv1w+(size_t)(((dy+2)*5+dx+2)*NIN+k)*C; float *o=trunk+(size_t)(oy*N+ox)*C;
          for(int c=0;c<C;c+=4) ST(o+c, MADD(LD(o+c),vv,LD(w+c))); } } } }
  for(int b=0;b<NB;b++){ Block *B=&blk[b];
    bnrelu(trunk,A,&B->b1,t1); conv3(t1,N,&B->c1,t2,0);
    if(B->gp){ conv3(t1,N,&B->gc,t3,0); bnrelu(t3,A,&B->gb,t3); gpool(t3,A,B->gp,N,pool,0); matmul(pool,B->gi,B->gm,B->go,g);
      int n=B->go; for(int i=0;i<A;i++){ float *o=t2+(size_t)i*n; for(int c=0;c<n;c+=4) ST(o+c, ADD(LD(o+c),LD(g+c))); } }
    bnrelu(t2,A,&B->b2,t2); conv3(t2,N,&B->c2,trunk,1);
  }
  bnrelu(trunk,A,&tip,t1);
  gemm(t1,A,C,p1.w,32,t2); gemm(t1,A,C,g1.w,32,t3); bnrelu(t3,A,&g1b,t3); gpool(t3,A,32,N,pool,0);
  matmul(pool,96,g2b,32,g);
  for(int i=0;i<A;i++){ float *o=t2+i*32; for(int c=0;c<32;c+=4) ST(o+c, ADD(LD(o+c),LD(g+c))); }
  bnrelu(t2,A,&p1b,t2);
  for(int i=0;i<A;i++){ float s=0; for(int c=0;c<32;c++) s+=t2[i*32+c]*p2[c]; out_pol[i]=s; }
  { float s=0; for(int c=0;c<96;c++) s+=pool[c]*g2p[c]; out_pol[A]=s; }
  gemm(t1,A,C,v1.w,32,t2); bnrelu(t2,A,&v1b,t2); gpool(t2,A,32,N,pool,1);
  matmul(pool,96,v2,v2n,g); for(int i=0;i<v2n;i++){ g[i]+=v2bias[i]; if(g[i]<0) g[i]=0; }
  matmul(g,v2n,v3,3,out_val); for(int i=0;i<3;i++) out_val[i]+=v3b[i];
  matmul(g,v2n,sv3,4,out_val+3); for(int i=0;i<4;i++) out_val[3+i]+=sv3b[i];
  for(int i=0;i<A;i++){ float s=0; for(int c=0;c<32;c++) s+=t2[i*32+c]*own[c]; out_own[i]=s; }
}
