// Afterlight 2099 - by Ishan Patel and Saketh Vemula
// Fragment shader: a compact version of three.js MeshStandardMaterial lighting
// (GGX specular, hemisphere light, sun with shadows, nearest point lights,
// environment lighting from the sky), then ACES tone mapping, sRGB output and FogExp2.
#ifdef GL_ES
precision highp float;
#endif
#define PI 3.141592653589793
#define MAX_LIGHTS 16
varying vec3 v_worldPos;
varying vec3 v_normal;
varying vec2 v_uv;
varying float v_fogDepth;
varying vec4 v_shadowCoord;

uniform vec4 u_color;        // linear rgb, opacity
uniform vec3 u_emissive;     // linear, already * intensity
uniform vec4 u_pbr;          // roughness, metalness, hasMap, basic
uniform vec4 u_flags;        // hasMetalRoughMap, receiveShadow, doubleSided, 0
uniform sampler2D u_map;
uniform sampler2D u_mrMap;
uniform vec3 u_cameraPos;
uniform vec3 u_hemiSky;      // * intensity
uniform vec3 u_hemiGround;
uniform vec3 u_sunDir;       // towards the sun
uniform vec3 u_sunColor;     // * intensity
uniform vec4 u_plPos[MAX_LIGHTS];   // xyz, cutoff distance
uniform vec3 u_plColor[MAX_LIGHTS]; // * intensity
uniform int u_plCount;
uniform sampler2D u_envMap;
uniform sampler2D u_envIrr;
uniform float u_envIntensity;
uniform float u_envSharp;     // 1 = mirror-like sky reflections, 0 = soft only (indoors)
uniform sampler2D u_shadowMap;
uniform vec4 u_shadowInfo;   // texel size, enabled, bias, 0
uniform vec4 u_fog;          // rgb (linear), density
uniform float u_exposure;

vec3 srgbToLinear(vec3 c) {
    return mix(c * 0.0773993808, pow(c * 0.9478672986 + vec3(0.0521327014), vec3(2.4)), step(vec3(0.04045), c));
}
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
    color = inM * color;
    color = RRTAndODTFit(color);
    color = outM * color;
    return clamp(color, 0.0, 1.0);
}
vec2 equirectUv(vec3 dir) {
    float u = atan(dir.z, dir.x) * (0.5 / PI) + 0.5;
    float v = asin(clamp(dir.y, -1.0, 1.0)) / PI + 0.5;
    return vec2(u, 1.0 - v);
}
float unpackDepth(vec4 c) {
    return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0));
}
float shadowAt(vec2 uv, float depth) {
    return step(depth, unpackDepth(texture2D(u_shadowMap, uv)));
}
float sunShadow() {
    if (u_shadowInfo.y < 0.5 || u_flags.y < 0.5) return 1.0;
    vec3 c = v_shadowCoord.xyz / v_shadowCoord.w * 0.5 + 0.5;
    if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
    float d = c.z - u_shadowInfo.z;
    float t = u_shadowInfo.x;
    float s = 0.0;
    s += shadowAt(c.xy + vec2(-t, -t), d); s += shadowAt(c.xy + vec2(0.0, -t), d); s += shadowAt(c.xy + vec2(t, -t), d);
    s += shadowAt(c.xy + vec2(-t, 0.0), d); s += shadowAt(c.xy, d); s += shadowAt(c.xy + vec2(t, 0.0), d);
    s += shadowAt(c.xy + vec2(-t, t), d); s += shadowAt(c.xy + vec2(0.0, t), d); s += shadowAt(c.xy + vec2(t, t), d);
    return s / 9.0;
}
float D_GGX(float alpha, float dotNH) {
    float a2 = alpha * alpha;
    float denom = dotNH * dotNH * (a2 - 1.0) + 1.0;
    return 0.3183098861837907 * a2 / (denom * denom);
}
float V_GGX(float alpha, float dotNL, float dotNV) {
    float a2 = alpha * alpha;
    float gv = dotNL * sqrt(a2 + (1.0 - a2) * dotNV * dotNV);
    float gl = dotNV * sqrt(a2 + (1.0 - a2) * dotNL * dotNL);
    return 0.5 / max(gv + gl, 1e-6);
}
vec3 F_Schlick(vec3 f0, float dotVH) {
    float fresnel = exp2((-5.55473 * dotVH - 6.98316) * dotVH);
    return f0 * (1.0 - fresnel) + vec3(fresnel);
}
vec3 directLight(vec3 L, vec3 radiance, vec3 N, vec3 V, vec3 diffuse, vec3 f0, float roughness) {
    float dotNL = clamp(dot(N, L), 0.0, 1.0);
    if (dotNL <= 0.0) return vec3(0.0);
    vec3 H = normalize(L + V);
    float dotNH = clamp(dot(N, H), 0.0, 1.0);
    float dotNV = clamp(dot(N, V), 0.0, 1.0);
    float dotVH = clamp(dot(V, H), 0.0, 1.0);
    float alpha = roughness * roughness;
    vec3 spec = F_Schlick(f0, dotVH) * V_GGX(alpha, dotNL, dotNV) * D_GGX(alpha, dotNH);
    vec3 irradiance = dotNL * radiance;
    return irradiance * (diffuse / PI + spec);
}
vec2 DFGApprox(float dotNV, float roughness) {
    const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
    const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r = roughness * c0 + c1;
    float a004 = min(r.x * r.x, exp2(-9.28 * dotNV)) * r.x + r.y;
    return vec2(-1.04, 1.04) * a004 + r.zw;
}

