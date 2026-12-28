import { useRef, type CSSProperties } from 'react'
import * as THREE from 'three/webgpu'
import { useFrame, useTask } from './frame'

const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 res; uniform float px; uniform vec3 C[8]; uniform float seed;
out vec4 outColor;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<6;i++){ s+=a*noise(p); p=m*p+7.3; a*=.5; } return s; }
`
const MAIN = `
void main(){
  vec2 p=vec2(gl_FragCoord.x, res.y*px-gl_FragCoord.y)/px;
  vec4 c=paint(p, p/res);
  c.rgb=pow(max(c.rgb,0.),vec3(1./2.2));
  // Triangular noise of one step hides the bands that dark gradients show in 8 bits.
  float n=hash(gl_FragCoord.xy+.17)-hash(gl_FragCoord.xy+91.7);
  outColor=vec4(clamp(c.rgb+n/255.,0.,1.)*c.a, c.a);
}`
let gl: WebGL2RenderingContext | null = null

/**
 * Paint with a fragment shader. `code` defines `vec4 paint(vec2 p, vec2 uv)`: p is in post pixels from the top left,
 * uv is 0..1, colours are linear light. Available: C[0..7] (your colours), res, seed, hash, noise, fbm.
 */
export function Shader({ code, colors = [], seed = 1, width, height, style }: { code: string; colors?: string[]; seed?: number; width?: number; height?: number; style?: CSSProperties }) {
  const frame = useFrame(), ref = useRef<HTMLCanvasElement>(null)
  const w = width ?? frame.w, h = height ?? frame.h, scale = frame.final ? 2 : 1
  useTask(() => {
    gl ??= new OffscreenCanvas(1, 1).getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true })
    if (!gl) throw new Error('This browser has no WebGL 2.')
    const g = gl, make = (type: number, src: string) => {
      const s = g.createShader(type)!
      g.shaderSource(s, src); g.compileShader(s)
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(`Shader: ${g.getShaderInfoLog(s)}`)
      return s
    }
    const prog = g.createProgram()!
    g.attachShader(prog, make(g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 v=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }'))
    g.attachShader(prog, make(g.FRAGMENT_SHADER, PRELUDE + code + MAIN))
    g.linkProgram(prog); g.useProgram(prog)
    g.canvas.width = w * scale; g.canvas.height = h * scale
    g.viewport(0, 0, w * scale, h * scale)
    const at = (n: string) => g.getUniformLocation(prog, n)
    g.uniform2f(at('res'), w, h); g.uniform1f(at('px'), scale); g.uniform1f(at('seed'), seed)
    const flat = new Float32Array(24)
    colors.slice(0, 8).forEach((c, i) => new THREE.Color(c).toArray(flat, i * 3))
    g.uniform3fv(at('C'), flat)
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT)
    g.drawArrays(g.TRIANGLES, 0, 3)
    g.deleteProgram(prog)
    const c = ref.current!
    c.width = w * scale; c.height = h * scale
    c.getContext('2d')!.drawImage(g.canvas, 0, 0)
    c.dispatchEvent(new Event('painted', { bubbles: true }))
  }, [code, colors.join(), seed, w, h, scale])
  return <canvas ref={ref} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, ...style }} />
}

const f = (n: number) => n.toFixed(4)

/** Light breaking over the edge of a planet. `y` is the crest, in pixels from the top. */
export function Horizon({ y, x = 0.5, radius = 2200, color = '#1f4bff', hot = '#c9f1ff', height = 260, spread = 620, style }: { y: number; x?: number; radius?: number; color?: string; hot?: string; height?: number; spread?: number; style?: CSSProperties }) {
  return <Shader style={style} colors={[color, hot]} code={`vec4 paint(vec2 p, vec2 uv){
    vec2 c=vec2(res.x*${f(x)}, ${f(y + radius)});
    float d=length(p-c)-${f(radius)}, side=exp(-pow(abs(p.x-c.x)/${f(spread)},2.));
    float air=max(d,0.), H=${f(height)};
    float wide=exp(-air/(H*.95))*.30*side, mid=exp(-air/(H*.32))*.75*mix(.12,1.,side), rim=exp(-air/(H*.065))*mix(.1,1.,side);
    vec3 col=C[0]*(wide+mid)+mix(C[0],C[1],.8*side)*rim*1.3;
    // Below the crest only a little light scatters into the ground.
    float under=exp(d/(H*.09))*.5+exp(d/(H*.3))*.12;
    if(d<0.) col=mix(C[0],C[1],.6*side*exp(d/8.))*under*mix(.1,1.,side);
    return vec4(col,1.);
  }`} />
}

/** Slow folds of colour. The first colour is the ground, the rest are light. */
export function Aurora({ colors, seed = 1, scale = 1, contrast = 1, style }: { colors: string[]; seed?: number; scale?: number; contrast?: number; style?: CSSProperties }) {
  const lights = colors.slice(1, 8)
  return <Shader style={style} colors={colors} seed={seed} code={`vec4 paint(vec2 p, vec2 uv){
    vec2 q=p/900.*${f(scale)}+seed*13.7;
    vec2 a=vec2(fbm(q),fbm(q+5.2)), b=vec2(fbm(q+3.*a+1.7),fbm(q+3.*a+8.3));
    vec3 col=C[0];
    ${lights.map((_, i) => `{ float m=fbm(q*${f(0.8 + i * 0.22)}+2.6*b+${f(i * 11.3)}); col=mix(col,C[${i + 1}],smoothstep(${f(0.47 - 0.02 * i)},${f(0.47 - 0.02 * i + 0.34 / contrast)},m)); }`).join('\n')}
    float fold=fbm(q+3.4*b);
    return vec4(col*mix(.35,1.35,smoothstep(.25,.75,fold)),1.);
  }`} />
}

/** Beams from a point, for stage and window light. Angles in degrees, 90 is straight down. */
export function Rays({ from, angle = 90, cone = 50, color = '#9db8ff', reach = 1500, strength = 1, seed = 1, style }: { from: [number, number]; angle?: number; cone?: number; color?: string; reach?: number; strength?: number; seed?: number; style?: CSSProperties }) {
  return <Shader style={{ mixBlendMode: 'screen', ...style }} colors={[color]} seed={seed} code={`vec4 paint(vec2 p, vec2 uv){
    vec2 v=p-vec2(${f(from[0])},${f(from[1])});
    float a=degrees(atan(v.y,v.x))-${f(angle)}, r=length(v), k=${f(cone / 2)};
    a=mod(a+180.,360.)-180.;
    float edge=pow(max(0.,cos(clamp(a/k,-1.,1.)*1.5708)),2.6);
    float beams=.35+.9*pow(noise(vec2(a*.22+seed*7.,seed)),2.)+.5*pow(noise(vec2(a*.8,seed+4.)),3.);
    float dust=.8+.4*fbm(p/260.+seed);
    return vec4(C[0]*edge*beams*dust*exp(-r/${f(reach * 0.45)})*${f(strength)},1.);
  }`} />
}

/** Film grain over everything beneath it. */
export function Grain({ amount = 0.12, size = 1.5, style }: { amount?: number; size?: number; style?: CSSProperties }) {
  return <Shader style={{ mixBlendMode: 'overlay', opacity: amount, pointerEvents: 'none', ...style }} code={`vec4 paint(vec2 p, vec2 uv){ float n=hash(floor(p/${f(size)})+.5)*.6+noise(p/${f(size * 1.4)})*.4; return vec4(vec3(pow(n,2.2)),1.); }`} />
}
