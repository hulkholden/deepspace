uniform sampler2D src, glow0, glow1, glow2, glow3, glow4;
uniform sampler2D depth;
uniform float phase, focus;
uniform vec2 clip;
varying vec2 vUv;
vec3 tonemap(vec3 c){
  // White shoulder and a gentle film toe, with hue retained in the highlights.
  c=max(vec3(0.),c-.002);
  vec3 film=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(film,0.,1.),vec3(.4545));
}
void main(){
  vec2 q=vUv-.5;
  float r=dot(q,q);
  vec2 uv=.5+q*(.994+.012*r);
  vec2 fringe=q*r*.002;
  vec3 hdr=vec3(texture2D(src,uv+fringe).r,texture2D(src,uv).g,texture2D(src,uv-fringe).b);
  // Slight near-field defocus at the edge of the lens. Tools and displays
  // under the pointer always stay sharp, even when viewed up close.
  float z=texture2D(depth,uv).r;
  float distanceZ=clip.x*clip.y/mix(clip.y,clip.x,z);
  float coc=smoothstep(.135,.45,r)*(1.-smoothstep(1.5,3.1,distanceZ))*focus;
  if(coc>.03){
    vec2 pixels=vec2(textureSize(src,0));
    vec2 v=vec2(1.,0.);
    vec3 taps=vec3(0.);
    for(int i=0;i<12;i++){
      v=mat2(-.7374,.67549,-.67549,-.7374)*v;
      taps+=texture2D(src,uv+v*sqrt(float(i)+.5)*coc*.00145*pixels.y/pixels).rgb;
    }
    hdr=mix(hdr,taps/12.,smoothstep(0.,.42,coc));
  }
  vec3 flare=texture2D(glow0,uv).rgb*.15+texture2D(glow1,uv).rgb*.12
        +texture2D(glow2,uv).rgb*.15+texture2D(glow3,uv).rgb*.22+texture2D(glow4,uv).rgb*.25;
  vec3 col=tonemap((hdr+flare*.239)*vec3(.94,.911,.893)*(1.1-r*1.24));
  col=mix(col,vec3(dot(col,vec3(.299,.587,.114))),.086);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+phase,vec2(.06711,.00584))))-.5;
  gl_FragColor=vec4(col+vec3(.013,.014,.021)+grain*.016,1.);
}