void main() {
    vec4 base = u_color;
    if (u_pbr.z > 0.5) {
        vec4 t = texture2D(u_map, v_uv);
        base.rgb *= srgbToLinear(t.rgb);
        base.a *= t.a;
    }
    vec3 outColor;
    if (u_pbr.w > 0.5) {
        outColor = base.rgb; // unlit
    } else {
        vec3 N = normalize(v_normal);
        if (u_flags.z > 0.5 && !gl_FrontFacing) N = -N;
        vec3 V = normalize(u_cameraPos - v_worldPos);
        float roughness = u_pbr.x;
        float metalness = u_pbr.y;
        if (u_flags.x > 0.5) {
            vec4 mr = texture2D(u_mrMap, v_uv);
            roughness *= mr.g;
            metalness *= mr.b;
        }
        roughness = clamp(roughness, 0.0525, 1.0);
        vec3 diffuse = base.rgb * (1.0 - metalness);
        vec3 f0 = mix(vec3(0.04), base.rgb, metalness);
        vec3 color = vec3(0.0);
        // sun
        color += directLight(u_sunDir, u_sunColor * sunShadow(), N, V, diffuse, f0, roughness);
        // point lights
        for (int i = 0; i < MAX_LIGHTS; i++) {
            if (i >= u_plCount) break;
            vec3 toL = u_plPos[i].xyz - v_worldPos;
            float dist = length(toL);
            float cutoff = u_plPos[i].w;
            float att = 1.0 / max(dist * dist, 0.01);
            if (cutoff > 0.0) {
                float r = dist / cutoff;
                float f = clamp(1.0 - r * r * r * r, 0.0, 1.0);
                att *= f * f;
            }
            if (att > 0.0) color += directLight(toL / max(dist, 1e-4), u_plColor[i] * att, N, V, diffuse, f0, roughness);
        }
        // hemisphere light (indirect diffuse)
        float hemiW = 0.5 * N.y + 0.5;
        color += mix(u_hemiGround, u_hemiSky, hemiW) * diffuse / PI;
        // environment (sky) lighting
        float dotNV = clamp(dot(N, V), 0.0, 1.0);
        vec3 irr = srgbToLinear(texture2D(u_envIrr, equirectUv(N)).rgb) * u_envIntensity;
        vec3 R = reflect(-V, N);
        R = normalize(mix(R, N, roughness * roughness));
        vec3 sharp = srgbToLinear(texture2D(u_envMap, equirectUv(R), roughness * 7.0).rgb);
        vec3 blurry = srgbToLinear(texture2D(u_envIrr, equirectUv(R)).rgb);
        vec3 radiance = mix(blurry, mix(sharp, blurry, smoothstep(0.35, 0.95, roughness)), u_envSharp) * u_envIntensity;
        vec2 fab = DFGApprox(dotNV, roughness);
        vec3 FssEss = f0 * fab.x + fab.y;
        float Ess = fab.x + fab.y;
        float Ems = 1.0 - Ess;
        vec3 Favg = f0 + (1.0 - f0) * 0.047619;
        vec3 Fms = FssEss * Favg / (1.0 - Ems * Favg);
        vec3 multi = Fms * Ems;
        vec3 total = FssEss + multi;
        vec3 diffuseIbl = diffuse * (1.0 - max(max(total.r, total.g), total.b));
        color += radiance * FssEss + multi * irr + diffuseIbl * irr;
        color += u_emissive;
        outColor = color;
    }
    vec3 mapped = linearToSrgb(aces(outColor));
    float fogFactor = 1.0 - exp(-u_fog.w * u_fog.w * v_fogDepth * v_fogDepth);
    mapped = mix(mapped, u_fog.rgb, fogFactor);
    gl_FragColor = vec4(mapped, base.a);
}
