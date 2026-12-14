in vec4 paint, surface;
in vec3 detail;
out vec4 finish, base;
out vec3 P, N, local;
void main(){
  P = position;
  N = normal;
  finish = surface;
  base = paint;
  local = detail;
  gl_Position = projectionMatrix * viewMatrix * vec4(P,1.);
}
