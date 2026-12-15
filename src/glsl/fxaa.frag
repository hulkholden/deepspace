uniform sampler2D tDiffuse;
uniform vec2 resolution;
uniform float phase;
in vec2 vUv;
out vec4 fragColor;

#define EDGE_STEP_COUNT 6
#define EDGE_GUESS 8.0
const float edgeSteps[EDGE_STEP_COUNT] = float[EDGE_STEP_COUNT](1.0, 1.5, 2.0, 2.0, 2.0, 4.0);
const float _ContrastThreshold = 0.0312;
const float _RelativeThreshold = 0.063;

float luma(vec2 uv) {
  return texture(tDiffuse, uv).a;
}

vec3 applyFXAA(vec2 uv) {
  vec4 center = texture(tDiffuse, uv);
  float m = center.a;
  float n = luma(uv + vec2(0., resolution.y));
  float e = luma(uv + vec2(resolution.x, 0.));
  float s = luma(uv + vec2(0., -resolution.y));
  float w = luma(uv + vec2(-resolution.x, 0.));

  float highest = max(max(max(max(n, e), s), w), m);
  float lowest = min(min(min(min(n, e), s), w), m);
  float contrast = highest - lowest;
  if (contrast < max(_ContrastThreshold, _RelativeThreshold * highest)) {
    return center.rgb;
  }

  float ne = luma(uv + resolution);
  float nw = luma(uv + vec2(-resolution.x, resolution.y));
  float se = luma(uv + vec2(resolution.x, -resolution.y));
  float sw = luma(uv - resolution);

  float f = (2. * (n + e + s + w) + ne + nw + se + sw) * (1. / 12.);
  f = clamp(abs(f - m) / contrast, 0., 1.);
  float pixelBlend = smoothstep(0., 1., f);
  pixelBlend *= pixelBlend;

  float horizontal =
    abs(n + s - 2. * m) * 2. +
    abs(ne + se - 2. * e) +
    abs(nw + sw - 2. * w);
  float vertical =
    abs(e + w - 2. * m) * 2. +
    abs(ne + nw - 2. * n) +
    abs(se + sw - 2. * s);
  bool isHorizontal = horizontal >= vertical;

  float pLuma = isHorizontal ? n : e;
  float nLuma = isHorizontal ? s : w;
  float pGrad = abs(pLuma - m);
  float nGrad = abs(nLuma - m);
  float pixelStep = isHorizontal ? resolution.y : resolution.x;
  float oppositeLuma, gradient;
  if (pGrad < nGrad) {
    pixelStep = -pixelStep;
    oppositeLuma = nLuma;
    gradient = nGrad;
  } else {
    oppositeLuma = pLuma;
    gradient = pGrad;
  }

  vec2 uvEdge = uv;
  vec2 edgeStep;
  if (isHorizontal) {
    uvEdge.y += pixelStep * .5;
    edgeStep = vec2(resolution.x, 0.);
  } else {
    uvEdge.x += pixelStep * .5;
    edgeStep = vec2(0., resolution.y);
  }

  float edgeLuma = (m + oppositeLuma) * .5;
  float gradThreshold = gradient * .25;

  vec2 puv = uvEdge + edgeStep * edgeSteps[0];
  float pDelta = luma(puv) - edgeLuma;
  bool pAtEnd = abs(pDelta) >= gradThreshold;
  for (int i = 1; i < EDGE_STEP_COUNT && !pAtEnd; i++) {
    puv += edgeStep * edgeSteps[i];
    pDelta = luma(puv) - edgeLuma;
    pAtEnd = abs(pDelta) >= gradThreshold;
  }
  if (!pAtEnd) puv += edgeStep * EDGE_GUESS;

  vec2 nuv = uvEdge - edgeStep * edgeSteps[0];
  float nDelta = luma(nuv) - edgeLuma;
  bool nAtEnd = abs(nDelta) >= gradThreshold;
  for (int i = 1; i < EDGE_STEP_COUNT && !nAtEnd; i++) {
    nuv -= edgeStep * edgeSteps[i];
    nDelta = luma(nuv) - edgeLuma;
    nAtEnd = abs(nDelta) >= gradThreshold;
  }
  if (!nAtEnd) nuv -= edgeStep * EDGE_GUESS;

  float pDist = isHorizontal ? puv.x - uv.x : puv.y - uv.y;
  float nDist = isHorizontal ? uv.x - nuv.x : uv.y - nuv.y;
  float shortest = pDist <= nDist ? pDist : nDist;
  bool deltaSign = pDist <= nDist ? pDelta >= 0. : nDelta >= 0.;
  float edgeBlend = deltaSign == (m - edgeLuma >= 0.) ? 0. : .5 - shortest / (pDist + nDist);

  float finalBlend = max(pixelBlend, edgeBlend);
  if (isHorizontal) uv.y += pixelStep * finalBlend;
  else uv.x += pixelStep * finalBlend;
  return texture(tDiffuse, uv).rgb;
}

void main() {
  vec3 col = applyFXAA(vUv);
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy + phase, vec2(.06711, .00584)))) - .5;
  fragColor = vec4(col + grain * .012, 1.);
}
