// apercu.js — aperçu en direct du dosage. Mêmes courbes que la pose (RT.val), dessinées par la carte graphique.
var RTApercu = function (toile) {
  var gl = toile.getContext('webgl', { preserveDrawingBuffer: true }); if (!gl) return null;
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  // Chaque pixel remonte le chemin des effets : transformation, loupe, gelée, bords miroir. 8 instants d'obturateur x 8 points de flou.
  var FS = 'precision highp float;uniform sampler2D im;uniform vec2 taille,grille,cadre;uniform float ratio,gain,flou;uniform vec2 dir;uniform float case_;uniform vec4 T[8];uniform vec4 S[8];uniform float K[8];uniform float tw,rayon,rv,desat,inv,bas,haut,sortie;uniform vec3 cw,cn;' +
    'vec2 mir(vec2 a){a=mod(a,2.);return min(a,2.-a);}' +
    'vec3 lit(vec2 q){q=mir(q+.5);if(ratio>1.)q.x=(q.x-.5)/ratio+.5;else q.y=(q.y-.5)*ratio+.5;q=clamp(q,.004,.996);vec2 c=vec2(mod(case_,grille.x),floor(case_/grille.x+.001));return texture2D(im,(c+q)/grille).rgb;}' +
    'vec2 ou(vec2 x,int j,vec4 Tj,vec4 Sj,float Kj){x-=Tj.xy;float c=cos(Tj.z),d=sin(Tj.z);x=vec2(c*x.x+d*x.y,-d*x.x+c*x.y)/Sj.xy;' +
    'vec2 e=x/(cadre.x*.5);x*=1.-Kj*exp(-dot(e,e)*2.2);float w=Sj.z,p=Sj.w;' +
    'if(w>0.){float u=Tj.w;x.x+=w*sin(x.y/(720.*u)*7.5+p)+w*.45*sin(x.y/(720.*u)*15.-p*1.4);x.y+=w*.6*sin(x.x/(1280.*u)*8.5+p*1.2);}' +
    'if(tw!=0.){float k=length(x)/rayon;if(k<1.){float a=tw*(.5*exp(-2.7*k*k)*(1.-k*k*k*k)+.25*(1.+cos(3.14159*k)));float m=cos(a),n=sin(a);x=vec2(m*x.x+n*x.y,-n*x.x+m*x.y);}}return x;}' +
    'void main(){vec2 o=vec2(gl_FragCoord.x,taille.y-gl_FragCoord.y)/taille*cadre-cadre*.5;float h=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 s=vec3(0.);' +
    'for(int j=0;j<8;j++){for(int i=0;i<8;i++){float n=float(j*8+i);float a=(n+h)*2.39996;float r=flou*1.4142*sqrt(-log(1.-(n+h)/64.5)*1.);' +
    'vec2 x=o+r*vec2(cos(a),sin(a))+dir*((float(i)+h)/4.-1.);' +
    'if(rv>0.){vec2 q=vec2(rv,0.);s+=vec3(lit(ou(x-q,j,T[j],S[j],K[j])/cadre).r,lit(ou(x,j,T[j],S[j],K[j])/cadre).g,lit(ou(x+q,j,T[j],S[j],K[j])/cadre).b);}else s+=lit(ou(x,j,T[j],S[j],K[j])/cadre);}}' +
    'vec3 f=s/64.;f=mix(f,vec3(dot(f,vec3(.299,.587,.114))),desat);f=mix(f,1.-f,inv);f=clamp((f-bas)/(haut-bas)*gain,0.,1.)*sortie;gl_FragColor=vec4(cn+f*(cw-cn),1.);}';
  function sh(t, c) { var s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  var P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P, 0, 'p');
  var al = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
  var L = {}; ['taille', 'grille', 'cadre', 'ratio', 'gain', 'flou', 'dir', 'case_', 'T', 'S', 'K', 'tw', 'rayon', 'rv', 'desat', 'inv', 'bas', 'haut', 'sortie', 'cw', 'cn'].forEach(function (n) { L[n] = gl.getUniformLocation(P, n); });
  var A = null, B = null, moi = { id: 'flash_secousse', R: RT.REG, w: 1280, h: 720, fps: 25, vitesse: 1, av: .5, fl: .5, t0: performance.now() };

  // Carte graphique relancée (veille, pilote) : l'aperçu est perdu, le panneau le recrée.
  toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); moi.mort = true; if (moi.perdu) moi.perdu(); });
  function charge(src, cols, ligs, n) { return new Promise(function (ok, non) { var i = new Image(); i.onload = function () {
    var t = gl.createTexture(), c = document.createElement('canvas'), f = Math.min(1, 2560 / i.width); c.width = i.width * f; c.height = i.height * f; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
    var lum = null; try { var pc = document.createElement('canvas'), cx = pc.getContext('2d'), px, h = [], q; pc.width = 160; pc.height = 90; cx.drawImage(i, 0, 0, i.width / cols, i.height / ligs, 0, 0, 160, 90); px = cx.getImageData(0, 0, 160, 90).data; for (q = 0; q < px.length; q += 4) h.push((px[q] * .299 + px[q + 1] * .587 + px[q + 2] * .114) / 255); h.sort(function (x, y) { return x - y; }); lum = [h[Math.floor(h.length * .48)], h[Math.floor(h.length * .84)]]; if (lum[1] - lum[0] < .12) lum = [(lum[0] + lum[1]) / 2 - .06, (lum[0] + lum[1]) / 2 + .06]; } catch (e) {}
    ok({ lum: lum, t: t, cols: cols, ligs: ligs, n: n, r: (i.width / cols) / (i.height / ligs) }); }; i.onerror = function () { non(new Error('image illisible')); }; i.src = src; }); }
  moi.images = async function (a, b) { moi.src = [a, b]; var x = await charge(a[0], a[1], a[2], a[3]), y = await charge(b[0], b[1], b[2], b[3]); if (A) { gl.deleteTexture(A.t); gl.deleteTexture(B.t); } A = x; B = y; moi.lum = y.lum; };
  moi.format = function (w, h, fps) { moi.w = w; moi.h = h; moi.fps = fps || 25; };
  function fin() { return Math.ceil(RT.longueur(moi.id, Object.assign(RT.regle(RT.T[moi.id], moi.R), { fps: moi.fps })) * moi.fps / 25 - 1e-6); }

  // f = image depuis la coupe
  moi.dessine = function (f) {
    if (!A) return; var t = RT.T[moi.id], R = Object.assign(RT.regle(t, moi.R), { fps: moi.fps, lum: moi.R.lum || moi.lum }), pas = 25 / moi.fps / Math.max(.3, R.duree / 100), un = Math.min(moi.w, moi.h) / 720, vue = { w: moi.w, h: moi.h };
    var actif = f <= fin() && f >= -RT.avant(t, R), I = f < 0 ? A : B, u0 = f * pas;
    var p0 = actif ? RT.val(t, f < 0 ? Math.min(u0, -.001) : u0, R, vue, un) : null, ob = (t.sl ? 151 : 216) / 360, TT = [], SS = [], KK = [];
    for (var j = 0; j < 8; j++) {
      var g = f + ob * ((j + .5) / 8 - .5 + moi.av), p = p0 ? RT.val(t, f < 0 ? Math.min(g, -RT.bord(t)) * pas : Math.max(g, 0) * pas, R, vue, un) : { tx: 0, ty: 0, r: 0, sx: 1, sy: 1, w: 0, ph: 0, k: 0 };
      TT.push(p.tx, p.ty, p.r, un); SS.push(p.sx, p.sy, p.w, p.ph); KK.push(.30 * p.k / (285 * un));
    }
    var W = toile.width, H = toile.height; gl.viewport(0, 0, W, H); gl.bindTexture(gl.TEXTURE_2D, I.t);
    gl.uniform2f(L.taille, W, H); gl.uniform2f(L.grille, I.cols, I.ligs); gl.uniform2f(L.cadre, moi.w, moi.h); gl.uniform1f(L.ratio, I.r / (moi.w / moi.h));
    gl.uniform1f(L.case_, I === A ? Math.max(0, I.n + Math.floor(f * 25 / moi.fps)) : Math.min(I.n - 1, Math.floor(f * 25 / moi.fps)));
    var z = p0 || { tw: 0, rv: 0, d: 0, lo: 0, hi: 1, out: 1, cw: [1, 1, 1], cn: [0, 0, 0] };
    gl.uniform1f(L.tw, z.tw); gl.uniform1f(L.rayon, .28 * Math.max(moi.w, moi.h) / (z.A || 1)); gl.uniform1f(L.rv, z.rv); gl.uniform1f(L.desat, z.d); gl.uniform1f(L.inv, z.iv || 0); gl.uniform1f(L.bas, z.lo); gl.uniform1f(L.haut, z.hi); gl.uniform1f(L.sortie, z.out); gl.uniform3fv(L.cw, z.cw); gl.uniform3fv(L.cn, z.cn);
    gl.uniform1f(L.gain, p0 ? Math.pow(p0.g, 1 / 2.2) : 1); gl.uniform1f(L.flou, p0 ? p0.b * moi.fl : 0); gl.uniform2f(L.dir, p0 && t.sl && t.sl[0] ? p0.dir : 0, p0 && t.sl && t.sl[1] ? p0.dir : 0);
    gl.uniform4fv(L.T, TT); gl.uniform4fv(L.S, SS); gl.uniform1fv(L.K, KK); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  var der = null;
  function tour() {
    if (moi.mort) return; requestAnimationFrame(tour); if (!toile.offsetParent || !A || document.hidden) return;
    var r = toile.getBoundingClientRect(), W = Math.round(r.width * devicePixelRatio), H = Math.round(r.height * devicePixelRatio); if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; der = null; }
    var av = Math.round(moi.fps * .4), n = av + fin() + Math.round(moi.fps * .32), f = Math.floor((performance.now() - moi.t0) * .001 * moi.fps * moi.vitesse) % n - av, cle = f + moi.id + JSON.stringify(moi.R) + moi.w + 'x' + moi.h + '@' + moi.fps;
    if (moi.repos && !moi.survol && performance.now() - moi.vu > 12000 && f === n - av - 1) moi.pause = true; if (moi.pause) return; // panneau pas utilisé : on laisse la carte graphique à Premiere
    if (cle !== der) { der = cle; moi.dessine(f); }
  }
  moi.ferme = function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
  moi.marche = function () { tour(); }; moi.vu = performance.now(); moi.repos = true; moi.reveil = function () { moi.vu = performance.now(); if (moi.pause) { moi.pause = false; moi.debut(); } }; moi.redessine = function () { der = null; }; moi.debut = function () { moi.t0 = performance.now() - 200 / moi.vitesse; };
  return moi;
};
