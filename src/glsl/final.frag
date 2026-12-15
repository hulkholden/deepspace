uniform sampler2D src, glow0, glow1, bloomWide, depth;
uniform float focus;
uniform vec3 clipParams;
uniform vec2 invSize;
in vec2 vUv;
out vec4 fragColor;

const vec2 disk8[8] = vec2[8](
  vec2(-0.184350, 0.168873),
  vec2(0.037876, -0.431373),
  vec2(0.340123, 0.443688),
  vec2(-0.651376, -0.115276),
  vec2(0.632931, -0.402525),
  vec2(-0.215384, 0.800811),
  vec2(-0.415403, -0.800124),
  vec2(0.909603, 0.332361)
);
const vec2 disk16[16] = vec2[16](
  vec2(-0.130355, 0.119411),
  vec2(0.026783, -0.305027),
  vec2(0.240503, 0.313735),
  vec2(-0.460593, -0.081513),
  vec2(0.447550, -0.284628),
  vec2(-0.152299, 0.566259),
  vec2(-0.293734, -0.565773),
  vec2(0.643186, 0.235015),
  vec2(-0.673918, 0.278033),
  vec2(0.326818, -0.698005),
  vec2(0.242328, 0.773211),
  vec2(-0.733610, -0.425392),
  vec2(0.863575, -0.189605),
  vec2(-0.528682, 0.751521),
  vec2(-0.122079, -0.944439),
  vec2(0.752665, 0.634784)
);

vec3 tonemap(vec3 c) {
  // A cool print stock, with a warm shoulder on the brighter metal.
  c = max(vec3(0.), c - .0022);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(vec3(.92, 1.015, 1.082), vec3(1.032, .99, .963), smoothstep(.025, .45, l));
  vec3 film = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  return pow(clamp(film, 0., 1.), vec3(.457));
}
float eyeDepth(vec2 uv) {
  return clipParams.x / (clipParams.y + clipParams.z * texture(depth, uv).r);
}

vec3 lens(vec2 uv, vec2 q, float r) {
  vec2 fringe = q * r * .0021;
  vec3 center = vec3(texture(src, uv + fringe).r, texture(src, uv).g, texture(src, uv - fringe).b);
  if (r <= .10) return center;
  float field = smoothstep(.10, .385, r);
  float z = eyeDepth(uv);
  float invZ = 1. / z;
  // Use inverse distance for the circle of confusion. Retain a large
  // central region of sharp focus when examining instruments and pipes.
  float nearBlur = clamp((invZ - 1. / 3.38) * 2.46, 0., 1.);
  float coc = focus * field * (nearBlur * .0063 + .00033);
  float cocPx = coc / invSize.y;
  if (cocPx < .36) return center;
  vec2 scale = vec2(invSize.x / invSize.y, 1.) * coc;
  vec4 sum = vec4(center, 1.);
  if (cocPx < 2.5) {
    for (int i = 0; i < 8; i++) {
      vec2 tap = uv + disk8[i] * scale;
      float tapZ = eyeDepth(tap);
      float weight = 1. - .95 * smoothstep(.048, .37, tapZ * invZ - 1.);
      sum += vec4(texture(src, tap).rgb, 1.) * weight;
    }
  } else {
    for (int i = 0; i < 16; i++) {
      vec2 tap = uv + disk16[i] * scale;
      float tapZ = eyeDepth(tap);
      float weight = 1. - .95 * smoothstep(.048, .37, tapZ * invZ - 1.);
      sum += vec4(texture(src, tap).rgb, 1.) * weight;
    }
  }
  return mix(center, sum.rgb / sum.a, smoothstep(.36, 1.38, cocPx));
}

void main() {
  vec2 q = vUv - .5;
  float r = dot(q, q);
  vec2 uv = .5 + q * (.994 + .012 * r);
  vec3 hdr = lens(uv, q, r);
  vec3 close = texture(glow0, uv).rgb * .145 + texture(glow1, uv).rgb * .119;
  vec3 flare = close * .222 + texture(bloomWide, uv).rgb;
  vec3 col = tonemap((hdr + flare) * vec3(.96, .953, .929) * (1.12 - r * 1.39));
  col = mix(col, vec3(dot(col, vec3(.299, .587, .114))), .036);
  vec3 outCol = col + vec3(.011, .014, .025);
  // Pack perceptual luminance in alpha so FXAA reads .a directly without dot().
  fragColor = vec4(outCol, dot(outCol, vec3(.3, .59, .11)));
}
