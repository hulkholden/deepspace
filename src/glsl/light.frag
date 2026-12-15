uniform sampler2D paint, surface, lights, depth, reflection, haze;
uniform highp sampler2DShadow atlas;
uniform samplerCube environment;
uniform mat4 invVP;
uniform highp sampler2D shadowData, trench;
uniform float time;
uniform vec4 center[COUNT], power[COUNT];
uniform vec3 eye, forward;
uniform vec2 viewport;
uniform bool mirror, probe;
uniform float lamp, lens;
varying vec2 vUv;

vec3 reconstruct(vec2 uv) {
  vec4 q=invVP*vec4(vec3(uv,texture(depth,uv).r)*2.-1.,1.);
  return q.xyz/q.w;
}
// Screen-space contact shadows, with a world-space radius.
float ambientOcclusion(vec3 p,vec3 n,float dist){
  float obscured=0.;
  float spin=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  vec2 v=vec2(sin(spin),cos(spin));
  const int samples=18;
  for(int i=0;i<samples;i++){
    float t=(float(i)+.5)/float(samples);
    vec2 offset=v*(1.8+clamp(.37*viewport.y*lens/dist,8.,160.)*t*t);
    vec3 delta=reconstruct(vUv+offset/viewport)-p;
    float d=length(delta);
    float cosine=dot(n,delta)/(d+.001);
    obscured+=max(0.,cosine-.105)*(1.-smoothstep(.045,.38,d));
    v=mat2(-.7374,.67549,-.67549,-.7374)*v;
  }
  return pow(clamp(1.-obscured*2.18/float(samples),.1,1.),1.7);
}
float shadow(int i,vec3 p,vec3 n,float NoL, float dist){
  mat4 matrix=mat4(texelFetch(shadowData,ivec2(0,i),0),texelFetch(shadowData,ivec2(1,i),0),
    texelFetch(shadowData,ivec2(2,i),0),texelFetch(shadowData,ivec2(3,i),0));
  vec4 q=matrix*vec4(p+n*(.003+.0025*dist)*(1.2-NoL),1.);
  if(q.w<=0.) return 0.;
  vec3 ndc=q.xyz/q.w;
  float edge=max(abs(ndc.x),abs(ndc.y));
  if(edge>.99 || ndc.z>1.) return 0.;
  vec2 uv=(vec2(i%6,i/6)+(ndc.xy*.5+.5))/6.;
  float z=ndc.z*.5+.5-.00015;
  float pcf=0.;
  vec2 v=vec2(.38,1.12)/3072.;
  for(int k=0;k<4;k++) {
    pcf+=texture(atlas,vec3(uv+v,z));
    v=vec2(v.y,-v.x);
  }
  return .25*pcf*(1.-smoothstep(.71,1.,edge));
}
const float pi=3.14159265;
vec3 brdf(vec3 l,vec3 v,vec3 n,float nv,vec3 diff,vec3 f0,float r,float radius){
  vec3 h=normalize(l+v);
  float nl=max(dot(n,l),0.);
  float nh=max(dot(n,h),0.);
  float vh=max(dot(v,h),0.);
  float a=min(1.,r*r+radius);
  float a2=a*a;
  float d=nh*nh*(a2-1.)+1.;
  float D=a2/(pi*d*d);
  float vis=.5/(nl*mix(nv,1.,a)+nv*mix(nl,1.,a)+.0001);
  vec3 F=mix(f0,vec3(1.),pow(1.-vh,5.));
  return nl*(diff/pi + D*vis*F);
}
vec3 wellLight(vec3 p,vec3 n,vec3 v,float nv,vec3 diff,vec3 f0,float rough) {
  int bay=int(floor((6.4-p.z)/1.1+.5));
  if(bay<0||bay>=textureSize(trench,0).y) return vec3(0.);
  vec3 sum=vec3(0.);
  for(int i=0;i<3;i++){
    vec4 bar=texelFetch(trench,ivec2(i*2,bay),0);
    if(bar.w<=0.) break;
    vec4 lamp=texelFetch(trench,ivec2(i*2+1,bay),0);
    vec3 delta=bar.xyz-p;
    delta.z-=clamp(delta.z,-bar.w,bar.w);
    float d2=dot(delta,delta);
    float d=sqrt(d2+.000001);
    float flux=.042*(1.-smoothstep(.18,.46,d))/(.003+d2);
    sum+=brdf(delta/d,v,n,nv,diff,f0,rough,lamp.a/(d+.017))*lamp.rgb*flux;
    // Diffuse return from the underside of the aluminium frame catches
    // the top of the pipework even where the tube is alongside a hose.
    vec3 bounce=normalize(vec3(delta.x,.025,.104));
    float rim=(1.-smoothstep(.03,.32,d))*(1.-smoothstep(-.026,.003,p.y));
    sum+=brdf(bounce,v,n,nv,diff,f0,rough,.23)*rim*(lamp.rgb*.28+vec3(.053,.091,.124));
  }
  return sum;
}
// Depth weights keep the halo behind close silhouettes and grating edges.
vec3 fogLight(float dist){
  ivec2 size=textureSize(haze,0);
  vec2 point=vUv*vec2(size)-.5, f=fract(point);
  ivec2 base=ivec2(floor(point));
  vec4 sum=vec4(0.);
  for(int i=0;i<4;i++){
    ivec2 d=ivec2(i%2,i/2);
    vec2 w=mix(1.-f,f,vec2(d));
    vec4 h=texelFetch(haze,clamp(base+d,ivec2(0),size-1),0);
    float dz=abs(dist-h.a);
    sum+=vec4(h.rgb,1.)*w.x*w.y/(1.+dz*dz*14.);
  }
  return sum.rgb/max(.09,sum.w);
}
void main(){
  vec3 p=reconstruct(vUv);
  vec3 V=eye-p;
  float dist=length(V);
  V/=dist;
  vec4 a=texture(paint,vUv), b=texture(surface,vUv), e=texture(lights,vUv);
  vec3 N=normalize(b.rgb*2.-1.);
  float nv=max(.001,dot(N,V));
  float rough=a.a;
  vec3 base=a.rgb*a.rgb;
  vec3 diffuse=base*(1.-b.a);
  vec3 f0=mix(vec3(.04),base,b.a);
  float ao=mirror || probe ? 1. : ambientOcclusion(p,N,dist);
  vec3 lit=vec3(0.);
  for(int i=0;i<COUNT;i++){
    vec3 d=center[i].xyz-p;
    float d2=dot(d,d);
    float r2=center[i].w;
#ifdef GALLERY
    // High-output fixtures remain visible in the polished deck well
    // beyond their diffuse cutoff. Evaluate the specular lobe alone.
    if(e.a>.8 && power[i].a>0. && d2>1. && d2<324. && r2>3.){
      float len=sqrt(d2);
      float weight=smoothstep(1.,5.,len)*(1.-smoothstep(12.,18.,len));
      weight*=mix(.28,1.34,smoothstep(.15,.92,power[i].r-power[i].b));
      lit+=brdf(d/len,V,N,nv,vec3(0.),f0,rough,power[i].a/len)*power[i].rgb*weight/d2;
    }
#endif
    if(d2>r2 || dot(N,d)<0.) continue;
    float len=sqrt(d2);
    vec3 L=d/len;
    float energy=1.-d2/r2;
    energy*=energy/(d2+.14);
    if(power[i].a>0.) energy*=shadow(i,p,N,dot(N,L),len);
    if(power[i].r>power[i].b*1.5) energy*=.96+.105*sin(time*2.3+float(i));
    if(energy>0.) lit+=brdf(L,V,N,nv,diffuse,f0,rough,abs(power[i].a)/(len+.32))*power[i].rgb*energy;
  }
#ifndef GALLERY
  if(p.y<.016 && abs(p.x)<.54){
    lit*=mix(.15,1.,smoothstep(-.06,.007,p.y));
    lit+=wellLight(p,N,V,nv,diffuse,f0,rough);
  }
#endif
  if(lamp>.0 && !probe){
    vec3 l=eye-p;
    if(mirror) l.y-=2.*eye.y;
    vec3 lightDir=forward;
    if(mirror) lightDir.y*=-1.;
    float spot=max(0.,dot(-normalize(l),lightDir));
    float spread=pow(spot,20.)+pow(spot,5.)*.09;
    lit+=brdf(normalize(l),V,N,nv,diffuse,f0,rough,.065)*lamp*vec3(1.,.92,.77)*spread/(.4+dot(l,l));
  }
  vec3 R=reflect(-V,N);
  vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
  vec3 ambient=vec3(.125,.153,.197)*(.85+.20*N.y);
#ifdef GALLERY
  // Warm bounce from the pressure door, indigo from the window bay.
  float aft=smoothstep(4.,11.,-p.z);
  ambient=mix(vec3(.058,.073,.145),vec3(.206,.076,.102),aft)*(.94+.24*N.y);
#endif
  vec3 refl=ambient*.47;
  if(!probe) {
    // Parallax-correct a reflection probe to the nearest bay.
    vec3 hit=(vec3(2.08,1.69,3.1)*sign(R)-vec3(p.x,p.y-1.71,0.))/R;
    vec3 rv=vec3(p.x,p.y-1.71,0.)+R*max(.1,min(hit.x,min(hit.y,hit.z)));
    refl=min(vec3(1.72),textureLod(environment,rv,rough*6.7+.45).rgb*.81);
    if(!mirror && e.a>.1){
      vec2 coord=vec2(vUv.x,1.-vUv.y)+N.xz*vec2(.18,.4);
#ifdef GALLERY
      // Elongate the soft footprint of the clear coat at grazing angles.
      float lod=rough*8.2+.12;
      vec2 dy=vec2(0.,rough*rough*(1.-nv)*.24);
      vec3 planar=textureLod(reflection,coord,lod).rgb*.4;
      planar+=textureLod(reflection,coord+dy,lod+.3).rgb*.3;
      planar+=textureLod(reflection,coord-dy,lod+.3).rgb*.3;
      refl=mix(refl,planar*1.04,e.a);
#else
      vec3 planar=textureLod(reflection,coord,max(0.,rough*7.2-.78)).rgb;
      refl=mix(refl,planar*1.53,e.a);
#endif
    }
  }
  if(e.a>.021 && e.a<.09) {
    // Keep the dark glass readable head-on. An oblique view picks up
    // glints from the overheads and the equipment across the passage.
#ifdef GALLERY
    lit=min(lit*.09,vec3(.052));
    refl*=.6;
#else
    lit=min(lit*.275,vec3(.23));
#endif
    refl*=mix(.58,.96,1.-nv);
  }
  vec3 col=(lit*mix(.18,1.,ao)+ao*(ambient*diffuse+refl*F))+e.rgb*e.rgb*16.;
  float mist=1.-exp(-dist*(.007+.00135*dist));
  vec3 air=mix(vec3(.054,.1,.154),vec3(.092,.076,.09),smoothstep(5.,8.,abs(p.z)));
#ifdef GALLERY
  mist=1.-exp(-dist*(.003+.00045*dist));
  air=mix(vec3(.017,.042,.116),vec3(.205,.032,.052),aft);
#endif
  col=mix(col,air,mist);
  if(!mirror && !probe) col+=fogLight(dist);
  gl_FragColor=vec4(min(col,vec3(24.)),1.);
}
