import*as a from"three";import{FullScreenQuad as j}from"three/addons/postprocessing/Pass.js";var _={midnight:"#090E19",river:"#142331",jade:"#254039",gold:"#D4B477",ivory:"#F5F0E6",mist:"#33465A"},O=new a.Vector3(-.1554,.1149,-.9811).normalize(),L=new a.Vector3(-.35,.62,-.7).normalize(),q=24,G=10,X=()=>!!(typeof matchMedia=="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches),B=()=>X()?.06:1;function g(e,c,f){let u=document.createElement("canvas");u.width=e,u.height=c,f(u.getContext("2d"),e,c);let T=new a.CanvasTexture(u);return T.colorSpace=a.SRGBColorSpace,T}var V=null;function $(){return V||(V=g(128,128,(e,c,f)=>{let u=e.createRadialGradient(c/2,f/2,0,c/2,f/2,c/2);u.addColorStop(0,"rgba(255,250,236,1)"),u.addColorStop(.18,"rgba(255,232,190,0.7)"),u.addColorStop(.5,"rgba(240,190,120,0.16)"),u.addColorStop(1,"rgba(230,170,90,0)"),e.fillStyle=u,e.fillRect(0,0,c,f)})),V}function ne(){let e=performance.now(),c=e;return{elapsedTime:0,getDelta(){let f=performance.now(),u=(f-c)/1e3;return c=f,this.elapsedTime=(f-e)/1e3,u}}}function ie(){try{let e=document.createElement("canvas");return!!(window.WebGLRenderingContext&&(e.getContext("webgl2")||e.getContext("webgl")))}catch{return!1}}var Q="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",J=`
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
  void main() {
    vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
            + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb) * 0.25;
    float l = max(c.r, max(c.g, c.b));
    if (uThreshold > 0.0) c *= smoothstep(uThreshold - 0.15, uThreshold + 0.35, l);
    gl_FragColor = vec4(c, 1.0);
  }`,K=`
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb
            + texture2D(tSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb) * 0.25;
    gl_FragColor = vec4(c, 1.0);
  }`,Y=`
  uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uStrength; varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uStrength, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // dark gradients band badly on projectors: dither after the transfer curve
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  }`;function Z(e,{strength:c,scale:f,msaa:u,threshold:T=.95,levels:E=5}){let n=new a.WebGLRenderTarget(4,4,{type:a.HalfFloatType,samples:u}),m=Array.from({length:E},()=>new a.WebGLRenderTarget(4,4,{type:a.HalfFloatType,depthBuffer:!1})),v=new j,h=(M,o,l)=>new a.ShaderMaterial({uniforms:o,vertexShader:Q,fragmentShader:M,depthTest:!1,depthWrite:!1,...l}),R=h(J,{tSrc:{value:null},uTexel:{value:new a.Vector2},uThreshold:{value:0}},{toneMapped:!1}),b=h(K,{tSrc:{value:null},uTexel:{value:new a.Vector2}},{toneMapped:!1,blending:a.AdditiveBlending}),y=h(Y,{tScene:{value:n.texture},tBloom:{value:m[0].texture},uStrength:{value:c}}),C=(M,o,l)=>{M.uniforms.tSrc.value=o.texture,M.uniforms.uTexel.value.set(1/o.width,1/o.height),v.material=M,e.setRenderTarget(l),v.render(e)};return{uniforms:y.uniforms,target:n,setSize(M,o){n.setSize(M,o);let l=Math.max(1,Math.round(M*f)),t=Math.max(1,Math.round(o*f));for(let r of m)r.setSize(l,t),l=Math.max(1,l>>1),t=Math.max(1,t>>1)},render(M,o){e.setRenderTarget(n),e.render(M,o);let l=e.autoClear;e.autoClear=!1,R.uniforms.uThreshold.value=T,C(R,n,m[0]),R.uniforms.uThreshold.value=0;for(let t=1;t<m.length;t++)C(R,m[t-1],m[t]);for(let t=m.length-1;t>0;t--)C(b,m[t],m[t-1]);v.material=y,e.setRenderTarget(null),v.render(e),e.autoClear=l}}}function ue(e,{pixelRatio:c=2,bloom:f=!0,bloomStrength:u=.36,bloomScale:T=.5,msaa:E=4}={}){let n=new a.WebGLRenderer({canvas:e,antialias:!f,powerPreference:"high-performance",stencil:!1});n.setPixelRatio(Math.min(window.devicePixelRatio||1,c)),n.toneMapping=a.NeutralToneMapping,n.toneMappingExposure=1,n.outputColorSpace=a.SRGBColorSpace;let m=new a.Scene,v=new a.PerspectiveCamera(45,1,.1,1200),h=f?Z(n,{strength:u,scale:T,msaa:E}):null;function R(){let b=e.clientWidth||window.innerWidth,y=e.clientHeight||window.innerHeight;n.setSize(b,y,!1),v.aspect=b/y,v.updateProjectionMatrix();let C=n.getPixelRatio();h?.setSize(Math.round(b*C),Math.round(y*C))}return R(),{renderer:n,scene:m,camera:v,post:h,resize:R,render(){h?h.render(m,v):n.render(m,v)},compile(){n.setRenderTarget(h?h.target:null);let b=n.compileAsync(m,v);return n.setRenderTarget(null),b}}}function ce(e,c,{min:f=.6,step:u=.15,fps:T=45,every:E=3}={}){let n=0,m=0;return{tick(v){if(n+=v,m++,n<E)return;let h=e.getPixelRatio();m/n<T&&h>f&&(e.setPixelRatio(Math.max(f,h-u)),c()),n=0,m=0}}}var U=new WeakMap;function fe(e){if(U.has(e))return U.get(e);let c=new a.Scene;c.add(new a.Mesh(new a.SphereGeometry(20,24,12),new a.ShaderMaterial({side:a.BackSide,uniforms:{uTop:{value:new a.Color("#0E1016")},uHorizon:{value:new a.Color("#3C3F44")},uLow:{value:new a.Color("#1B1A18")}},vertexShader:"varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uLow; varying vec3 vDir;
      void main(){ float y = normalize(vDir).y;
        vec3 c = y > 0.0 ? mix(uHorizon, uTop, smoothstep(0.0, 0.6, y)) : mix(uHorizon, uLow, smoothstep(0.0, 0.25, -y));
        gl_FragColor = vec4(c * 3.0, 1.0); }`})));let f=(E,n,m,v,h,R)=>{let b=new a.Mesh(new a.CircleGeometry(v,20),new a.MeshBasicMaterial({color:new a.Color(h).multiplyScalar(R),side:a.DoubleSide,toneMapped:!1}));b.position.set(E,n,m).normalize().multiplyScalar(18),b.lookAt(0,0,0),c.add(b)};f(L.x,L.y,L.z,4,_.ivory,7),f(.15,1,.1,3.2,"#FFC98A",5);for(let E=0;E<9;E++){let n=E/9*Math.PI*2+.3;f(Math.cos(n),.12+E%3*.1,Math.sin(n),2.4,E%2?"#F2B872":"#EFC48E",5)}let u=new a.PMREMGenerator(e),T=u.fromScene(c,.03).texture;return u.dispose(),U.set(e,T),T}var N=null;function ee(e=256){if(N)return N;let c=11,f=()=>(c=c*16807%2147483647,(c-1)/2147483646),u=[];for(;u.length<34;){let m=Math.round((f()-.5)*16),v=Math.round((f()-.5)*16);if(!m&&!v)continue;let h=Math.hypot(m,v);u.push({kx:m,ky:v,a:1/Math.pow(h,1.25),ph:f()*Math.PI*2})}let T=new Uint8Array(e*e*4),E=Math.PI*2;for(let m=0;m<e;m++)for(let v=0;v<e;v++){let h=0,R=0,b=v/e,y=m/e;for(let i of u){let p=Math.cos(E*(i.kx*b+i.ky*y)+i.ph)*i.a*E;h+=p*i.kx,R+=p*i.ky}let C=.045,M=-h*C,o=-R*C,l=1,t=Math.hypot(M,o,l);M/=t,o/=t,l/=t;let r=(m*e+v)*4;T[r]=(M*.5+.5)*255,T[r+1]=(o*.5+.5)*255,T[r+2]=(l*.5+.5)*255,T[r+3]=255}let n=new a.DataTexture(T,e,e,a.RGBAFormat);return n.wrapS=n.wrapT=a.RepeatWrapping,n.magFilter=a.LinearFilter,n.minFilter=a.LinearMipmapLinearFilter,n.generateMipmaps=!0,n.anisotropy=4,n.needsUpdate=!0,N=n,n}var te=`
  float waveHeight(vec2 p, float waveTime) {
    return sin(p.x * 0.35 + waveTime * 0.9) * 0.05 + sin(p.y * 0.5 - waveTime * 1.1) * 0.04 + sin(p.x * 0.88 + p.y * 0.66 + waveTime * 1.4) * 0.028;
  }`;function k(e,c,f){return Math.sin(e*.35+f*.9)*.05+Math.sin(c*.5-f*1.1)*.04+Math.sin(e*.88+c*.66+f*1.4)*.028}var oe=new a.Vector3,I=new a.Vector3(0,1,0),ae=new a.Quaternion;function me(e,c,f,u,T,E=1.7){let m=(k(c+.7,f,u)-k(c-.7,f,u))/1.4,v=(k(c,f+.7,u)-k(c,f-.7,u))/(2*.7),h=Math.min(1,T*4);return e.nx+=(-m*E-e.nx)*h,e.nz+=(-v*E-e.nz)*h,k(c,f,u)}function de(e,c,f){return e.setFromUnitVectors(I,oe.set(c.nx,1,c.nz).normalize()),e.multiply(ae.setFromAxisAngle(I,f))}function se({size:e=600,segments:c=96,fogNear:f=40,fogFar:u=220,patchFadeRadius:T=0,rippleFadeRange:E=[30,120],moonPathStrength:n=1,motion:m=B()}={}){let v=Array.from({length:q},()=>new a.Vector4(0,-100,0,0)),h=Array.from({length:G},()=>new a.Vector4(0,0,-1e4,0)),R=Array.from({length:G},()=>new a.Vector4(1,1,1,0)),b={uWaveTime:{value:0},uClock:{value:0},uNormal:{value:ee()},uMoonDir:{value:O.clone()},uMoonCol:{value:new a.Color("#E9E6DA")},uDeep:{value:new a.Color("#0A141E")},uSkyTop:{value:new a.Color("#101A2A")},uSkyHorizon:{value:new a.Color(_.mist)},uGold:{value:new a.Color(_.gold)},uCeremony:{value:0},uRip:{value:h},uRipShape:{value:R},uRipFade:{value:new a.Vector2(E[0],E[1])},uMoonPath:{value:n},uLights:{value:v},uLightCount:{value:0},uFogColor:{value:new a.Color(_.mist)},uFogNear:{value:f},uFogFar:{value:u},uWaveScale:{value:1},uPatch:{value:T},uTemple:{value:new a.Vector4(0,0,0,1)},uTempleMap:{value:null}},y=new a.ShaderMaterial({uniforms:b,vertexShader:`
      uniform float uWaveTime; uniform float uWaveScale;
      varying vec3 vWorld;
      ${te}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += waveHeight(w.xz, uWaveTime) * uWaveScale;
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,fragmentShader:`
      #define MAXL ${q}
      #define MAXR ${G}
      uniform float uWaveTime; uniform float uClock; uniform sampler2D uNormal; uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform vec3 uDeep; uniform vec3 uSkyTop; uniform vec3 uSkyHorizon; uniform vec3 uGold;
      uniform float uCeremony; uniform vec4 uLights[MAXL]; uniform int uLightCount;
      uniform vec4 uRip[MAXR]; uniform vec4 uRipShape[MAXR]; uniform vec2 uRipFade; uniform float uMoonPath;
      uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uWaveScale; uniform float uPatch;
      uniform vec4 uTemple; uniform sampler2D uTempleMap;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float fd = distance(cameraPosition, vWorld);
        vec3 n1 = texture2D(uNormal, p * 0.045 + uWaveTime * vec2(0.011, 0.007)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormal, p * 0.11 + uWaveTime * vec2(-0.009, 0.013)).xyz * 2.0 - 1.0;
        vec2 slope = (n1.xy + n2.xy * 0.6) * 0.55 * uWaveScale;
        float crest = 0.0;
        float rNear = 1.0 - smoothstep(uRipFade.x, uRipFade.y, fd);
        if (rNear > 0.0) {
          for (int i = 0; i < MAXR; i++) {
            vec4 R = uRip[i]; vec4 S = uRipShape[i];
            float age = uClock - R.z;
            if (age <= 0.0 || age >= S.y) continue;
            vec2 d = p - R.xy;
            float dist = length(d);
            float lam = S.z * (1.0 + age * 0.2);
            float x = dist - S.x * age;
            if (abs(x) > lam * 2.2) continue;
            float life = 1.0 - age / S.y;
            float env = exp(-x * x / (lam * lam * 0.8)) * life * life * R.w * rNear * smoothstep(0.0, lam, dist);
            float ph = x * 6.2832 / lam;
            slope += d / max(dist, 1e-3) * cos(ph) * env * 0.45;
            float c = max(sin(ph), 0.0); c *= c; c *= c;
            crest += c * env;
          }
        }
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(N, V), 0.0);
        float f1 = 1.0 - ndv; float f2 = f1 * f1;
        float fres = 0.04 + 0.96 * f2 * f2 * f1;
        vec3 R = reflect(-V, N);
        vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(R.y * 2.2, 0.0, 1.0));
        vec3 col = mix(uDeep, sky, clamp(fres * 1.15, 0.0, 1.0));
        vec3 Ng = normalize(vec3(slope.x * 0.7 + n2.x * 0.16, 1.0, slope.y + n2.y * 0.3));
        float md = max(dot(reflect(-V, Ng), uMoonDir), 0.0);
        float md16 = md * md; md16 *= md16; md16 *= md16; md16 *= md16;
        float md64 = md16 * md16; md64 *= md64;
        float md512 = md64 * md64; md512 *= md512; md512 *= md512;
        float glint = md512 * md512 * 0.75 * mix(0.3, 1.0, smoothstep(6.0, 40.0, fd));
        col += uMoonCol * ((md16 * 0.03 * smoothstep(8.0, 60.0, fd) + md64 * 0.07) * uMoonPath + md64 * 0.03 + glint);
        col += uMoonCol * crest * 0.2;
        vec3 warm = vec3(0.0);
        float breakup = 0.3 + 0.7 * smoothstep(-0.14, 0.2, slope.y + n2.y * 0.25);
        for (int i = 0; i < MAXL; i++) {
          if (i >= uLightCount) break;
          vec4 L = uLights[i];
          vec2 d = p - L.xz;
          float d2 = dot(d, d);
          if (d2 > 80.0) continue;
          vec2 toCam = normalize(cameraPosition.xz - L.xz);
          float along = dot(d, toCam);
          float across = dot(d, vec2(-toCam.y, toCam.x)) + slope.x * (0.9 + max(along, 0.0) * 0.35);
          float pool = exp(-d2 * 0.9) * 0.2;
          float streak = along > 0.0 ? exp(-across * across * 4.0 - along * 0.3) * 0.42 : 0.0;
          warm += (pool + streak) * breakup * L.w;
        }
        col += vec3(1.0, 0.64, 0.3) * warm;
        col *= mix(0.8, 1.0, uCeremony);
        col += uGold * uCeremony * 0.012;
        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, fd));
        if (uTemple.z > 0.0 && V.z > 0.02) {
          // trace the reflected ray to the temple's billboard so the waves break its mirror image into streaks
          vec3 Rt = reflect(-V, normalize(vec3(slope.x * 0.4, 1.0, slope.y * 0.1)));
          float tt = (uTemple.y - vWorld.z) / Rt.z;
          vec2 tuv = vec2((vWorld.x + Rt.x * tt - uTemple.x) / (2.0 * uTemple.z) + 0.5, (vWorld.y + Rt.y * tt + 1.0) / uTemple.w);
          if (tt > 0.0 && tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) {
            vec4 tc = texture2D(uTempleMap, tuv, 2.5);
            col += tc.rgb * tc.a * fres * breakup * mix(0.7, 1.0, uCeremony);
          }
        }
        float alpha = uPatch > 0.0 ? 1.0 - smoothstep(uPatch * 0.2, uPatch * 0.8, length(p)) : 1.0;
        gl_FragColor = vec4(col, alpha * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});T&&(y.blending=a.CustomBlending,y.blendSrc=a.SrcAlphaFactor,y.blendDst=a.OneMinusSrcAlphaFactor,y.blendSrcAlpha=a.OneFactor,y.blendDstAlpha=a.OneMinusSrcAlphaFactor);let C=new a.Mesh(new a.PlaneGeometry(e,e,c,c),y);C.rotation.x=-Math.PI/2,C.renderOrder=-2,C.name="water";let M=0;function o(l,t,{radius:r=3,life:i=2.4,delay:p=0,strength:s=1,wavelength:d=Math.min(1.1,Math.max(.2,r*.09))}={}){h[M].set(l,t,b.uClock.value+p,s),R[M].set(r/i,i,d,0),M=(M+1)%G}return{mesh:C,uniforms:b,motion:m,splash:o,setLights(l){let t=Math.min(l.length,q);for(let r=0;r<t;r++)v[r].set(l[r].x,l[r].y,l[r].z,l[r].w);b.uLightCount.value=t},ceremonyRipple(l,t,r=1){o(l,t,{radius:15,life:6.5,strength:.9*r,wavelength:.9}),o(l,t,{radius:22,life:8,delay:.7,strength:.6*r,wavelength:1.1})},clearRipples(){for(let l of h)l.z=-1e4},update(l){b.uClock.value=l,b.uWaveTime.value=l*m}}}function ve({radius:e=600,stars:c=500}={}){let f=new a.Group,u={uTop:{value:new a.Color("#070B14")},uMid:{value:new a.Color(_.river)},uHorizon:{value:new a.Color(_.mist)},uGlow:{value:new a.Color(_.gold)},uMoonDir:{value:O.clone()},uCeremony:{value:0}},T=new a.Mesh(new a.SphereGeometry(e,32,24),new a.ShaderMaterial({uniforms:u,side:a.BackSide,depthWrite:!1,fog:!1,vertexShader:"varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",fragmentShader:`uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uMoonDir; uniform float uCeremony; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float y = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.2, y));
          c = mix(c, uTop, smoothstep(0.12, 0.6, y));
          float m = max(dot(d, uMoonDir), 0.0);
          c += uHorizon * exp(-y * 28.0) * (0.18 + 0.25 * m * m);
          float toward = smoothstep(0.3, 1.0, -d.z / max(length(d.xz), 1e-4));
          c += uGlow * exp(-y * 15.0) * toward * (0.05 + 0.07 * uCeremony);
          float m8 = m * m; m8 *= m8; m8 *= m8;
          float m64 = m8 * m8; m64 *= m64; m64 *= m64;
          c += vec3(0.62, 0.68, 0.74) * (m8 * 0.03 + m64 * 0.07 + m64 * m64 * m64 * 0.1);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));T.renderOrder=-10,f.add(T);let E=new Float32Array(c*3),n=new Float32Array(c),m=new Float32Array(c);for(let l=0;l<c;l++){let t=Math.random()*Math.PI*2,r=.1+Math.pow(Math.random(),.8)*.88,i=Math.sqrt(1-r*r);E.set([Math.cos(t)*i*e*.95,r*e*.95,Math.sin(t)*i*e*.95],l*3),n[l]=Math.random()<.05?2.2+Math.random()*.8:.9+Math.random()*.9,m[l]=Math.random()*10}let v=new a.BufferGeometry;v.setAttribute("position",new a.BufferAttribute(E,3)),v.setAttribute("size",new a.BufferAttribute(n,1)),v.setAttribute("phase",new a.BufferAttribute(m,1));let h={uTime:{value:0},uPR:{value:Math.min(window.devicePixelRatio||1,2)}},R=new a.Points(v,new a.ShaderMaterial({uniforms:h,transparent:!0,depthWrite:!1,blending:a.AdditiveBlending,fog:!1,vertexShader:`attribute float size; attribute float phase; uniform float uTime; uniform float uPR; varying float vA;
      void main(){ vA = (0.6 + 0.3 * sin(uTime * (0.15 + phase * 0.04) + phase * 6.0)) * smoothstep(0.08, 0.32, normalize(position).y);
        gl_PointSize = size * uPR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,fragmentShader:`varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(0.92, 0.93, 0.95) * a * vA * 0.75, a * vA); }`}));R.renderOrder=-9,f.add(R);let b=g(256,256,l=>{let t=l.createRadialGradient(112,108,10,128,128,120);t.addColorStop(0,"#FBF8F0"),t.addColorStop(.7,"#F1EBDD"),t.addColorStop(1,"#DDD5C2"),l.fillStyle=t,l.beginPath(),l.arc(128,128,118,0,Math.PI*2),l.fill(),l.save(),l.clip(),l.filter="blur(7px)",l.globalAlpha=.16,l.fillStyle="#6F7783",[[92,96,30],[150,78,20],[158,150,34],[104,172,18],[70,142,13],[128,122,16]].forEach(([r,i,p])=>{l.beginPath(),l.ellipse(r,i,p,p*.8,.5,0,Math.PI*2),l.fill()}),l.restore()}),y=O.clone().multiplyScalar(e*.8),C=new a.Sprite(new a.SpriteMaterial({map:b,depthWrite:!1,fog:!1,color:16777215}));C.scale.setScalar(e*.036),C.position.copy(y);let M=new a.Sprite(new a.SpriteMaterial({map:$(),color:13621474,blending:a.AdditiveBlending,depthWrite:!1,opacity:.16,fog:!1}));M.scale.setScalar(e*.2),M.position.copy(y),f.add(M,C);let o=B();return{group:f,uniforms:u,update(l){h.uTime.value=l*o}}}function pe({count:e=90,area:c={x:260,zNear:-60,zFar:-330},height:f=140,scale:u=1100}={}){let T=new Float32Array(e*3),E=new Float32Array(e*4);for(let R=0;R<e;R++)T.set([(Math.random()-.5)*c.x,Math.random()*f,c.zNear+Math.random()*(c.zFar-c.zNear)],R*3),E.set([.35+Math.random()*.6,Math.random()*100,.6+Math.random()*.6,R/e],R*4);let n=new a.BufferGeometry;n.setAttribute("position",new a.BufferAttribute(T,3)),n.setAttribute("data",new a.BufferAttribute(E,4));let m={uTime:{value:0},uAmount:{value:.08},uBright:{value:.4},uHeight:{value:f},uScale:{value:u*Math.min(window.devicePixelRatio||1,2)}},v=new a.Points(n,new a.ShaderMaterial({uniforms:m,transparent:!0,depthWrite:!1,blending:a.AdditiveBlending,fog:!1,vertexShader:`
      attribute vec4 data; uniform float uTime; uniform float uAmount; uniform float uHeight; uniform float uScale;
      varying float vA;
      void main() {
        vec3 p = position;
        float y = mod(p.y + uTime * data.x, uHeight);
        p.y = y + 6.0;
        p.x += sin(uTime * 0.08 + data.y) * 6.0;
        p.z += cos(uTime * 0.06 + data.y) * 4.0;
        float visible = step(data.w, uAmount);
        vA = visible * smoothstep(0.0, 14.0, y) * (1.0 - smoothstep(uHeight * 0.6, uHeight, y)) * (0.92 + 0.08 * sin(uTime * 1.7 + data.y * 3.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = data.z * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform float uBright; varying float vA;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        vec2 q = abs(uv * vec2(1.3, 1.0)) - vec2(0.17, 0.23);
        float body = 1.0 - smoothstep(0.0, 0.05, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
        float flame = exp(-pow(length(uv - vec2(0.0, 0.17)) * 8.0, 2.0));
        vec3 col = vec3(0.95, 0.56, 0.24) * body * (0.35 + 0.75 * (uv.y + 0.3)) + vec3(1.0, 0.86, 0.6) * flame;
        float a = (body * 0.8 + flame) * vA * uBright;
        gl_FragColor = vec4(col * a, a);
      }`}));v.frustumCulled=!1;let h=B();return{points:v,uniforms:m,update(R){m.uTime.value=R*h}}}function he({count:e=120,place:c,speed:f=.004,scale:u=260,fadeNear:T=60,fadeFar:E=260,y:n=.25}){let m=new Float32Array(e*3),v=new Float32Array(e),h=new Float32Array(e);for(let i=0;i<e;i++)v[i]=Math.random(),h[i]=Math.random()*2-1;let R=new a.BufferGeometry;R.setAttribute("position",new a.BufferAttribute(m,3).setUsage(a.DynamicDrawUsage)),R.setAttribute("seed",new a.BufferAttribute(v,1));let b={uTime:{value:0},uAmount:{value:1},uScale:{value:u*Math.min(window.devicePixelRatio||1,2)},uFade:{value:new a.Vector2(T,E)}},y=i=>`
    attribute float seed; uniform float uTime; uniform float uScale; uniform float uAmount; uniform vec2 uFade;
    varying float vA;
    void main() {
      vec3 p = position;
      ${i?"p.y = -p.y;":""}
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float flicker = 0.78 + 0.22 * sin(uTime * (2.3 + fract(seed * 13.7) * 2.8) + seed * 40.0);
      vA = step(fract(seed * 7.13), uAmount) * flicker * (1.0 - smoothstep(uFade.x, uFade.y, -mv.z) * 0.65);
      gl_PointSize = max(uScale / -mv.z, 3.0) * ${i?"3.0":"1.0"};
      gl_Position = projectionMatrix * mv;
    }`,C=(i,p)=>new a.ShaderMaterial({uniforms:b,transparent:!0,depthWrite:!1,blending:a.AdditiveBlending,fog:!1,vertexShader:y(i),fragmentShader:p}),M=new a.Points(R,C(!1,`varying float vA;
    void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 16.0) * vA * 0.9; gl_FragColor = vec4(vec3(1.0, 0.7, 0.38) * a, a); }`)),o=new a.Points(R,C(!0,`varying float vA;
    void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-q.x * q.x * 300.0) * exp(-abs(q.y) * 6.0) * smoothstep(0.5, 0.25, abs(q.y)) * vA * 0.3;
      gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * a, a); }`));M.frustumCulled=!1,o.frustumCulled=!1;let l=new a.Group;l.add(o,M);let t={x:0,z:0},r=B();return{group:l,uniforms:b,update(i){let p=i*r;for(let s=0;s<e;s++)c((v[s]+p*f*(.6+v[s]))%1,h[s],t),m[s*3]=t.x,m[s*3+1]=n,m[s*3+2]=t.z;R.attributes.position.needsUpdate=!0,b.uTime.value=p}}}function Te({width:e=700,height:c=60,z:f=-260,seed:u=7,gap:T=null}={}){let E=u,n=()=>(E=E*16807%2147483647,(E-1)/2147483646),m=(C,M,o,l,t)=>g(2048,256,r=>{r.fillStyle=C;let i=256;r.beginPath(),r.moveTo(0,i);for(let s=0;s<=2048;s+=12)r.lineTo(s,i-40*l-n()*26*l-Math.sin(s*.01)*10);r.lineTo(2048,i),r.fill();let p=60+n()*100;for(;p<2e3;){let s=(60+n()*110)*o,d=s*(.35+n()*.2);r.beginPath(),n()<.55?(r.moveTo(p-d/2,i-30),r.lineTo(p-d/2,i-s*.25),r.quadraticCurveTo(p-d/2,i-s*.62,p-d*.12,i-s*.66),r.lineTo(p-d*.06,i-s),r.lineTo(p+d*.06,i-s),r.lineTo(p+d*.12,i-s*.66),r.quadraticCurveTo(p+d/2,i-s*.62,p+d/2,i-s*.25),r.lineTo(p+d/2,i-30)):(r.moveTo(p-d*.7,i-30),r.lineTo(p-d*.55,i-s*.45),r.lineTo(p-d*.2,i-s*.55),r.quadraticCurveTo(p-d*.1,i-s*1,p,i-s*1.05),r.quadraticCurveTo(p+d*.1,i-s*1,p+d*.2,i-s*.55),r.lineTo(p+d*.55,i-s*.45),r.lineTo(p+d*.7,i-30)),r.closePath();let x=(p/2048-.5)*t;(!T||x<T[0]||x>T[1])&&r.fill(),p+=d+40+n()*220}if(M)for(let s=0;s<46;s++)r.fillStyle=`rgba(${226+n()*20},${180+n()*30},${110+n()*30},${.25+n()*.45})`,r.fillRect(n()*2048,i-8-n()*34,1.5+n(),1.5+n())}),v=new a.Group,h=(C,M,o)=>new a.Mesh(new a.PlaneGeometry(C,M),new a.MeshBasicMaterial({map:o,transparent:!0,fog:!1,depthWrite:!1})),R=h(e*1.3,c*1.2,m("#273848",!1,1.2,1.6,e*1.3/1.2));R.position.set(0,c*.6-2,f-60);let b=h(e,c,m("#111D27",!0,1,1,e));b.position.set(0,c*.5-1.5,f);let y=h(e*1.6,c*.5,g(4,128,(C,M,o)=>{let l=C.createLinearGradient(0,0,0,o);l.addColorStop(0,"rgba(51,70,90,0)"),l.addColorStop(.7,"rgba(51,70,90,0.6)"),l.addColorStop(.92,"rgba(51,70,90,1)"),l.addColorStop(1,"rgba(51,70,90,1)"),C.fillStyle=l,C.fillRect(0,0,M,o)}));return y.position.set(0,c*.25-2,f+6),R.renderOrder=-8,b.renderOrder=-7,y.renderOrder=-6,v.add(R,b,y),{group:v}}function re(e,c,f){let u=f-44,T=(o,l,t,r)=>{let i=e.createLinearGradient(0,o,0,l);return i.addColorStop(0,t),i.addColorStop(1,r),i},E=(o,l)=>{let t=e.createLinearGradient(o,0,l,0);return t.addColorStop(0,"#7A4A1C"),t.addColorStop(.28,"#FFE3A3"),t.addColorStop(.5,"#F2BC62"),t.addColorStop(.85,"#A8692A"),t.addColorStop(1,"#6A3F18"),t},n=(o,l)=>T(o,l,"#C99C66","#F7E2B8"),m="#FFD98C";function v(o,l,t){let r=l,i=(w,S,H,z=!0)=>{e.fillStyle=H,e.fillRect(o-w/2,r-S,w,S),z&&(e.fillStyle=m,e.fillRect(o-w/2,r-S,w,Math.max(2,4*t))),r-=S};if(i(520*t,64*t,n(r-64*t,r)),i(430*t,52*t,n(r-52*t,r)),i(344*t,44*t,n(r-44*t,r)),t>.6){let w=74*t,S=r;e.fillStyle=T(S,l,"#B98A55","#F2D6A6"),e.fillRect(o-w/2,S,w,l-S),e.fillStyle="rgba(110,70,34,0.55)";for(let H=S+7*t;H<l;H+=9*t)e.fillRect(o-w/2,H,w,2*t);e.fillStyle=m,e.fillRect(o-w/2-8*t,S,8*t,l-S),e.fillRect(o+w/2,S,8*t,l-S)}for(let w of[292,258,224]){let S=22*t,H=w*t;e.fillStyle=E(o-H/2,o+H/2),e.beginPath(),e.roundRect(o-H/2,r-S,H,S,S/2),e.fill(),r-=S*.92}let p=250*t,s=210*t;e.fillStyle=E(o-p/2,o+p/2),e.beginPath(),e.moveTo(o-p/2,r),e.bezierCurveTo(o-p*.52,r-s*.62,o-p*.24,r-s*.9,o-p*.17,r-s),e.lineTo(o+p*.17,r-s),e.bezierCurveTo(o+p*.24,r-s*.9,o+p*.52,r-s*.62,o+p/2,r),e.closePath(),e.fill(),r-=s,i(104*t,14*t,E(o-52*t,o+52*t)),i(84*t,26*t,"#5A3416",!1),e.fillStyle=E(o-42*t,o+42*t),e.fillRect(o-42*t,r+6*t,84*t,14*t),i(104*t,12*t,E(o-52*t,o+52*t));let d=64*t,x=34*t;e.fillStyle=E(o-d/2,o+d/2),e.fillRect(o-d/2,r-x,d,x),e.fillStyle="#4A2A12";for(let w=1;w<6;w++)e.fillRect(o-d/2+d*w/6-1.5*t,r-x+4*t,3*t,x-8*t);r-=x;let D=13,F=250*t/D;for(let w=0;w<D;w++){let S=(66-w*3.6)*t,H=(66-(w+1)*3.6)*t;e.fillStyle=E(o-S/2,o+S/2),e.beginPath(),e.moveTo(o-S/2,r),e.quadraticCurveTo(o-S/2-2*t,r-F*.5,o-H/2,r-F),e.lineTo(o+H/2,r-F),e.quadraticCurveTo(o+S/2+2*t,r-F*.5,o+S/2,r),e.closePath(),e.fill(),e.fillStyle="rgba(70,38,14,0.75)",e.fillRect(o-H/2,r-F,H,Math.max(1,1.6*t)),r-=F}let P=18*t,A=120*t;e.fillStyle=E(o-P/2,o+P/2),e.beginPath(),e.moveTo(o-P/2,r),e.quadraticCurveTo(o-P*.4,r-A*.6,o,r-A),e.quadraticCurveTo(o+P*.4,r-A*.6,o+P/2,r),e.closePath(),e.fill(),e.fillStyle="#FFF3D2",e.beginPath(),e.arc(o,r-A*.55,4.5*t,0,Math.PI*2),e.fill()}function h(o,l,t,r,i,p){let s=22*i;e.fillStyle="#5E2016",e.beginPath(),e.moveTo(o,l),e.lineTo(t,r),e.lineTo(t,r+s),e.lineTo(o,l+s),e.closePath(),e.fill(),e.fillStyle="#2C4A3A",e.beginPath(),e.moveTo(o,l+s*.62),e.lineTo(t,r+s*.62),e.lineTo(t,r+s),e.lineTo(o,l+s),e.closePath(),e.fill(),e.strokeStyle=m,e.lineWidth=5*i,e.lineCap="round",e.beginPath(),e.moveTo(o,l),e.lineTo(t,r),e.stroke();let d=Math.hypot(t-o,r-l),x=(t-o)/d,D=(r-l)/d,F=D*Math.sign(t-o),P=-Math.abs(x);e.lineWidth=2.6*i;for(let A=10*i;A<d-8*i;A+=11*i){let w=o+x*A,S=l+D*A;e.beginPath(),e.moveTo(w,S),e.lineTo(w+(F*7+x*5)*i,S+(P*7+D*5)*i),e.stroke()}if(p){let A=Math.sign(t-o);e.lineWidth=5*i,e.beginPath(),e.moveTo(t,r),e.quadraticCurveTo(t+A*16*i,r+2*i,t+A*14*i,r-16*i),e.stroke()}}function R(o,l,t,r=1){e.strokeStyle=m,e.lineCap="round",e.lineWidth=6*t,e.beginPath(),e.moveTo(o,l+4*t),e.quadraticCurveTo(o-r*3*t,l-26*t,o+r*4*t,l-40*t),e.quadraticCurveTo(o+r*10*t,l-50*t,o+r*20*t,l-44*t),e.stroke()}function b(o,l,t){let r=300*t,i=150*t,p=22*t;e.fillStyle=n(l-p,l),e.fillRect(o-r*.66,l-p,r*1.32,p),e.fillStyle=m,e.fillRect(o-r*.66,l-p,r*1.32,3*t);let s=l-p,d=s-i;e.fillStyle=n(d,s),e.fillRect(o-r/2,d,r,i);let x=6;for(let w=0;w<x;w++){let S=o-r/2+8*t+w*(r-16*t)/(x-1);e.fillStyle="rgba(120,80,40,0.35)",e.fillRect(S-7*t,d+10*t,14*t,i-10*t),e.fillStyle="#FBEBC8",e.fillRect(S-5*t,d+10*t,10*t,i-10*t),e.fillStyle=m,e.fillRect(S-8*t,d+8*t,16*t,8*t)}let D=(w,S,H,z)=>{e.fillStyle=T(S,S+z,"#FFE7B4","#F3A64A"),e.beginPath(),e.moveTo(w-H/2,S+z),e.lineTo(w-H/2,S+H*.5),e.quadraticCurveTo(w,S-H*.15,w+H/2,S+H*.5),e.lineTo(w+H/2,S+z),e.closePath(),e.fill(),e.strokeStyle=m,e.lineWidth=3*t,e.stroke()};D(o,s-96*t,48*t,96*t),D(o-r*.3,s-104*t,26*t,50*t),D(o+r*.3,s-104*t,26*t,50*t),e.fillStyle="rgba(60,30,12,0.55)",e.fillRect(o-r/2,d,r,10*t),h(o-128*t,d-112*t,o-268*t,d+36*t,t,!0),h(o+128*t,d-112*t,o+268*t,d+36*t,t,!0),h(o-96*t,d-176*t,o-214*t,d-22*t,t,!0),h(o+96*t,d-176*t,o+214*t,d-22*t,t,!0);let F=d-286*t,P=d-236*t,A=168*t;h(o,F,o-A*.98,d-30*t,t,!1),h(o,F,o+A*.98,d-30*t,t,!1),R(o,F,t,1),e.fillStyle="#6E1B16",e.beginPath(),e.moveTo(o,P+16*t),e.lineTo(o-A+14*t,d+4*t),e.lineTo(o+A-14*t,d+4*t),e.closePath(),e.fill(),e.save(),e.clip(),e.strokeStyle="rgba(255,212,136,0.9)",e.lineWidth=2.6*t,e.lineCap="round";for(let w=0;w<9;w++){let S=d-8*t-w*22*t;for(let H=-8;H<=8;H++){let z=o+H*20*t+w%2*10*t,W=H<0?-1:1;e.beginPath(),e.moveTo(z,S),e.quadraticCurveTo(z+W*9*t,S-4*t,z+W*5*t,S-13*t),e.quadraticCurveTo(z+W*1*t,S-10*t,z+W*3*t,S-7*t),e.stroke()}}e.fillStyle=T(d-130*t,d,"#FFEBB8","#E8A852"),e.beginPath(),e.ellipse(o,d-70*t,26*t,40*t,0,0,Math.PI*2),e.fill(),e.fillStyle="#6E1B16",e.beginPath(),e.ellipse(o,d-70*t,12*t,22*t,0,0,Math.PI*2),e.fill(),e.fillStyle="#FFE3A3",e.beginPath(),e.ellipse(o,d-72*t,6*t,12*t,0,0,Math.PI*2),e.fill(),e.restore(),h(o,P,o-A,d+8*t,t,!0),h(o,P,o+A,d+8*t,t,!0),R(o,P,t,-1)}v(1024,u-10,1),v(1792,u-4,.42),v(250,u-4,.38);let y=u-58;e.fillStyle=n(y,u),e.fillRect(120,y,1810,u-y),e.fillStyle="rgba(120,80,40,0.4)";for(let o=150;o<1920;o+=34)e.fillRect(o,y+14,3,u-y-14);for(let o=162;o<1910;o+=68)e.fillStyle=T(y+20,u-8,"#FFE0A4","#F0A048"),e.beginPath(),e.moveTo(o,u-8),e.lineTo(o,y+30),e.quadraticCurveTo(o+9,y+18,o+18,y+30),e.lineTo(o+18,u-8),e.closePath(),e.fill();e.fillStyle="#5E2016",e.beginPath(),e.moveTo(100,y+6),e.lineTo(140,y-18),e.lineTo(1910,y-18),e.lineTo(1950,y+6),e.closePath(),e.fill(),e.fillStyle="#2C4A3A",e.fillRect(100,y,1850,6),e.fillStyle=m,e.fillRect(140,y-20,1770,4);for(let o=140;o<=1910;o+=1770)e.strokeStyle=m,e.lineWidth=4,e.beginPath(),e.moveTo(o,y-18),e.quadraticCurveTo(o-Math.sign(1e3-o)*12,y-22,o-Math.sign(1e3-o)*10,y-34),e.stroke();b(610,u,1),b(1470,u,.8),e.globalCompositeOperation="source-atop",e.fillStyle=T(0,u,"rgba(18,16,34,0.42)","rgba(18,16,34,0)"),e.fillRect(0,0,c,u),e.fillStyle=T(u-260,u,"rgba(255,196,120,0)","rgba(255,196,120,0.22)"),e.fillRect(0,u-260,c,260),e.globalCompositeOperation="source-over",e.fillStyle=T(u,f,"#2A2622","#151A20"),e.fillRect(0,u,c,f-u),e.fillStyle="#B88A4E",e.fillRect(0,u,c,3);for(let o=40;o<c;o+=64){let l=e.createRadialGradient(o,u-6,0,o,u-6,22);l.addColorStop(0,"rgba(255,236,190,1)"),l.addColorStop(.25,"rgba(255,200,120,0.6)"),l.addColorStop(1,"rgba(255,170,90,0)"),e.fillStyle=l,e.fillRect(o-22,u-28,44,44)}e.fillStyle=T(u-40,f,"rgba(51,70,90,0)","rgba(51,70,90,0.55)"),e.fillRect(0,u-40,c,f-u+40),e.globalCompositeOperation="destination-over",e.save(),e.translate(1024,u-140),e.scale(1.3,.75);let C=e.createRadialGradient(0,0,30,0,0,760);C.addColorStop(0,"rgba(255,190,110,0.32)"),C.addColorStop(.45,"rgba(240,160,90,0.1)"),C.addColorStop(1,"rgba(230,150,80,0)"),e.fillStyle=C,e.fillRect(-1024,-1400,2048,2800),e.restore(),e.globalCompositeOperation="destination-in";let M=e.createLinearGradient(0,0,c,0);M.addColorStop(0,"rgba(0,0,0,0)"),M.addColorStop(.09,"rgba(0,0,0,1)"),M.addColorStop(.91,"rgba(0,0,0,1)"),M.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=M,e.fillRect(0,0,c,f),e.globalCompositeOperation="source-over"}function Ee({x:e=0,z:c=-285,width:f=100,water:u=null,detail:T=1}={}){let E=g(2048*T,1024*T,h=>{h.scale(T,T),re(h,2048,1024)}),n=f/2,m={uMap:{value:E},uCeremony:u?u.uniforms.uCeremony:{value:1}},v=new a.Mesh(new a.PlaneGeometry(f,n),new a.ShaderMaterial({uniforms:m,transparent:!0,depthWrite:!1,vertexShader:`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      uniform sampler2D uMap; uniform float uCeremony;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        gl_FragColor = vec4(c.rgb * mix(0.8, 1.1, uCeremony), c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));return v.position.set(e,n/2-1,c),v.renderOrder=-5,u&&(u.uniforms.uTemple.value.set(e,c,f/2,n),u.uniforms.uTempleMap.value=E),{mesh:v}}function Re({count:e=30,spread:c=40,center:f=new a.Vector3,height:u=3}={}){let T=new Float32Array(e*3),E=new Float32Array(e);for(let R=0;R<e;R++)T.set([f.x+(Math.random()-.5)*c,.5+Math.random()*u,f.z+(Math.random()-.5)*c],R*3),E[R]=Math.random()*20;let n=new a.BufferGeometry;n.setAttribute("position",new a.BufferAttribute(T,3)),n.setAttribute("phase",new a.BufferAttribute(E,1));let m={uTime:{value:0},uScale:{value:40*Math.min(window.devicePixelRatio||1,2)}},v=new a.Points(n,new a.ShaderMaterial({uniforms:m,transparent:!0,depthWrite:!1,blending:a.AdditiveBlending,vertexShader:`attribute float phase; uniform float uTime; uniform float uScale; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uTime * 0.25 + phase) * 0.5; p.x += sin(uTime * 0.13 + phase * 2.0) * 1.2; p.z += cos(uTime * 0.11 + phase) * 0.9;
        float b = sin(uTime * 0.6 + phase * 3.0); vA = smoothstep(0.35, 1.0, b) * (0.85 + 0.15 * sin(uTime * 7.0 + phase));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = min(uScale / -mv.z, uScale * 0.1); gl_Position = projectionMatrix * mv; }`,fragmentShader:`varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = exp(-d * d * 40.0) * vA * 0.75;
      gl_FragColor = vec4(vec3(0.86, 0.92, 0.5) * a, a); }`})),h=B();return{points:v,update(R){m.uTime.value=R*h}}}export{_ as a,O as b,L as c,q as d,G as e,X as f,B as g,$ as h,ne as i,ie as j,ue as k,ce as l,fe as m,ee as n,k as o,me as p,de as q,se as r,ve as s,pe as t,he as u,Te as v,Ee as w,Re as x};
/*! For license information please see chunk-UFV2V6ZD.js.LEGAL.txt */
