uniform highp sampler2DShadow atlas;
uniform highp sampler2D shadowData;
uniform sampler2D depth;
uniform mat4 invVP;
uniform vec4 center[COUNT], power[COUNT];
uniform vec2 beams[BEAMS];
uniform vec3 eye;
varying vec2 vUv;

// Integrate only the part of each beam between the eye and visible geometry.
// Sampling the same shadow map as the surface pass breaks up the shafts at
// pipes, brackets and the lips of the pressure doors.
float scatter(int i, vec3 dir, float end, float jitter) {
  vec3 origin=center[i].xyz-eye;
  float axis=dot(dir,origin);
  float range2=center[i].w*.54;
  float chord2=range2-dot(origin,origin)+axis*axis;
  if(chord2<=0.) return 0.;
  float chord=sqrt(chord2);
  float start=max(0.,axis-chord);
  float stop=min(end,axis+chord);
  if(stop<=start) return 0.;
  mat4 m=mat4(texelFetch(shadowData,ivec2(0,i),0),texelFetch(shadowData,ivec2(1,i),0),
              texelFetch(shadowData,ivec2(2,i),0),texelFetch(shadowData,ivec2(3,i),0));
  const int steps=12;
  float dt=(stop-start)/float(steps);
  vec4 q0=m*vec4(eye,1.);
  vec4 dq=m*vec4(dir,0.);
  float sum=0.;
  for(int j=0; j<steps; j++) {
    float t=start+(float(j)+jitter)*dt;
    vec4 q=q0+t*dq;
    if(q.w<=.05) continue;
    vec3 ndc=q.xyz/q.w;
    float radius=length(ndc.xy);
    if(radius>=.94) continue;
    vec2 uv=(vec2(i%6,i/6)+ndc.xy*.5+.5)/6.;
    float exposed=texture(atlas,vec3(uv,ndc.z*.5+.49996));
    float l2=range2-chord2+(axis-t)*(axis-t);
    float angular=1.-smoothstep(.063,.77,radius);
    float falloff=1.-l2/range2;
    float phase=1.+1.65*pow(max(0.,(axis-t)*inversesqrt(l2+.01)),4.);
    sum+=exposed*phase*angular*falloff*falloff/(l2+.175);
  }
  return sum*dt;
}
void main(){
  float z=texture(depth,vUv).r;
  vec4 q=invVP*vec4(vec3(vUv,z)*2.-1.,1.);
  vec3 ray=q.xyz/q.w-eye;
  float dist=length(ray);
  vec3 dir=ray/dist;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  vec3 sum=vec3(0.);
  for(int b=0;b<BEAMS;b++){
    int i=int(beams[b].x);
    sum+=power[i].rgb*beams[b].y*scatter(i,dir,dist,jitter);
  }
  gl_FragColor=vec4(sum,dist);
}
