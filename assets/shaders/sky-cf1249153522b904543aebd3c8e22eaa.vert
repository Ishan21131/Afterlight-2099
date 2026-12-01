// Afterlight 2099 - by Ishan Patel and Saketh Vemula
// Graphics and framework generated with Rosebud
attribute vec3 a_position;
uniform mat4 u_invViewProj;
varying vec3 v_dir;
void main() {
    vec4 far = u_invViewProj * vec4(a_position.xy, 1.0, 1.0);
    vec4 near = u_invViewProj * vec4(a_position.xy, -1.0, 1.0);
    v_dir = far.xyz / far.w - near.xyz / near.w;
    gl_Position = vec4(a_position.xy, 0.9999, 1.0);
}
