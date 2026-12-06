import * as T from 'three';
import type { ScopeStyle } from './models/field-optics.ts';

// Only a lens frame and markings are drawn here. The entire world uses the raid camera.
export class ScopeView {
  private readonly scene=new T.Scene();
  private readonly geometry=new T.PlaneGeometry(2,2);
  private readonly material=new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{
      aspect:{value:new T.Vector2(1,1)},radius:{value:.31},strength:{value:0},pattern:{value:0},
    },
    vertexShader:`
      varying vec2 screenUv;
      void main() {
        screenUv=uv;
        gl_Position=vec4(position.xy,0.0,1.0);
      }
    `,
    fragmentShader:`
      varying vec2 screenUv;
      uniform vec2 aspect;
      uniform float radius;
      uniform float strength;
      uniform int pattern;

      float ink(float distanceToLine,float halfWidth,float aa) {
        return 1.0-smoothstep(halfWidth,halfWidth+aa,distanceToLine);
      }

      void main() {
        vec2 p=(screenUv-0.5)*aspect;
        vec2 q=abs(p);
        float r=length(p);
        float aa=max(fwidth(r),0.00045);
        float outside=smoothstep(radius-aa,radius+aa,r);
        float rim=ink(abs(r-radius-0.008),0.008,aa);
        float trim=ink(abs(r-radius-0.017),0.0013,aa);
        float opacity=max(outside*0.46,max(rim*0.97,trim*0.76));
        vec3 color=mix(vec3(0.032,0.044,0.050),vec3(0.24,0.29,0.29),trim);

        float axis=min(q.x,q.y);
        float along=max(q.x,q.y);
        float width=pattern==2 ? 0.00055 : 0.00088;
        float start=pattern==2 ? 0.001 : 0.011;
        float lines=ink(axis,width,aa)*smoothstep(start,start+aa,along)
          *(1.0-smoothstep(radius*0.78,radius*0.83,along));
        float ticks=0.0;
        if (pattern==1) {
          float intervals=min(abs(q.y-0.057),min(abs(q.y-0.107),abs(q.y-0.157)));
          ticks=ink(intervals,0.00085,aa)*(1.0-smoothstep(0.013,0.016,q.x));
        }
        float crossMask=max(lines,ticks)*(1.0-outside);
        float dot=pattern>=2 ? 0.0 : ink(r,pattern==0 ? 0.0029 : 0.0018,aa);
        vec3 inkColor=pattern==2 ? vec3(0.66,0.70,0.65) : vec3(0.75,0.78,0.67);
        if (pattern==3) {
          float side=ink(q.y,0.004,aa)*smoothstep(0.042,0.042+aa,q.x);
          float down=-p.y;
          float postWidth=0.0052*smoothstep(0.0,0.025,down);
          float post=ink(q.x,postWidth,aa)*smoothstep(0.0,aa,down);
          crossMask=max(side,post)*(1.0-outside);
          inkColor=vec3(0.022,0.025,0.021);
        }
        if (pattern==4) {
          float side=ink(q.y,0.0016,aa)*smoothstep(0.052,0.052+aa,q.x)
            *(1.0-smoothstep(radius*0.85,radius*0.87,q.x));
          float chevron=ink(abs(p.y+q.x*0.78),0.00145,aa)*(1.0-smoothstep(0.015,0.015+aa,q.x));
          float steps=max(ink(abs(p.y+0.045),0.001,aa)*(1.0-smoothstep(0.009,0.009+aa,q.x)),
            ink(abs(p.y+0.073),0.001,aa)*(1.0-smoothstep(0.006,0.006+aa,q.x)));
          crossMask=max(side,max(chevron,steps))*(1.0-outside);
          inkColor=mix(vec3(0.72,0.76,0.68),vec3(1.0,0.33,0.20),chevron);
        }
        color=mix(color,inkColor,crossMask);
        color=mix(color,vec3(1.0,0.22,0.13),dot);
        opacity=max(opacity,max(crossMask*0.90,dot));
        gl_FragColor=vec4(color,opacity*strength);
        #include <colorspace_fragment>
      }
    `,
  });

  constructor() {
    const quad=new T.Mesh(this.geometry,this.material);
    quad.frustumCulled=false;
    this.scene.add(quad);
  }

  resize(aspect:number) {
    this.material.uniforms.aspect.value.set(Math.max(1,aspect),Math.max(1,1/aspect));
  }

  update(style?:ScopeStyle,strength=0) {
    this.material.uniforms.strength.value=style ? strength : 0;
    if (style) {
      this.material.uniforms.radius.value=style.diameter*.5;
      this.material.uniforms.pattern.value=style.reticle;
    }
  }

  get strength():number {return this.material.uniforms.strength.value;}

  draw(renderer:T.WebGLRenderer,camera:T.Camera) {
    if (this.strength>0) renderer.render(this.scene,camera);
  }

  dispose() {
    this.geometry.dispose();this.material.dispose();
  }
}
