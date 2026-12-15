uniform sampler2D paint, surface, lights, depth, reflection, haze, aoTex;
uniform highp sampler2DShadow atlas;
uniform samplerCube environment;
uniform mat4 invVP;
uniform vec3 clipParams;
uniform highp sampler2D shadowData, trench;
uniform highp usampler2D lightGrid;
uniform vec3 gridMin, gridScale;
uniform vec4 center[COUNT], power[COUNT];
#if SHADOW_COUNT > 0
uniform vec4 spotCone[SHADOW_COUNT];
#endif
uniform vec3 eye, forward;
uniform float lamp;
uniform bool hasHaze;
in vec2 vUv;
out vec4 fragColor;

vec3 reconstruct(vec2 uv, float rawDepth) {
  vec4 q = invVP * vec4(vec3(uv, rawDepth) * 2. - 1., 1.);
  return q.xyz / q.w;
}
#if !defined(MIRROR) && !defined(PROBE)
// Depth-aware bilateral upsample of half-resolution contact shadows.
float sampleAO(float eyeZ) {
  ivec2 size = textureSize(aoTex, 0);
  vec2 point = vUv * vec2(size) - .5, f = fract(point);
  ivec2 base = ivec2(floor(point));
  vec2 sum = vec2(0.);
  float invZ = 1. / max(.2, abs(eyeZ));
  for (int i = 0; i < 4; i++) {
    ivec2 d = ivec2(i % 2, i / 2);
    vec2 w = mix(1. - f, f, vec2(d));
    vec2 s = texelFetch(aoTex, clamp(base + d, ivec2(0), size - 1), 0).rg;
    float dz = abs(eyeZ - s.y) * invZ;
    float wt = w.x * w.y / (.001 + dz * dz * 180.);
    sum += vec2(s.x, 1.) * wt;
  }
  return sum.x / sum.y;
}
#endif
#if SHADOW_COUNT > 0
float shadow(int i, vec3 p, vec3 n, float NoL, float dist) {
  mat4 matrix = mat4(
    texelFetch(shadowData, ivec2(0, i), 0),
    texelFetch(shadowData, ivec2(1, i), 0),
    texelFetch(shadowData, ivec2(2, i), 0),
    texelFetch(shadowData, ivec2(3, i), 0)
  );
  vec4 q = matrix * vec4(p + n * (.003 + .0025 * dist) * (1.2 - NoL), 1.);
  if (q.w <= 0.) return 0.;
  vec3 ndc = q.xyz / q.w;
  float edge = max(abs(ndc.x), abs(ndc.y));
  if (edge > .99 || ndc.z > 1.) return 0.;
  vec2 uv = (vec2(i % 6, i / 6) + (ndc.xy * .5 + .5)) / 6.;
  float z = ndc.z * .5 + .5 - .00015;
#ifdef MIRROR
  return texture(atlas, vec3(uv, z)) * (1. - smoothstep(.71, 1., edge));
#else
  float pcf = 0.;
  vec2 v = vec2(.38, 1.12) / 3072.;
  for (int k = 0; k < 4; k++) {
    pcf += texture(atlas, vec3(uv + v, z));
    v = vec2(v.y, -v.x);
  }
  return .25 * pcf * (1. - smoothstep(.71, 1., edge));
#endif
}
#endif
const float invPi = 0.318309886;
float fresnelPow5(float u) {
  float u2 = u * u;
  return u2 * u2 * u;
}
vec3 brdf(vec3 l, vec3 v, vec3 n, float nl, float nv, vec3 diffOverPi, vec3 f0, float r2, float radius) {
  vec3 h = normalize(l + v);
  float nh = max(dot(n, h), 0.);
  float vh = max(dot(v, h), 0.);
  float a = min(1., r2 + radius);
  float a2 = a * a;
  float d = nh * nh * (a2 - 1.) + 1.;
  float D = a2 * invPi / (d * d);
  float vis = .5 / (nl * mix(nv, 1., a) + nv * mix(nl, 1., a) + .0001);
  vec3 F = mix(f0, vec3(1.), fresnelPow5(1. - vh));
  return nl * (diffOverPi + D * vis * F);
}
#ifdef GALLERY
vec3 brdfSpec(vec3 l, vec3 v, vec3 n, float nv, vec3 f0, float r2, float radius) {
  float nl = max(dot(n, l), 0.);
  vec3 h = normalize(l + v);
  float nh = max(dot(n, h), 0.);
  float vh = max(dot(v, h), 0.);
  float a = min(1., r2 + radius);
  float a2 = a * a;
  float d = nh * nh * (a2 - 1.) + 1.;
  float D = a2 * invPi / (d * d);
  float vis = .5 / (nl * mix(nv, 1., a) + nv * mix(nl, 1., a) + .0001);
  vec3 F = mix(f0, vec3(1.), fresnelPow5(1. - vh));
  return nl * D * vis * F;
}
#endif
#ifndef GALLERY
vec3 wellLight(vec3 p, vec3 n, vec3 v, float nv, vec3 diffOverPi, vec3 f0, float r2) {
  int bay = int(floor((6.4 - p.z) / 1.1 + .5));
  if (bay < 0 || bay >= textureSize(trench, 0).y) return vec3(0.);
  vec3 sum = vec3(0.);
  for (int i = 0; i < 3; i++) {
    vec4 bar = texelFetch(trench, ivec2(i * 2, bay), 0);
    if (bar.w <= 0.) break;
    vec4 lampData = texelFetch(trench, ivec2(i * 2 + 1, bay), 0);
    vec3 delta = bar.xyz - p;
    delta.z -= clamp(delta.z, -bar.w, bar.w);
    float d2 = dot(delta, delta);
    float d = sqrt(d2 + .000001);
    vec3 l = delta / d;
    float nl = max(dot(n, l), 0.);
    float flux = .042 * (1. - smoothstep(.18, .46, d)) / (.003 + d2);
    if (nl > 0.) sum += brdf(l, v, n, nl, nv, diffOverPi, f0, r2, lampData.a / (d + .017)) * lampData.rgb * flux;
    // Diffuse return from the underside of the aluminium frame catches
    // the top of the pipework even where the tube is alongside a hose.
    vec3 bounce = normalize(vec3(delta.x, .025, .104));
    float bnl = max(dot(n, bounce), 0.);
    if (bnl > 0.) {
      float rim = (1. - smoothstep(.03, .32, d)) * (1. - smoothstep(-.026, .003, p.y));
      sum += brdf(bounce, v, n, bnl, nv, diffOverPi, f0, r2, .23) * rim * (lampData.rgb * .28 + vec3(.053, .091, .124));
    }
  }
  return sum;
}
#endif
#if !defined(MIRROR) && !defined(PROBE)
// Depth weights keep the halo behind close silhouettes and grating edges.
vec3 fogLight(float dist) {
  ivec2 size = textureSize(haze, 0);
  vec2 point = vUv * vec2(size) - .5, f = fract(point);
  ivec2 base = ivec2(floor(point));
  vec4 sum = vec4(0.);
  for (int i = 0; i < 4; i++) {
    ivec2 d = ivec2(i % 2, i / 2);
    vec2 w = mix(1. - f, f, vec2(d));
    vec4 h = texelFetch(haze, clamp(base + d, ivec2(0), size - 1), 0);
    float dz = abs(dist - h.a);
    sum += vec4(h.rgb, 1.) * w.x * w.y / (1. + dz * dz * 14.);
  }
  return sum.rgb / max(.09, sum.w);
}
#endif

