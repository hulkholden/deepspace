uniform highp sampler2DShadow atlas;
uniform highp sampler2D shadowData;
uniform sampler2D depth;
uniform mat4 invVP;
uniform vec4 beamOrigin[BEAMS], beamQ0[BEAMS], beamMeta[BEAMS];
uniform vec3 beamColor[BEAMS];
uniform int activeBeams;
uniform vec3 eye;
in vec2 vUv;
out vec4 fragColor;

// Integrate only the part of each beam between the eye and visible geometry.
// Sampling the same shadow map as the surface pass breaks up the shafts at
// pipes, brackets and the lips of the pressure doors.
float scatter(int b, vec3 dir, float end, float jitter) {
  vec4 orig = beamOrigin[b];
  float axis = dot(dir, orig.xyz);
  float chord2 = axis * axis - orig.w;
  if (chord2 <= 0.) return 0.;
  float chord = sqrt(chord2);
  float start = max(0., axis - chord);
  float stop = min(end, axis + chord);
  if (stop <= start) return 0.;
  vec4 meta = beamMeta[b];
  int i = int(meta.x);
  float range2 = meta.y;
  vec2 tileBase = meta.zw;
  mat4 m = mat4(
    texelFetch(shadowData, ivec2(0, i), 0),
    texelFetch(shadowData, ivec2(1, i), 0),
    texelFetch(shadowData, ivec2(2, i), 0),
    texelFetch(shadowData, ivec2(3, i), 0)
  );
  const int steps = 12;
  float dt = (stop - start) / float(steps);
  vec4 q0 = beamQ0[b];
  vec4 dq = m * vec4(dir, 0.);
  float t = start + jitter * dt;
  vec4 q = q0 + t * dq;
  vec4 stepQ = dt * dq;
  float baseL2 = range2 - chord2;
  float sum = 0.;
  for (int j = 0; j < steps; j++) {
    if (q.w > .05) {
      vec3 ndc = q.xyz / q.w;
      float r2 = dot(ndc.xy, ndc.xy);
      if (r2 < .8836) {
        float radius = sqrt(r2);
        vec2 uv = tileBase + (ndc.xy * .5 + .5) * (1. / 6.);
        float exposed = texture(atlas, vec3(uv, ndc.z * .5 + .49996));
        float at = axis - t;
        float l2 = baseL2 + at * at;
        float angular = 1. - smoothstep(.063, .77, radius);
        float falloff = 1. - l2 / range2;
        float c = max(0., at * inversesqrt(l2 + .01));
        float c2 = c * c;
        float phase = 1. + 1.65 * c2 * c2;
        sum += exposed * phase * angular * falloff * falloff / (l2 + .175);
      }
    }
    t += dt;
    q += stepQ;
  }
  return sum * dt;
}
void main() {
  float z = texture(depth, vUv).r;
  vec4 q = invVP * vec4(vec3(vUv, z) * 2. - 1., 1.);
  vec3 ray = q.xyz / q.w - eye;
  float dist = length(ray);
  vec3 dir = ray / dist;
  float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
  vec3 sum = vec3(0.);
  for (int b = 0; b < activeBeams; b++) {
    sum += beamColor[b] * scatter(b, dir, dist, jitter);
  }
  fragColor = vec4(sum, dist);
}
