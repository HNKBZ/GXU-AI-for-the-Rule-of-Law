// 真实地球：用 WebGL 在一个矩形上逐像素求球面，贴 NASA 卫星影像，并计算光照、海面反光和大气。
// 不依赖三维库。影像来源见 public/earth/SOURCE.txt。

const IMAGE = (import.meta.env?.BASE_URL || '/') + 'earth/blue-marble.webp';

const VERTEX = `#version 300 es
in vec2 p;
out vec2 at;
void main() { at = p; gl_Position = vec4(p, 0.0, 1.0); }`;

// 坐标约定与 Globe.vue 的 project() 相同：先绕地轴转 lon，再按 lat 俯仰。
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform sampler2D earth;
uniform float radius, pixel, lon, lat;
const float PI = 3.14159265;
const vec3 SUN = normalize(vec3(-0.52, 0.46, 0.72));

void main() {
  vec2 q = at / radius;
  float r = length(q);
  // 球外的大气辉光，朝向太阳的一侧更亮。
  float side = clamp(dot(q / max(r, 0.001), normalize(SUN.xy)) * 0.5 + 0.5, 0.0, 1.0);
  float halo = exp(-max(r - 1.0, 0.0) * 17.0) * mix(0.16, 0.78, side) * smoothstep(1.18, 1.03, r);
  vec4 outside = vec4(vec3(0.42, 0.70, 1.0) * halo, halo * 0.82);

  vec2 s = q / max(r, 1.0);
  vec3 n = vec3(s, sqrt(max(0.0, 1.0 - dot(s, s))));
  float y = n.y * cos(lat) + n.z * sin(lat);
  float z1 = n.z * cos(lat) - n.y * sin(lat);
  float x = n.x * cos(lon) + z1 * sin(lon);
  float z = z1 * cos(lon) - n.x * sin(lon);
  float u = atan(x, z) / (2.0 * PI) + 0.5;
  vec2 uv = vec2(u, 0.5 - asin(clamp(y, -1.0, 1.0)) / PI);
  // 180 度经线处 u 会跳变，改用错开半圈的导数，避免出现一条接缝。
  float shifted = fract(u + 0.5);
  vec2 dx = vec2(abs(dFdx(u)) < abs(dFdx(shifted)) ? dFdx(u) : dFdx(shifted), dFdx(uv.y));
  vec2 dy = vec2(abs(dFdy(u)) < abs(dFdy(shifted)) ? dFdy(u) : dFdy(shifted), dFdy(uv.y));
  vec3 ground = textureGrad(earth, uv, dx, dy).rgb;

  // 原图海洋偏黑，提亮并略微偏青，陆地只提一点亮度。
  float water = smoothstep(0.01, 0.10, ground.b - max(ground.r, ground.g * 0.92));
  water = max(water, smoothstep(0.10, 0.03, max(ground.r, ground.g)));
  vec3 land = pow(ground, vec3(0.80)) * 1.10;
  vec3 sea = pow(ground, vec3(0.74)) * vec3(0.85, 1.05, 1.10) + vec3(0.010, 0.055, 0.125);
  vec3 base = mix(land, sea, water);

  float sun = dot(n, SUN);
  float day = smoothstep(-0.22, 0.75, sun);
  vec3 lit = base * mix(vec3(0.10, 0.13, 0.22), vec3(1.20, 1.16, 1.08), day);
  // 海面反光。
  vec3 h = normalize(SUN + vec3(0.0, 0.0, 1.0));
  float gloss = pow(max(dot(n, h), 0.0), 70.0) * 0.26 + pow(max(dot(n, h), 0.0), 16.0) * 0.05;
  lit += vec3(1.0, 0.95, 0.82) * gloss * water;
  // 越靠近边缘，视线穿过的大气越厚。
  float rim = pow(1.0 - n.z, 2.6);
  lit = mix(lit, vec3(0.40, 0.67, 1.0) * (0.22 + 0.95 * day), clamp(rim * 0.80, 0.0, 0.88));

  float edge = smoothstep(1.0 + pixel, 1.0 - pixel, r);
  color = mix(outside, vec4(lit, 1.0), edge);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'SHADER');
  return shader;
}

// 失败时抛错，由调用方改用点阵地球。
export async function createEarth(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('NO_WEBGL2');
  const image = new Image();
  image.src = IMAGE;
  await image.decode();

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('PROGRAM');
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const uniform = Object.fromEntries(['radius', 'pixel', 'lon', 'lat'].map(name => [name, gl.getUniformLocation(program, name)]));

  return {
    // size 为画布像素边长，radius 为球半径占半边长的比例，角度为弧度。
    draw(size, radius, lon, lat) {
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      gl.uniform1f(uniform.radius, radius);
      gl.uniform1f(uniform.pixel, 1.5 / (size * radius));
      gl.uniform1f(uniform.lon, lon);
      gl.uniform1f(uniform.lat, lat);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    get lost() { return gl.isContextLost(); },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
