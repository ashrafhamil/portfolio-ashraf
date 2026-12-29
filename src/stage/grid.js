import { gridVertex, gridFragment } from "./shaders.js";

// The net of space around the hole. Drawn as plain lines, so it costs next to nothing.
const REACH = 24;
const GAP = 1.6;
const STEP = 0.4;

export function createGrid(gl, link) {
  const program = link(gl, gridVertex, gridFragment);
  if (!program) return null;
  const at = {};
  for (const name of ["uSize", "uHole", "uUnit", "uWave", "uShow"]) at[name] = gl.getUniformLocation(program, name);
  const points = [];
  for (let line = -REACH; line <= REACH + 0.01; line += GAP) {
    for (let s = -REACH; s < REACH; s += STEP) points.push(line, s, line, s + STEP, s, line, s + STEP, line);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  return (v) => {
    gl.bindVertexArray(vao);
    gl.useProgram(program);
    gl.uniform2f(at.uSize, v.w, v.h);
    gl.uniform2f(at.uHole, v.x, v.y);
    gl.uniform1f(at.uUnit, v.unit);
    gl.uniform1f(at.uWave, v.wave);
    gl.uniform1f(at.uShow, v.show);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.LINES, 0, points.length / 2);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  };
}
