// Afterlight 2099 - by Ishan Patel and Saketh Vemula
// Vertex shader for lit (MeshStandardMaterial-style) and unlit meshes.
attribute vec3 a_position;
attribute vec3 a_normal;
attribute vec2 a_texCoord0;
#ifdef SKINNED
attribute vec4 a_joints;
attribute vec4 a_weights;
uniform mat4 u_bones[MAX_BONES];
#endif
uniform mat4 u_model;
uniform mat3 u_normalMatrix;
uniform mat4 u_viewProj;
uniform mat4 u_view;
uniform mat4 u_shadowMatrix;
uniform vec4 u_uvRepeat;
uniform vec4 u_wave;  // time, gait, legs, wings
uniform vec4 u_wave2; // tail, wingSpeed, enabled, 0
varying vec3 v_worldPos;
varying vec3 v_normal;
varying vec2 v_uv;
varying float v_fogDepth;
varying vec4 v_shadowCoord;

vec3 creatureWave(vec3 p) {
    // Same procedural leg/wing/tail motion as the Rosebud creature shader.
    vec3 t = p;
    float stridePhase = u_wave.x * u_wave.y + p.z * 5.0 + sign(p.x) * 3.14159;
    float legMask = 1.0 - smoothstep(-0.06, 0.3, p.y);
    t.z += sin(stridePhase) * 0.11 * legMask * u_wave.z;
    t.y += abs(sin(stridePhase)) * 0.055 * legMask * u_wave.z;
    float wingMask = smoothstep(0.08, 0.24, abs(p.x));
    t.y += sin(u_wave.x * u_wave2.y + p.x * 7.0) * 0.14 * wingMask * u_wave.w;
    float tailMask = smoothstep(0.08, 0.32, abs(p.z));
    t.x += sin(u_wave.x * 3.4 + p.z * 8.0) * 0.12 * tailMask * u_wave2.x;
    t.y += sin(u_wave.x * 4.5 + p.z * 7.0) * 0.05 * tailMask * u_wave2.x;
    return t;
}

void main() {
    vec3 p = a_position;
    if (u_wave2.z > 0.5) p = creatureWave(p);
    vec4 world;
    vec3 n;
#ifdef SKINNED
    mat4 skin = a_weights.x * u_bones[int(a_joints.x)] + a_weights.y * u_bones[int(a_joints.y)]
              + a_weights.z * u_bones[int(a_joints.z)] + a_weights.w * u_bones[int(a_joints.w)];
    world = skin * vec4(p, 1.0);
    n = (skin * vec4(a_normal, 0.0)).xyz;
#else
    world = u_model * vec4(p, 1.0);
    n = u_normalMatrix * a_normal;
#endif
    v_worldPos = world.xyz;
    v_normal = n;
    v_uv = a_texCoord0 * u_uvRepeat.xy;
    v_fogDepth = -(u_view * world).z;
    v_shadowCoord = u_shadowMatrix * world;
    gl_Position = u_viewProj * world;
}
