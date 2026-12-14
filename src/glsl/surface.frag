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
  float floorMask=(1.-smoothstep(.006,.038,P.y))*max(0.,n.y);
  if (k==0 && base.a==0.) {
    vec3 extent=abs(local*2.-1.);
    // Second largest axis approaches one along the edges of a painted part.
    float rim=max(min(extent.x,extent.y),min(max(extent.x,extent.y),extent.z));
    float edge=smoothstep(.91,1.,rim);
    float scratch=smoothstep(.67,.91,dirt.b);
    float chip=smoothstep(.62,.74,dirt.b+.19*edge-.12*dirt.a);
    float metalEdge=clamp(chip+scratch*.36,0.,1.)*smoothstep(.2,.47,metal);
    color=mix(color,vec3(.31,.295,.28),metalEdge);
    color*=1.-smoothstep(.695,.81,1.-dirt.b+.17*edge)*.77;
    metal=mix(metal,.87,metalEdge);
    rough=mix(rough,.22,metalEdge);
  }
  color*=max(.12,1.+(dirt.b-.5)*mix(1.55,2.9,floorMask));
  rough+=mix(.34,.55,floorMask)*(dirt.a-.5);
  if(k==1 || k==2){
    float pitch=k==1?.049:.016;
    vec2 st=(abs(n.y)>.65?P.xz:abs(n.z)>.65?P.xy:P.zy)/pitch;
    st.x+=mod(floor(st.y),2.)*.5;
    vec2 delta=fract(st)-.5;
    float h=length(delta);
    float aa=fwidth(h);
    if(h<.30 && aa<.22) discard;
    color*=mix(.12,1.,smoothstep(.28,.40,h));
    vec2 bevel=delta*(1.-smoothstep(.29,.385,h))*2.45;
    if(k==1) bump+=vec3(-bevel.x,0.,-bevel.y);
    if(aa>=.22) color*=.55;
  }
  if(k==3){
    vec3 rgb=texture(displays,tex).rgb;
    float scan=1.+.105*sin(tex.y*2048.*3.14159)*clamp(1.-fwidth(tex.y)*1300.,0.,1.);
    float wave=fract(tex.y*4.-time*.11);
    glow=rgb*rgb*(1.62*scan+.19*exp(-wave*38.));
    color=vec3(.004,.008,.012);
    rough=.215;
    bump*=.08;
  } else if(k==4 || k==6){
    vec4 label=k==4 ? texture(decals,tex) : texture(markings,tex);
    if(label.a<.43 || dirt.b<.31 || dirt.b>.81) discard;
    color=label.rgb*label.rgb*(dirt.b+.64);
    if(k==6) glow=.012*color;
  } else if(k==5) {
    color=vec3(.0);
    glow=orbit(normalize(P-cameraPosition));
    metal=0.;
  }
  n=normalize(n+bump*(.29+floorMask*.37));
  albedo=vec4(sqrt(color),clamp(rough,.145,.95));
  material=vec4(n*.5+.5,metal);
  radiance=vec4(sqrt(glow)*.25, k==3 || k==5 ? .05 : floorMask);
}
