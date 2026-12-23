// Adapted from VFX Forge, Kevin Ngo, 2026, MIT (see notices).
export const forgeFunctions = `
vec2 fxFlame(vec3 p, float heat, float t, float size, float rise){
  if (heat < 0.04) return vec2(0.0);
  vec3 lean = textureLod(uCurl, vec3(p.x, p.y * 0.45 - t * rise * 0.42, p.z) / (size * 26.0) + 0.31, 0.0).xyz - 0.5;
  vec3 q = vec3(p.x, 0.0, p.z) + vec3(lean.x, 0.0, lean.z) * size * 4.2;
  vec3 a = vec3(q.x, (p.y - t * rise) * 0.24, q.z) / (size * 9.0);
  float n1 = textureLod(uNoise, a, 0.0).b - 0.5;
  float n2 = textureLod(uNoise, vec3(q.x, (p.y - t * rise * 1.25) * 0.27, q.z) / (size * 3.9) + 0.37, 0.0).b - 0.5;
  float f = heat * (1.0 + 3.9 * n1 + 1.5 * n2);
  float skin = exp(-sq((f - 0.5) / 0.115)), heart = smoothstep(0.5, 1.5, f);
  return vec2(0.8 * skin + 0.2 * heart + 0.7 * heart * heart, forgeSaturate(0.1 + 0.95 * heart + 1.0 * n2));
}
vec3 blackbodyColor(float K){
  vec3 lambda = vec3(610.0, 549.0, 468.0);
  vec3 x = vec3(1.4388e7) / (lambda * clamp(K, 600.0, 30000.0));
  vec3 x65 = vec3(1.4388e7) / (lambda * 6500.0);
  vec3 r = (exp(x65) - 1.0) / (exp(x) - 1.0);
  return r / max(r.r, max(r.g, r.b));
}
`;
