// Afterlight 2099 - by Ishan Patel and Saketh Vemula
// Graphics and framework generated with Rosebud
#ifdef GL_ES
precision highp float;
#endif
uniform vec4 u_color;
uniform vec4 u_fog;
uniform float u_exposure;
varying float v_fogDepth;
vec3 linearToSrgb(vec3 c) {
    return mix(c * 12.92, pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), step(vec3(0.0031308), c));
}
vec3 RRTAndODTFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
}
vec3 aces(vec3 color) {
    const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    color *= u_exposure / 0.6;
    color = outM * RRTAndODTFit(inM * color);
    return clamp(color, 0.0, 1.0);
}
void main() {
    vec3 c = linearToSrgb(aces(u_color.rgb));
    float fogFactor = 1.0 - exp(-u_fog.w * u_fog.w * v_fogDepth * v_fogDepth);
    gl_FragColor = vec4(mix(c, u_fog.rgb, fogFactor), u_color.a);
}
