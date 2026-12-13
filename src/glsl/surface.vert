in vec4 paint, surface;
out vec4 finish, base;
out vec3 P, N;
out vec2 tex;
void main(){
  P = position;
  N = normal;
  finish = surface;
  base = paint;
  tex = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(P,1.);
}
