import{c as M}from"./chunk-VKEBW34E.js";import*as e from"three";import{EffectComposer as C}from"three/addons/postprocessing/EffectComposer.js";import{RenderPass as P}from"three/addons/postprocessing/RenderPass.js";import{UnrealBloomPass as A}from"three/addons/postprocessing/UnrealBloomPass.js";import{OutputPass as b}from"three/addons/postprocessing/OutputPass.js";var S=new e.Vector3(-.35,.32,-1).normalize(),y=24;function G(){let a=performance.now(),c=a;return{elapsedTime:0,getDelta(){let u=performance.now(),v=(u-c)/1e3;return c=u,this.elapsedTime=(u-a)/1e3,v}}}function _(){try{let a=document.createElement("canvas");return!!(window.WebGLRenderingContext&&(a.getContext("webgl2")||a.getContext("webgl")))}catch{return!1}}function D(a,{pixelRatio:c=2,bloom:u=!0,bloomStrength:v=.9,bloomScale:f=.5,msaa:t=4}={}){let i=new e.WebGLRenderer({canvas:a,antialias:!u,powerPreference:"high-performance",stencil:!1});i.setPixelRatio(Math.min(window.devicePixelRatio||1,c)),i.toneMapping=e.ACESFilmicToneMapping,i.toneMappingExposure=.9,i.outputColorSpace=e.SRGBColorSpace;let m=new e.Scene,o=new e.PerspectiveCamera(45,1,.1,1200),d=null,E=null;if(u){let g=new e.WebGLRenderTarget(4,4,{type:e.HalfFloatType,samples:t});d=new C(i,g),d.addPass(new P(m,o)),E=new A(new e.Vector2(256,256),v,.5,.7),d.addPass(E),d.addPass(new b)}function x(){let g=a.clientWidth||window.innerWidth,h=a.clientHeight||window.innerHeight;i.setSize(g,h,!1),o.aspect=g/h,o.updateProjectionMatrix(),d&&(d.setPixelRatio(i.getPixelRatio()),d.setSize(g,h),E.resolution.set(g*f,h*f))}return x(),{renderer:i,scene:m,camera:o,composer:d,bloomPass:E,resize:x,render(){d?d.render():i.render(m,o)}}}var H=null;function F(a=256){if(H)return H;let c=11,u=()=>(c=c*16807%2147483647,(c-1)/2147483646),v=[];for(;v.length<34;){let m=Math.round((u()-.5)*16),o=Math.round((u()-.5)*16);if(!m&&!o)continue;let d=Math.hypot(m,o);v.push({kx:m,ky:o,a:1/Math.pow(d,1.25),ph:u()*Math.PI*2})}let f=new Uint8Array(a*a*4),t=Math.PI*2;for(let m=0;m<a;m++)for(let o=0;o<a;o++){let d=0,E=0,x=o/a,g=m/a;for(let l of v){let p=Math.cos(t*(l.kx*x+l.ky*g)+l.ph)*l.a*t;d+=p*l.kx,E+=p*l.ky}let h=.045,w=-d*h,n=-E*h,r=1,s=Math.hypot(w,n,r);w/=s,n/=s,r/=s;let T=(m*a+o)*4;f[T]=(w*.5+.5)*255,f[T+1]=(n*.5+.5)*255,f[T+2]=(r*.5+.5)*255,f[T+3]=255}let i=new e.DataTexture(f,a,a,e.RGBAFormat);return i.wrapS=i.wrapT=e.RepeatWrapping,i.magFilter=e.LinearFilter,i.minFilter=e.LinearMipmapLinearFilter,i.generateMipmaps=!0,i.anisotropy=4,i.needsUpdate=!0,H=i,i}function N({size:a=600,segments:c=96,fogNear:u=40,fogFar:v=220}={}){let f=Array.from({length:y},()=>new e.Vector4(0,-100,0,0)),t={uTime:{value:0},uNormal:{value:F()},uMoonDir:{value:S.clone()},uDeep:{value:new e.Color("#040b1e")},uSkyTop:{value:new e.Color("#0b1238")},uSkyHorizon:{value:new e.Color("#2a2150")},uCeremony:{value:0},uRipple:{value:new e.Vector4(0,0,-100,0)},uLights:{value:f},uLightCount:{value:0},uFogColor:{value:new e.Color("#0b0f2a")},uFogNear:{value:u},uFogFar:{value:v},uWaveScale:{value:1}},i=new e.ShaderMaterial({uniforms:t,vertexShader:`
      uniform float uTime; uniform float uWaveScale;
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += (sin(w.x * 0.35 + uTime * 0.9) * 0.05 + sin(w.z * 0.5 - uTime * 1.1) * 0.04) * uWaveScale;
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,fragmentShader:`
      #define MAXL ${y}
      uniform float uTime; uniform sampler2D uNormal; uniform vec3 uMoonDir; uniform vec3 uDeep; uniform vec3 uSkyTop; uniform vec3 uSkyHorizon;
      uniform float uCeremony; uniform vec4 uRipple; uniform vec4 uLights[MAXL]; uniform int uLightCount;
      uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uWaveScale;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        vec3 n1 = texture2D(uNormal, p * 0.045 + uTime * vec2(0.011, 0.007)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormal, p * 0.11 + uTime * vec2(-0.009, 0.013)).xyz * 2.0 - 1.0;
        vec2 slope = (n1.xy + n2.xy * 0.6) * 0.55 * uWaveScale;
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(N, V), 0.0);
        float f1 = 1.0 - ndv; float f2 = f1 * f1;
        float fres = 0.04 + 0.96 * f2 * f2 * f1;
        vec3 R = reflect(-V, N);
        vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(R.y * 2.2, 0.0, 1.0));
        float md = max(dot(R, uMoonDir), 0.0);
        float md8 = md * md; md8 *= md8; md8 *= md8;            // md^8
        float md64 = md8 * md8; md64 *= md64; md64 *= md64;       // md^64
        float md256 = md64 * md64; md256 *= md256;               // md^256
        float moon = md256 * 0.75 + md64 * 0.035;
        vec3 col = mix(uDeep, sky, clamp(fres * 1.15, 0.0, 1.0)) + vec3(1.0, 0.95, 0.82) * moon;
        // candle reflections: soft pool + short streak toward the camera (no flicker)
        vec3 warm = vec3(0.0);
        for (int i = 0; i < MAXL; i++) {
          if (i >= uLightCount) break;
          vec4 L = uLights[i];
          vec2 d = p - L.xz;
          float d2 = dot(d, d);
          if (d2 > 60.0) continue;
          vec2 toCam = normalize(cameraPosition.xz - L.xz);
          float along = dot(d, toCam);
          float across = dot(d, vec2(-toCam.y, toCam.x)) + slope.x * 0.8;
          float pool = exp(-d2 * 0.9);
          float streak = along > 0.0 ? exp(-across * across * 5.0 - along * 0.3) : 0.0;
          warm += (pool * 0.5 + streak * 0.32) * L.w;
        }
        col += vec3(1.0, 0.6, 0.22) * warm;
        // golden ripple (opening ceremony)
        float rt = uTime - uRipple.z;
        if (rt > 0.0 && rt < 14.0) {
          float radius = rt * 8.5;
          float dist = distance(p, uRipple.xy);
          float ring = exp(-pow((dist - radius + slope.x * 3.0) / 1.8, 2.0)) * (1.0 - rt / 14.0);
          float inner = exp(-dist * 0.05) * max(0.0, 1.0 - rt / 7.0) * 0.35;
          col += vec3(1.0, 0.76, 0.32) * (ring * 1.7 + inner) * uRipple.w;
        }
        col *= mix(0.6, 1.0, uCeremony);
        col += vec3(0.55, 0.32, 0.12) * uCeremony * 0.035;
        float fd = distance(cameraPosition, vWorld);
        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, fd));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),m=new e.Mesh(new e.PlaneGeometry(a,a,c,c),i);return m.rotation.x=-Math.PI/2,m.name="water",{mesh:m,uniforms:t,setLights(o){let d=Math.min(o.length,y);for(let E=0;E<d;E++)f[E].set(o[E].x,o[E].y,o[E].z,o[E].w);t.uLightCount.value=d},ripple(o,d,E=1){t.uRipple.value.set(o,d,t.uTime.value,E)},update(o){t.uTime.value=o}}}function V(a,c,u){return Math.sin(a*.35+u*.9)*.05+Math.sin(c*.5-u*1.1)*.04}function q({radius:a=600,stars:c=1800}={}){let u=new e.Group,v={uTop:{value:new e.Color("#050a24")},uMid:{value:new e.Color("#121a4a")},uHorizon:{value:new e.Color("#3a2a5e")},uGlow:{value:new e.Color("#ff9a4a")},uCeremony:{value:0}},f=new e.Mesh(new e.SphereGeometry(a,32,24),new e.ShaderMaterial({uniforms:v,side:e.BackSide,depthWrite:!1,fog:!1,vertexShader:"varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",fragmentShader:`uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uGlow; uniform float uCeremony; varying vec3 vDir;
        void main(){
          float y = vDir.y;
          vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, y));
          c = mix(c, uTop, smoothstep(0.18, 0.7, y));
          float glow = exp(-abs(y) * 9.0) * (0.12 + 0.35 * uCeremony);
          c += uGlow * glow;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));f.renderOrder=-10,u.add(f);let t=new Float32Array(c*3),i=new Float32Array(c),m=new Float32Array(c);for(let n=0;n<c;n++){let r=Math.random(),s=Math.random()*.92+.06,T=r*Math.PI*2,l=Math.pow(s,.8),p=Math.sqrt(1-l*l);t.set([Math.cos(T)*p*a*.95,l*a*.95,Math.sin(T)*p*a*.95],n*3),i[n]=Math.random()<.06?3.2+Math.random()*1.6:1.1+Math.random()*1.4,m[n]=Math.random()*10}let o=new e.BufferGeometry;o.setAttribute("position",new e.BufferAttribute(t,3)),o.setAttribute("size",new e.BufferAttribute(i,1)),o.setAttribute("phase",new e.BufferAttribute(m,1));let d={uTime:{value:0},uPR:{value:Math.min(window.devicePixelRatio||1,2)}},E=new e.Points(o,new e.ShaderMaterial({uniforms:d,transparent:!0,depthWrite:!1,blending:e.AdditiveBlending,fog:!1,vertexShader:`attribute float size; attribute float phase; uniform float uTime; uniform float uPR; varying float vA;
      void main(){ vA = 0.55 + 0.45 * sin(uTime * (0.8 + phase * 0.2) + phase * 6.0);
        gl_PointSize = size * uPR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,fragmentShader:`varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(1.0, 0.96, 0.88) * a * vA, a * vA); }`}));E.renderOrder=-9,u.add(E);let x=(()=>{let n=document.createElement("canvas");n.width=n.height=256;let r=n.getContext("2d"),s=r.createRadialGradient(110,110,10,128,128,120);s.addColorStop(0,"#fffdf5"),s.addColorStop(.75,"#f6e8c4"),s.addColorStop(1,"#e8d39d"),r.fillStyle=s,r.beginPath(),r.arc(128,128,118,0,Math.PI*2),r.fill(),r.globalAlpha=.09,r.fillStyle="#8a7a5a",[[90,100,26],[160,80,18],[150,160,30],[100,175,14],[70,140,10]].forEach(([l,p,R])=>{r.beginPath(),r.arc(l,p,R,0,Math.PI*2),r.fill()});let T=new e.CanvasTexture(n);return T.colorSpace=e.SRGBColorSpace,T})(),g=S.clone().multiplyScalar(a*.8),h=new e.Sprite(new e.SpriteMaterial({map:x,depthWrite:!1,fog:!1,color:16777215}));h.scale.setScalar(a*.075),h.position.copy(g);let w=new e.Sprite(new e.SpriteMaterial({map:M(),color:16773320,blending:e.AdditiveBlending,depthWrite:!1,opacity:.4,fog:!1}));return w.scale.setScalar(a*.42),w.position.copy(g),u.add(w,h),{group:u,uniforms:v,update(n){d.uTime.value=n}}}function I({count:a=220,area:c={x:260,zNear:-40,zFar:-330},height:u=140}={}){let v=new Float32Array(a*3),f=new Float32Array(a*4);for(let o=0;o<a;o++)v.set([(Math.random()-.5)*c.x,Math.random()*u,c.zNear+Math.random()*(c.zFar-c.zNear)],o*3),f.set([.6+Math.random()*1.1,Math.random()*100,.7+Math.random()*.8,o/a],o*4);let t=new e.BufferGeometry;t.setAttribute("position",new e.BufferAttribute(v,3)),t.setAttribute("data",new e.BufferAttribute(f,4));let i={uTime:{value:0},uAmount:{value:.08},uBright:{value:.4},uHeight:{value:u},uScale:{value:1500*Math.min(window.devicePixelRatio||1,2)}},m=new e.Points(t,new e.ShaderMaterial({uniforms:i,transparent:!0,depthWrite:!1,blending:e.AdditiveBlending,fog:!1,vertexShader:`
      attribute vec4 data; uniform float uTime; uniform float uAmount; uniform float uHeight; uniform float uScale;
      varying float vA; varying float vFlick;
      void main() {
        vec3 p = position;
        float y = mod(p.y + uTime * data.x, uHeight);
        p.y = y + 4.0;
        p.x += sin(uTime * 0.12 + data.y) * 6.0;
        p.z += cos(uTime * 0.09 + data.y) * 4.0;
        float visible = step(data.w, uAmount);
        vA = visible * smoothstep(0.0, 12.0, y) * (1.0 - smoothstep(uHeight * 0.75, uHeight, y));
        vFlick = 0.8 + 0.2 * sin(uTime * 6.0 + data.y * 3.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = data.z * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform float uBright; varying float vA; varying float vFlick;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        // lantern body: rounded box, brighter at the bottom (flame)
        vec2 q = abs(uv * vec2(1.25, 1.0)) - vec2(0.18, 0.24);
        float body = 1.0 - smoothstep(0.0, 0.06, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
        float flame = exp(-pow(length(uv - vec2(0.0, 0.16)) * 7.0, 2.0));
        float halo = exp(-dot(uv, uv) * 10.0) * 0.6;
        vec3 col = vec3(1.0, 0.55, 0.18) * body * (0.55 + 0.6 * (uv.y + 0.3)) + vec3(1.0, 0.9, 0.6) * flame * 1.4 + vec3(1.0, 0.5, 0.15) * halo;
        float a = (body * 0.85 + flame + halo) * vA * uBright * vFlick;
        gl_FragColor = vec4(col * a, a);
      }`}));return m.frustumCulled=!1,{points:m,uniforms:i,update(o){i.uTime.value=o}}}function $({width:a=700,height:c=60,z:u=-260,seed:v=7}={}){let f=v,t=()=>(f=f*16807%2147483647,(f-1)/2147483646),i=(E,x,g,h)=>{let w=document.createElement("canvas");w.width=2048,w.height=256;let n=w.getContext("2d");n.fillStyle=E;let r=256;n.beginPath(),n.moveTo(0,r);for(let l=0;l<=2048;l+=12)n.lineTo(l,r-40*h-t()*26*h-Math.sin(l*.01)*10);n.lineTo(2048,r),n.fill();let s=60+t()*100;for(;s<2e3;){let l=(60+t()*110)*g,p=l*(.35+t()*.2);if(n.beginPath(),t()<.55?(n.moveTo(s-p/2,r-30),n.lineTo(s-p/2,r-l*.25),n.quadraticCurveTo(s-p/2,r-l*.62,s-p*.12,r-l*.66),n.lineTo(s-p*.06,r-l),n.lineTo(s+p*.06,r-l),n.lineTo(s+p*.12,r-l*.66),n.quadraticCurveTo(s+p/2,r-l*.62,s+p/2,r-l*.25),n.lineTo(s+p/2,r-30)):(n.moveTo(s-p*.7,r-30),n.lineTo(s-p*.55,r-l*.45),n.lineTo(s-p*.2,r-l*.55),n.quadraticCurveTo(s-p*.1,r-l*1,s,r-l*1.05),n.quadraticCurveTo(s+p*.1,r-l*1,s+p*.2,r-l*.55),n.lineTo(s+p*.55,r-l*.45),n.lineTo(s+p*.7,r-30)),n.closePath(),n.fill(),x){for(let R=0;R<4;R++)n.fillStyle=`rgba(255,${170+t()*60},${80+t()*60},${.5+t()*.5})`,n.fillRect(s-p*.3+t()*p*.6,r-30-t()*l*.3,2,2);n.fillStyle=E}s+=p+40+t()*220}if(x)for(let l=0;l<160;l++){n.fillStyle=`rgba(255,${160+t()*80},${70+t()*70},${.3+t()*.6})`;let p=t()*2048,R=r-6-t()*30;n.fillRect(p,R,1.5+t()*1.5,1.5+t()*1.5)}let T=new e.CanvasTexture(w);return T.colorSpace=e.SRGBColorSpace,T},m=new e.Group,o=new e.Mesh(new e.PlaneGeometry(a*1.3,c*1.2),new e.MeshBasicMaterial({map:i("#1a1a40",!1,1.2,1.6),transparent:!0,fog:!1,depthWrite:!1}));o.position.set(0,c*.6-2,u-60);let d=new e.Mesh(new e.PlaneGeometry(a,c),new e.MeshBasicMaterial({map:i("#070815",!0,1,1),transparent:!0,fog:!1,depthWrite:!1}));return d.position.set(0,c*.5-1.5,u),m.add(o,d),{group:m}}function j(a){let c=new e.RingGeometry(.93,1,72),u=[];return{spawn(v,f,{color:t=16773584,maxScale:i=4,life:m=2.4,delay:o=0}={}){let d=new e.Mesh(c,new e.MeshBasicMaterial({color:t,transparent:!0,opacity:0,depthWrite:!1,blending:e.AdditiveBlending,side:e.DoubleSide}));d.rotation.x=-Math.PI/2,d.position.set(v,.06,f),a.add(d),u.push({m:d,age:-o,life:m,maxScale:i})},update(v){for(let f=u.length-1;f>=0;f--){let t=u[f];if(t.age+=v,t.age<0)continue;let i=t.age/t.life;if(i>=1){a.remove(t.m),t.m.material.dispose(),u.splice(f,1);continue}let m=.4+(t.maxScale-.4)*(1-Math.pow(1-i,2.2));t.m.scale.set(m,m,m),t.m.material.opacity=(1-i)*.38}}}}function O({count:a=120,spread:c=40,center:u=new e.Vector3}={}){let v=new Float32Array(a*3),f=new Float32Array(a);for(let o=0;o<a;o++)v.set([u.x+(Math.random()-.5)*c,.3+Math.random()*2.5,u.z+(Math.random()-.5)*c],o*3),f[o]=Math.random()*20;let t=new e.BufferGeometry;t.setAttribute("position",new e.BufferAttribute(v,3)),t.setAttribute("phase",new e.BufferAttribute(f,1));let i={uTime:{value:0},uScale:{value:60*Math.min(window.devicePixelRatio||1,2)}};return{points:new e.Points(t,new e.ShaderMaterial({uniforms:i,transparent:!0,depthWrite:!1,blending:e.AdditiveBlending,vertexShader:`attribute float phase; uniform float uTime; uniform float uScale; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uTime * 0.6 + phase) * 0.3; p.x += sin(uTime * 0.3 + phase * 2.0) * 0.5;
        vA = 0.5 + 0.5 * sin(uTime * 2.0 + phase * 3.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,fragmentShader:`varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = exp(-d * d * 30.0) * vA;
      gl_FragColor = vec4(vec3(1.0, 0.85, 0.5) * a, a); }`})),update(o){i.uTime.value=o}}}export{S as a,y as b,G as c,_ as d,D as e,N as f,V as g,q as h,I as i,$ as j,j as k,O as l};
/*! For license information please see chunk-WVR4D36N.js.LEGAL.txt */
