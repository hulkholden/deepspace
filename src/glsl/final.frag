uniform sampler2D src, glow0, glow1, glow2, glow3, glow4;
uniform float phase;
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
  vec2 fringe=q*r*.004;
  vec3 hdr=vec3(texture2D(src,uv+fringe).r,texture2D(src,uv).g,texture2D(src,uv-fringe).b);
  vec3 flare=texture2D(glow0,uv).rgb*.15+texture2D(glow1,uv).rgb*.12
        +texture2D(glow2,uv).rgb*.15+texture2D(glow3,uv).rgb*.22+texture2D(glow4,uv).rgb*.25;
  vec3 col=tonemap((hdr+flare*.365)*vec3(.86,.867,.91)*(1.07-r*1.08));
  col=mix(col,vec3(dot(col,vec3(.299,.587,.114))),.105);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+phase,vec2(.06711,.00584))))-.5;
  gl_FragColor=vec4(col+vec3(.009,.014,.023)+grain*.023,1.);
}
