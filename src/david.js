import * as THREE from 'three';
import { rng, noise, fabric, lerp, sstep, clamp } from './tex.js';
// Hair: guide strands grown over the head with gravity + collision, then ~40 children each.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RAD = V(.079, .112, .098);

function onScalp(d) {
  const hairline = lerp(-.38, .56, sstep(.05, .72, d.z));           // low at neck, high at forehead
  const ear = Math.abs(d.x) > .82 && d.z > -.15 && d.y < .1;
  return d.y > hairline && !ear;
}
export function makeHair({ guides = 460, kids = 34, seg = 16 } = {}) {
  const R = rng(77), G = [], tmp = V(), n = V();
  const collide = (p, infl) => {
    let q = tmp.copy(p).divide(RAD), l = q.length(); if (l < infl) p.copy(q.multiplyScalar(infl / l).multiply(RAD));
    const sh = V(.215, .10, .12), c = V(0, -.245, -.005); q = tmp.copy(p).sub(c).divide(sh); l = q.length(); if (l < 1.06 + infl * .05) p.copy(q.multiplyScalar((1.06 + infl * .05) / l).multiply(sh)).add(c);
  };
  while (G.length < guides) {
    const d = V(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < .01) continue; d.normalize(); if (!onScalp(d)) continue;
    const layer = R(), infl = 1.05 + layer * .2 + Math.max(0, d.y) * .05, len = lerp(.44, .56, R()) + Math.max(0, d.y) * .12;
    const side = Math.sign(d.x - .015) || 1, p = d.clone().multiply(RAD), pts = [p.clone()], ph = R() * 6.28, amp = lerp(.006, .015, R()), fr = lerp(2.2, 3.4, R());
    const vel = V(side * (.55 * Math.max(0, d.y) + .15), .35 * d.y, d.z > 0 ? -.75 : -.35).addScaledVector(d, .55).normalize(), st = len / seg;
    for (let i = 1; i <= seg; i++) {
      const t = i / seg; vel.y -= .30 + t * .25; vel.normalize(); p.addScaledVector(vel, st);
      if (p.z > .02 && p.y < .055 && Math.abs(p.x) < .088) { p.x = lerp(p.x, side * .093, .7); vel.z -= .5; }
      const b = p.clone(); collide(p, infl); vel.addScaledVector(p.clone().sub(b), 26).normalize();
      const w = amp * sstep(.12, .6, t) * 1.5, a = ph + t * fr * 6.28; n.copy(p).setY(0).normalize();
      const q = p.clone().addScaledVector(n, w * (.5 + .5 * Math.sin(a))).add(V(-n.z, 0, n.x).multiplyScalar(w * Math.cos(a))); pts.push(q);
    }
    G.push({ d, pts, layer });
  }
  const N = guides * kids, vc = N * (seg + 1) * 2, pos = new Float32Array(vc * 3), tan = new Float32Array(vc * 3), dat = new Float32Array(vc * 4), rnd = new Float32Array(vc * 2), idx = new Uint32Array(N * seg * 6);
  let v = 0, k = 0; const P = Array.from({ length: seg + 1 }, () => V());
  for (const g of G) for (let c = 0; c < kids; c++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * .0165, up = Math.abs(g.d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), e1 = up.cross(g.d).normalize(), e2 = g.d.clone().cross(e1);
    const off = e1.multiplyScalar(Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r).addScaledVector(g.d, (R() - .2) * .006), rr = R(), ph = R() * 99, cut = lerp(.86, 1, R()), fly = R() < .035 ? 2.6 : 1;
    for (let i = 0; i <= seg; i++) { const t = i / seg, q = t * cut * seg, j = Math.min(seg - 1, Math.floor(q)); P[i].lerpVectors(g.pts[j], g.pts[j + 1], q - j).addScaledVector(off, fly * (1 - .72 * sstep(.1, 1, t) + .25 * Math.sin(t * 9 + ph) * t));
      P[i].x += (noise(ph + t * 5, 1) - .5) * .007 * t * fly; P[i].z += (noise(ph + t * 5, 9) - .5) * .007 * t * fly; }
    for (let i = 0; i <= seg; i++) {
      const A = P[Math.max(0, i - 1)], B = P[Math.min(seg, i + 1)], T = tmp.subVectors(B, A).normalize();
      for (let s = -1; s < 2; s += 2) { pos.set([P[i].x, P[i].y, P[i].z], v * 3); tan.set([T.x, T.y, T.z], v * 3); dat.set([s, i / seg, g.layer, rr], v * 4); rnd.set([ph, g.d.y], v * 2); v++; }
      if (i < seg) { const b = v - 2; idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], k); k += 6; }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aT', new THREE.BufferAttribute(tan, 3)); geo.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uFloat: { value: 0 }, uGlow: { value: 0 }, uKey: { value: V(0, 3, 0) }, uKeyC: { value: new THREE.Color(1, .72, .42) }, uRim: { value: V(0, 3, 0) }, uRimC: { value: new THREE.Color(.45, .6, 1) }, uAmb: { value: new THREE.Color(.17, .13, .11) } },
    vertexShader: `attribute vec3 aT; attribute vec4 aD; attribute vec2 aR; uniform float uTime,uFloat; varying vec3 vT,vP,vN; varying vec4 vD; varying float vS;
    void main(){ float t=aD.y; vec3 p=position; 
      float w=t*t; vec3 sw=vec3(sin(uTime*1.1+p.y*7.+p.x*9.+aR.x*.02),0.,cos(uTime*.9+p.y*6.+p.z*8.+aR.x*.02));
      p+=sw*w*(.0025+uFloat*.05); 
      p+=uFloat*w*vec3(p.x*.9+sin(aR.x)*.05, .19+.06*sin(uTime*.8+aR.x*.05), -.10+.05*sin(aR.x*3.+uTime*.6));
      vec4 wp=modelMatrix*vec4(p,1.); vec3 T=normalize(mat3(modelMatrix)*(aT+vec3(0,uFloat*w*.5,0))); vec3 vd=normalize(cameraPosition-wp.xyz);
      float wd=mix(.00125,.00035,t*t)*(.7+.6*aD.w); float dist=length(cameraPosition-wp.xyz); wd=min(wd,.00022+dist*.0026); wd=max(wd,dist*.00042);
      wp.xyz+=normalize(cross(T,vd))*aD.x*wd; vT=T; vP=wp.xyz; vN=normalize(mat3(modelMatrix)*normalize(vec3(position.x,position.y*.55,position.z))); vD=aD; vS=aD.x; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 uKey,uKeyC,uRim,uRimC,uAmb; uniform float uGlow,uTime; varying vec3 vT,vP,vN; varying vec4 vD; varying float vS;
    vec3 lit(vec3 L,vec3 C,vec3 V,vec3 T,vec3 base,float sh){ float tl=dot(T,L),sl=sqrt(max(0.,1.-tl*tl)); vec3 H=normalize(L+V); float w=dot(vN,L)*.5+.5; w*=w;
      float a=dot(normalize(T+vN*(.09+.10*(vD.w-.5))),H), b=dot(normalize(T-vN*(.16+.16*(vD.w-.5))),H);
      float s1=pow(max(0.,1.-a*a),130.), s2=pow(max(0.,1.-b*b),28.); float tr=pow(max(0.,dot(-L,V)),5.)*.7;
      return C*sh*(base*sl*w*1.25 + vec3(1.,.93,.82)*s1*.42*w + base*1.9*s2*w*(.5+.9*vD.w) + base*tr); }
    void main(){ vec3 T=normalize(vT),V=normalize(cameraPosition-vP); vec3 root=vec3(.105,.042,.014),tip=vec3(.50,.255,.085); 
      vec3 base=mix(root,tip,smoothstep(.0,.95,vD.y*.8+.25*(vD.w-.3))); base=mix(base,vec3(.72,.44,.18),step(.86,vD.w)*.55*smoothstep(.05,.5,vD.y));
      float occ=mix(.32,1.,smoothstep(0.,.8,vD.z))*(1.-.25*abs(vS)); 
      vec3 c=base*uAmb*3.*occ; c+=lit(normalize(uKey-vP),uKeyC,V,T,base,occ)*2.3; c+=lit(normalize(uRim-vP),uRimC,V,T,base,occ)*1.5;
      float g=pow(max(0.,sin(vD.y*7.-uTime*1.6+vD.w*3.)),12.); c+=uGlow*(base*vec3(1.6,1.1,.6)*.8+vec3(1.,.7,.3)*g*.8*step(.55,vD.w));
      gl_FragColor=vec4(c,1.); }`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m;
}

