// Shaders for the point field, shared by the homepage (QuantField) and every other page (RouteField).
export const VS = `
attribute vec4 aA; attribute float aQA; attribute vec4 aB; attribute float aQB; attribute float aS;
uniform mat3 uRA, uRB; uniform vec4 uTA, uTB, uFA, uFB; uniform vec2 uRes, uMouse; uniform float uMix, uT, uDpr, uHot;
varying float vB; varying float vS;
vec4 place(vec4 a, float q, mat3 R, vec4 T, vec4 F){
  vec3 p = a.xyz;
  p.y += F.x * (sin(p.x * 3.1 + uT * .55) * cos(p.z * 4.2 - uT * .4) + .6 * sin((p.x + p.z) * 5.3 - uT * .8));
  p = R * p;
  float f = 1. / (1. - p.z * F.w);
  float pulse = q > 0. ? pow(max(0., 1. - abs(fract(q - uT * .13) - .5) * 9.), 2.) * 2.2 : 0.;
  float b = (a.w + pulse) * mix(1., smoothstep(-.3, .45, p.z), F.y) * T.w;
  return vec4(T.x + p.x * T.z * f, T.y - p.y * T.z * f, b, f * F.z);
}
void main(){
  vec4 A = place(aA, aQA, uRA, uTA, uFA), B = place(aB, aQB, uRB, uTB, uFB);
  float m = smoothstep(aS * .42, aS * .42 + .58, uMix), arc = sin(3.14159 * m);
  vec4 P = mix(A, B, m);
  P.xy += arc * vec2(cos(aS * 40. + uT * .3), sin(aS * 57. + uT * .3)) * (30. + 90. * aS);
  vec2 d = P.xy - uMouse; float r = length(d), near = uHot * exp(-r * r / 9000.);
  P.xy += near * normalize(d + .001) * 16.;
  vB = P.z * (1. + near * 1.8) * (1. - arc * .25); vS = aS;
  gl_Position = vec4(P.x / uRes.x * 2. - 1., 1. - P.y / uRes.y * 2., 0., 1.);
  gl_PointSize = max(1., uDpr * P.w * (1.7 + .95 * min(3.2, vB)));
}`;
export const FS = `
precision mediump float; varying float vB; varying float vS; uniform vec3 uC1, uC2; uniform float uGain;
void main(){
  float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .15, d);
  float a = clamp(k * vB * uGain, 0., 1.);
  gl_FragColor = vec4(mix(uC1, uC2, step(.8, vS)) * a, a);
}`;
