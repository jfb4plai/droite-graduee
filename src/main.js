'use strict';
import { supabase, supabaseOk } from './supabase.js';
import { ATELIERS, consignesFor, rissFor } from './ateliers.js';

// ─────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────
const SVG = 'http://www.w3.org/2000/svg';
function $id(id){ return document.getElementById(id); }
function svgEl(tag, attrs){
  const el = document.createElementNS(SVG, tag);
  for(const[k,v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}
function snap(val, step){ return Math.round(val / step) * step; }
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
function round3(v){ return Math.round(v * 1000) / 1000; }
// Aide affichée sous le choix « Mode de la droite » (activité 1)
const A1_PRESET_HELP = {
  custom: "Régler librement les graduations ci-dessous. Si toutes les graduations sont numérotées, l'élève peut placer la pièce en comptant les traits plutôt qu'en estimant.",
  count:  "Toutes les graduations sont numérotées : l'élève peut placer la pièce en comptant les traits.",
  est2:   "Seuls le début et la fin sont visibles : l'élève doit estimer la position, sans compter de traits.",
  est3:   "Le début, le milieu et la fin sont visibles : l'élève estime la position à partir d'un repère."
};

// Associe chaque <label> d'une ligne de configuration à son champ (lecteur d'écran + zone de clic élargie)
function labelize(){
  document.querySelectorAll('.cfg-row').forEach(row=>{
    const lab = row.querySelector('label:not([for])');
    const ctl = row.querySelector('input[id],select[id]');
    if(lab && ctl) lab.htmlFor = ctl.id;
  });
}

// ─────────────────────────────────────────────────
// APP SHELL
// ─────────────────────────────────────────────────
const App = {
  user: null,
  userId: null,
  mode: 'teacher',
  _signupMode: false,
  _resetMode: false,
  passwordRecovery: false,

  // « Lecture facilitée » : police Arial, texte plus grand, interlignes et espacement des lettres augmentés ; mémorisé sur l'appareil
  initEase(){
    let on = false;
    try{ on = localStorage.getItem('dg-ease') === '1'; }catch(e){}
    this._setEase(on);
  },
  toggleEase(){
    const on = !document.documentElement.classList.contains('ease');
    try{ localStorage.setItem('dg-ease', on ? '1' : '0'); }catch(e){}
    this._setEase(on);
  },
  _setEase(on){
    document.body.classList.toggle('ease', on);
    document.documentElement.classList.toggle('ease', on);
    const b = $id('btn-ease');
    if(b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
  },

  async init(){
    // Vérifier la session existante
    const { data: { session } } = await supabase.auth.getSession();
    if(session?.user){
      this.user = session.user.email;
      this.userId = session.user.id;
      this._showTeacher();
    }

    // Écouter les changements d'authentification
    supabase.auth.onAuthStateChange((event, session) => {
      if(event === 'PASSWORD_RECOVERY'){
        this.passwordRecovery = true;
        this._show('sc-recovery');
        return;
      }
      if(event === 'INITIAL_SESSION') return;
      if(session?.user && !this.passwordRecovery){
        this.user = session.user.email;
        this.userId = session.user.id;
        this._showTeacher();
      } else if(!session?.user){
        this.user = null;
        this.userId = null;
        this._show('sc-login');
        $id('hdr-ctrl').classList.add('hidden');
      }
    });

    T.initGrids();
    T.buildA2Lines();
    T.buildA3Lines();
    $id('a1-preset-help').textContent = A1_PRESET_HELP.custom;
    try{ const d = localStorage.getItem('dg-display'); if(d==='tbi' || d==='device') $id('disp-mode').value = d; }catch(e){}
    T.onDisp();
    T.preview();
    window.addEventListener('resize', ()=>{ if(this.mode==='teacher') T.preview(); });
  },

  async login(){
    const email = $id('l-user').value.trim();
    const p = $id('l-pass').value.trim();
    if(!email || !p){ this._err('Champs requis.'); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password: p });
    if(error){ this._err('Email ou mot de passe incorrect.'); return; }
    $id('l-err').classList.add('hidden');
    // La session est gérée par onAuthStateChange
  },

  async signup(){
    const email = $id('l-user').value.trim();
    const p = $id('l-pass').value.trim();
    if(!email || !p){ this._err('Champs requis.'); return; }
    if(p.length < 6){ this._err('Mot de passe : 6 caractères minimum.'); return; }
    const { error } = await supabase.auth.signUp({ email, password: p });
    if(error){ this._err(error.message); return; }
    const errEl = $id('l-err');
    errEl.style.color = '#2e7d32';
    errEl.textContent = 'Compte créé ! Vérifiez votre email puis connectez-vous.';
    errEl.classList.remove('hidden');
  },

  async sendReset(){
    const email = $id('l-user').value.trim();
    if(!email){ this._err('Entrez votre email.'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });
    const errEl = $id('l-err');
    if(error){ this._err(error.message); return; }
    errEl.style.color = '#2e7d32';
    errEl.textContent = 'Email envoyé ! Vérifiez votre boîte mail pour créer un nouveau mot de passe.';
    errEl.classList.remove('hidden');
  },

  async updatePassword(){
    const p = $id('r-pass').value.trim();
    const errEl = $id('r-err');
    if(p.length < 6){ errEl.textContent='6 caractères minimum.'; errEl.style.color='#b00020'; errEl.classList.remove('hidden'); return; }
    const { error } = await supabase.auth.updateUser({ password: p });
    if(error){ errEl.textContent=error.message; errEl.style.color='#b00020'; errEl.classList.remove('hidden'); return; }
    this.passwordRecovery = false;
    const { data: { session } } = await supabase.auth.getSession();
    if(session?.user){
      this.user = session.user.email;
      this.userId = session.user.id;
    }
    this._showTeacher();
  },

  async logout(){
    await supabase.auth.signOut();
  },

  // Page de présentation consultable une fois connecté ; retour à la configuration
  goHome(){ this._show('sc-home'); },
  backFromHome(){
    this.mode = 'teacher';
    this._show('sc-teacher');
    $id('btn-mode').textContent = 'Mode élève';
    T.preview();
  },

  toggleMode(){
    Help.stop();
    if(this.mode==='teacher'){
      // Aucune activité en cours : lancer l'activité sélectionnée (sinon l'écran élève resterait vide)
      const enCours = ['s1','s2','s3'].some(id=>!$id(id).classList.contains('hidden'));
      if(!enCours){ T.launch(); return; }
      this.mode='student';
      this._show('sc-student');
      $id('btn-mode').textContent='Mode enseignant';
    } else {
      // Retour à l'écran enseignant : geste volontaire (confirmation), pour qu'un élève ne l'active pas sans le vouloir
      // (en projection TBI, c'est l'enseignant qui touche l'écran : pas de confirmation)
      if(!this.tbi && !confirm("Revenir à l'écran enseignant ? Ce bouton est réservé à l'enseignant.")) return;
      this.mode='teacher';
      this._show('sc-teacher');
      $id('btn-mode').textContent='Mode élève';
      T.preview();
    }
  },

  toggleSignup(){
    this._signupMode = !this._signupMode;
    this._resetMode = false;
    const errEl = $id('l-err');
    errEl.classList.add('hidden');
    errEl.style.color = '#b00020';
    $id('l-pwd-group').classList.remove('hidden');
    $id('l-reset-btn').classList.add('hidden');
    $id('l-forgot-hint').classList.remove('hidden');
    $id('l-reset-cancel-hint').classList.add('hidden');
    if(this._signupMode){
      $id('l-title').textContent = 'Créer un compte';
      $id('l-login-btn').classList.add('hidden');
      $id('l-signup-btn').classList.remove('hidden');
      $id('l-toggle-hint').classList.add('hidden');
      $id('l-signin-hint').classList.remove('hidden');
      $id('l-forgot-hint').classList.add('hidden');
    } else {
      $id('l-title').textContent = 'Connexion Enseignant';
      $id('l-login-btn').classList.remove('hidden');
      $id('l-signup-btn').classList.add('hidden');
      $id('l-toggle-hint').classList.remove('hidden');
      $id('l-signin-hint').classList.add('hidden');
    }
  },

  toggleReset(){
    this._resetMode = !this._resetMode;
    this._signupMode = false;
    const errEl = $id('l-err');
    errEl.classList.add('hidden');
    errEl.style.color = '#b00020';
    $id('l-toggle-hint').classList.add('hidden');
    $id('l-signin-hint').classList.add('hidden');
    if(this._resetMode){
      $id('l-title').textContent = 'Mot de passe oublié';
      $id('l-pwd-group').classList.add('hidden');
      $id('l-login-btn').classList.add('hidden');
      $id('l-signup-btn').classList.add('hidden');
      $id('l-reset-btn').classList.remove('hidden');
      $id('l-forgot-hint').classList.add('hidden');
      $id('l-reset-cancel-hint').classList.remove('hidden');
    } else {
      $id('l-title').textContent = 'Connexion Enseignant';
      $id('l-pwd-group').classList.remove('hidden');
      $id('l-login-btn').classList.remove('hidden');
      $id('l-reset-btn').classList.add('hidden');
      $id('l-toggle-hint').classList.remove('hidden');
      $id('l-forgot-hint').classList.remove('hidden');
      $id('l-reset-cancel-hint').classList.add('hidden');
    }
  },

  _showTeacher(){
    this._show('sc-teacher');
    this.mode='teacher';
    const displayName = this.user?.split('@')[0] || this.user;
    $id('hdr-user').textContent='👤 '+displayName;
    const ctrl = $id('hdr-ctrl');
    ctrl.classList.remove('hidden');
    ctrl.style.display='flex';
    $id('btn-mode').textContent='Mode élève';
    T.loadSaved();
    T.preview();
  },

  _show(id){
    document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
    $id(id).classList.add('active');
    // Mode élève : l'en-tête masque la déconnexion et le nom du compte
    document.body.classList.toggle('student-mode', id==='sc-student');
    this._applyDisplay(id==='sc-student');
  },

  // Affichage de l'écran élève : en projection TBI, zoom ×1,6 ; sortie du plein écran en quittant l'écran élève
  tbi: false,
  _applyDisplay(student){
    const tbi = student && this.tbi;
    View.sc = tbi ? TBI_SCALE : 1;
    document.body.classList.toggle('tbi-mode', tbi);
    $id('sc-student').style.zoom = tbi ? String(TBI_SCALE) : '';
    $id('s1-validate').textContent = tbi ? 'Montrer la bonne position' : '✓ Valider';
    $id('s3-validate').textContent = tbi ? 'Montrer les bonnes positions' : '✓ Valider';
    if(!student && document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
  },

  _err(msg){ $id('l-err').textContent=msg; $id('l-err').classList.remove('hidden'); },

  async cfgStore(){
    if(!this.userId) return {};
    const { data, error } = await supabase
      .from('droite_configs')
      .select('name, data')
      .eq('user_id', this.userId);
    if(error || !data) return {};
    const store = {};
    data.forEach(row => { store[row.name] = row.data; });
    return store;
  },

  async saveCfg(name, data){
    if(!this.userId) return;
    await supabase.from('droite_configs').upsert(
      { user_id: this.userId, name, data },
      { onConflict: 'user_id,name' }
    );
  },

  async delCfg(name){
    if(!this.userId) return;
    await supabase.from('droite_configs')
      .delete()
      .eq('user_id', this.userId)
      .eq('name', name);
  }
};

// Valeurs « rondes » pour espacer traits et numéros (1, 2, 5, 10, 20, 25, 50…)
// Échelle de l'écran élève : 1 normalement, 1,6 en projection TBI (zoom CSS de #sc-student). Les coordonnées souris/doigt sont divisées par cette échelle.
const View = { sc: 1 };
const TBI_SCALE = 1.6;

const NICE = [1,2,5,10,20,25,50,100,200,250,500,1000,2000,2500,5000,10000,100000];
function niceCeil(x, mult){ return NICE.find(n=>n>=x && n%mult===0) || NICE[NICE.length-1]; }

// ─────────────────────────────────────────────────
// NUMBER LINE RENDERER
// ─────────────────────────────────────────────────
const NL = {
  ML: 32, MR: 24,

  draw(svg, cfg, svgW, y, label){
    const { start, end, step, showTicks, showNums, everyN } = cfg;
    if(start >= end || step <= 0) return null;
    const ml = this.ML, mr = this.MR;
    const lw = svgW - ml - mr;

    let ticks = [];
    if(showTicks === 'all'){
      for(let v=start; v<=end+1e-9; v+=step) ticks.push(round3(v));
    } else if(showTicks === 'custom'){
      ticks = (cfg.customTicks||[]).filter(t=>t>=start&&t<=end);
      if(!ticks.includes(start)) ticks.unshift(start);
      if(!ticks.includes(end))   ticks.push(end);
    }

    // Lisibilité : si les traits ou les numéros seraient trop serrés (pas imposé, ex. pas 1 sur 0→1000), n'en garder qu'un sur t (traits) et un sur k (numéros),
    // avec des valeurs « rondes » (1, 2, 5, 10, 20, 25, 50…) ; la droite l'indique en toutes lettres.
    let tickSkip = 1, numSkip = 1, labelNeed = 1;
    const N = ticks.length - 1;
    if(showTicks === 'all' && N > 0){
      const spacing = lw * step / (end - start);
      const maxLen = Math.max(...ticks.map(t=>String(t).length));
      labelNeed = (maxLen * 10 + 8) / spacing;
      tickSkip = spacing >= 6 ? 1 : niceCeil(6 / spacing, 1);
      if(showNums === 'all') numSkip = niceCeil(Math.max(labelNeed, tickSkip), tickSkip);
    }
    const notes = [];
    if(tickSkip > 1) notes.push(`1 trait sur ${tickSkip}`);
    if(numSkip > 1) notes.push(`1 numéro sur ${numSkip}`);

    const txt = (x, yy, content, fill, anchor) => {
      const t = svgEl('text',{x, y:yy, 'font-size':'16','font-family':'Segoe UI,Arial',fill});
      if(anchor) t.setAttribute('text-anchor', anchor);
      t.textContent = content;
      svg.appendChild(t);
    };
    if(label) txt(ml, y-18, label + (notes.length ? ' · ' + notes.join(', ') : ''), '#595959');
    else if(notes.length) txt(ml, y+70, 'Pour rester lisible : ' + notes.join(', '), '#595959'); // sous la droite : au-dessus, la pièce la cacherait

    svg.appendChild(svgEl('line',{x1:ml,y1:y,x2:ml+lw,y2:y,stroke:'#333','stroke-width':'2'}));
    svg.appendChild(svgEl('polygon',{
      points:`${ml+lw},${y-5} ${ml+lw+12},${y} ${ml+lw},${y+5}`,fill:'#333'
    }));

    const lastNumIdx = Math.floor(N / numSkip) * numSkip;
    ticks.forEach((v, ti)=>{
      const isEnd = (v===start||v===end);
      const drawn = (ti % tickSkip === 0) || ti === N;
      if(!drawn) return;
      const x = this.v2x(v, start, end, ml, lw);
      const th = isEnd ? 14 : 8;
      svg.appendChild(svgEl('line',{x1:x,y1:y-th,x2:x,y2:y+th,stroke:'#333','stroke-width': isEnd?'2':'1.5'}));

      let show = false;
      if(showNums === 'all'){
        show = (ti % numSkip === 0);
        // dernier numéro (fin de droite) : affiché seulement s'il ne touche pas le précédent
        if(ti === N && ti % numSkip !== 0) show = (N - lastNumIdx) >= labelNeed;
      }
      else if(showNums === 'every'){
        const idx = Math.round((v-start)/step);
        show = (idx % (everyN||1) === 0);
      }
      if(show) txt(x, y+28, v, '#333', 'middle');
    });

    return { ml, lw, y, start, end, step };
  },

  v2x(v, start, end, ml, lw){ return ml + ((v-start)/(end-start))*lw; },
  x2v(x, start, end, ml, lw, step){
    const raw = start + ((x-ml)/lw)*(end-start);
    return clamp(round3(snap(raw, step)), start, end);
  }
};

// ─────────────────────────────────────────────────
// PIECE RENDERER
// ─────────────────────────────────────────────────
// Couleur du nombre sur une pièce : le contour peut être trop clair pour le texte (contraste < 4,5:1)
const TEXT_ON_PIECE = { '#e91e8c':'#c2185b', '#999':'#595959', '#bbb':'#595959' };

const PR = {
  W: 46, HR: 32, HT: 18,

  make(value, cx, cy, stroke='#1a1a1a', fill='#fff'){
    const g = document.createElementNS(SVG,'g');
    g.classList.add('piece');
    const w=this.W, hr=this.HR, ht=this.HT;
    g.appendChild(svgEl('rect',{x:cx-w/2,y:cy,width:w,height:hr,rx:'3',fill,stroke,'stroke-width':'2.5'}));
    g.appendChild(svgEl('polygon',{
      points:`${cx-w/2},${cy+hr} ${cx+w/2},${cy+hr} ${cx},${cy+hr+ht}`,
      fill, stroke,'stroke-width':'2.5','stroke-linejoin':'round'
    }));
    const len = String(value).length;
    const fs = len <= 2 ? '18' : len === 3 ? '16' : '14';
    const t = svgEl('text',{x:cx,y:cy+hr/2+5.5,'text-anchor':'middle','font-size':fs,'font-weight':'bold',fill:TEXT_ON_PIECE[stroke]||stroke,'font-family':'Segoe UI,Arial','pointer-events':'none'});
    t.textContent = value;
    g.appendChild(t);
    g._tipY = cy + hr + ht;
    g._tipOffsetY = hr + ht;
    return g;
  },

  tipY(cy){ return cy + this.HR + this.HT; },
  totalH(){ return this.HR + this.HT; }
};

// ─────────────────────────────────────────────────
// DRAG UTILITIES
// ─────────────────────────────────────────────────
function getClientXY(e){
  if(e.touches && e.touches.length) return [e.touches[0].clientX, e.touches[0].clientY];
  if(e.changedTouches && e.changedTouches.length) return [e.changedTouches[0].clientX, e.changedTouches[0].clientY];
  return [e.clientX, e.clientY];
}

// ─────────────────────────────────────────────────
// TEACHER MODULE  (T)
// ─────────────────────────────────────────────────
const T = {
  act: 1,

  selectAct(n){
    this.act = n;
    [1,2,3].forEach(i=>{
      $id('tab'+i).classList.toggle('active', i===n);
      $id('cfg'+i).classList.toggle('active', i===n);
      $id('cfg'+i).classList.toggle('hidden', i!==n);
    });
    this.preview();
    if(typeof Ateliers !== 'undefined') Ateliers.refresh();
  },

  initGrids(){
    this._buildGrid('a1-pgrid', 4);
    this._buildGrid('a3-pgrid', 4);
  },

  _buildGrid(gridId, n){
    const g = $id(gridId); g.innerHTML='';
    for(let i=0;i<n;i++) g.appendChild(this._inp(i+1));
  },

  _inp(idx){
    const i = document.createElement('input');
    i.type='number'; i.className='piece-inp'; i.step='any';
    i.placeholder='Nbr '+(idx); i.min='0';
    i.setAttribute('aria-label','Nombre à placer numéro '+idx);
    i.addEventListener('input', ()=>$id('t-err')?.classList.add('hidden'));
    return i;
  },

  addPiece(a){
    const g = $id('a'+a+'-pgrid');
    if(g.children.length>=20) return;
    g.appendChild(this._inp(g.children.length+1));
  },

  rmPiece(a){
    const g = $id('a'+a+'-pgrid');
    if(g.children.length>1) g.removeChild(g.lastChild);
  },

  getPieces(a){
    return Array.from($id('a'+a+'-pgrid').children)
      .map(i=>parseFloat(i.value)).filter(v=>!isNaN(v));
  },

  toggleTicks(a){
    const all = $id('a'+a+'-allticks')?.checked;
    $id('a'+a+'-cticks')?.classList.toggle('hidden', all);
  },

  onShowNumsChange(a){
    const v = $id('a'+a+'-shownums')?.value;
    $id('a'+a+'-everyrow')?.classList.toggle('hidden', v!=='every');
  },

  // Modes de la droite (activité 1) : choisir « compter » ou « estimer » sans régler chaque case
  a1Preset(){
    const p = $id('a1-preset').value;
    $id('a1-preset-help').textContent = A1_PRESET_HELP[p];
    if(p==='custom') return;
    const start = parseFloat($id('a1-start').value)||0;
    const end   = parseFloat($id('a1-end').value)||10;
    const step  = parseFloat($id('a1-step').value)||1;
    const all = (p==='count');
    $id('a1-allticks').checked = all;
    $id('a1-shownums').value = 'all';
    if(!all){
      const mid = clamp(round3(Math.round(((start+end)/2)/step)*step), start, end);
      $id('a1-ticklist').value = (p==='est2') ? '' : String(mid);
    }
    this.toggleTicks(1); this.onShowNumsChange(1);
  },

  // Un réglage manuel des graduations repasse le mode sur « Personnalisé »
  a1Custom(){
    const sel = $id('a1-preset');
    if(sel.value!=='custom'){ sel.value='custom'; $id('a1-preset-help').textContent = A1_PRESET_HELP.custom; }
  },

  getA1(){
    const start = parseFloat($id('a1-start').value)||0;
    const end   = parseFloat($id('a1-end').value)||10;
    const step  = parseFloat($id('a1-step').value)||1;
    const allT  = $id('a1-allticks').checked;
    const sn    = $id('a1-shownums').value;
    const en    = parseInt($id('a1-everyn').value)||2;
    let ct = [];
    if(!allT){
      ct = $id('a1-ticklist').value.split(',').map(x=>parseFloat(x.trim())).filter(x=>!isNaN(x)).slice(0,10);
    }
    const keepHistory = $id('a1-keephistory')?.checked ?? false;
    return { start, end, step, showTicks: allT?'all':'custom', customTicks:ct, showNums:sn, everyN:en, keepHistory };
  },

  getA2(){
    const n    = parseInt($id('a2-nlines').value)||3;
    const unit = parseFloat($id('a2-unit').value)||2;
    const task = $id('a2-task').value;
    const l1n  = $id('a2-l1nums')?.checked ?? true;
    const l1start = parseFloat($id('a2-l1start')?.value) || 0;
    const l1end   = parseFloat($id('a2-l1end')?.value)   || 100;
    const lines = [{ start:l1start, end:l1end, step:1, showNums: l1n?'all':'none' }];
    for(let i=2;i<=n;i++){
      const start= parseFloat($id('a2-l'+i+'start')?.value) || 0;
      const end  = parseFloat($id('a2-l'+i+'end')?.value)   || 100;
      const s    = parseFloat($id('a2-l'+i+'step')?.value)  || round3(unit*(i-1));
      const sn   = $id('a2-l'+i+'nums')?.checked ? 'all':'none';
      lines.push({ start, end, step:s, showNums:sn });
    }
    return { n, unit, task, lines };
  },

  getA3(){
    const nAdd = parseInt($id('a3-nlines')?.value)||2;
    const n = nAdd + 1;
    const l1sn = $id('a3-l1-shownums')?.value || 'every';
    const l1en = parseInt($id('a3-l1-everyn')?.value)||10;
    const lines = [{start:0, end:100, step:1, showTicks:'all', showNums:l1sn, everyN:l1en, customTicks:[]}];
    for(let i=2; i<=n; i++){
      const start = parseFloat($id(`a3-l${i}-start`)?.value)||0;
      const end   = parseFloat($id(`a3-l${i}-end`)?.value)||100;
      const step  = parseFloat($id(`a3-l${i}-step`)?.value)||10;
      const allT  = $id(`a3-l${i}-allticks`)?.checked ?? true;
      const sn    = $id(`a3-l${i}-shownums`)?.value || 'all';
      const en    = parseInt($id(`a3-l${i}-everyn`)?.value)||step;
      let ct = [];
      if(!allT) ct = ($id(`a3-l${i}-ticklist`)?.value||'').split(',').map(x=>parseFloat(x.trim())).filter(x=>!isNaN(x)).slice(0,10);
      lines.push({start, end, step, showTicks: allT?'all':'custom', showNums:sn, everyN:en, customTicks:ct});
    }
    const keepHistory = $id('a3-keephistory')?.checked ?? false;
    const showLine1   = $id('a3-l1-show')?.checked ?? true;
    return { n, lines, pieces: this.getPieces(3), keepHistory, showLine1 };
  },

  buildA2Lines(){
    const n    = parseInt($id('a2-nlines')?.value)||3;
    const unit = parseFloat($id('a2-unit')?.value)||2;
    const cont = $id('a2-linescfg'); if(!cont) return;
    cont.innerHTML='';
    for(let i=2;i<=n;i++){
      const def = round3(unit*(i-1));
      cont.insertAdjacentHTML('beforeend',`
        <div class="cfg-row"><label>Droite ${i} – Début</label>
          <input type="number" id="a2-l${i}start" value="0" oninput="T.preview()"></div>
        <div class="cfg-row"><label>Droite ${i} – Fin</label>
          <input type="number" id="a2-l${i}end" value="100" min="1" oninput="T.preview()"></div>
        <div class="cfg-row"><label>Droite ${i} – Pas</label>
          <input type="number" id="a2-l${i}step" value="${def}" min="0" step="any" oninput="T.preview()"></div>
        <div class="cfg-row"><label>Droite ${i} – Afficher nombres</label>
          <input type="checkbox" id="a2-l${i}nums" checked onchange="T.preview()"></div>
      `);
    }
    labelize();
    this.preview();
  },

  buildA3Lines(){
    const nAdd = parseInt($id('a3-nlines')?.value)||2;
    const cont = $id('a3-linescfg'); if(!cont) return;
    cont.innerHTML='';
    for(let i=2; i<=nAdd+1; i++){
      const defStep = i===2 ? 10 : i===3 ? 5 : 2;
      cont.insertAdjacentHTML('beforeend',`
        <div class="cfg-box" style="margin-bottom:10px;">
          <h3>Droite ${i}</h3>
          <div class="cfg-row"><label>Début</label>
            <input type="number" id="a3-l${i}-start" value="0" min="0" oninput="T.preview()"></div>
          <div class="cfg-row"><label>Fin</label>
            <input type="number" id="a3-l${i}-end" value="100" min="1" oninput="T.preview()"></div>
          <div class="cfg-row"><label>Pas</label>
            <input type="number" id="a3-l${i}-step" value="${defStep}" min="0" step="any" oninput="T.preview()"></div>
          <div class="cfg-row"><label>Toutes les graduations</label>
            <input type="checkbox" id="a3-l${i}-allticks" checked
              onchange="T.toggleA3Ticks(${i});T.preview()"></div>
          <div id="a3-l${i}-cticks" class="hidden" style="margin-bottom:6px;">
            <label for="a3-l${i}-ticklist" class="t-hint" style="display:block;">Graduations (virgule, max 10)</label>
            <input type="text" id="a3-l${i}-ticklist" placeholder="Ex: 0,25,50,75,100"
              style="width:100%;padding:5px 8px;min-height:44px;border:1px solid #767676;border-radius:4px;font-size:1rem;"
              oninput="T.preview()">
          </div>
          <div class="cfg-row"><label>Afficher les nombres</label>
            <select id="a3-l${i}-shownums" onchange="T.onA3ShowNums(${i});T.preview()">
              <option value="all">Toutes les graduations</option>
              <option value="every">Tous les X pas</option>
              <option value="none">Aucun</option>
            </select></div>
          <div class="cfg-row hidden" id="a3-l${i}-everyrow">
            <label>Tous les X pas</label>
            <input type="number" id="a3-l${i}-everyn" value="${defStep}" min="1" oninput="T.preview()"></div>
        </div>
      `);
    }
    labelize();
    this.preview();
  },

  toggleA3Ticks(i){
    const all = $id(`a3-l${i}-allticks`)?.checked;
    $id(`a3-l${i}-cticks`)?.classList.toggle('hidden', all);
  },

  onA3ShowNums(i){
    const v = $id(`a3-l${i}-shownums`)?.value;
    $id(`a3-l${i}-everyrow`)?.classList.toggle('hidden', v!=='every');
  },

  preview(){
    if(this.act===1) this._prev1();
    else if(this.act===2) this._prev2();
    else this._prev3();
  },

  _svgW(svgEl){ return (svgEl.parentElement?.clientWidth||600) - 4; },

  _prev1(){
    const svg = $id('a1-prev'); if(!svg) return;
    svg.innerHTML='';
    const w = this._svgW(svg);
    svg.setAttribute('width', w);
    const cfg = {...this.getA1()};
    NL.draw(svg, cfg, w, 55);
  },

  _prev2(){
    const svg = $id('a2-prev'); if(!svg) return;
    svg.innerHTML='';
    const cfg = this.getA2();
    const w = this._svgW(svg);
    const h = 40 + cfg.n*70;
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    cfg.lines.forEach((l,i)=>{
      NL.draw(svg,{start:l.start,end:l.end,step:l.step,showTicks:'all',showNums:l.showNums,everyN:1},w,40+i*70,`Droite ${i+1}  (${l.start}→${l.end}, pas=${l.step})`);
    });
  },

  _prev3(){
    const svg = $id('a3-prev'); if(!svg) return;
    svg.innerHTML='';
    const cfg = this.getA3();
    const w = this._svgW(svg);
    const h = 40 + cfg.n*70;
    svg.setAttribute('width', w); svg.setAttribute('height', h);
    cfg.lines.forEach((l,i)=>{
      const lbl = i===0 ? `Droite 1 – Référence (0→100, pas=1)` : `Droite ${i+1}  (${l.start}→${l.end}, pas=${l.step})`;
      NL.draw(svg, l, w, 40+i*70, lbl);
    });
  },

  async save(){
    const name = $id('save-name').value.trim();
    if(!name){ alert('Entrez un nom.'); return; }
    if(name.length > 80){ alert('Nom trop long (80 caractères maximum).'); return; }
    if(!App.user) return;
    // Un nom déjà utilisé serait écrasé : demander confirmation
    const existing = await App.cfgStore();
    if(Object.prototype.hasOwnProperty.call(existing, name) &&
       !confirm(`"${name}" existe déjà. Remplacer l'ancienne configuration ?`)) return;
    await App.saveCfg(name, {
      act: this.act,
      a1: this.getA1(), a1p: this.getPieces(1),
      a2: this.getA2(),
      a3: this.getA3(),
      consignes: { 1: $id('a1-consignes').value, 2: $id('a2-consignes').value, 3: $id('a3-consignes').value }
    });
    await this.loadSaved();
    alert(`"${name}" sauvegardé.`);
  },

  async loadSaved(){
    if(!App.user) return;
    const store = await App.cfgStore();
    const cont = $id('saved-list');
    cont.innerHTML='';
    // Éléments créés un par un (textContent + addEventListener) : un nom ne peut pas injecter de HTML ni de code
    Object.keys(store).forEach(name=>{
      const item = document.createElement('div'); item.className='saved-item';
      const label = document.createElement('span'); label.className='sname'; label.title=name; label.textContent=name;
      const box = document.createElement('div'); box.style.cssText='display:flex;gap:4px;';
      const bLoad = document.createElement('button');
      bLoad.className='btn btn-grey btn-sm'; bLoad.textContent='↓';
      bLoad.setAttribute('aria-label', 'Charger la configuration ' + name);
      bLoad.addEventListener('click', ()=>this.load(name));
      const bDel = document.createElement('button');
      bDel.className='btn btn-sm'; bDel.style.cssText='background:#fdd;color:#b00020;'; bDel.textContent='✕';
      bDel.setAttribute('aria-label', 'Supprimer la configuration ' + name);
      bDel.addEventListener('click', ()=>this.del(name));
      box.append(bLoad, bDel);
      item.append(label, box);
      cont.appendChild(item);
    });
  },

  async load(name){
    const store = await App.cfgStore();
    const cfg = store[name];
    if(!cfg) return;
    this.selectAct(cfg.act||1);
    if(cfg.a1){
      const c=cfg.a1;
      $id('a1-start').value=c.start; $id('a1-end').value=c.end; $id('a1-step').value=c.step;
      $id('a1-allticks').checked=(c.showTicks==='all');
      $id('a1-shownums').value=c.showNums||'all';
      $id('a1-everyn').value=c.everyN||2;
      if(c.showTicks!=='all') $id('a1-ticklist').value=(c.customTicks||[]).join(',');
      this.toggleTicks(1); this.onShowNumsChange(1);
      this.a1Custom();
      $id('a1-keephistory').checked = c.keepHistory ?? false;
    }
    if(cfg.a1p){
      const g=$id('a1-pgrid'); g.innerHTML='';
      cfg.a1p.forEach((v,i)=>{ const inp=this._inp(i+1); inp.value=v; g.appendChild(inp); });
    }
    if(cfg.a2) this._loadA2(cfg.a2); else this.buildA2Lines();
    if(cfg.a3) this._loadA3(cfg.a3); else this.buildA3Lines();
    [1,2,3].forEach(a=>{ $id('a'+a+'-consignes').value = cfg.consignes?.[a] || ''; });
    $id('save-name').value=name;
    this.preview();
  },

  // Restaure les réglages de l'activité 2 (format de getA2)
  _loadA2(c){
    const n = c.n || 3;
    $id('a2-nlines').value = n;
    $id('a2-unit').value = c.unit ?? 2;
    if(c.task && $id('a2-task').querySelector(`option[value="${c.task}"]`)) $id('a2-task').value = c.task;
    const l1 = c.lines?.[0] || {};
    $id('a2-l1start').value = l1.start ?? 0;
    $id('a2-l1end').value = l1.end ?? 100;
    $id('a2-l1nums').checked = l1.showNums !== 'none';
    this.buildA2Lines();
    for(let i=2;i<=n;i++){
      const l = c.lines?.[i-1]; if(!l) continue;
      $id(`a2-l${i}start`).value = l.start ?? 0;
      $id(`a2-l${i}end`).value = l.end ?? 100;
      $id(`a2-l${i}step`).value = l.step ?? $id(`a2-l${i}step`).value;
      $id(`a2-l${i}nums`).checked = l.showNums !== 'none';
    }
  },

  // Restaure les réglages de l'activité 3 (format de getA3) : droite 1 de référence, droites additionnelles, nombres
  _loadA3(c){
    const n = c.n || 3;
    const l1 = c.lines?.[0] || {};
    $id('a3-nlines').value = Math.max(1, n-1);
    $id('a3-l1-show').checked = c.showLine1 !== false;
    $id('a3-l1-shownums').value = l1.showNums || 'every';
    $id('a3-l1-everyn').value = l1.everyN || 10;
    this.onA3ShowNums(1);
    this.buildA3Lines();
    for(let i=2;i<=n;i++){
      const l = c.lines?.[i-1]; if(!l) continue;
      $id(`a3-l${i}-start`).value = l.start ?? 0;
      $id(`a3-l${i}-end`).value = l.end ?? 100;
      $id(`a3-l${i}-step`).value = l.step ?? 10;
      const all = l.showTicks !== 'custom';
      $id(`a3-l${i}-allticks`).checked = all;
      $id(`a3-l${i}-ticklist`).value = all ? '' : (l.customTicks||[]).join(',');
      $id(`a3-l${i}-shownums`).value = l.showNums || 'all';
      $id(`a3-l${i}-everyn`).value = l.everyN || l.step || 10;
      this.toggleA3Ticks(i); this.onA3ShowNums(i);
    }
    if(Array.isArray(c.pieces) && c.pieces.length){
      const g = $id('a3-pgrid'); g.innerHTML='';
      c.pieces.forEach((v,i)=>{ const inp=this._inp(i+1); inp.value=v; g.appendChild(inp); });
    }
    $id('a3-keephistory').checked = c.keepHistory ?? false;
  },

  async del(name){
    if(!confirm(`Supprimer "${name}" ?`)) return;
    await App.delCfg(name);
    await this.loadSaved();
  },

  async exportJSON(){
    if(!App.user){ alert('Connectez-vous d\'abord.'); return; }
    const store = await App.cfgStore();
    const data = {
      version: 1,
      user: App.user,
      exportDate: new Date().toISOString().slice(0,10),
      configs: store
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `plai-droite-${App.user}-${data.exportDate}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  },

  importJSON(input){
    const file = input.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if(!data.configs || typeof data.configs !== 'object')
          throw new Error('Format invalide');
        const store = await App.cfgStore();
        let count = 0, ignorees = 0;
        for(const [name, cfg] of Object.entries(data.configs)){
          // Contrôle du fichier : nom court, configuration = objet (rien d'autre n'est enregistré)
          if(!name.trim() || name.length > 80 || !cfg || typeof cfg !== 'object' || Array.isArray(cfg)){ ignorees++; continue; }
          if(store[name]){
            if(!confirm(`La config "${name}" existe déjà. Remplacer ?`)) continue;
          }
          await App.saveCfg(name, cfg);
          count++;
        }
        await this.loadSaved();
        alert(`${count} configuration(s) importée(s) avec succès.` + (ignorees ? ` ${ignorees} ignorée(s) : nom vide ou trop long (plus de 80 caractères), ou contenu invalide.` : ''));
      } catch(err) {
        alert('Fichier invalide : ' + err.message);
      }
      input.value = '';
    };
    reader.readAsText(file);
  },

  // Choix « un élève sur son appareil » / « projection TBI » : mémorisé sur cet appareil (localStorage), libellé du bouton Lancer adapté
  onDisp(){
    const v = $id('disp-mode').value;
    try{ localStorage.setItem('dg-display', v); }catch(e){}
    const tbi = (v==='tbi');
    $id('btn-launch').textContent = tbi ? '▶ Lancer sur TBI' : "▶ Lancer pour l'élève";
    $id('disp-help').textContent = tbi
      ? "Plein écran, pièces et numéros agrandis (×1,6). « Valider » devient « Montrer la bonne position » ; le retour enseignant se fait sans confirmation. Rien n'est noté."
      : "L'élève travaille seul sur son écran. Le retour enseignant demande une confirmation.";
  },

  // Lit les cases brutes (une case vide ou illisible n'est pas remplacée par une valeur par défaut) et renvoie un message ou null
  _cfgError(act){
    const num = id => { const v = $id(id)?.value; return (v==null || v==='') ? NaN : parseFloat(v); };
    const chk = (label, s, e, st) => {
      if([s,e,st].some(Number.isNaN)) return `${label} : remplir le début, la fin et le pas.`;
      if(!(s < e)) return `${label} : le début doit être inférieur à la fin.`;
      if(!(st > 0)) return `${label} : le pas doit être supérieur à 0.`;
      if(st > e - s) return `${label} : le pas est plus grand que la longueur de la droite.`;
      return null;
    };
    if(act===1) return chk('Droite', num('a1-start'), num('a1-end'), num('a1-step'));
    if(act===2){
      const n = parseInt($id('a2-nlines').value)||3;
      let m = chk('Droite 1', num('a2-l1start'), num('a2-l1end'), 1);
      for(let i=2; i<=n && !m; i++) m = chk('Droite '+i, num(`a2-l${i}start`), num(`a2-l${i}end`), num(`a2-l${i}step`));
      return m;
    }
    const nAdd = parseInt($id('a3-nlines').value)||2;
    let m = null;
    for(let i=2; i<=nAdd+1 && !m; i++) m = chk('Droite '+i, num(`a3-l${i}-start`), num(`a3-l${i}-end`), num(`a3-l${i}-step`));
    return m;
  },

  launch(){
    const act=this.act;
    const err=$id('t-err');
    err.classList.add('hidden');
    // Activités 1 et 3 : au moins un nombre à placer, sinon l'élève arrive sur un écran vide
    if((act===1 || act===3) && !this.getPieces(act).length){
      err.textContent='Aucun nombre à placer. Écrire au moins un nombre dans les cases « Nombre à placer » avant de lancer.';
      err.classList.remove('hidden');
      $id('a'+act+'-pgrid').querySelector('input')?.focus();
      return;
    }
    // Droites : valeurs complètes et cohérentes, sinon la droite ne se dessine pas ou des valeurs sont remplacées sans prévenir
    const msg = this._cfgError(act);
    if(msg){ err.textContent=msg; err.classList.remove('hidden'); return; }
    ['s1','s2','s3'].forEach(id=>$id(id).classList.add('hidden'));
    App.mode='student';
    document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
    $id('sc-student').classList.add('active');
    document.body.classList.add('student-mode');
    App.tbi = ($id('disp-mode').value === 'tbi');
    App._applyDisplay(true);
    if(App.tbi) document.documentElement.requestFullscreen?.().catch(()=>{}); // refusé = on reste en fenêtre
    $id('btn-mode').textContent='Mode enseignant';
    $id('s'+act).classList.remove('hidden');
    Help.setForLaunch(act);
    const cfg1=this.getA1(), p1=this.getPieces(1);
    const cfg2=this.getA2(), cfg3=this.getA3();
    requestAnimationFrame(()=>{
      if(act===1) A1.init(cfg1, p1);
      else if(act===2) A2.init(cfg2);
      else A3.init(cfg3);
    });
  }
};

// ─────────────────────────────────────────────────
// ACTIVITY 1 – ESTIMATION
// ─────────────────────────────────────────────────
const A1 = {
  cfg:null, pieces:[], idx:0,
  pos:null,
  li:null,
  svgW:0,
  history:[],

  init(cfg, pieces){
    this.cfg=cfg; this.pieces=pieces.slice(); this.idx=0;
    this.pos=cfg.start;
    this.history=[];
    this._reset();
    this._drawLine();
    this._drawPieceOnLine();
    this._drawTray();
    this._updateProgress();
  },

  _reset(){
    $id('s1-fb').classList.add('hidden');
    $id('s1-validate').classList.remove('hidden');
    $id('s1-next').classList.add('hidden');
    $id('s1-svg').querySelectorAll('.correct-mark').forEach(e=>e.remove());
  },

  _drawLine(){
    const svg=$id('s1-svg'); svg.innerHTML='';
    const area=$id('s1-nlarea');
    this.svgW = area.clientWidth > 40 ? area.clientWidth - 20 : 700;
    svg.setAttribute('width', this.svgW);
    this.li = NL.draw(svg, {...this.cfg}, this.svgW, 70);
    if(!this.li) this.li={ml:NL.ML, lw:this.svgW-NL.ML-NL.MR, y:70, ...this.cfg};
    if(this.cfg.keepHistory){
      const li=this.li;
      this.history.forEach(h=>{
        const hx=NL.v2x(h.pos, li.start, li.end, li.ml, li.lw);
        const topY=li.y-PR.totalH();
        const g=PR.make(h.val, hx, topY, '#bbb', '#f5f5f5');
        svg.appendChild(g);
      });
    }
  },

  _drawTray(){
    const svg=$id('s1-tray'); svg.innerHTML='';
    if(this.idx>=this.pieces.length) return;
    const g = PR.make(this.pieces[this.idx], 35, 5);
    svg.appendChild(g);
  },

  _drawPieceOnLine(){
    const svg=$id('s1-svg');
    svg.querySelectorAll('.piece-draggable').forEach(e=>e.remove());
    if(this.idx>=this.pieces.length) return;
    const val=this.pieces[this.idx];
    const li=this.li;
    const x = NL.v2x(this.pos, li.start, li.end, li.ml, li.lw);
    const tipTargetY = li.y;
    const topY = tipTargetY - PR.totalH();
    const g = PR.make(val, x, topY);
    g.classList.add('piece-draggable');
    g.style.cursor='grab';
    this._a11yPiece(g, val);
    this._bindDrag(g, svg, li);
    this._bindClick(svg, li, g);
    svg.appendChild(g);
  },

  // Pièce utilisable au clavier : curseur (slider) avec flèches, Début, Fin, Page haut/bas
  _a11yPiece(g, val){
    g.setAttribute('tabindex','0');
    g.setAttribute('role','slider');
    g.setAttribute('aria-label',`Pièce ${val} : position sur la droite`);
    g.setAttribute('aria-orientation','horizontal');
    g.setAttribute('aria-valuemin', this.li.start);
    g.setAttribute('aria-valuemax', this.li.end);
    this._syncAria(g);
    g.addEventListener('keydown', e=>this._onKey(e, g));
  },

  _syncAria(g){
    g.setAttribute('aria-valuenow', this.pos);
    g.setAttribute('aria-valuetext', `${this.pos}, sur une droite de ${this.li.start} à ${this.li.end}`);
  },

  // Après « Valider », la réponse est figée (bouton « Suivant » visible)
  _locked(){ return !$id('s1-next').classList.contains('hidden'); },

  _setPos(v, g){
    const li=this.li;
    this.pos = round3(clamp(v, li.start, li.end));
    this._movePieceX(g, NL.v2x(this.pos, li.start, li.end, li.ml, li.lw));
    this._syncAria(g);
  },

  _onKey(e, g){
    if(this._locked()) return;
    const s=this.li.step; let v=this.pos;
    switch(e.key){
      case 'ArrowRight': case 'ArrowUp':   v+=s; break;
      case 'ArrowLeft':  case 'ArrowDown': v-=s; break;
      case 'PageUp':   v+=10*s; break;
      case 'PageDown': v-=10*s; break;
      case 'Home': v=this.li.start; break;
      case 'End':  v=this.li.end; break;
      default: return;
    }
    e.preventDefault();
    this._setPos(v, g);
  },

  // Placement par clic sur la droite (sans glisser : précision motrice réduite)
  _bindClick(svg, li, g){
    svg.onclick = (e)=>{
      if(this._locked() || g.contains(e.target)) return;
      const rect = svg.getBoundingClientRect();
      const v = NL.x2v((e.clientX - rect.left) / View.sc, li.start, li.end, li.ml, li.lw, li.step);
      this._setPos(v, g);
      g.focus();
    };
  },

  _bindDrag(g, svg, li){
    const onStart = (e) => {
      e.preventDefault();
      g.style.cursor='grabbing';
      const move = (ev) => {
        ev.preventDefault();
        const [cx] = getClientXY(ev);
        const rect = svg.getBoundingClientRect();
        const svgX = (cx - rect.left) / View.sc;
        const v = NL.x2v(svgX, li.start, li.end, li.ml, li.lw, li.step);
        this.pos = v;
        const nx = NL.v2x(v, li.start, li.end, li.ml, li.lw);
        this._movePieceX(g, nx);
        this._syncAria(g);
      };
      const up = () => {
        g.style.cursor='grab';
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        document.removeEventListener('touchmove', move);
        document.removeEventListener('touchend', up);
      };
      document.addEventListener('mousemove', move, {passive:false});
      document.addEventListener('mouseup', up);
      document.addEventListener('touchmove', move, {passive:false});
      document.addEventListener('touchend', up);
    };
    g.addEventListener('mousedown', onStart);
    g.addEventListener('touchstart', onStart, {passive:false});
  },

  _movePieceX(g, newX){
    const rect = g.querySelector('rect');
    const oldCX = parseFloat(rect.getAttribute('x')) + PR.W/2;
    const dx = newX - oldCX;
    rect.setAttribute('x', parseFloat(rect.getAttribute('x'))+dx);
    const poly = g.querySelector('polygon');
    const pts = poly.getAttribute('points').split(' ').map(pt=>{
      const[px,py]=pt.split(',').map(Number);
      return `${px+dx},${py}`;
    });
    poly.setAttribute('points', pts.join(' '));
    const txt = g.querySelector('text');
    txt.setAttribute('x', parseFloat(txt.getAttribute('x'))+dx);
  },

  validate(){
    if(this.idx>=this.pieces.length) return;
    const correct = this.pieces[this.idx];
    const li = this.li;
    const svg = $id('s1-svg');
    const cx = NL.v2x(correct, li.start, li.end, li.ml, li.lw);
    const vl = svgEl('line',{x1:cx,y1:li.y-22,x2:cx,y2:li.y+22,stroke:'#e91e8c','stroke-width':'2','stroke-dasharray':'5,3',class:'correct-mark blink'});
    svg.appendChild(vl);
    const lbl = svgEl('text',{x:cx,y:li.y+50,'text-anchor':'middle','font-size':'18','font-weight':'bold',fill:'#c2185b',class:'correct-mark blink'});
    lbl.textContent = correct;
    svg.appendChild(lbl);
    const placed = this.pos;
    const fb = $id('s1-fb');
    fb.classList.remove('hidden');
    if(placed === correct){
      fb.textContent='✓ Parfait !'; fb.style.color='#2e7d32';
    } else {
      fb.textContent=`Ta réponse : ${placed}  |  Bonne position : ${correct}`; fb.style.color='#c2185b';
    }
    $id('s1-validate').classList.add('hidden');
    $id('s1-next').classList.remove('hidden');
  },

  next(){
    if(this.cfg.keepHistory){
      this.history.push({ val: this.pieces[this.idx], pos: this.pos });
    }
    this.idx++;
    if(this.idx>=this.pieces.length){ $id('end-overlay').classList.remove('hidden'); return; }
    this.pos = this.cfg.start;
    this._reset();
    this._drawLine();
    this._drawPieceOnLine();
    this._drawTray();
    this._updateProgress();
  },

  _updateProgress(){
    $id('s1-prog').textContent=`Pièce ${this.idx+1} / ${this.pieces.length}`;
    $id('s1-info').textContent=`Positionne la pièce ${this.pieces[this.idx]||''} sur la droite graduée`;
  }
};

// ─────────────────────────────────────────────────
// ACTIVITY 2 – APPRENTISSAGE  (blocs)
// ─────────────────────────────────────────────────
const A2 = {
  cfg:null, linesInfo:[], placements:[], svgW:0,

  init(cfg){
    this.cfg=cfg;
    this.placements = cfg.lines.map(()=>[]);
    this.kb = {};
    // Consigne affichée (aucune vérification automatique)
    const consignes = { 'place-unit': `Placer 1 bloc unité (${cfg.unit}) par droite`, 'fill-steps': `Remplir les pas avec le bloc unité (${cfg.unit})` };
    $id('s2-info').textContent = consignes[cfg.task] || '';
    $id('s2-infobar').classList.toggle('hidden', !consignes[cfg.task]);
    this._render();
    this._buildTray();
  },

  _render(){
    const svg=$id('s2-svg'); svg.innerHTML='';
    const area=$id('s2-nlarea');
    this.svgW = area.clientWidth > 40 ? area.clientWidth-20 : 700;
    const n=this.cfg.n;
    const h = 40+n*80;
    svg.setAttribute('width',this.svgW); svg.setAttribute('height',h);
    this.linesInfo=[];
    this.cfg.lines.forEach((l,i)=>{
      const start = l.start ?? 0;
      const end   = l.end   ?? 100;
      const y=50+i*80;
      const li=NL.draw(svg,{start,end,step:l.step,showTicks:'all',showNums:l.showNums||'all',everyN:1},
        this.svgW, y, `Droite ${i+1}  (${start}→${end}, pas=${l.step})`);
      this.linesInfo.push(li||{ml:NL.ML,lw:this.svgW-NL.ML-NL.MR,y,start,end,step:l.step});
    });
    this._renderPlaced(svg);
  },

  _blocPx(){
    const lw    = this.linesInfo[0]?.lw || 600;
    const li0   = this.cfg.lines[0];
    const range = ((li0?.end ?? 100) - (li0?.start ?? 0)) || 100;
    return Math.max(16, Math.round(this.cfg.unit * (lw / range)));
  },

  _renderPlaced(svg){
    svg.querySelectorAll('.a2-placed').forEach(e=>e.remove());
    const NAVY='#1e3a8a', NAVY_FILL='rgba(30,58,138,0.18)';
    this.placements.forEach((arr,li_idx)=>{
      const li=this.linesInfo[li_idx];
      const range = ((li.end ?? 100) - (li.start ?? 0)) || 100;
      const bw = this.cfg.unit * (li.lw / range);
      arr.forEach(v=>{
        const x1=NL.v2x(v, li.start, li.end, li.ml, li.lw);
        const cx=x1 + bw/2;
        const r=svgEl('rect',{x:x1, y:li.y-14, width:bw, height:28, rx:'3',
          fill:NAVY_FILL, stroke:NAVY, 'stroke-width':'2', class:'a2-placed'});
        const t=svgEl('text',{x:cx, y:li.y+5, 'text-anchor':'middle',
          'font-size': bw>=24?'16':'12','font-weight':'bold', fill:NAVY,
          'font-family':'Segoe UI,Arial', class:'a2-placed'});
        t.textContent=this.cfg.unit;
        svg.appendChild(r); svg.appendChild(t);
      });
    });
    this._syncSliders();
  },

  // ── Clavier : une « zone curseur » par droite 2..n ; flèches = déplacer, Entrée = poser, Retour arrière = retirer le dernier ──
  _maxV(li){ return Math.max(li.start, li.end - this.cfg.unit); },

  _syncSliders(){
    const svg=$id('s2-svg');
    svg.querySelectorAll('.a2-slider,.a2-ghost').forEach(e=>e.remove());
    this.kb = this.kb || {};
    this.linesInfo.forEach((li,i)=>{
      if(i===0) return;
      if(!Number.isFinite(this.kb[i]) || this.kb[i]<li.start || this.kb[i]>this._maxV(li)) this.kb[i]=li.start;
      const g=svgEl('g',{class:'a2-slider','data-line':i,tabindex:'0',role:'slider','aria-orientation':'horizontal',
        'aria-label':`Droite ${i+1} : placer un bloc de ${this.cfg.unit}. Flèches pour déplacer, Entrée pour poser, Retour arrière pour retirer le dernier bloc.`,
        'aria-valuemin':li.start,'aria-valuemax':li.end});
      g.appendChild(svgEl('rect',{x:li.ml-6,y:li.y-30,width:li.lw+12,height:60,fill:'transparent','pointer-events':'none'}));
      g.addEventListener('keydown',e=>this._onKey(e,i));
      g.addEventListener('focus',()=>this._ghost(i));
      g.addEventListener('blur',()=>svg.querySelectorAll('.a2-ghost').forEach(x=>x.remove()));
      svg.appendChild(g);
      this._aria(g,i);
    });
  },

  _aria(g,i){
    g.setAttribute('aria-valuenow', this.kb[i]);
    g.setAttribute('aria-valuetext', `${this.kb[i]}, ${this.placements[i].length} bloc(s) posé(s)`);
  },

  _ghost(i){
    const svg=$id('s2-svg');
    svg.querySelectorAll('.a2-ghost').forEach(e=>e.remove());
    const li=this.linesInfo[i];
    const range=((li.end ?? 100)-(li.start ?? 0)) || 100;
    const bw=this.cfg.unit*(li.lw/range);
    const x1=NL.v2x(this.kb[i], li.start, li.end, li.ml, li.lw);
    svg.appendChild(svgEl('rect',{x:x1,y:li.y-14,width:bw,height:28,rx:'3',fill:'rgba(15,110,86,.18)',
      stroke:'#0f6e56','stroke-width':'2','stroke-dasharray':'4,3',class:'a2-ghost','pointer-events':'none'}));
  },

  _onKey(e,i){
    const li=this.linesInfo[i], u=this.cfg.unit, max=this._maxV(li);
    let v=this.kb[i];
    switch(e.key){
      case 'ArrowRight': case 'ArrowUp':   v+=u; break;
      case 'ArrowLeft':  case 'ArrowDown': v-=u; break;
      case 'PageUp':   v+=10*u; break;
      case 'PageDown': v-=10*u; break;
      case 'Home': v=li.start; break;
      case 'End':  v=max; break;
      case 'Enter': case ' ':
        e.preventDefault();
        if(this.kb[i] >= this.linesInfo[i].end) return;
        this.placements[i].push(this.kb[i]);
        this.kb[i]=Math.min(this.kb[i]+u, max);
        this._renderPlaced($id('s2-svg'));
        this._focusLine(i);
        return;
      case 'Backspace': case 'Delete':
        e.preventDefault();
        this.placements[i].pop();
        this._renderPlaced($id('s2-svg'));
        this._focusLine(i);
        return;
      default: return;
    }
    e.preventDefault();
    this.kb[i]=round3(clamp(v, li.start, max));
    this._ghost(i); this._aria(e.currentTarget,i);
  },

  _focusLine(i){ $id('s2-svg').querySelector(`.a2-slider[data-line="${i}"]`)?.focus(); },

  _buildTray(){
    const tray=$id('s2-tray');
    Array.from(tray.children).forEach(c=>{ if(!c.classList.contains('piece-tray-label')) c.remove(); });
    const NAVY='#1e3a8a', NAVY_FILL='rgba(30,58,138,0.15)';
    const count = 50;
    const bw = this._blocPx();
    const bh = 28;
    for(let i=0;i<count;i++){
      const wrap=document.createElement('div');
      wrap.style.cssText='display:inline-block;cursor:grab;vertical-align:middle;';
      wrap.dataset.blocW=bw; wrap.dataset.blocH=bh;
      const s=document.createElementNS(SVG,'svg');
      s.setAttribute('width', bw+4); s.setAttribute('height', bh+4);
      s.setAttribute('overflow','visible');
      s.appendChild(svgEl('rect',{x:'2',y:'2',width:bw,height:bh,rx:'3',
        fill:NAVY_FILL, stroke:NAVY,'stroke-width':'2'}));
      const t=svgEl('text',{x:bw/2+2, y:bh/2+7,
        'text-anchor':'middle','font-size': bw>=24?'16':'12',
        'font-weight':'bold',fill:NAVY,'font-family':'Segoe UI,Arial'});
      t.textContent=this.cfg.unit;
      s.appendChild(t); wrap.appendChild(s);
      wrap.addEventListener('mousedown',e=>this._dragBlock(e,wrap));
      wrap.addEventListener('touchstart',e=>this._dragBlock(e,wrap),{passive:false});
      wrap.addEventListener('click',()=>this._select(wrap));
      tray.appendChild(wrap);
    }
    this.sel=null;
    // Placement par clic : un bloc choisi, puis un clic sur une droite (sans glisser)
    $id('s2-svg').onclick = (e)=>{ if(this.sel) this._drop(e.clientX, e.clientY); };
  },

  _select(wrap){
    $id('s2-tray').querySelectorAll('.tray-sel').forEach(c=>c.classList.remove('tray-sel'));
    this.sel = (this.sel===wrap) ? null : wrap;
    if(this.sel) wrap.classList.add('tray-sel');
  },

  _dragBlock(e, blockEl){
    e.preventDefault();
    const bw=parseInt(blockEl.dataset.blocW)||50;
    const bh=parseInt(blockEl.dataset.blocH)||30;
    const clone=blockEl.cloneNode(true);
    clone.style.cssText='position:fixed;pointer-events:none;z-index:100;opacity:.9;zoom:'+View.sc+';';
    document.body.appendChild(clone);
    const move=(ev)=>{
      ev.preventDefault();
      const[cx,cy]=getClientXY(ev);
      // left/top d'un élément zoomé sont exprimés dans l'unité zoomée : on divise la position écran par le zoom
      clone.style.left=(cx/View.sc - bw/2)+'px';
      clone.style.top=(cy/View.sc - bh/2)+'px';
    };
    const up=(ev)=>{
      document.removeEventListener('mousemove',move);
      document.removeEventListener('mouseup',up);
      document.removeEventListener('touchmove',move);
      document.removeEventListener('touchend',up);
      clone.remove();
      const[cx,cy]=getClientXY(ev);
      this._drop(cx,cy);
    };
    document.addEventListener('mousemove',move,{passive:false});
    document.addEventListener('mouseup',up);
    document.addEventListener('touchmove',move,{passive:false});
    document.addEventListener('touchend',up);
    move(e);
  },

  _drop(cx,cy){
    const svg=$id('s2-svg');
    const r=svg.getBoundingClientRect();
    const sx=(cx-r.left)/View.sc, sy=(cy-r.top)/View.sc;
    let best=-1, bestD=60;
    this.linesInfo.forEach((li,i)=>{
      if(i===0) return;
      const d=Math.abs(sy-li.y);
      if(d<bestD){ bestD=d; best=i; }
    });
    if(best<0) return;
    const li=this.linesInfo[best];
    const v=NL.x2v(sx, li.start, li.end, li.ml, li.lw, this.cfg.unit);
    if(v >= li.end) return;
    this.placements[best].push(v);
    this._renderPlaced(svg);
  },

  finish(){ $id('end-overlay').classList.remove('hidden'); },

  reset(){
    this.placements=this.cfg.lines.map(()=>[]);
    this._renderPlaced($id('s2-svg'));
  }
};

// ─────────────────────────────────────────────────
// ACTIVITY 3 – MIX
// ─────────────────────────────────────────────────
const A3 = {
  cfg:null, pieces:[], idx:0,
  linesInfo:[], svgW:0,
  placed:[],
  doneLine:[],

  init(cfg){
    this.cfg=cfg; this.pieces=cfg.pieces.slice(); this.idx=0;
    this.placed=cfg.pieces.map(()=>cfg.lines.map(()=>null));
    this.doneLine=cfg.lines.map(()=>false);
    this.sel=false; this.kb={};
    this._reset();
    this._renderLines();
    this._renderTray();
    this._updateProgress();
  },

  _reset(){
    $id('s3-fb').classList.add('hidden');
    $id('s3-validate').classList.remove('hidden');
    $id('s3-next').classList.add('hidden');
    $id('s3-svg').querySelectorAll('.correct-mark3').forEach(e=>e.remove());
  },

  _renderLines(){
    const svg=$id('s3-svg'); svg.innerHTML='';
    const area=$id('s3-nlarea');
    this.svgW=area.clientWidth > 40 ? area.clientWidth-20 : 700;
    const n=this.cfg.n;
    const visibleN = this.cfg.showLine1 !== false ? n : n-1;
    const h=40+visibleN*80;
    svg.setAttribute('width',this.svgW); svg.setAttribute('height',h);
    this.linesInfo=[];
    let renderIdx=0;
    this.cfg.lines.forEach((l,i)=>{
      if(i===0 && this.cfg.showLine1===false){
        this.linesInfo.push(null);
        return;
      }
      const y=50+renderIdx*80;
      renderIdx++;
      const lbl = i===0
        ? `Droite 1 – Référence (0→100, pas=1)`
        : `Droite ${i+1}  (${l.start}→${l.end}, pas=${l.step})`;
      const li=NL.draw(svg, l, this.svgW, y, lbl);
      this.linesInfo.push(li||{ml:NL.ML,lw:this.svgW-NL.ML-NL.MR,y,...l});
    });
    this._renderAllPlaced(svg);
    this._syncSliders();
  },

  // ── Clavier : une « zone curseur » par droite non remplie ; flèches = déplacer, Entrée = poser ──
  _syncSliders(){
    const svg=$id('s3-svg');
    svg.querySelectorAll('.a3-slider,.a3-ghost').forEach(e=>e.remove());
    if(this.idx>=this.pieces.length) return;
    const val=this.pieces[this.idx];
    this.kb = this.kb || {};
    this.linesInfo.forEach((li,i)=>{
      if(i===0 || !li || this.doneLine[i] || val>li.end) return;
      if(!Number.isFinite(this.kb[i]) || this.kb[i]<li.start || this.kb[i]>li.end) this.kb[i]=li.start;
      const g=svgEl('g',{class:'a3-slider','data-line':i,tabindex:'0',role:'slider','aria-orientation':'horizontal',
        'aria-label':`Droite ${i+1} : placer le nombre ${val}. Flèches pour déplacer, Entrée pour poser.`,
        'aria-valuemin':li.start,'aria-valuemax':li.end});
      g.appendChild(svgEl('rect',{x:li.ml-6,y:li.y-34,width:li.lw+12,height:68,fill:'transparent','pointer-events':'none'}));
      g.addEventListener('keydown',e=>this._onKey(e,i));
      g.addEventListener('focus',()=>this._ghost(i));
      g.addEventListener('blur',()=>svg.querySelectorAll('.a3-ghost').forEach(x=>x.remove()));
      svg.appendChild(g);
      this._aria(g,i);
    });
  },

  _aria(g,i){
    g.setAttribute('aria-valuenow', this.kb[i]);
    g.setAttribute('aria-valuetext', `${this.kb[i]}, sur la droite ${i+1} de ${this.linesInfo[i].start} à ${this.linesInfo[i].end}`);
  },

  _ghost(i){
    const svg=$id('s3-svg');
    svg.querySelectorAll('.a3-ghost').forEach(e=>e.remove());
    const li=this.linesInfo[i];
    const x=NL.v2x(this.kb[i], li.start, li.end, li.ml, li.lw);
    const g=PR.make(this.pieces[this.idx], x, li.y-PR.totalH(), '#0f6e56', '#e6f2ee');
    g.classList.add('a3-ghost'); g.style.pointerEvents='none'; g.style.opacity='.8';
    svg.appendChild(g);
  },

  _onKey(e,i){
    if(!$id('s3-next').classList.contains('hidden')) return; // réponse validée : figée
    const li=this.linesInfo[i], s=li.step||1;
    let v=this.kb[i];
    switch(e.key){
      case 'ArrowRight': case 'ArrowUp':   v+=s; break;
      case 'ArrowLeft':  case 'ArrowDown': v-=s; break;
      case 'PageUp':   v+=10*s; break;
      case 'PageDown': v-=10*s; break;
      case 'Home': v=li.start; break;
      case 'End':  v=li.end; break;
      case 'Enter': case ' ':
        e.preventDefault();
        this.placed[this.idx][i]=this.kb[i];
        this.doneLine[i]=true;
        this._renderAllPlaced($id('s3-svg'));
        this._renderTray();
        this._syncSliders();
        ($id('s3-svg').querySelector('.a3-slider') || $id('s3-validate')).focus();
        return;
      default: return;
    }
    e.preventDefault();
    this.kb[i]=round3(clamp(v, li.start, li.end));
    this._ghost(i); this._aria(e.currentTarget,i);
  },

  _renderAllPlaced(svg){
    svg.querySelectorAll('.a3-placed').forEach(e=>e.remove());
    if(this.cfg.keepHistory){
      this.placed.forEach((round,ri)=>{
        if(ri===this.idx) return;
        round.forEach((v,li_idx)=>{
          if(v===null) return;
          const li=this.linesInfo[li_idx];
          if(!li) return;
          const x=NL.v2x(v,li.start,li.end,li.ml,li.lw);
          const topY=li.y-PR.totalH();
          const g=PR.make(this.pieces[ri],x,topY,'#999','#f9f9f9');
          g.classList.add('a3-placed');
          svg.appendChild(g);
        });
      });
    }
    this.doneLine.forEach((done,li_idx)=>{
      if(!done) return;
      const v=this.placed[this.idx][li_idx];
      if(v===null) return;
      const li=this.linesInfo[li_idx];
      if(!li) return;
      const x=NL.v2x(v,li.start,li.end,li.ml,li.lw);
      const topY=li.y-PR.totalH();
      const g=PR.make(this.pieces[this.idx],x,topY,'#e91e8c','#fff3f8');
      g.classList.add('a3-placed');
      svg.appendChild(g);
    });
  },

  _renderTray(){
    const tray=$id('s3-tray');
    Array.from(tray.children).forEach(c=>{
      if(!c.classList.contains('piece-tray-label')) c.remove();
    });
    if(this.idx>=this.pieces.length) return;
    const val=this.pieces[this.idx];
    const PW=PR.W, PH=PR.HR+PR.HT;
    for(let i=1;i<this.cfg.n;i++){
      if(this.doneLine[i]) continue;
      const li = this.linesInfo[i];
      if(!li) continue; // droite masquée (showLine1=false sur droite 0 ne s'applique pas ici)
      const wrap=document.createElement('div');
      wrap.style.cssText='display:inline-block;cursor:grab;vertical-align:middle;margin-right:12px;';
      const s=document.createElementNS(SVG,'svg');
      s.setAttribute('width', PW+4); s.setAttribute('height', PH+4);
      s.style.cssText='overflow:visible;display:block;';
      s.appendChild(PR.make(val, (PW+4)/2, 2, '#e91e8c', '#fff3f8'));
      wrap.appendChild(s);
      wrap.addEventListener('mousedown', e=>this._dragPiece(e, val));
      wrap.addEventListener('touchstart', e=>this._dragPiece(e, val), {passive:false});
      wrap.addEventListener('click', ()=>{ this.sel=!this.sel; this._styleTray(); });
      if(this.sel) wrap.classList.add('tray-sel');
      tray.appendChild(wrap);
    }
    // Placement par clic : une pièce choisie, puis un clic sur une droite (sans glisser)
    $id('s3-svg').onclick = (e)=>{
      if(!this.sel || this.idx>=this.pieces.length) return;
      if(!$id('s3-next').classList.contains('hidden')) return; // réponse validée : figée
      this._place(e.clientX, e.clientY, this.pieces[this.idx]);
    };
  },

  _styleTray(){
    $id('s3-tray').querySelectorAll('div').forEach(w=>w.classList.toggle('tray-sel', !!this.sel));
  },

  // Dépose la valeur sur la droite la plus proche du point (cx, cy) ; commun au glisser et au clic
  _place(cx, cy, val){
    const svg=$id('s3-svg');
    const r=svg.getBoundingClientRect();
    const sx=(cx-r.left)/View.sc;
    const sy=(cy-r.top)/View.sc;
    let best=-1, bestD=60;
    this.linesInfo.forEach((li,i)=>{
      if(i===0) return;
      if(!li) return;
      if(this.doneLine[i]) return;
      const d=Math.abs(sy-li.y);
      if(d<bestD){ bestD=d; best=i; }
    });
    if(best<0) return;
    const li=this.linesInfo[best];
    if(val>li.end) return;
    const v=NL.x2v(sx, li.start, li.end, li.ml, li.lw, Math.min(1, li.step));
    this.placed[this.idx][best]=v;
    this.doneLine[best]=true;
    this._renderAllPlaced(svg);
    this._renderTray();
    this._syncSliders();
  },

  _dragPiece(e, val){
    e.preventDefault();
    const PW=PR.W, PH=PR.HR+PR.HT;
    const floatDiv=document.createElement('div');
    floatDiv.style.cssText='position:fixed;pointer-events:none;z-index:200;zoom:'+View.sc+';';
    const floatSvg=document.createElementNS(SVG,'svg');
    floatSvg.setAttribute('width', PW+4); floatSvg.setAttribute('height', PH+4);
    floatSvg.style.cssText='overflow:visible;display:block;';
    floatSvg.appendChild(PR.make(val, (PW+4)/2, 2, '#e91e8c', '#fff3f8'));
    floatDiv.appendChild(floatSvg);
    document.body.appendChild(floatDiv);

    const move=(ev)=>{
      ev.preventDefault();
      const[cx,cy]=getClientXY(ev);
      floatDiv.style.left=(cx/View.sc - (PW+4)/2)+'px';
      floatDiv.style.top =(cy/View.sc - PH - 2)+'px';
    };

    const up=(ev)=>{
      document.removeEventListener('mousemove',move);
      document.removeEventListener('mouseup',up);
      document.removeEventListener('touchmove',move);
      document.removeEventListener('touchend',up);
      floatDiv.remove();
      const[cx,cy]=getClientXY(ev);
      this._place(cx, cy, val);
    };

    document.addEventListener('mousemove',move,{passive:false});
    document.addEventListener('mouseup',up);
    document.addEventListener('touchmove',move,{passive:false});
    document.addEventListener('touchend',up);
    move(e);
  },

  validate(){
    if(this.idx>=this.pieces.length) return;
    const val=this.pieces[this.idx];
    const svg=$id('s3-svg');
    this.linesInfo.forEach((li,i)=>{
      if(i===0) return;
      if(!li) return;
      if(val>li.end) return;
      const cx=NL.v2x(val,li.start,li.end,li.ml,li.lw);
      const vl=svgEl('line',{x1:cx,y1:li.y-22,x2:cx,y2:li.y+22,stroke:'#e91e8c','stroke-width':'2',
        'stroke-dasharray':'5,3',class:'correct-mark3 blink'});
      svg.appendChild(vl);
      const lbl=svgEl('text',{x:cx,y:li.y+50,'text-anchor':'middle','font-size':'18','font-weight':'bold',
        fill:'#c2185b',class:'correct-mark3 blink'});
      lbl.textContent=val; svg.appendChild(lbl);
    });
    const fb=$id('s3-fb');
    fb.classList.remove('hidden');
    fb.textContent='Bonne(s) position(s) indiquée(s) en rose ↑';
    fb.style.color='#c2185b';
    $id('s3-validate').classList.add('hidden');
    $id('s3-next').classList.remove('hidden');
  },

  next(){
    this.idx++;
    this.sel=false; this.kb={};
    this.doneLine=this.cfg.lines.map(()=>false);
    if(this.idx>=this.pieces.length){ $id('end-overlay').classList.remove('hidden'); return; }
    this._reset();
    this._renderLines();
    this._renderTray();
    this._updateProgress();
  },

  _updateProgress(){
    $id('s3-prog').textContent=`Nombre ${this.idx+1} / ${this.pieces.length}`;
    const val=this.pieces[this.idx];
    const nAdd=this.cfg.n-1;
    $id('s3-info').textContent=`Place le nombre ${val||''} sur chaque droite (${nAdd} pièce${nAdd>1?'s':''})`;
  }
};

// ─────────────────────────────────────────────────
// CONSIGNES – relire / écouter (activées par l'élève)
// ─────────────────────────────────────────────────
const Help = {
  lines: [],
  _lastFocus: null,
  _speaking: false,

  // Consignes par défaut : un verbe d'action par ligne.
  DEFAULTS: {
    1: [
      'Regarde le nombre de la pièce.',
      'Repère le début et la fin de la droite.',
      'Glisse la pièce à l\'endroit estimé.',
      'Clique sur « Valider ».',
      'Compare ta place avec la bonne position.',
      'Clique sur « Suivant ».'
    ],
    2: [
      'Regarde la droite 1.',
      'Prends un bloc dans la réserve.',
      'Glisse le bloc sur une droite.',
      'Répète avec un autre bloc.',
      'Clique sur « Terminer ».',
      'Clique sur « Recommencer » pour essayer à nouveau.'
    ],
    3: [
      'Lis le nombre indiqué.',
      'Regarde la droite 1 de référence.',
      'Glisse une pièce sur chaque droite.',
      'Clique sur « Valider ».',
      'Compare avec les positions en rose.',
      'Clique sur « Suivant ».'
    ]
  },

  // Texte saisi par l'enseignant (une consigne par ligne). Vide = aucune consigne :
  // les consignes suggérées ne sont jamais appliquées sans action de l'enseignant.
  forAct(act){
    return ($id('a'+act+'-consignes')?.value || '').split('\n')
      .map(s=>s.trim()).filter(Boolean).slice(0,10);
  },

  setForLaunch(act){
    this.stop();
    this.lines = this.forAct(act);
    // Sans consigne saisie, les boutons élève sont masqués.
    document.querySelector('.help-bar')?.classList.toggle('hidden', this.lines.length === 0);
  },

  mountTeacher(){
    const placeholders = {
      1: 'Ex. : Regarde le nombre de la pièce.\nGlisse la pièce à l’endroit estimé.\nClique sur « Valider ».',
      2: 'Ex. : Prends un bloc dans la réserve.\nGlisse le bloc sur une droite.\nClique sur « Terminer ».',
      3: 'Ex. : Lis le nombre indiqué.\nGlisse une pièce sur chaque droite.\nClique sur « Valider ».'
    };
    [1,2,3].forEach(a=>{
      const anchor = $id('a'+a+'-prev')?.closest('.cfg-box');
      if(!anchor) return;
      const box = document.createElement('div');
      box.className = 'cfg-box';
      box.style.marginTop = '14px';
      const h = document.createElement('h3');
      h.textContent = 'Consignes pour l’élève';
      const lab = document.createElement('label');
      lab.setAttribute('for','a'+a+'-consignes');
      lab.style.cssText = 'font-size:.85rem;font-weight:600;color:#555;display:block;margin-bottom:4px;';
      lab.textContent = 'Une consigne par ligne, commence chaque ligne par un verbe d’action (max 10)';
      const ta = document.createElement('textarea');
      ta.id = 'a'+a+'-consignes';
      ta.className = 'cfg-textarea';
      ta.placeholder = placeholders[a];
      const hint = document.createElement('p');
      hint.className = 'cfg-hint';
      hint.textContent = 'Laisse vide : aucune consigne n’est affichée à l’élève. Sinon, l’élève les relit avec le bouton « Relire les consignes » et peut les écouter à voix haute. Utilise tes mots habituels : c’est ton apport qui rend l’activité utile.';
      const ins = document.createElement('button');
      ins.type = 'button';
      ins.className = 'btn btn-grey btn-sm';
      ins.style.marginTop = '8px';
      ins.textContent = 'Insérer les consignes suggérées';
      ins.addEventListener('click', ()=>{
        if(ta.value.trim() && !confirm('Remplacer le texte actuel par les consignes suggérées ?')) return;
        ta.value = this.DEFAULTS[a].join('\n');
      });
      box.append(h, lab, ta, hint, ins);
      anchor.before(box);
    });
  },

  _render(){
    const ul = $id('help-list'); ul.innerHTML = '';
    this.lines.forEach(t=>{
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    });
    const ok = 'speechSynthesis' in window;
    $id('help-play').classList.toggle('hidden', !ok);
    $id('help-stop').classList.toggle('hidden', !ok);
    $id('help-nosound').classList.toggle('hidden', ok);
    $id('help-listen').classList.toggle('hidden', !ok);
  },

  open(){
    const active = document.activeElement;
    this._lastFocus = (active && !$id('help-overlay').contains(active)) ? active : $id('help-open');
    this._render();
    $id('help-overlay').classList.remove('hidden');
    $id('help-close').focus();
  },

  close(){
    this.stop();
    $id('help-overlay').classList.add('hidden');
    if(this._lastFocus && this._lastFocus.focus) this._lastFocus.focus();
  },

  // Ouvre la fenêtre et lit les consignes ligne par ligne, avec surlignage.
  listen(){
    if(!('speechSynthesis' in window)) return;
    if($id('help-overlay').classList.contains('hidden')) this.open();
    this.stop();
    const items = Array.from($id('help-list').children);
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v=>v.lang==='fr-BE') || voices.find(v=>v.lang && v.lang.startsWith('fr'));
    this._speaking = true;
    this.lines.forEach((txt,i)=>{
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = voice ? voice.lang : 'fr-FR';
      if(voice) u.voice = voice;
      u.rate = 0.85;
      u.onstart = ()=>{ items.forEach(li=>li.classList.remove('reading')); items[i]?.classList.add('reading'); };
      u.onend = ()=>{ items[i]?.classList.remove('reading'); };
      window.speechSynthesis.speak(u);
    });
  },

  stop(){
    if('speechSynthesis' in window) window.speechSynthesis.cancel();
    this._speaking = false;
    document.querySelectorAll('#help-list li.reading').forEach(li=>li.classList.remove('reading'));
  }
};

// ─────────────────────────────────────────────────
// ATELIERS SUGGÉRÉS (facultatifs, pré-remplissent le formulaire)
// ─────────────────────────────────────────────────
const Ateliers = {
  niveau: 'P1-P2',

  mount(){
    const side = document.querySelector('.t-side');
    const sections = side?.querySelectorAll('.side-section');
    if(!side || !sections || sections.length < 2) return;
    const sec = document.createElement('div');
    sec.className = 'side-section';
    sec.innerHTML = `
      <h3>Ateliers suggérés (facultatif)</h3>
      <label for="at-niveau" style="font-size:.8rem;font-weight:600;color:#555;">Niveau</label>
      <select id="at-niveau" style="width:100%;padding:6px 8px;margin:4px 0 8px;border:1px solid var(--border);border-radius:4px;">
        <option>P1-P2</option><option>P3-P4</option><option>P5-P6</option>
      </select>
      <label for="at-liste" style="font-size:.8rem;font-weight:600;color:#555;">Atelier (pour l'activité choisie)</label>
      <select id="at-liste" style="width:100%;padding:6px 8px;margin:4px 0 8px;border:1px solid var(--border);border-radius:4px;"></select>
      <p class="cfg-hint" id="at-ref"></p>
      <details class="cfg-hint" style="margin-top:6px;"><summary style="cursor:pointer;font-weight:600;font-size:.9rem;">Appui RISS (afficher)</summary><p id="at-riss" style="margin-top:6px;"></p></details>
      <button type="button" class="btn btn-grey btn-sm btn-full" id="at-load" style="margin-top:8px;">Charger cette suggestion</button>
      <p class="cfg-hint">Remplit le formulaire et les consignes. Tu peux tout modifier avant de lancer : rien n'est imposé. Personnalise les nombres avec ceux de ta classe.</p>`;
    sections[1].before(sec);
    $id('at-niveau').addEventListener('change', e=>{ this.niveau = e.target.value; this.refresh(); });
    $id('at-liste').addEventListener('change', ()=>this._showRef());
    $id('at-load').addEventListener('click', ()=>this.load());
    this.refresh();
  },

  _current(){
    return ATELIERS.filter(a=>a.act===T.act && a.niveau===this.niveau);
  },

  refresh(){
    const sel = $id('at-liste'); if(!sel) return;
    sel.innerHTML = '';
    this._current().forEach((a,i)=>{
      const o = document.createElement('option');
      o.value = i; o.textContent = a.titre;
      sel.appendChild(o);
    });
    this._showRef();
  },

  _showRef(){
    const a = this._current()[parseInt($id('at-liste')?.value)||0];
    $id('at-ref').textContent = !a ? '' : (a.ref.startsWith('Extension') ? a.ref : 'Référentiel FWB : ' + a.ref);
    $id('at-riss').textContent = !a ? '' : rissFor(a);
  },

  load(){
    const a = this._current()[parseInt($id('at-liste').value)||0];
    if(!a) return;
    const setPieces = (gridId, values)=>{
      const g = $id(gridId); g.innerHTML = '';
      values.forEach((v,i)=>{ const inp = T._inp(i+1); inp.value = v; g.appendChild(inp); });
    };
    if(a.act===1){
      const c = a.a1;
      $id('a1-start').value = c.start; $id('a1-end').value = c.end; $id('a1-step').value = c.step;
      const all = c.ticks === 'all';
      $id('a1-allticks').checked = all;
      $id('a1-ticklist').value = all ? '' : c.ticks.join(',');
      $id('a1-shownums').value = c.nums;
      $id('a1-everyn').value = c.every || 2;
      T.toggleTicks(1); T.onShowNumsChange(1);
      T.a1Custom();
      setPieces('a1-pgrid', c.pieces);
    } else if(a.act===2){
      const c = a.a2;
      $id('a2-nlines').value = c.n;
      $id('a2-unit').value = c.unit;
      $id('a2-l1start').value = c.l1[0]; $id('a2-l1end').value = c.l1[1];
      $id('a2-l1nums').checked = true;
      T.buildA2Lines();
      c.lines.forEach((l,k)=>{
        const i = k+2;
        $id(`a2-l${i}start`).value = l[0]; $id(`a2-l${i}end`).value = l[1]; $id(`a2-l${i}step`).value = l[2];
        $id(`a2-l${i}nums`).checked = true;
      });
    } else {
      const c = a.a3;
      $id('a3-nlines').value = c.lines.length;
      T.buildA3Lines();
      c.lines.forEach((l,k)=>{
        const i = k+2;
        $id(`a3-l${i}-start`).value = l.start; $id(`a3-l${i}-end`).value = l.end; $id(`a3-l${i}-step`).value = l.step;
        const all = l.ticks === 'all';
        $id(`a3-l${i}-allticks`).checked = all;
        $id(`a3-l${i}-ticklist`).value = all ? '' : l.ticks.join(',');
        $id(`a3-l${i}-shownums`).value = l.nums;
        T.toggleA3Ticks(i); T.onA3ShowNums(i);
      });
      setPieces('a3-pgrid', c.pieces);
    }
    $id('a'+a.act+'-consignes').value = consignesFor(a.act, a.niveau).join('\n');
    T.preview();
  }
};

// ─────────────────────────────────────────────────
// BOOT
// ─────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', ()=>{
  Help.mountTeacher();
  Ateliers.mount();
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && !$id('help-overlay').classList.contains('hidden')) Help.close();
  });
  App.initEase();
  if(supabaseOk){
    App.init();
  } else {
    // Variables Supabase absentes : message clair au lieu d'un écran blanc, boutons de connexion désactivés
    App._err("Connexion indisponible : l'application n'est pas configurée (variables Supabase absentes). Prévenir la personne qui gère l'application.");
    ['l-login-btn','l-signup-btn','l-reset-btn'].forEach(id=>{ const b=$id(id); if(b) b.disabled=true; });
  }
  labelize();
  $id('l-pass').addEventListener('keydown', e=>{ if(e.key==='Enter') App.login(); });
});

// Exposer les modules pour les handlers onclick dans le HTML
window.App = App;
window.T   = T;
window.A1  = A1;
window.A2  = A2;
window.A3  = A3;
window.Help = Help;
