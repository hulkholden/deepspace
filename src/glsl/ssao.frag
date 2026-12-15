uniform sampler2D surface, depth;
uniform mat3 viewRot;
uniform vec4 viewProj;
uniform vec3 clipParams;
uniform vec2 fullViewport;
uniform float lens;
in vec2 vUv;
out vec4 fragColor;

vec3 viewPos(vec2 uv) {
  float z = clipParams.x / (clipParams.y + clipParams.z * texture(depth, uv).r);
  return vec3((uv * viewProj.xy + viewProj.zw) * z, -z);
}

void main() {
  vec3 vp = viewPos(vUv);
  float dist = length(vp);
  vec3 N = normalize(texture(surface, vUv).rgb * 2. - 1.);
  vec3 vn = viewRot * N;
  float obscured = 0.;
  float spin = 6.283 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
  vec2 v = vec2(sin(spin), cos(spin));
  float maxR = clamp(.37 * fullViewport.y * lens / dist, 8., 160.);
  vec2 invVp = 1. / fullViewport;
  const int samples = 12;
  for (int i = 0; i < samples; i++) {
    float t = (float(i) + .5) / float(samples);
    vec2 offset = v * (1.8 + maxR * t * t);
    vec3 delta = viewPos(vUv + offset * invVp) - vp;
    float d2 = dot(delta, delta);
    if (d2 < .1444) {
      float d = sqrt(d2);
      float cosine = dot(vn, delta) / (d + .001);
      obscured += max(0., cosine - .105) * (1. - smoothstep(.045, .38, d));
    }
    v = mat2(-.7374, .67549, -.67549, -.7374) * v;
  }
  float ao = pow(clamp(1. - obscured * 2.18 / float(samples), .1, 1.), 1.7);
  fragColor = vec4(ao, vp.z, 0., 1.);
}
