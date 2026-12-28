"use client";
import { useEffect, useRef } from "react";

// The light around the copper joint in the front page's hero, drawn on the graphics card. Brazing joins two
// pieces with molten metal, and here it joins someone's work to the question to ask. The joint itself is a
// crisp line in CSS (.hx-seam, marked data-seam); this finds it and lights the dark metal around it, upright
// on a laptop and lying flat on a phone.
// `beat` changes when the work does, and the seam runs hotter for a moment. It draws about 30 times a second,
// only while on screen; with reduced motion it draws once; without WebGL the CSS glow under it shows.
const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 R; uniform vec4 S; uniform float T,H,K;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+17.;a*=.5;}return v;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K;
  vec2 ab=S.zw-S.xy;float L=max(length(ab),1.);vec2 dir=ab/L;
  float u=dot(p-S.xy,dir),v=dot(p-S.xy,vec2(-dir.y,dir.x)),c=clamp(u,0.,L);
  float flow=fbm(vec2(c*.011-T*.22,T*.06));
  float d=length(vec2(u-c,v));
  float heat=(.62+.8*flow)*(1.+H*.7);
  float brushed=mix(.62,1.25,fbm(vec2(p.x*.0045,p.y*.75)));
  float wide=1./(1.+pow(d/(210.+H*50.),2.));
  vec3 col=vec3(.052,.039,.032)*mix(.8,1.2,brushed);
  col+=vec3(.62,.175,.035)*wide*brushed*heat*.95;
  col+=vec3(1.,.31,.07)*exp(-d/(20.+16.*heat))*heat*1.15;
  col=1.-exp(-col*1.2);
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/200.,1.);
}`;

export function SeamLight({ beat }: { beat: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const heat = useRef(1);
  useEffect(() => { heat.current = 1; }, [beat]);
  useEffect(() => {
    const canvas = ref.current, box = canvas?.parentElement, seam = box?.querySelector<HTMLElement>("[data-seam]");
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!canvas || !box || !seam || !gl) return;
    const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
    const at = (n: string) => gl.getUniformLocation(prog, n);
    const [R, S, T, H, K] = ["R", "S", "T", "H", "K"].map(at);
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = 0, seen = true, time = 4;
    const measure = () => {
      const b = box.getBoundingClientRect(), s = seam.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, b.width < 700 ? 1.25 : 1);
      canvas.width = Math.round(b.width * k); canvas.height = Math.round(b.height * k);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const x = s.left - b.left, y = s.top - b.top, up = s.height > s.width;
      gl.uniform2f(R, canvas.width, canvas.height); gl.uniform1f(K, k);
      // Upright, the line tapers past the pages at both ends (front.css); the light stops with the pages.
      if (up) gl.uniform4f(S, x + s.width / 2, y + 24, x + s.width / 2, y + s.height - 96); else gl.uniform4f(S, x, y + s.height / 2, x + s.width, y + s.height / 2);
      draw();
    };
    const draw = () => { gl.uniform1f(T, time); gl.uniform1f(H, still.matches ? 0 : heat.current); gl.drawArrays(gl.TRIANGLES, 0, 3); canvas.dataset.lit = ""; };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = now - last;
      if (dt < 31) return;
      last = now; time += Math.min(dt, 100) / 1000; heat.current *= 0.955;
      draw();
    };
    const run = () => { cancelAnimationFrame(frame); if (seen && !still.matches) frame = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
    const ro = new ResizeObserver(measure);
    io.observe(box); ro.observe(box); still.addEventListener("change", run);
    return () => { cancelAnimationFrame(frame); io.disconnect(); ro.disconnect(); still.removeEventListener("change", run); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="hx-light" />;
}
