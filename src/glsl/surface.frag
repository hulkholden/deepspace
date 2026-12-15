uniform bool reflected;
layout(location=0) out vec4 albedo;
layout(location=1) out vec4 material;
layout(location=2) out vec4 radiance;
in vec4 finish, base;
in vec3 P, N, local;
uniform sampler2D alloy, displays, decals, markings;
uniform float time;
float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p){
  vec2 v=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(v),hash(v+vec2(1,0)),f.x),mix(hash(v+vec2(0,1)),hash(v+1.),f.x),f.y);
}
#ifdef GALLERY
// Project both the roof and side glass into the same distant star field.
// Sample the brightest stars separately to preserve their coloured haloes.
vec3 stars(vec2 p,float density,float size){
  vec2 tile=p*density;
  vec2 id=floor(tile);
  float seed=hash(id);
  vec2 offset=vec2(hash(id+21.),hash(id-17.))-.5;
  vec2 q=fract(tile)-.5-offset*.68;
  float r2=dot(q,q);
  float width=max(size,density*min(fwidth(p.x),.003)*.22);
  float core=exp(-r2/(width*width))*size*size/(width*width);
  float halo=exp(-r2*39.)*.043;
  vec3 tint=mix(vec3(.27,.56,1.),vec3(1.,.58,.38),pow(hash(id+9.),4.));
  return (core+halo)*tint*pow(seed,7.);
}
vec3 galaxy(vec3 d){
  // Keep the longitude discontinuity outside the window. An equidistant
  // projection on the ceiling keeps the stars round at grazing angles.
  vec2 p;
  if(abs(N.y)>.5) {
    p=d.xz*(acos(clamp(d.y,0.,1.))/max(.0001,length(d.xz)))+vec2(3.1,1.3);
  } else {
    float longitude=N.x<0. ? atan(-d.z,d.x)+3.141593 : atan(d.z,-d.x);
    p=vec2(longitude,asin(clamp(d.y,-1.,1.)));
  }
  vec2 q=p*3.6;
  float dust=0.,a=.53;
  for(int i=0;i<7;i++){
    dust+=a*noise(q);
    q=mat2(1.72,-1.11,1.11,1.72)*q;
    a*=.54;
  }
  float band=exp(-abs(p.y+.37*sin(p.x*1.4)+.19+.66*(dust-.5))*4.);
  float mist=pow(dust,5.)*(.38+2.7*band);
  vec3 sky=vec3(.003,.005,.019)+mist*mix(vec3(.23,.11,.48),vec3(.022,.35,.92),noise(p*8.));
  sky+=stars(p,211.,.089)*(1.5+band)+stars(p,94.,.076)*4.1+stars(p,40.,.046)*4.9;
  return sky;
}
#else
vec3 orbit(vec3 d) {
  vec2 p=d.xy;
  float dist=length(p-vec2(.29,-1.689))-1.58;
  vec2 tile=p*176.;
  float star=hash(floor(tile));
  vec3 col=vec3(.021,.01,.014) + vec3(.82,.86,1.)*pow(star,95.)*(1.-smoothstep(.01,.25,length(fract(tile)-.5)));
  col+=vec3(.06,.43,1.)*exp(-abs(dist)*85.)*1.65 + vec3(.05,.13,.36)*exp(-abs(dist)*16.);
  if(dist<0.){
    vec2 q=vec2(p.x+time*.001,sqrt(-dist)*2.);
    float clouds=0.,a=.55;
    for(int i=0;i<7;i++){ clouds+=a*noise(q*14.); q=mat2(1.73,1.,-1.,1.73)*q; a*=.53; }
    col+=vec3(.10,.24,.44)*exp(dist*6.)+vec3(.62,.78,1.)*smoothstep(.42,.84,clouds)*exp(dist*5.);
  }
  col+=vec3(1.,.55,.25)*.002/(.002+length(p-vec2(-.16,-.12)));
  return col;
}
#endif
void main() {
  if(reflected && P.y < .025) discard;
  vec2 tex=local.xy;
  vec3 n=normalize(N);
  vec3 color=base.rgb*base.rgb;
  vec3 glow=16.*base.a*base.a*color;
  if (finish.a>.0) {
    float beat=fract(time*(.51+finish.a*.95)+finish.a*19.);
    glow*=mix(.065,1.,smoothstep(.11,.17,abs(beat-.5)));
  }
  float metal=finish.r, rough=finish.g;
  int k=int(finish.b*255.+.5);
  vec3 w=pow(abs(n),vec3(7.));
  w/=max(.0001,w.x+w.y+w.z);
  vec3 p=P*.69;
  vec4 tx=texture(alloy,p.zy), ty=texture(alloy,p.xz), tz=texture(alloy,p.xy);
  vec4 dirt=tx*w.x+ty*w.y+tz*w.z;
  vec3 bump=w.x*vec3(0.,tx.g-.5,tx.r-.5)+w.y*vec3(ty.r-.5,0.,ty.g-.5)+w.z*vec3(tz.r-.5,tz.g-.5,0.);
  float floorMask=smoothstep(-.021,-.003,P.y)*(1.-smoothstep(.014,.038,P.y))*max(0.,n.y);
  vec2 plane=w.y>.5?P.xz:(w.x>w.z?P.zy:P.xy);
  vec2 footprint=fwidth(plane);
  // Small, partial oily prints in the reach zone of the operators.
  float printOil=0.;
  if(P.y>.57 && P.y<2.24 && (k==3 || (k==0 && base.a==0.))){
    vec2 cell=plane*vec2(7.2,6.4);
    float seed=hash(floor(cell));
    vec2 offset=(fract(cell)-.5+vec2(seed-.5,fract(seed*13.)-.5)*.52);
    vec2 tip=mat2(.88,.475,-.475,.88)*offset*vec2(11.,7.8);
    tip.y+=.19*tip.x*tip.x;
    float ellipse=length(tip);
    float ridge=length(tip-vec2(.22,-.27))+.15*tip.y;
    float lines=cos(ridge*65.)*(1.-smoothstep(.0003,.0009,max(footprint.x,footprint.y)));
    printOil=smoothstep(.52,.72,seed)*(1.-smoothstep(.58,1.,ellipse))*(.63+.28*lines)*dirt.a*2.;
  }
#ifdef GALLERY
  // Clear-coated panels and brushed alloy keep a much finer grain than
  // Deck 07's chipped enamel. The floor carries faint polishing tracks.
  float brush=texture(alloy,plane*vec2(3.3,.36)).b-.5;
  color*=1.+(dirt.b-.5)*.38+brush*metal*.29;
  rough+=(dirt.a-.5)*mix(.13,.22,floorMask)+.09*brush;
  bump*=mix(.29,.16,floorMask);
  printOil*=.45;
#else
  if (k==0 && base.a==0.) {
    vec3 extent=abs(local*2.-1.);
    // Second largest axis approaches one along the edges of a painted part.
    float rim=max(min(extent.x,extent.y),min(max(extent.x,extent.y),extent.z));
    float edge=smoothstep(.91,1.,rim);
    // Long scuffs are cut through the enamel in the direction of travel.
    vec2 rake=mat2(.993,.118,-.118,.993)*plane;
    float streak=texture(alloy,rake*vec2(3.9,.44)).b;
    float rub=smoothstep(.59,.73,streak)*smoothstep(.38,.61,dirt.a);
    float scratch=max(smoothstep(.65,.85,dirt.b),rub);
    float chip=smoothstep(.60,.74,dirt.b+.20*edge-.12*dirt.a);
    float metalEdge=clamp(chip+scratch*.36,0.,1.)*smoothstep(.2,.47,metal);
    color=mix(color,vec3(.31,.295,.28),metalEdge);
    color*=1.-smoothstep(.695,.81,1.-dirt.b+.17*edge)*.77;
    metal=mix(metal,.87,metalEdge);
    rough=mix(rough,.22,metalEdge);
    float grime=smoothstep(.57,.79,1.-dirt.b+.12*edge+.077*dirt.a);
    color*=mix(vec3(1.),vec3(.54,.48,.43),grime);
    rough+=grime*.151-rub*.057;
    float drag=floorMask*smoothstep(.45,.66,streak+dirt.b*.09);
    rough-=drag*.07;
    color*=1.+drag*.12;
  }
  color*=max(.12,1.+(dirt.b-.5)*mix(1.55,2.9,floorMask));
  rough+=mix(.34,.55,floorMask)*(dirt.a-.5);
#endif
  if(k==2){
    float pitch=.016;
    vec2 st=(abs(n.y)>.65?P.xz:abs(n.z)>.65?P.xy:P.zy)/pitch;
    st.x+=mod(floor(st.y),2.)*.5;
    vec2 delta=fract(st)-.5;
    float h=length(delta);
    float aa=fwidth(h);
    if(h<.30 && aa<.22) discard;
    color*=mix(.12,1.,smoothstep(.28,.40,h));
    if(aa>=.22) color*=.55;
  }
  if(k==3){
    vec3 rgb=texture(displays,tex).rgb;
    float gain=16.*base.a*base.a;
    float scan=1.+.15*sin(tex.y*2048.*3.14159)*(1.-smoothstep(.00032,.00099,fwidth(tex.y)));
    float wave=fract(tex.y*4.-time*.115-gain);
    float refresh=1.+.012*sin(time*42.+gain*127.);
    glow=rgb*rgb*gain*refresh*(1.65*scan+.21*exp(-wave*38.));
#ifdef GALLERY
    glow=mix(glow,vec3(.33,.78,1.4)*max(glow.r,max(glow.g,glow.b)),.62)*.91;
#endif
    color=vec3(.004,.008,.012)+.006*printOil;
    rough+=.09*(dirt.a-.5);
    bump*=.12;
  } else if(k==4 || k==6){
    vec4 label=k==4 ? texture(decals,tex) : texture(markings,tex);
    if(label.a<.43 || dirt.b<.31 || dirt.b>.81) discard;
    color=label.rgb*label.rgb*(dirt.b+.64);
    if(k==6) glow=.012*color;
  } else if(k==5) {
    color=vec3(.0);
#ifdef GALLERY
    glow=galaxy(normalize(P-cameraPosition));
    rough=.16;
    bump*=.07;
#else
    glow=orbit(normalize(P-cameraPosition));
#endif
    metal=0.;
  }
  rough+=.17*printOil;
  n=normalize(n+bump*(.31+floorMask*.39));
  albedo=vec4(sqrt(color),clamp(rough,.145,.95));
  material=vec4(n*.5+.5,metal);
  radiance=vec4(sqrt(glow)*.25, k==3 || k==5 ? .05 : floorMask);
}
