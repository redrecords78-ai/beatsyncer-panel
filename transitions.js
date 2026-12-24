// transitions.js — Transitions RED : courbes et dosage (aucune IA, tout est calculé ici)
// u = temps en "images à 25 i/s" depuis la coupe (négatif = plan sortant)
var RT = (function () {
  var N = {iv:0,tw:0,rv:0,d:0,lo:0,hi:1,out:1,cw:[1,1,1],cn:[0,0,0],A:1,sx:1,sy:1,r:0,tx:0,ty:0,w:0,ph:0,k:0,dir:0,da:90,b:0,g:1,ob:216};
  var GAIN = {
    S:[34,4.578,2.82,1.989,1.599,1.282,1.108,1.038,1], G:[34,4.095,2.701,1.95,1.569,1.281,1.121,1.025,1],
    E:[34,5.488,3.458,2.374,1.83,1.456,1.216,1.073,1], D:[9,5.6,4.1,3.1,2.45,2,1.68,1.44,1.27,1.15,1.07,1], R:[26,3,1.5,1.1,1],
    Z:[9,3,2.3,1.8,1.45,1.22,1.08,1], C:[9,3.2,2.2,1.6,1.3,1.1,1], V:[2.6,1.7,1.35,1.15,1.05,1], P:[1.7,1.35,1.15,1.05,1], N:[8,2.2,1.5,1.2,1.05,1]
  };
  // tb = tourbillon, spin = sens de rotation, rvb = décalage des couleurs, noir = images noires avant la coupe, coul = flash teinté,
  // pulse = petits coups de zoom, theme = image noir et blanc (NB), noir et couleur (NR), les deux en alternance (ALT) ou couleurs inversées (INV)
  // gain = courbe de flash, sh = secousse, gel = gelée, z = zoom (-1 arrière, 1 avant), punch, sl = slide [x,y], bl = flou
  var T = {
    flash_secousse:{nom:'Flash Secousse',fam:'Flash',base:1,gain:'S',sh:1,bl:32},
    flash_gelee:{nom:'Flash Gelée',fam:'Flash',base:1,gain:'G',sh:1,gel:1,rg:1,bl:30},
    flash_doux:{nom:'Flash Doux',fam:'Flash',gain:'D',sh:0,bl:26,lent:1.5},
    flash_sec:{nom:'Flash Sec',fam:'Flash',gain:'R',sh:.45,bl:26,vite:.55},
    flash_strobe:{nom:'Flash Strobe',fam:'Flash',strobe:1,sh:.6,bl:9},
    flash_simple:{nom:'Flash Simple',fam:'Flash',gain:'S',sh:0,bl:6},
    flash_tourbillon:{nom:'Flash Tourbillon',fam:'Flash',gain:'S',sh:.8,ft:1,bl:26},
    flash_couleur:{nom:'Flash Couleur',fam:'Flash',gain:'C',coul:1,sh:1,bl:26},
    coupe_noir:{nom:'Coupe au Noir',fam:'Flash',gain:'N',noir:1,sh:.35,bl:20},
    zoom_explosion:{nom:'Zoom Explosion',fam:'Zoom',base:1,gain:'E',avant:1.529,sh:1,gel:.957,re:1,z:-1,lou:1,bl:38},
    zoom_aspire:{nom:'Zoom Aspiré',fam:'Zoom',gain:'E',avant:1.529,sh:1,gel:.957,re:1,z:1,bl:38},
    zoom_secousse_arriere:{nom:'Zoom Secousse Arrière',fam:'Zoom',gain:'Z',sh:1.1,re:1,z:-1,bl:30},
    zoom_secousse_avant:{nom:'Zoom Secousse Avant',fam:'Zoom',gain:'Z',sh:1.1,re:1,z:1,bl:30},
    zoom_tourbillon_arriere:{nom:'Zoom Tourbillon Arrière',fam:'Zoom',gain:'Z',sh:0,tb:1,z:-1,bl:26,fin:12},
    zoom_tourbillon_avant:{nom:'Zoom Tourbillon Avant',fam:'Zoom',gain:'Z',sh:0,tb:-1,z:1,bl:26,fin:12},
    zoom_arriere:{nom:'Zoom Arrière',fam:'Zoom',sh:0,z:-1,bl:9},
    zoom_avant:{nom:'Zoom Avant',fam:'Zoom',sh:0,z:1,bl:9},
    punch_avant:{nom:'Punch Avant',fam:'Zoom',punch:1,sh:0,bl:7},
    punch_arriere:{nom:'Punch Arrière',fam:'Zoom',punch:-1,sh:0,bl:7},
    slide_gauche:{nom:'Slide Fouet Gauche',fam:'Slide',base:1,sl:[-1,0]},
    slide_droite:{nom:'Slide Fouet Droite',fam:'Slide',sl:[1,0]},
    slide_haut:{nom:'Slide Fouet Haut',fam:'Slide',sl:[0,-1]},
    slide_bas:{nom:'Slide Fouet Bas',fam:'Slide',sl:[0,1]},
    spin_gauche:{nom:'Spin Gauche',fam:'Spin',spin:1,gain:'P',sh:0,bl:8,fin:12},
    spin_droite:{nom:'Spin Droite',fam:'Spin',spin:-1,gain:'P',sh:0,bl:8,fin:12},
    secousse:{nom:'Secousse',fam:'Impact',sh:1.15,bl:20},
    gelee:{nom:'Gelée',fam:'Impact',sh:.8,gel:1.1,rg:1,bl:14},
    rvb:{nom:'Décalage RVB',fam:'Impact',gain:'V',rvb:1,sh:1,bl:16},
    pulse:{nom:'Pulse',fam:'Impact',pulse:1,sh:0,bl:8},
    theme_nb:{nom:'Noir et Blanc',fam:'Thème',theme:'NB',sh:0},
    theme_nr:{nom:'Noir et Couleur',fam:'Thème',theme:'NR',sh:0},
    theme_nbr:{nom:'N&B + Couleur',fam:'Thème',theme:'ALT',sh:0},
    theme_inv:{nom:'Inversion',fam:'Thème',theme:'INV',sh:0}
  };
  var REG = {intensite:100,shake:100,flou:100,gelee:100,duree:100,intervalle:2,eclats:4,cadence:0,
    noir:3,couleur:0,coups:1,pcad:1,pim:14,tdur:2,tim:28,tcad:0,tint:4,contraste:100,clarte:100};
  // Couleurs au choix (valeurs écran 0..1)
  var COUL = [['Rouge',[.93,.09,.13]],['Bleu',[.12,.35,1]],['Vert',[.1,.88,.3]],['Violet',[.62,.16,1]],['Or',[1,.74,.12]],['Rose',[1,.25,.62]]];
  // Écart entre deux éclats en images à 25 i/s : R.cadence = éclats par temps (0 = réglé en images)
  // Plafond : il faut au moins 1 image allumée + 1 image normale, sinon l'oeil voit un blanc continu.
  function ecart(R){return R.cadence&&R.bpm>0?Math.max(50/(R.fps||25),1500/R.bpm/R.cadence):(R.intervalle||2);}
  function plafonne(R){return !!(R.cadence&&R.bpm>0&&1500/R.bpm/R.cadence<50/(R.fps||25)-.001);}
  // Règle de temps d'une transition cyclique (Pulse, Thèmes) : même calcul que le strobe, avec ses propres réglages.
  function rythme(t,R){
    var bpm=R.bpm>0?R.bpm:0,f=25/(R.fps||25);
    if(t.pulse) return {cadence:bpm?R.pcad:0,bpm:bpm,fps:R.fps,intervalle:R.pim*f};
    if(t.theme==='ALT'){ var c=R.tcad>0?R.tcad:(R.tcad===0?1:0); return {cadence:bpm?c:0,bpm:bpm,fps:R.fps,intervalle:(R.tcad>=0?14:R.tint)*f}; }
    return {cadence:bpm&&R.tcad>0?R.tcad:0,bpm:bpm,fps:R.fps,intervalle:R.tint*f};
  }
  // Durée du thème en images réelles
  function dureeTheme(R){ var fps=R.fps||25; return Math.max(1,Math.round(R.tdur>0&&R.bpm>0?R.tdur*60*fps/R.bpm:R.tim)); }
  // Les réglages de temps propres remplacent la Durée en %
  function regle(t,R){ R=copie(R); if(t.theme||t.pulse) R.duree=100; return R; }
  // Images voulues avant la coupe
  function avant(t,R){ var pas=25/(R.fps||25)/Math.max(.3,R.duree/100); return t.noir?R.noir:((t.sl||t.z||t.spin)?Math.ceil(3/pas-.001):0); }
  // Instant du changement de plan entre l'image -1 et l'image 0 : après la fin de l'obturateur (0,6 image) pour ne pas mélanger les deux côtés
  function bord(t){return t.spin||t.tb||t.gain==='Z'?.36:.51;}
  function E(x){return Math.exp(x);}
  function G(u,d){return Math.exp(-(u/d)*(u/d));}
  function gain(tab,u){ // interpolation en log
    if(u<0) return 1; var i=Math.floor(u); if(i>=tab.length-1) return 1;
    var a=Math.log(tab[i]),b=Math.log(tab[i+1]); return E(a+(b-a)*(u-i));
  }
  function copie(o){var r={},k;for(k in o)r[k]=o[k];return r;}
  // px : vue = {w,h} en pixels source, un = pixels source pour 1 px du moteur 1280x720
  function val(t,u,R,vue,un){
    var p=copie(N),I=R.intensite/100,S=R.shake/100,F=R.flou/100,J=R.gelee/100,q;
    if(t.theme||t.pulse){
      var fp=R.fps||25,im=Math.floor(u*fp/25+.001),fr=u*fp/25-im,ry=rythme(t,R),iv=ecart(ry)*fp/25,n=Math.floor((im+.5)/iv+1e-6),d0=im-Math.round(n*iv),d;
      if(u<0) return p;
      if(t.pulse){ if(n>=Math.max(1,R.coups)) return p; d=(d0+fr)*25/fp; p.sx=p.sy=1+.17*I*E(-d/2.6); p.b=t.bl*F*un*E(-d/1.5); if(p.b<.5*un) p.b=0; return p; }
      var NF=dureeTheme(R),mode=0,cp=0; // mode : 1 = noir et blanc, 2 = noir et couleur
      if(im>=NF){ d=(im-NF+fr)*25/fp; cp=E(-d/2.4); p.g=Math.pow([4,2.2,1.6,1.3,1.1,1][Math.min(5,Math.floor(d+.001))],I); }
      else { d=(im+fr)*25/fp;
        if(t.theme==='ALT'){ mode=n%2?2:1; cp=E(-(d0+fr)*25/fp/2.4)*Math.min(1,iv*25/fp/8); }
        else { mode=t.theme==='NB'?1:2; cp=E(-d/2.4); if(R.tcad!==0&&d0>=Math.max(1,Math.floor(iv/2+.001))) mode=0; }
        if(mode&&d0===0&&d<1) p.g=Math.pow(1.6,I); }
      p.sx=p.sy=1+.13*I*cp;
      if(mode&&t.theme==='INV') p.iv=1;
      else if(mode){ var L=R.lum||[.30,.65],m=(L[0]+L[1])/2-(R.clarte-100)*.0025,h=(L[1]-L[0])*.42*Math.pow(2,(100-R.contraste)/50);
        p.d=1; p.lo=Math.max(0,Math.min(.95,m-h)); p.hi=Math.min(1,Math.max(p.lo+.03,m+h)); if(mode===2) p.cw=COUL[R.couleur||0][1]; }
      return p;
    }
    if(t.noir&&u<0){ p.out=0; return p; }
    if(t.lent&&u>=0) u=u/t.lent;
    if(t.sl){
      var dx=t.sl[0],dy=t.sl[1],L=dx?vue.w:vue.h,ex; p.ob=151; p.da=dx?90:0;
      if(u<0){ var v=Math.min(u-.2,-.001); q=Math.max(0,(v+3)/3); p.A=.42; var m=1.12*Math.pow(q,2.6)*L; p.tx=dx*m;p.ty=dy*m; ex=1+.6*q*I;
        p.dir=(u>=-1.5?22:(u>=-2.5?8:0))*F*un; p.g=u>=-1.5?1.3:(u>=-2.5?1.06:1);
      } else { p.A=.84-.06*Math.max(0,S-1); var e=.29*L*E(-u); p.tx=-dx*e; p.ty=-dy*e; ex=1+.42*E(-u)*I;
        if(dx) p.ty+=-.006*720*un*E(-u/1.5)*S; p.dir=(u<.5?20:(u<1.5?6:0))*F*un; }
      if(dx) p.sx=ex; else p.sy=ex; return p;
    }
    if(u<0){
      q=Math.max(0,(Math.min(u,-.001)+3)/3);
      if(t.spin){ p.sx=p.sy=1+.3*q*q; p.r=-1.5*t.spin*Math.min(1.6,I)*Math.pow(q,2.6); p.A=.48; p.b=4*q*q*F*un; return p; }
      if(t.z){ var am=Math.pow(q,2.6),s=t.z<0?1-Math.min(.62,.42*I)*am:1+1.1*I*am; p.sx=p.sy=s; p.r=.03*q*q*q*(t.sh?S:0)*(t.z<0?1:-1); p.A=t.z<0?Math.min(.55,1.02*(1-Math.min(.62,.42*I))):.9; p.g=(t.avant&&u>=-1.5)?Math.pow(t.avant,I):1;
        if(t.tb){ p.tw=1.9*t.tb*I*Math.pow(q,2.4); p.r=.2*t.tb*q*q*q; p.A=Math.min(.55,p.A); p.b=6*q*q*F*un; } }
      return p;
    }
    var us=t.vite?u/t.vite:u, a=(t.sh||0)*S, ug=u, uw=u+.3;
    if(t.base&&t.gain==='S') us=Math.max(0,u-.1);
    var mx=Math.min(1280*un,1.3*vue.w), my=vue.h>vue.w?940*un:720*un;
    p.tx=-.060*G(us,4.6)*Math.cos(.93*us+.15)*mx*a;
    p.ty=(.030*G(us,5.6)+.024*G(us,4.5)*Math.cos(1.25*us))*my*a;
    var s2=1+.09*G(us,7)*a;
    if(t.rg){ s2+=.05*G(us-3,3)*J; p.r=-.019*G(us-5,3.6)*a; }
    else if(t.re) p.r=.022*G(us,4.5)*Math.cos(1.5*us+.6)*a;
    else p.r=.005*G(us,8)*a;
    if(t.gel){ p.w=46*t.gel*J*un*G(uw,t.re?5.6:6.2); p.ph=uw*.8; }
    if(t.lou) p.k=285*un*Math.pow(G(u,5.5),.7)*Math.min(1.25,Math.sqrt(I));
    p.A=.8/Math.max(1,1+.12*(a-1)+.1*(J-1));
    if(t.z<0) s2+=.95*I*E(-u/.85);
    if(t.z>0){ s2-=Math.min(.55,.42*I)*E(-u/.95); p.A=.5; }
    if(t.tb){ p.tw=-2.4*t.tb*I*E(-u/2); p.r=-.25*t.tb*E(-u/1.5); p.A=Math.min(.55,p.A); }
    if(t.ft){ p.tw=1.5*I*E(-u/2.4)*Math.cos(.35*u); p.A=.55; }
    if(t.spin){ s2=1+.35*E(-u/2.2); p.r=1.25*t.spin*Math.min(1.6,I)*E(-u/1.35); p.A=.48; }
    if(t.rvb){ p.rv=.034*vue.w*I*G(u,5); if(p.rv<.4*un) p.rv=0; }
    if(t.punch){ s2+=t.punch>0?.34*I*G(u,3.6)*(u<.5?.55:1):-.24*I*E(-u/2.2); if(t.punch<0) p.A=.6; }
    p.sx=p.sy=Math.max(.3,s2);
    p.b=(t.bl||0)*F*un*Math.exp(-Math.pow((t.vite?u/t.vite:u)/(t.punch||(t.z&&!t.gain)?2:4.7),2)); if(p.b<.5*un) p.b=0;
    if(t.gain) p.g=Math.pow(gain(GAIN[t.gain],u),I);
    if(t.coul){ var wc=[1,.86,.7,.52,.36,.22,.12,.05,0],wi=Math.min(8,Math.floor(u)),wv=wi>=8?0:wc[wi]+(wc[wi+1]-wc[wi])*(u-wi),co=COUL[R.couleur||0][1],nr=[.72,.42,.22,.08,0][Math.min(4,Math.floor(u))]; p.d=wv;
      p.cw=[1-(1-co[0])*wv,1-(1-co[1])*wv,1-(1-co[2])*wv]; p.cn=[co[0]*nr,co[1]*nr,co[2]*nr]; }
    if(t.strobe){ // éclats de plus en plus faibles ; chacun est recalé sur l'image la plus proche de son temps exact (pas de décalage cumulé)
      var st=[22,7,4.2,2.4],fps=R.fps||25,ne=R.eclats||4,iv=ecart(R)*fps/25,la=Math.max(1,Math.min(Math.round(fps/25),Math.floor(iv/2+.001))),i=Math.floor(ug*Math.max(.3,R.duree/100)*fps/25+.001),n=Math.floor((i+.5)/iv),d=i-Math.round(n*iv),y=n*3/Math.max(1,ne-1),y0=Math.min(3,Math.floor(y)),y1=Math.min(3,y0+1);
      p.g=n>=ne?1:(d<la?Math.pow(st[y0]*Math.pow(st[y1]/st[y0],y-y0),I):(n===1&&d<2*la?Math.pow(.55,I):1)); }
    return p;
  }
  // Propriétés animées : [effet, propriété, fonction(p)] ; effets dans l'ordre de rendu
  var D=180/Math.PI;
  function plan(id,R,c){
    var t=T[id],onde=t.gel&&R.gelee>0,k=c.un*.8,P1=2*Math.PI/7.5*720*k,P2=P1/2,P3=2*Math.PI/8.5*1280*k,E=[];
    function am(q){return function(p){return p.w*q*p.A;};}
    E.push({n:'extension',fixe:[[41,0],[47,2],[43,[.5,.5]]],anim:[[39,function(p){return 100*p.A;}],[40,function(p){return 100*p.A;}]]});
    if(t.tb||t.ft) E.push({n:'tourbillon',fixe:[[1,28],[2,[.5,.5]]],anim:[[0,function(p){return p.tw*D;}]]});
    if(onde){
      E.push({n:'onde',fixe:[[2,P1/2],[3,0],[4,0],[5,0]],anim:[[1,am(1)],[6,function(p){return -(p.ph*D-180*c.h/P1)/65536;}]]});
      E.push({n:'onde',fixe:[[2,P2/2],[3,0],[4,0],[5,0]],anim:[[1,am(.45)],[6,function(p){return -(-1.4*p.ph*D-180*c.h/P2)/65536;}]]});
      E.push({n:'onde',fixe:[[2,P3/2],[3,90],[4,0],[5,0]],anim:[[1,am(.6)],[6,function(p){return (1.2*p.ph*D-180-180*c.w/P3)/65536;}]]});
    }
    if(t.lou) E.push({n:'sphere',fixe:[[1,[.5,.5]]],anim:[[0,function(p){return p.k;}]]});
    E.push({n:'transfo',fixe:[[0,[.5,.5]],[2,'non'],[9,'non'],[10,t.sl?151:216]],anim:[[1,function(p){return [.5+p.tx/c.w,.5+(p.ty-(onde?1.5:0))/c.h];}],[3,function(p){return 100*p.sy/p.A;}],[4,function(p){return 100*p.sx/p.A;}],[7,function(p){return p.r*D;}]]});
    if(t.rvb) E.push({n:'rvb',fixe:[[3,0]],anim:[[2,function(p){return p.rv/c.w*200;}]]});
    if(t.sl) E.push({n:'dir',fixe:[[0,t.sl[0]?90:0]],anim:[[1,function(p){return p.dir;}]]});
    if(t.bl&&R.flou>0) E.push({n:'flou',fixe:[[2,'oui']],anim:[[0,function(p){return p.b;}]]});
    if(t.theme==='INV') E.push({n:'inversion',fixe:[[0,0]],anim:[[1,function(p){return 100*(1-p.iv);}]]});
    else if(t.theme||t.coul) E.push({n:'teinte',fixe:[],anim:[[2,function(p){return 100*p.d;}]]});
    if(t.theme||t.gain||t.strobe||t.sl){ var L=[[1,function(p){return Math.min(255,255*(p.lo+(p.hi-p.lo)/Math.pow(p.g,1/2.2)));}]];
      if(t.theme&&t.theme!=='INV') L.push([0,function(p){return 255*p.lo;}]);
      if(t.noir) L.push([3,function(p){return 255*p.out;}]);
      if(t.theme==='NR'||t.theme==='ALT'||t.coul) [0,1,2].forEach(function(k){ L.push([8+5*k,function(p){return 255*p.cw[k];}]); if(t.coul) L.push([7+5*k,function(p){return 255*p.cn[k];}]); });
      if(t.strobe) L.push([3,function(p){return p.g<1?255*Math.pow(p.g,1/2.2):255;}]); E.push({n:'niveaux',fixe:[],anim:L}); }
    return E;
  }
  function arr(x){return typeof x==='number'?Math.round(x*1e9)/1e9:(x instanceof Array?[arr(x[0]),arr(x[1])]:x);}
  function meme(a,b){return (a instanceof Array)?(a[0]===b[0]&&a[1]===b[1]):a===b;}
  // Longueur après la coupe, en images à 25 i/s
  function longueur(id,R){var t=T[id],f=25/(R.fps||25);if(t.theme) return dureeTheme(R)*f+6;if(t.pulse) return ecart(rythme(t,R))*(Math.max(1,R.coups)-1)+12;var l=(t.fin||17)*(t.lent||1)*Math.max(.3,R.duree/100);return t.strobe?Math.max(l,ecart(R)*(R.eclats||4)):l;}
  // c = {w,h,fps,avant (images dispo avant la coupe),apres} -> calque : images de debut/fin + clés
  function calcule(id,R,c){
    var t=T[id]; R=regle(t,R); R.fps=c.fps;
    var pas=25/c.fps/Math.max(.3,R.duree/100),vue={w:c.w,h:c.h}; c.un=Math.min(c.w,c.h)/720;
    var av=Math.min(avant(t,R),Math.max(1,c.avant)), ap=Math.min(Math.ceil(longueur(id,R)*c.fps/25-1e-6),c.apres), F=[],V=[],i,j,k,l;
    function pt(f,u){F.push(f);V.push(val(t,u,R,vue,c.un));}
    for(i=-av;i<0;i++) pt(i,i*pas);
    if(av){ var bo=bord(t); pt(-bo,-bo*pas); pt(-bo+.01,0); }
    for(i=0;i<=ap;i++){ pt(i,i*pas); if((t.strobe||t.theme||t.pulse)&&i<ap) { if(t.strobe){F.push(i+.49);V.push(V[V.length-1]);} else { var v0=V[V.length-1],v1=val(t,(i+1)*pas,R,vue,c.un); if(v1.sx>v0.sx+.004||v1.d!==v0.d||v1.iv!==v0.iv||v1.cw!==v0.cw){F.push(i+.98);V.push(v0);} } } }
    if(ap*pas<16||i>0){ var z=V[V.length-1]; }
    var E=plan(id,R,c);
    var S=E.map(function(e){ return {n:e.n,fixe:e.fixe,anim:e.anim.map(function(a){
      var v=V.map(function(p){return arr(a[1](p));}),o=[];
      for(k=0;k<v.length;k++) if(k===0||k===v.length-1||!meme(v[k],v[k-1])||!meme(v[k],v[k+1])) o.push([F[k],v[k]]);
      if(o.length===2&&meme(o[0][1],o[1][1])) o.pop();
      return [a[0],o]; })}; });
    return {de:-av,a:ap,effets:S};
  }
  // Les réglages voyagent dans le nom du calque (seulement ce qui diffère de la base) : ils suivent le projet, même copié ou ouvert ailleurs.
  // d = images avant la coupe, b = BPM, l = seuils noir/blanc du plan.
  var CODE={intensite:'i',shake:'s',flou:'f',gelee:'g',duree:'t',intervalle:'v',eclats:'e',cadence:'c',noir:'n',couleur:'k',coups:'p',pcad:'q',pim:'m',tdur:'u',tim:'w',tcad:'x',tint:'y',contraste:'o',clarte:'a'};
  function nomme(id,R,de){
    var o=[],k; if(de) o.push('d'+de);
    for(k in CODE) if(typeof R[k]==='number'&&R[k]!==REG[k]) o.push(CODE[k]+R[k]);
    if(R.bpm>0) o.push('b'+R.bpm);
    if(T[id].theme&&T[id].theme!=='INV'&&R.lum) o.push('l'+Math.round(R.lum[0]*1000)+','+Math.round(R.lum[1]*1000));
    return 'RED · '+T[id].nom+(o.length?'   ['+o.join(' ')+']':'');
  }
  function denomme(nom){
    var m=/^RED · (.+?)(?:\s+\[([^\]]*)\])?\s*$/.exec(nom),id=null,k; if(!m) return null;
    for(k in T) if(T[k].nom===m[1]) id=k; if(!id) return null;
    var r={id:id,R:copie(REG),de:0,bpm:0,lum:null};
    (m[2]||'').split(' ').forEach(function(x){ var c=x.charAt(0),v=parseFloat(x.slice(1)),k; if(!isFinite(v)) return;
      if(c==='d') r.de=v; else if(c==='b') r.bpm=v; else if(c==='l'){ var q=x.slice(1).split(','); if(isFinite(+q[1])) r.lum=[q[0]/1000,q[1]/1000]; }
      else for(k in CODE) if(CODE[k]===c) r.R[k]=v; });
    return r;
  }
  // Pose (id) ou enlève (id = null) la transition à la coupe la plus proche de la tête de lecture.
  // ev(script) exécute de l'ExtendScript ; prepare(info) garantit le calque modèle dans le projet.
  async function poser(ev,prepare,id,R,pos,seq,ancien){
    var I,t=id?T[id]:null,ici=false,cible;
    try{ I=JSON.parse(await ev('rtInfo('+(pos?'"'+pos+'"':'')+')')); }catch(e){ return {ok:false,msg:'Premiere ne répond pas.'}; }
    if(I.err) return {ok:false,msg:I.err};
    if(pos&&seq&&I.id&&I.id!==seq) return {ok:false,autre:true,msg:'Autre séquence ouverte : double-clique sur une transition pour la poser ici.'};
    if(!t){ var r0=await ev('rtEnleve('+JSON.stringify(I.coupe||I.pos)+')'); return {ok:r0.indexOf('OK')===0,msg:r0==='OK:0'?'Aucune transition RED ici.':(r0.indexOf('OK')===0?'Transition enlevée':r0.replace(/^ERR:/,''))}; }
    if(I.coupe) cible=I.coupe;
    else if(I.sousPiste>=0&&!t.sl&&!t.z&&!t.spin){ cible=I.pos; ici=true; }
    else return {ok:false,msg:'Place la tête de lecture sur une coupe.'};
    if((t.sl||t.z||t.spin)&&I.avant<2) return {ok:false,msg:'Il faut deux plans collés pour cette transition.'};
    var p=await prepare(I); if(p!==true) return {ok:false,msg:p};
    var d=calcule(id,R,{w:I.w,h:I.h,fps:I.fps,avant:ici?99:Math.min(I.avant,99),apres:t.theme||t.pulse?(I.fin?Math.max(4,Math.round((Number(I.fin)-Number(cible))/I.im)):1e6):Math.max(4,ici?I.apresIci:I.apres)});
    d.cible=cible; d.nom=nomme(id,R,-d.de); d.ancien=ancien||null; d.piste=ici?I.sousPiste:I.piste; d.fps=I.fps; d.long=!!(t.theme||t.pulse); d.seq=I.id;
    var r=String(await ev('rtPose('+JSON.stringify(d)+')'));
    if(r.indexOf('OK')!==0) return {ok:false,msg:r.replace(/^ERR:/,'')};
    var q=r.slice(3).split('/');
    return {ok:true,pos:cible,seq:I.id,ici:ici,cles:Number(q[0]),piste:Number(q[1]),start:q[2],nom:d.nom,msg:t.nom+(ici?' : posé ici':' : posé sur la coupe')};
  }
  return {T:T,REG:REG,nomme:nomme,denomme:denomme,calcule:calcule,longueur:longueur,ecart:ecart,avant:avant,bord:bord,regle:regle,rythme:rythme,dureeTheme:dureeTheme,COUL:COUL,plafonne:plafonne,val:val,poser:poser};
})();
if (typeof module !== 'undefined') module.exports = RT;