export function makeDavid() {
  const g = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial(o);
  const add = (geo, mat, x = 0, y = 0, z = 0, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const limb = (a, b, r0, r1, mat) => { const d = b.clone().sub(a), l = d.length(), m = add(new THREE.CapsuleGeometry(1, 1, 8, 18), mat); // tapered capsule
    const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = clamp((y + .5)), r = lerp(r0, r1, t), cap = y > .5 ? y - .5 : y < -.5 ? y + .5 : 0; p.setXYZ(i, p.getX(i) * r, (t - .5) * l + cap * r, p.getZ(i) * r); }
    m.geometry.computeVertexNormals(); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const robe = fabric(0x5f7f86, .22, 2.2, 0x86a5aa), trim = fabric(0xe9e2d2, .2, 1.6), skin = std({ color: 0xd9a688, roughness: .55 }), mask = std({ color: 0xdcebcf, roughness: .75 }), cuc = std({ color: 0xd8efa8, roughness: .3 }), rind = std({ color: 0x3f6f2c, roughness: .4 });
  // origin = seat level (y=0), looking +z. Head centre at y≈.72
  const torso = add(new THREE.SphereGeometry(1, 48, 40), robe, 0, .27, -.02); { const p = torso.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const w = y > 0 ? lerp(.2, .185, y) : lerp(.2, .19, -y); const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), 3.2)), .42) / Math.max(.05, Math.sqrt(1 - y * y)); const fold = 1 + .025 * Math.sin(Math.atan2(z, x) * 9 + y * 5); p.setXYZ(i, x * w * f * fold, y * .3, z * .135 * f * fold); } torso.geometry.computeVertexNormals(); }
  for (const s of [-1, 1]) {
    limb(V(s * .17, .47, -.01), V(s * .255, .22, .05), .066, .058, robe); limb(V(s * .255, .22, .05), V(s * .13, .17, .28), .06, .062, robe); limb(V(s * .13, .17, .28), V(s * .075, .185, .345), .034, .036, skin);
    limb(V(s * .09, .05, .0), V(s * .13, .08, .44), .095, .075, robe); limb(V(s * .13, .06, .45), V(s * .13, -.3, .47), .062, .045, skin); limb(V(s * .13, -.36, .45), V(s * .14, -.385, .6), .05, .045, trim);
  }
  const col = add(new THREE.TorusGeometry(.078, .026, 14, 40), trim, 0, .555, 0); col.rotation.x = Math.PI / 2 - .25; col.scale.set(1.12, 1, 1);
  limb(V(0, .52, 0), V(0, .64, .012), .052, .05, skin);
  const mug = add(new THREE.CylinderGeometry(.04, .036, .09, 32, 1, false), std({ color: 0xf3ede0, roughness: .25 }), 0, .22, .36); add(new THREE.TorusGeometry(.026, .006, 10, 24), mug.material, .046, .22, .36);
  const head = new THREE.Group(); head.position.set(0, .73, .012); g.add(head);
  const sk = add(new THREE.SphereGeometry(1, 72, 60), skin, 0, 0, 0, head), fc = add(new THREE.SphereGeometry(1, 72, 60), mask, 0, 0, 0, head);
  const shape = (m, infl, isMask) => { const p = m.geometry.attributes.position, G = (a, b, w) => Math.exp(-((a - b) ** 2) / (w * w)); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = sstep(.35, .95, z); let r = 1;
      r += f * (.17 * G(x, 0, .13) * G(y, -.18, .13) + .09 * G(x, 0, .1) * G(y, .02, .18) - .06 * (G(x, .36, .17) + G(x, -.36, .17)) * G(y, .1, .13) + .045 * G(x, 0, .26) * G(y, -.5, .07) + .05 * G(x, 0, .25) * G(y, -.78, .16) + .03 * G(y, .28, .1)); const jaw = 1 - .22 * sstep(-.1, -.95, y);
      if (isMask) { const in_ = z > .42 && y < .52 && y > -.9 && !(Math.abs(x) < .27 && Math.abs(y + .5) < .085); r += in_ ? infl + .006 * noise(x * 14 + 50, y * 14 + 50) : -.08; }
      p.setXYZ(i, x * RAD.x * r * jaw, y * RAD.y * r, z * RAD.z * r * (y < 0 ? lerp(1, .93, -y) : 1)); } m.geometry.computeVertexNormals(); };
  shape(sk, 0, false); shape(fc, .02, true);
  const lips = add(new THREE.SphereGeometry(1, 24, 12), std({ color: 0xb06a5c, roughness: .45 }), 0, -.056, .0885, head); lips.scale.set(.021, .0065, .009);
  for (const s of [-1, 1]) { const e = add(new THREE.CylinderGeometry(.021, .021, .006, 32), [rind, cuc, cuc], s * .031, .011, .1, head); e.rotation.set(Math.PI / 2, 0, -s * .28, 'YXZ'); e.rotation.y = s * .28; const ear = add(new THREE.SphereGeometry(1, 20, 16), skin, s * .079, -.008, -.002, head); ear.scale.set(.011, .03, .02); }
  const cap = add(new THREE.SphereGeometry(1, 48, 40), std({ color: 0x4a2a10, roughness: .8 }), 0, 0, 0, head); { const p = cap.geometry.attributes.position, d = V(); for (let i = 0; i < p.count; i++) { d.set(p.getX(i), p.getY(i), p.getZ(i)); const r = onScalp(d) ? 1.035 : .85; p.setXYZ(i, d.x * RAD.x * r, d.y * RAD.y * r, d.z * RAD.z * r); } cap.geometry.computeVertexNormals(); }
  const hair = makeHair(); head.add(hair);
  return { group: g, head, hair, torso };
}
