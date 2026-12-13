// The same dark room, but the door is swinging open (inward, hinged on the left): for each angle, the light that
// reaches the floor from the bright side through the part of the doorway the leaf no longer blocks, with a glossy floor.
// Low resolution on purpose: this light is smooth; the crisp edges are drawn live on the page.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define W 195
#define H 422
#define NF 20
typedef struct { float x,y,z; } V;
static const float DW=0.41f, DH=2.0f;
int main(){
  const float X0=-1.109f,X1=1.109f,Y0=-2.2f,Y1=2.6f; V eye={0,1.0f,3.4f};
  float *out=malloc(sizeof(float)*W*H*NF);
  for(int f=0;f<NF;f++){ float th=(80.f*powf((f+1.f)/NF,1.5f))*M_PI/180.f, ct=cosf(th), st=sinf(th);
    #pragma omp parallel for schedule(dynamic,4)
    for(int py=0;py<H;py++)for(int px=0;px<W;px++){
      float wx=X0+(px+.5f)/W*(X1-X0), wy=Y1-(py+.5f)/H*(Y1-Y0); float val=0;
      V dir={wx-eye.x,wy-eye.y,-eye.z}; float il=1.f/sqrtf(dir.x*dir.x+dir.y*dir.y+dir.z*dir.z); dir.x*=il;dir.y*=il;dir.z*=il;
      if(dir.y<0){ float tf=-eye.y/dir.y, tw=-eye.z/dir.z; if(tf<tw){ // floor point in the dark room
        V P={eye.x+dir.x*tf,0,eye.z+dir.z*tf}; float e=0,s=0; const int NX=110,NY=56; float dA=(2*DW)*DH/(NX*NY);
        for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){ float ax=-DW+(i+.5f)/NX*2*DW, ay=(j+.5f)/NY*DH;
          float dx=ax-P.x,dy=ay,dz=-P.z; float r2=dx*dx+dy*dy+dz*dz,ir=1.f/sqrtf(r2); dx*=ir;dy*=ir;dz*=ir;   // P -> A, heading into the bright side
          // does the ray, continuing past the doorway, hit the leaf? leaf plane through the hinge line, normal (st,0,ct)
          float den=st*dx+ct*dz; int blocked=0; if(fabsf(den)>1e-6f){ float t=-(st*(ax+DW))/den; if(t>0){ float qx=ax+dx*t,qy=ay+dy*t,qz=dz*t; float u=(qx+DW)*ct-qz*st; if(u>=0&&u<=2*DW&&qy>=0.012f&&qy<=DH) blocked=1; } }
          if(blocked) continue; float cA=-dz, cP=dy; if(cA<=0||cP<=0) continue; float w=cA*dA/(r2+1e-4f); e+=w*cP;
          float hx=dx-dir.x,hy=dy-dir.y,hz=dz-dir.z,hl=1.f/sqrtf(hx*hx+hy*hy+hz*hz+1e-9f); float nh=hy*hl, lh=(dx*hx+dy*hy+dz*hz)*hl; if(nh>0&&lh>0){ float q=1-lh; float F=0.05f+0.95f*q*q*q*q*q; s+=w*cP*F*powf(nh,140); } }
        val=0.32f/M_PI*e+(148/(8*M_PI))*s; } }
      out[(f*H+py)*W+px]=val; }
    fprintf(stderr,"frame %d angle %.1f\n",f,th*180/M_PI); }
  FILE*fp=fopen("open.raw","wb"); fwrite(out,sizeof(float),W*H*NF,fp); fclose(fp); return 0; }
