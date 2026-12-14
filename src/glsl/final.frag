uniform sampler2D src, glow0, glow1, glow2, glow3, glow4;
uniform sampler2D depth;
uniform float phase, focus;
uniform vec2 clip;
varying vec2 vUv;

vec3 tonemap(vec3 c){
  // A cool print stock, with a warm shoulder on the brighter metal.
  c=max(vec3(0.),c-.0022);
  float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.92,1.015,1.082),vec3(1.032,.99,.963),smoothstep(.025,.45,l));
  vec3 film=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(film,0.,1.),vec3(.457));
}
float eyeDepth(vec2 uv){
  return clip.x*clip.y/mix(clip.y,clip.x,texture2D(depth,uv).r);
}

vec3 lens(vec2 uv,vec2 q,float r,vec2 pixel){
  vec2 fringe=q*r*.0021;
  vec3 center=vec3(texture2D(src,uv+fringe).r,texture2D(src,uv).g,texture2D(src,uv-fringe).b);
  float z=eyeDepth(uv);
  // Use inverse distance for the circle of confusion. Retain a large
  // central region of sharp focus when examining instruments and pipes.
  float nearBlur=clamp((1./z-1./3.38)*2.46,0.,1.);
  float field=smoothstep(.10,.385,r);
  float coc=focus*field*(nearBlur*.0063+.00033);
  if(coc<pixel.y*.36) return center;
  vec2 v=vec2(1.,0.);
  vec4 sum=vec4(center,1.);
  for(int i=0;i<16;i++){
    v=mat2(-.7374,.67549,-.67549,-.7374)*v;
    vec2 tap=uv+v*(sqrt((float(i)+.5)/16.)*coc)*pixel/pixel.y;
    float tapZ=eyeDepth(tap);
    // Avoid light leaking from the far side of a close silhouette.
    float weight=1.-.95*smoothstep(.048,.37,(tapZ-z)/z);
    vec3 c=texture2D(src,tap).rgb;
    sum+=vec4(c,1.)*weight;
  }
  return mix(center,sum.rgb/sum.a,smoothstep(.36,1.38,coc/pixel.y));
}

vec3 bloom(vec2 uv,float aspect){
  vec3 close=texture2D(glow0,uv).rgb*.145+texture2D(glow1,uv).rgb*.119;
  vec3 wide=texture2D(glow2,uv).rgb*.162+texture2D(glow3,uv).rgb*.23+texture2D(glow4,uv).rgb*.293;
  // A soft horizontal tail on hot filaments and a warmer outer halo.
  vec3 streak=vec3(0.);
  for(int i=1;i<=4;i++){
    vec2 d=vec2(.006*aspect*float(i*i),0.);
    streak+=(texture2D(glow2,uv+d).rgb+texture2D(glow2,uv-d).rgb)/float(i);
  }
  return close*.222+wide*vec3(.263,.231,.219)+streak*vec3(.0028,.0034,.0046);
}
void main(){
  vec2 q=vUv-.5;
  float r=dot(q,q);
  vec2 uv=.5+q*(.994+.012*r);
  vec2 pixel=1./vec2(textureSize(src,0));
  vec3 hdr=lens(uv,q,r,pixel);
  vec3 flare=bloom(uv,pixel.x/pixel.y);
  vec3 col=tonemap((hdr+flare)*vec3(.96,.953,.929)*(1.12-r*1.39));
  col=mix(col,vec3(dot(col,vec3(.299,.587,.114))),.036);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+phase,vec2(.06711,.00584))))-.5;
  gl_FragColor=vec4(col+vec3(.011,.014,.025)+grain*.012,1.);
}
