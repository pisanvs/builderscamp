// Light leaking around a closed door into a dark room: direct light through the gaps (with the slot's real
// angular cut-off), one diffuse bounce off the floor, a glossy floor, and single scattering in the air.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define W 585
#define H 1266
typedef struct { float x0,x1,y0,y1,depth,Ld,Ls; int nx,ny; } Gap;
static const float DW=0.41f, DH=2.0f;
static Gap gaps[4];
static int NG=4;
typedef struct { float x,y,z; } V;
static inline V v(float x,float y,float z){V a={x,y,z};return a;}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
// radiance leaving gap sample A toward P, times the geometry term dz*dA/r^2; out: unit dir A->P
static inline float gapL(const Gap*g,float ax,float ay,V P,V*d,float dA){
  float dx=P.x-ax,dy=P.y-ay,dz=P.z; if(dz<1e-4f) return 0; float r2=dx*dx+dy*dy+dz*dz,ir=1.f/sqrtf(r2);
  dx*=ir;dy*=ir;dz*=ir; d->x=dx;d->y=dy;d->z=dz; float t=g->depth/dz; float bx=ax-dx*t,by=ay-dy*t;
  float L=(bx>=g->x0&&bx<=g->x1&&by>=g->y0&&by<=g->y1)?g->Ld:g->Ls; return L*dz*dA/(r2+1e-5f);
}
// irradiance E on a surface point (normal n) and Phong-lobe sum S around R
static void gather(V P,V n,V R,float ns,int stride,float*E,float*S,float*vol){
  float e=0,s=0,vv=0;
  for(int k=0;k<NG;k++){const Gap*g=&gaps[k]; int nx=g->nx/stride<1?1:g->nx/stride, ny=g->ny/stride<1?1:g->ny/stride;
    float dA=(g->x1-g->x0)*(g->y1-g->y0)/(nx*ny);
    for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){ float ax=g->x0+(i+.5f)/nx*(g->x1-g->x0), ay=g->y0+(j+.5f)/ny*(g->y1-g->y0); V d;
      float w=gapL(g,ax,ay,P,&d,dA); if(w<=0) continue; vv+=w;
      float c=-(n.x*d.x+n.y*d.y+n.z*d.z); if(c<=0) continue; e+=w*c;
      float hx=R.x-d.x,hy=R.y-d.y,hz=R.z-d.z,hl=1.f/sqrtf(hx*hx+hy*hy+hz*hz+1e-9f); hx*=hl;hy*=hl;hz*=hl; float nh=n.x*hx+n.y*hy+n.z*hz, lh=-(d.x*hx+d.y*hy+d.z*hz); if(nh>0&&lh>0){ float f=1-lh; float F=0.05f+0.95f*f*f*f*f*f; s+=w*c*F*powf(nh,ns); } } }
  *E=e;*S=s;*vol=vv;
}
#define FX 72
#define FZ 40
static float FB[FZ][FX];
int main(){
  gaps[0]=(Gap){-DW,DW,0,0.012f,0.04f,1.0f,0.16f,128,5};          // under the door
  gaps[1]=(Gap){DW,DW+0.003f,0.012f,DH,0.04f,1.0f,0.10f,10,120};   // latch side
  gaps[2]=(Gap){-DW-0.002f,-DW,0.012f,DH,0.04f,0.0f,0.035f,3,64};// hinge side: no straight path, only a glow
  gaps[3]=(Gap){-DW,DW,DH,DH+0.003f,0.04f,0.0f,0.05f,40,2};      // top: blocked by the stop, faint
  // floor radiosity grid (direct only), x in [-3,3], z in [0,3]
  for(int j=0;j<FZ;j++)for(int i=0;i<FX;i++){ V P=v(-3+(i+.5f)/FX*6,0,(j+.5f)/FZ*3); float E,S,vl; gather(P,v(0,1,0),v(0,1,0),1,1,&E,&S,&vl); FB[j][i]=0.32f*E; }
  float *img=malloc(sizeof(float)*W*H*3), *leaf=malloc(sizeof(float)*W*H);
  V eye=v(0,1.0f,3.4f); const float X0=-1.109f,X1=1.109f,Y0=-2.2f,Y1=2.6f;
  #pragma omp parallel for schedule(dynamic,4)
  for(int py=0;py<H;py++){ unsigned rs=py*9781+7;
    for(int px=0;px<W;px++){
      float wx=X0+(px+.5f)/W*(X1-X0), wy=Y1-(py+.5f)/H*(Y1-Y0);
      V dir=v(wx-eye.x,wy-eye.y,-eye.z); float il=1.f/sqrtf(dot(dir,dir)); dir.x*=il;dir.y*=il;dir.z*=il;
      float tw=-eye.z/dir.z, tf=dir.y<0?-eye.y/dir.y:1e9f; int floorHit=tf<tw; float t=floorHit?tf:tw;
      V P=v(eye.x+dir.x*t,eye.y+dir.y*t,eye.z+dir.z*t); float diff=0,spec=0,emit=0; int onDoor=0;
      if(floorHit){ V n=v(0,1,0); float E,S,vl; gather(P,n,v(-dir.x,-dir.y,-dir.z),140,1,&E,&S,&vl);
        diff=0.32f/M_PI*E; spec=(148/(8*M_PI))*S; }
      else { // on the wall plane: a gap (seen directly), the door face, or the wall
        int g=-1; for(int k=0;k<NG;k++) if(P.x>=gaps[k].x0&&P.x<=gaps[k].x1&&P.y>=gaps[k].y0&&P.y<=gaps[k].y1) g=k;
        if(g>=0){ float tb=gaps[g].depth/(-dir.z); float bx=P.x+dir.x*tb,by=P.y+dir.y*tb; emit=(bx>=gaps[g].x0&&bx<=gaps[g].x1&&by>=gaps[g].y0&&by<=gaps[g].y1)?gaps[g].Ld:gaps[g].Ls; }
        else { onDoor=(fabsf(P.x)<DW&&P.y<DH&&P.y>0.012f); float alb=onDoor?0.20f:0.5f, b=0;
          for(int j=0;j<FZ;j++)for(int i=0;i<FX;i++){ float fx=-3+(i+.5f)/FX*6,fz=(j+.5f)/FZ*3; float dx=fx-P.x,dy=-P.y,dz=fz; float r2=dx*dx+dy*dy+dz*dz+1e-4f; float ir=1.f/sqrtf(r2);
            float cP=dz*ir, cF=-dy*ir; if(cF<=0) continue; b+=FB[j][i]*cP*cF/(M_PI*r2); }
          b*=(6.f/FX)*(3.f/FZ); diff=alb/M_PI*b;
          if(!onDoor){ float E,S,vl; gather(v(P.x,P.y,1e-3f),v(0,0,1),v(0,0,1),1,2,&E,&S,&vl); diff+=alb/M_PI*E; } } }
      // air: single scattering along the view ray
      float vol=0; const int NS=20; for(int s=0;s<NS;s++){ rs=rs*1664525u+1013904223u; float u=(s+(rs>>8)/16777216.f)/NS; float ts=u*t;
        V Q=v(eye.x+dir.x*ts,eye.y+dir.y*ts,eye.z+dir.z*ts); float E,S,vl; gather(Q,v(0,0,1),v(0,0,1),1,3,&E,&S,&vl); vol+=vl; }
      vol*=t/NS*0.045f/(4*M_PI);
      float*o=img+3*(py*W+px); o[0]=diff+spec; o[1]=emit; o[2]=vol; leaf[py*W+px]=onDoor;
    } }
  FILE*f=fopen("door.raw","wb"); fwrite(img,sizeof(float),W*H*3,f); fclose(f); f=fopen("mask.raw","wb"); fwrite(leaf,sizeof(float),W*H,f); fclose(f); return 0;
}
