// Afterlight 2099 - by Ishan Patel and Saketh Vemula
// Graphics and framework generated with Rosebud
#ifdef GL_ES
precision highp float;
#endif
varying vec4 v_shadowCoord;
vec4 packDepth(float depth) {
    vec4 enc = vec4(1.0, 255.0, 65025.0, 16581375.0) * depth;
    enc = fract(enc);
    enc -= enc.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
    return enc;
}
void main() {
    float z = v_shadowCoord.z / v_shadowCoord.w * 0.5 + 0.5;
    gl_FragColor = packDepth(clamp(z, 0.0, 0.99999));
}
