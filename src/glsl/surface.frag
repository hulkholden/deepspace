uniform bool reflected;
layout(location=0) out vec4 albedo;
layout(location=1) out vec4 material;
layout(location=2) out vec4 radiance;
in vec4 finish, base;
in vec3 P, N;
in vec2 tex;
uniform sampler2D alloy, displays, decals;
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
vec3 orbit(vec3 d) {
  vec2 p=d.xy;
  float dist=length(p-vec2(.28,-1.54))-1.58;
  vec2 tile=p*176.;
  float star=hash(floor(tile));
  vec3 col=vec3(.003,.008,.017) + vec3(.85,.9,1.)*pow(star,55.)*(1.-smoothstep(.01,.25,length(fract(tile)-.5)));
  col+=vec3(.06,.43,1.)*exp(-abs(dist)*85.)*1.65 + vec3(.05,.13,.36)*exp(-abs(dist)*16.);
  if(dist<0.){
    vec2 q=vec2(p.x+time*.001,sqrt(-dist)*2.);
    float clouds=0.,a=.55;
    for(int i=0;i<7;i++){ clouds+=a*noise(q*14.); q=mat2(1.73,1.,-1.,1.73)*q; a*=.53; }
    col+=vec3(.10,.24,.44)*exp(dist*6.)+vec3(.62,.78,1.)*smoothstep(.42,.84,clouds)*exp(dist*5.);
  }
  col+=vec3(1.,.6,.25)*.004/(.002+length(p-vec2(-.035,.01)));
  return col;
}
void main() {
  if(reflected && P.y < .025) discard;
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
  float wear=smoothstep(.60,.9,dirt.b+(1.-max(max(abs(n.x),abs(n.y)),abs(n.z)))*.39);
  color=mix(color,vec3(.36,.34,.31),wear*metal*.8);
  color*=max(.09,1.+(dirt.b-.5)*2.25);
  rough+=.41*(dirt.a-.5);
  if(k==1 || k==2){
    float pitch=k==1?.042:.016;
    vec2 st=(abs(n.y)>.65?P.xz:abs(n.z)>.65?P.xy:P.zy)/pitch;
    st.x+=mod(floor(st.y),2.)*.5;
    vec2 delta=fract(st)-.5;
    float h=length(delta);
    float aa=abs(dFdx(h))+abs(dFdy(h));
    if(h<.32 && aa<.26) discard;
    color*=mix(.28,1.,smoothstep(.31,.37,h));
    vec2 bevel=delta*(1.-smoothstep(.32,.41,h))*1.8;
    if(k==1) bump+=vec3(-bevel.x,0.,-bevel.y);
    if(aa>=.26) color*=.36;
  }
  float floorMask=(1.-smoothstep(.006,.038,P.y))*max(0.,n.y);
  if(k==3){
    vec3 rgb=texture(displays,tex).rgb;
    float scan=1.+.105*sin(tex.y*2048.*3.14159)*clamp(1.-fwidth(tex.y)*1300.,0.,1.);
    float wave=fract(tex.y*4.-time*.11);
    glow=rgb*rgb*(2.16*scan+.23*exp(-wave*38.));
    color=vec3(.004,.008,.012);
    rough=.39;
    bump*=.08;
  } else if(k==4){
    vec4 label=texture(decals,tex);
    if(label.a<.5 || dirt.b<.28) discard;
    color=label.rgb*label.rgb*(dirt.b+.47);
  } else if(k==5) {
    color=vec3(.0);
    glow=orbit(normalize(P-cameraPosition));
    metal=0.;
  }
  n=normalize(n+bump*(.43+floorMask*.29));
  albedo=vec4(sqrt(color),clamp(rough,.145,.95));
  material=vec4(n*.5+.5,metal);
  radiance=vec4(sqrt(glow)*.25, k==3 || k==5 ? .05 : floorMask);
}
