// Afterlight 2099 - by Ishan Patel and Saketh Vemula
// Graphics and framework generated with Rosebud
attribute vec3 a_position;
uniform mat4 u_model;
uniform mat4 u_view;
uniform mat4 u_proj;
uniform float u_size;
uniform float u_scale;
varying float v_fogDepth;
void main() {
    vec4 mv = u_view * u_model * vec4(a_position, 1.0);
    gl_PointSize = max(1.0, u_size * (u_scale / -mv.z));
    v_fogDepth = -mv.z;
    gl_Position = u_proj * mv;
}
