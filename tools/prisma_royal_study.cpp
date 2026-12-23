// Original Babilonia reference scene. Build against a local Prisma checkout;
// no Prisma library files are included in this project or served to clients.
#include <prisma/render.hpp>
#include <prisma/optics.hpp>
#include <cmath>
#include <iostream>
using namespace prisma;
static float lin(float x){x/=255.f;return x<=.04045f?x/12.92f:powf((x+.055f)/1.055f,2.4f);}
static V rgb(float r,float g,float b){return {lin(r),lin(g),lin(b)};}
static void ball(Mesh &m,V c,int id){
  const int R=40,S=80;
  int top=m.put({c+V(0,1,0),V(0,1,0),V(0,1,0),V(float(id))});
  int start=m.points.size();
  for(int j=1;j<R;j++){float a=pi*j/R;for(int i=0;i<S;i++){float t=tau*i/S;V n(sinf(a)*cosf(t),cosf(a),sinf(a)*sinf(t));m.put({c+n,n,n,V(float(id))});}}
  int bottom=m.put({c+V(0,-1,0),V(0,-1,0),V(0,-1,0),V(float(id))});
  for(int i=0;i<S;i++){int k=(i+1)%S;m.face(top,start+k,start+i,Solid);for(int j=0;j<R-2;j++)m.quad(start+j*S+i,start+j*S+k,start+(j+1)*S+k,start+(j+1)*S+i,Solid);m.face(bottom,start+(R-2)*S+i,start+(R-2)*S+k,Solid);}
}
int main(int argc,char**argv){
 if(argc!=2)return 1;
 Mesh mesh;
 ball(mesh,{-2.35f,1.2f,0},0);ball(mesh,{0,1.2f,0},1);ball(mesh,{2.35f,1.2f,0},2);
 for(V p:{V(-12,0,-12),V(-12,0,12),V(12,0,12),V(12,0,-12)})mesh.put({p,{0,1,0},p,V(3)});
 int k=mesh.points.size()-4;mesh.quad(k,k+1,k+2,k+3,Solid);mesh.build();
 const auto mat=[](const Vertex &v,Kind,bool){
  int i=int(v.attr.x+.5f);float w=.5f+.5f*sinf(v.local.x*17+2*sinf(v.local.z*13))*cosf(v.local.y*11);
  if(i==0)return Surface{V(.003f),rgb(206,174,128)*(.94f+.08f*w),.39f+.16f*w};
  if(i==1)return Surface{rgb(31,29,25),rgb(155,124,94)*(.83f+.17f*w),.49f+.16f*w};
  if(i==2){float vein=expf(-sq(sinf((v.local.x+v.local.y*.8f)*12+2*sinf(v.local.z*7))*7));return Surface{rgb(200-25*vein,191-23*vein,173-20*vein),V(.04f),.57f+.08f*w};}
  return Surface{rgb(110,101,87),V(.04f),.85f};
 };
 const auto environment=[](Ray r,float rough){
  V d=r.d;float sky=.5f+.5f*d.y;
  V color=mix(V(.15f,.13f,.11f),V(.7f,.76f,.83f),sky);
  // Two broad soft daylight windows, one warm reflected light.
  for(auto [l,e]:{std::pair{unit(V(-.7f,.8f,.9f)),V(2.4f,2.25f,2.0f)},std::pair{unit(V(.8f,.45f,.3f)),V(.85f,.88f,.9f)}}){
   float width=.055f+.65f*rough*rough;color+=e*expf(-(1-sat(dot(l,d)))/width)*(.8f-.32f*rough);
  }
  return color;
 };
 const auto direct=[&](const Vertex &v,V n){
  V d=unit(V(-.7f,.8f,.9f));float intensity=.23f+.82f*sat(dot(d,n));if(mesh.trace({v.p+n*.001f,d}).id>=0)intensity*=.54f;
  return V(intensity)*V(1.0f,.97f,.91f);
 };
 Lens cam({0,3.2f,11.5f},{0,1.05f,0},39,0);
 constexpr int W=720;
 auto frame=integrate(W,16,std::min(8,defaultWorkers()),[&](int x,int y,const Samples&s){return transport(mesh,cam.ray((x+s.at(0))/W,(y+s.at(1))/W,s),mat,environment,direct);});
 save(frame.linear,W,W,argv[1]);std::cout<<"Material study: "<<frame.samples<<" samples\n";
}