vec3 evalLight(int i, vec3 p, vec3 N, vec3 V, float nv, vec3 diffOverPi, vec3 f0, float r2) {
  vec3 d = center[i].xyz - p;
  float d2 = dot(d, d);
  float range2 = center[i].w;
  float nd = dot(N, d);
  if (d2 > range2 || nd <= 0.) return vec3(0.);
  float len = sqrt(d2);
  vec3 L = d / len;
  float NoL = nd / len;
  float energy = 1. - d2 / range2;
  energy *= energy / (d2 + .14);
#if SHADOW_COUNT > 0
  if (i < SHADOW_COUNT) {
    if (dot(-L, spotCone[i].xyz) < spotCone[i].w) return vec3(0.);
    energy *= shadow(i, p, N, NoL, len);
  }
#endif
  if (energy <= 0.) return vec3(0.);
  return brdf(L, V, N, NoL, nv, diffOverPi, f0, r2, abs(power[i].a) / (len + .32)) * power[i].rgb * energy;
}

void main() {
  ivec2 fc = ivec2(gl_FragCoord.xy);
  float rawDepth = texelFetch(depth, fc, 0).r;
  vec3 p = reconstruct(vUv, rawDepth);
  vec3 V = eye - p;
  float dist = length(V);
  V /= dist;
  vec4 a = texelFetch(paint, fc, 0), b = texelFetch(surface, fc, 0), e = texelFetch(lights, fc, 0);
  vec3 N = normalize(b.rgb * 2. - 1.);
  float nv = max(.001, dot(N, V));
  float rough = a.a;
  float r2 = rough * rough;
  vec3 base = a.rgb * a.rgb;
  vec3 diffuse = base * (1. - b.a);
  vec3 diffOverPi = diffuse * invPi;
  vec3 f0 = mix(vec3(.04), base, b.a);
#if defined(MIRROR) || defined(PROBE)
  float ao = 1.;
#else
  float eyeZ = -clipParams.x / (clipParams.y + clipParams.z * rawDepth);
  float ao = sampleAO(eyeZ);
#endif
  vec3 lit = vec3(0.);
  ivec3 gc = clamp(ivec3(floor((p - gridMin) * gridScale)), ivec3(0), ivec3(GRID_NX - 1, GRID_NY - 1, GRID_NZ - 1));
  int cell = gc.x + GRID_NX * (gc.y + GRID_NY * gc.z);
  for (int g = 0; g < GRID_STRIDE; g++) {
    uvec4 pack = texelFetch(lightGrid, ivec2(g, cell), 0);
    if (pack.x == 255u) break;
    lit += evalLight(int(pack.x), p, N, V, nv, diffOverPi, f0, r2);
    if (pack.y == 255u) break;
    lit += evalLight(int(pack.y), p, N, V, nv, diffOverPi, f0, r2);
    if (pack.z == 255u) break;
    lit += evalLight(int(pack.z), p, N, V, nv, diffOverPi, f0, r2);
    if (pack.w == 255u) break;
    lit += evalLight(int(pack.w), p, N, V, nv, diffOverPi, f0, r2);
  }
#ifdef GALLERY
  // High-output fixtures remain visible in the polished deck well
  // beyond their diffuse cutoff. Evaluate the specular lobe alone.
  if (e.a > .8) {
    for (int i = 0; i < SHADOW_COUNT; i++) {
      vec3 d = center[i].xyz - p;
      float d2 = dot(d, d);
      if (d2 > 1. && d2 < 324.) {
        float len = sqrt(d2);
        float weight = smoothstep(1., 5., len) * (1. - smoothstep(12., 18., len));
        weight *= mix(.28, 1.34, smoothstep(.15, .92, power[i].r - power[i].b));
        lit += brdfSpec(d / len, V, N, nv, f0, r2, power[i].a / len) * power[i].rgb * weight / d2;
      }
    }
  }
#else
  if (p.y < .016 && abs(p.x) < .54) {
    lit *= mix(.15, 1., smoothstep(-.06, .007, p.y));
    lit += wellLight(p, N, V, nv, diffOverPi, f0, r2);
  }
#endif
#ifndef PROBE
  if (lamp > .0) {
    vec3 l = eye - p;
#ifdef MIRROR
    l.y -= 2. * eye.y;
#endif
    float l2 = dot(l, l);
    vec3 lDir = l * inversesqrt(l2 + 1e-6);
    vec3 lightDir = forward;
#ifdef MIRROR
    lightDir.y *= -1.;
#endif
    float spot = max(0., dot(-lDir, lightDir));
    float s2 = spot * spot;
    float s4 = s2 * s2;
    float s5 = s4 * spot;
    float s10 = s5 * s5;
    float spread = s10 * s10 + s5 * .09;
    float nl = max(dot(N, lDir), 0.);
    if (nl > 0.) lit += brdf(lDir, V, N, nl, nv, diffOverPi, f0, r2, .065) * lamp * vec3(1., .92, .77) * spread / (.4 + l2);
  }
#endif
  vec3 F = f0 + (max(vec3(1. - rough), f0) - f0) * fresnelPow5(1. - nv);
  vec3 ambient = vec3(.125, .153, .197) * (.85 + .20 * N.y);
#ifdef GALLERY
  // Warm bounce from the pressure door, indigo from the window bay.
  float aft = smoothstep(4., 11., -p.z);
  ambient = mix(vec3(.058, .073, .145), vec3(.206, .076, .102), aft) * (.94 + .24 * N.y);
#endif
#ifdef PROBE
  vec3 refl = ambient * .47;
#else
  vec3 refl = vec3(0.);
  #ifdef MIRROR
  bool needEnv = true;
  #else
  bool needEnv = e.a < .999;
  #endif
  if (needEnv) {
    // Parallax-correct a reflection probe to the nearest bay.
    vec3 R = reflect(-V, N);
    vec3 hit = (vec3(2.08, 1.69, 3.1) * sign(R) - vec3(p.x, p.y - 1.71, 0.)) / R;
    vec3 rv = vec3(p.x, p.y - 1.71, 0.) + R * max(.1, min(hit.x, min(hit.y, hit.z)));
    refl = min(vec3(1.72), textureLod(environment, rv, rough * 6.7 + .45).rgb * .81);
  }
  #ifndef MIRROR
  if (e.a > .1) {
    vec2 coord = vec2(vUv.x, 1. - vUv.y) + N.xz * vec2(.18, .4);
    #ifdef GALLERY
    // Elongate the soft footprint of the clear coat at grazing angles.
    float lod = max(0., rough * 8.2 - .295);
    vec2 dy = vec2(0., r2 * (1. - nv) * .24);
    vec3 planar = textureLod(reflection, coord, lod).rgb * .4;
    planar += textureLod(reflection, coord + dy, lod + .3).rgb * .3;
    planar += textureLod(reflection, coord - dy, lod + .3).rgb * .3;
    refl = mix(refl, planar * 1.04, e.a);
    #else
    vec3 planar = textureLod(reflection, coord, max(0., rough * 7.2 - 1.195)).rgb;
    refl = mix(refl, planar * 1.53, e.a);
    #endif
  }
  #endif
#endif
  if (e.a > .021 && e.a < .09) {
    // Keep the dark glass readable head-on. An oblique view picks up
    // glints from the overheads and the equipment across the passage.
#ifdef GALLERY
    lit = min(lit * .09, vec3(.052));
    refl *= .6;
#else
    lit = min(lit * .275, vec3(.23));
#endif
    refl *= mix(.58, .96, 1. - nv);
  }
  vec3 col = (lit * mix(.18, 1., ao) + ao * (ambient * diffuse + refl * F)) + e.rgb * e.rgb * 16.;
  float mist = 1. - exp(-dist * (.007 + .00135 * dist));
  vec3 air = mix(vec3(.054, .1, .154), vec3(.092, .076, .09), smoothstep(5., 8., abs(p.z)));
#ifdef GALLERY
  mist = 1. - exp(-dist * (.003 + .00045 * dist));
  air = mix(vec3(.017, .042, .116), vec3(.205, .032, .052), aft);
#endif
  col = mix(col, air, mist);
#if !defined(MIRROR) && !defined(PROBE)
  if (hasHaze) col += fogLight(dist);
#endif
  fragColor = vec4(min(col, vec3(24.)), 1.);
}
