// @ts-nocheck
// Attendee app logic ported as is from attendee-view.html; renders into #att.
import { getGuestInvite, saveGuestProfile } from '@/lib/guest-profile.functions';
import { normaliseLinkedIn } from '@/lib/guest-profile';
import QRCode from 'qrcode';
import { localTime } from '@/lib/checkin';
let started = false;
export function mountAttendee() {
  if (started) { (window as any).__attRoute && (window as any).__attRoute(); return; }
  started = true;

  const EVENT_CODE = '482913';
  const KEY = 'talk-to-your-event:attendee:v1';
  const $a = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const store = {
    get(){ try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
    set(v){ try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} },
    clear(){ try { localStorage.removeItem(KEY); } catch {} }
  };
  const eventName = () => {
    if (st && st.inviteCode && st.evName) return st.evName;
    try { const s = JSON.parse(localStorage.getItem('talk-to-your-event:onboarding:v1') || 'null');
          const n = s && s.fields && s.fields.name; if (n && typeof n === 'string' && n.length < 80) return n; } catch {}
    return 'Founders & Operators Night · NYC';
  };

  // ---------- taxonomy: few, broad, human options ----------
  const TYPES = { founder:'Founder', investor:'Investor', operator:'Operator', engineer:'Engineer', creative:'Creative', recruiter:'Recruiter', student:'Student', mentor:'Mentor / advisor' };
  const FIELDS = { finance:'Finance & trading', fintech:'Fintech', ai:'Data & technology', software:'Software', design:'Design & product', marketing:'Marketing & growth', media:'Media & creators', health:'Health', climate:'Climate', property:'Property', education:'Education', consumer:'Retail & consumer' };
  const NEAR = { finance:['fintech','property'], fintech:['finance','software','ai'], ai:['software','fintech','health','education'], software:['ai','design','fintech','climate'],
                 design:['software','marketing','media'], marketing:['design','media','consumer'], media:['marketing','design','education'], health:['ai'],
                 climate:['software'], property:['finance'], education:['media','ai'], consumer:['marketing'] };
  // each goal names the goal on the other side that completes it
  const GOALS = {
    raise:{ l:'Raise money', e:'💸', pair:'invest', why:(t)=>`You're raising, and ${t} backs deals` },
    invest:{ l:'Find deals to back', e:'📈', pair:'raise', why:(t)=>`You back deals, and ${t} is raising` },
    hire:{ l:'Hire people', e:'🧲', pair:'job', why:(t)=>`You're hiring, and ${t} wants a new role` },
    job:{ l:'Find my next role', e:'🚪', pair:'hire', why:(t)=>`You want a role, and ${t} is hiring` },
    clients:{ l:'Win clients', e:'🤝', pair:'buy', why:(t)=>`You want clients, and ${t} is shopping for help` },
    buy:{ l:'Find a supplier or partner', e:'🛠️', pair:'clients', why:(t)=>`You need help, and ${t} sells exactly that` },
    cofounder:{ l:'Find a cofounder', e:'👯', pair:'cofounder', why:(t)=>`You're both looking for a cofounder` },
    advice:{ l:'Get advice', e:'🧭', pair:'advise', why:(t)=>`You want advice, and ${t} is here to give it` },
    advise:{ l:'Give advice', e:'🎓', pair:'advice', why:(t)=>`You give advice, and ${t} is asking for it` },
    peers:{ l:'Meet peers', e:'☕', pair:'peers', why:(t)=>`You both want to swap notes with peers` }
  };
  // organizer's Networking settings (only when they've added the Networking section)
  const org = () => { try { const s = JSON.parse(localStorage.getItem('talk-to-your-event:onboarding:v1') || 'null'), b = s && s.board;
    return b && (b.modules || []).includes('networking') && b.net ? { ...b.net, slots: migSlots(b.net.slots || []) } : null; } catch { return null; } };
  function syncGoals(){
    for (const k of Object.keys(GOALS)) if (k.startsWith('x:')) delete GOALS[k];
    const o = org(); (o && o.goals || []).forEach(l => { const k = 'x:' + l.toLowerCase();
      GOALS[k] = { l, e:'✨', pair:k, why:() => `You both want to ${l.charAt(0).toLowerCase() + l.slice(1)}` }; });
  }
  const SLOTS = { arrival:'Arrival · 18:30', r1:'First round · 19:00', r2:'Second round · 19:30', late:'Late · 20:15' };
  const OLD_SLOTS = { coffee:'arrival', lunch:'r1', break:'r2', drinks:'late' };
  const migSlots = a => Array.isArray(a) ? a.map(k => OLD_SLOTS[k] || k).filter((k, i, arr) => arr.indexOf(k) === i) : a;
  const SPOTS = ['By the bar','Window corner','Lounge sofas','Near the entrance','Terrace'];

  // ---------- demo attendees (stand-ins for the real opted-in list) ----------
  const PEOPLE = [
    { id:'p1', name:'Amara Okafor', role:'Partner', co:'Hudson Line Ventures', type:'investor', field:'fintech', goals:['invest','advise'], want:['founder'], slots:['arrival','r1'], line:'Pre-seed fintech and trading infra out of Flatiron. Ask me what makes a deck skimmable.' },
    { id:'p2', name:'Leo Brandt', role:'Founder', co:'Tickstream', type:'founder', field:'finance', goals:['raise','hire'], want:['investor','engineer'], slots:['arrival','late'], line:'Real-time market data for retail traders, built in SoHo. Raising a $3M seed.' },
    { id:'p3', name:'Priya Nair', role:'Head of Talent', co:'Series C fintech, Midtown', type:'recruiter', field:'fintech', goals:['hire'], want:['engineer','operator'], slots:['r1','r2'], line:'Hiring 12 engineers and 3 product leads in New York this quarter.' },
    { id:'p4', name:'Tomás Rey', role:'ML Engineer', co:'Freelance', type:'engineer', field:'ai', goals:['job','cofounder'], want:['founder'], slots:['r2','late'], line:'Ex-quant dev at a Midtown hedge fund. Looking for the right founding team.' },
    { id:'p5', name:'Hana Sato', role:'Product Designer', co:'Studio Ena, Brooklyn', type:'creative', field:'design', goals:['clients','peers'], want:['founder','operator'], slots:['arrival','r2'], line:'I make complex products feel simple. Booking Q1 projects.' },
    { id:'p6', name:'Marcus Bell', role:'COO', co:'Ledgerline', type:'operator', field:'fintech', goals:['buy','advise'], want:['creative','engineer'], slots:['r1','late'], line:'Looking for a design partner for our app rebuild. Budget around $120k.' },
    { id:'p7', name:'Zainab Haddad', role:'Angel investor', co:'Ex-Goldman', type:'investor', field:'finance', goals:['invest'], want:['founder'], slots:['late'], line:'Checks of $25k to $50k into trading and wealth tools.' },
    { id:'p8', name:'Jonah Mills', role:'Growth lead', co:'Bowery Labs', type:'operator', field:'marketing', goals:['job','peers'], want:['founder','operator'], slots:['arrival','r1'], line:'Took two NYC apps from 0 to 100k users. Open to my next thing.' },
    { id:'p9', name:'Elif Demir', role:'Founder', co:'CarbonLoop', type:'founder', field:'climate', goals:['raise','advice'], want:['investor','mentor'], slots:['arrival','r2'], line:'Carbon accounting for small businesses. First 40 paying customers across the five boroughs.' },
    { id:'p10', name:'Ravi Menon', role:'Advisor', co:'3x exited founder', type:'mentor', field:'software', goals:['advise','invest'], want:['founder','student'], slots:['r1','r2'], line:'Happy to pressure-test go-to-market and pricing.' },
    { id:'p11', name:'Sofia Lindqvist', role:'MS Financial Engineering', co:'Columbia', type:'student', field:'finance', goals:['job','advice'], want:['mentor','recruiter','operator'], slots:['arrival','r1','r2'], line:'Quant finance student, looking for a summer role on a trading desk.' },
    { id:'p12', name:'Kwame Asante', role:'Founder', co:'Pathwise · Cornell Tech', type:'founder', field:'education', goals:['cofounder','raise'], want:['engineer','investor'], slots:['r2','late'], line:'Teaching financial literacy through short-form video. Need a technical cofounder.' },
    { id:'p13', name:'Chloé Martin', role:'Content creator', co:'420k on YouTube', type:'creative', field:'media', goals:['clients','peers'], want:['founder','operator'], slots:['r1','late'], line:'I explain money to Gen Z from a Bushwick studio. Open to brand partnerships.' },
    { id:'p14', name:'Daniel Cho', role:'Staff Engineer', co:'Canal Street Pay', type:'engineer', field:'fintech', goals:['peers','advise'], want:['engineer','founder'], slots:['arrival','late'], line:'Payments infra. Happy to talk scaling and hiring engineers.' },
    { id:'p15', name:'Ines Duarte', role:'Partner', co:'Bleecker Capital', type:'investor', field:'ai', goals:['invest'], want:['founder'], slots:['arrival','r2'], line:'Leading pre-seed in applied technology, $500k to $1.5M. Bring a demo, not a deck.' },
    { id:'p16', name:'Owen Price', role:'Founder', co:'Stackd · NYU Stern', type:'founder', field:'software', goals:['buy','hire'], want:['creative','engineer','recruiter'], slots:['r1','r2'], line:'Dev tools startup. Need a designer and two engineers.' }
  ];
  const AV = [['oklch(78% .12 290)','#1b1730'],['oklch(80% .12 150)','#0f2a1c'],['oklch(82% .12 85)','#2e2408'],['oklch(78% .12 230)','#0c2033'],['oklch(78% .13 20)','#331212'],['oklch(80% .1 330)','#2c1026']];
  const avs = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const [b, f] = AV[h % AV.length]; return `background:${b};color:${f}`; };
  const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const firstName = n => String(n || '').trim().split(/\s+/)[0] || 'they';

  // ---------- matching: reciprocal, explainable, capped ----------
  // How much does `b` fit what `a` asked for?  Returns { s, why[] } or null if a ruled b out.
  function fit(a, b){
    let s = 0; const why = [];
    for (const g of a.goals) {
      const G = GOALS[g]; if (G && b.goals.includes(G.pair)) { s += 3; why.push({ w:3, t:G.why(firstName(b.name)) }); }
    }
    if (a.want.includes(b.type)) { s += 2; why.push({ w:2, t:`${TYPES[b.type]} is on your list` }); }
    const same = a.field === b.field, near = (NEAR[a.field] || []).includes(b.field);
    if (a.scope === 'field' && !same && !near) return null;          // "stick to my field" is a hard rule
    if (same) { s += 1.5; why.push({ w:1, t:`Both in ${FIELDS[a.field]}` }); }
    else if (near) { s += .75; why.push({ w:.7, t:`${FIELDS[b.field]} sits next to your field` }); }
    return { s, why };
  }
  // demand = how many people this person fits; used to spread attention so investors aren't swamped
  const demand = {};
  function computeDemand(all){ for (const b of all) demand[b.id] = all.filter(a => a.id !== b.id && (fit(a, b) || {}).s >= 3).length; }
  computeDemand(PEOPLE);

  function rank(me){
    const out = [];
    for (const p of PEOPLE) {
      if (st.seen[p.id]) continue;
      const mine = fit(me, p), theirs = fit(p, me);
      if (!mine || !theirs) continue;
      const overlap = p.slots.filter(x => me.slots.includes(x));
      if (!overlap.length) continue;                                   // can't meet = don't show
      // reciprocal: geometric mean so one-sided interest can't win on its own
      let score = Math.sqrt((mine.s + .25) * (theirs.s + .25));
      if (mine.s < 2 || theirs.s < 1) score *= .5;
      score /= 1 + .06 * (demand[p.id] || 0);                          // gentle popularity damping
      const why = [...mine.why, ...theirs.why.filter(r => r.w === 2).map(r => ({ w:r.w - .5, t: r.t.startsWith(TYPES[me.type]) ? `You're the kind of ${TYPES[me.type].toLowerCase()} ${firstName(p.name)} wants to meet` : r.t }))]
        .sort((x, y) => y.w - x.w).map(r => r.t).filter((t, i, arr) => arr.indexOf(t) === i).slice(0, 3);
      out.push({ p, score, why, overlap, mine:mine.s, theirs:theirs.s });
    }
    out.sort((x, y) => y.score - x.score);
    const max = (org() && org().max) || 3;
    const good = out.filter(x => x.score >= 1.2);
    let picks = good.slice(0, Math.max(0, max - 1));
    // one wildcard: someone from a different field who still lines up on goals (only if you're open to it)
    if (me.scope !== 'field') {
      const wild = out.find(x => !picks.includes(x) && x.p.field !== me.field && !(NEAR[me.field] || []).includes(x.p.field) && x.mine >= 3);
      if (wild) picks.push({ ...wild, wild:true });
    }
    if (!picks.some(x => x.wild)) picks = good.slice(0, max);
    return picks.slice(0, max);
  }
  const accepts = (p, me) => (fit(p, me) || { s:0 }).s >= 2;          // demo stand-in for the other person tapping "Meet"

  // ---------- state ----------
  const blank = () => ({ step:'code', me:{ name:'', role:'', co:'', email:'', phone:'', linkedin:'', type:'', field:'', goals:[], want:[], scope:'open', slots:[], line:'' }, optin:null, invited:false, inviteCode:null, eventId:null, evName:null, seen:{}, meets:[], paused:false, view:'deck' });
  let st = Object.assign(blank(), store.get() || {});
  st.me = Object.assign(blank().me, st.me || {});
  st.me.slots = migSlots(st.me.slots || []);
  (st.meets || []).forEach(x => { if (OLD_SLOTS[x.slot]) { x.slot = OLD_SLOTS[x.slot]; x.time = null; } });
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
  const liOk = m => normaliseLinkedIn(m.linkedin) !== null;
  const youOk = m => !!(m.name.trim() && m.type && emailOk(m.email) && liOk(m));
  const youNote = m => m.email && !emailOk(m.email) ? 'Check your email address.' : !liOk(m) ? 'Check your LinkedIn link.' : "We'll send your matches here.";
  // invite guests only: save answers to the guest's profile, fire and forget with one quiet retry
  const sync = () => {
    if (!st.inviteCode) return;
    const m = st.me, data = { inviteCode: st.inviteCode, answers: { name: m.name.trim(), role: m.role, co: m.co, phone: m.phone, linkedin: m.linkedin || '',
      type: m.type, field: m.field, goals: m.goals.slice(0, 2), want: m.want.slice(0, 3), scope: m.scope, slots: m.slots, line: (m.line || '').slice(0, 90), optin: st.optin } };
    if (!data.answers.name) return;
    const run = n => saveGuestProfile({ data }).catch(() => { if (n) setTimeout(() => run(n - 1), 3000); });
    run(1);
  };
  const inviteParam = () => { const q = new URLSearchParams(location.search).get('invite'); if (q != null) return q;
    const h = location.hash.split('?')[1]; return h ? new URLSearchParams(h).get('invite') : null; };
  const save = () => store.set(st);
  const go = step => { st.step = step; save(); paint(); window.scrollTo(0, 0); };

  const PROFILE_STEPS = ['you','field','goals','want','when'];
  let ui_li = false;
  let guestPass = null;
  let externalEntry = true;
  const hasPass = () => st.inviteCode && guestPass && !externalEntry;
  let passReturn = 'welcome';
  let passImage = '';
  let passError = '';
  let passRequest = 0;
  async function openPass() {
    if (!hasPass()) return;
    keepInputs();
    if (st.step !== 'pass') passReturn = st.step;
    const invite = st.inviteCode;
    const request = ++passRequest;
    passError = ''; passImage = ''; go('pass');
    try {
      const res = await getGuestInvite({ data: { inviteCode: invite } });
      if (request !== passRequest || st.inviteCode !== invite || st.step !== 'pass') return;
      if (!res.found) throw new Error('pass');
      externalEntry = res.externalEntry;
      if (externalEntry) { guestPass = null; go(passReturn === 'pass' ? 'welcome' : passReturn); return; }
      guestPass = res.guest;
      passImage = await QRCode.toDataURL('RPL1:' + guestPass.checkin_token, { width: 320, margin: 4, errorCorrectionLevel: 'M' });
      if (request !== passRequest || st.step !== 'pass') return;
      paint();
    } catch {
      if (request !== passRequest || st.step !== 'pass') return;
      passError = 'Could not load your pass. Go back and try again.'; paint();
    }
  }
  const root = () => $a('att');

  function top(){
    const inEvent = st.step !== 'code';
    const right = st.step === 'code' ? `<a class="att-link mode" href="/onboarding">Switch to organizer mode</a>`
      : st.step === 'pass' ? `<button class="att-link" type="button" data-a="pass-back">Back</button>`
      : PROFILE_STEPS.includes(st.step) ? `<button class="att-link" type="button" data-a="back">Back</button>`
      : st.step === 'matches' ? `<button class="att-link" type="button" data-a="edit">Edit profile</button>` : `<button class="att-link" type="button" data-a="leave">Leave event</button>`;
    const i = PROFILE_STEPS.indexOf(st.step);
    return `<div class="att-top"><div class="att-ev">${inEvent ? `<span class="dot"></span><b>${esc(eventName())}</b>` : `<span>Attendee app</span>`}</div>${right}</div>
      ${i >= 0 ? `<div class="att-steps" aria-label="Step ${i + 1} of ${PROFILE_STEPS.length}">${PROFILE_STEPS.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  }

  // section subheading: title on the left, a small hint or live counter on the right
  const sec = (title, hint, full) => `<div class="att-sec"><h2>${title}</h2>${hint ? `<span class="${full ? 'full' : ''}">${hint}</span>` : ''}</div>`;
  const chip = (group, val, label, on, disabled, emoji) =>
    `<button type="button" class="att-chip${on ? ' on' : ''}" data-g="${group}" data-v="${val}" aria-pressed="${on}" ${disabled ? 'aria-disabled="true"' : ''}>${emoji ? `<span class="e">${emoji}</span>` : ''}${esc(label)}</button>`;

  const VIEWS = {
    pass(){
      if (!hasPass()) return VIEWS.welcome();
      return `<div class="att-body att-pass"><div class="att-kicker">My pass</div><h1>${esc(eventName())}</h1><p class="att-sub">${esc(guestPass?.name || st.me.name)}</p>
        <div class="att-pass-square">${passImage ? `<img src="${passImage}" width="320" height="320" alt="Guest door pass QR code">` : `<p role="status">${passError || 'Loading your pass…'}</p>`}</div>
        <p class="att-sub">Show this at the door</p>${guestPass?.checked_in_at ? `<p class="att-pass-time">Checked in at ${esc(localTime(guestPass.checked_in_at))}</p>` : ''}
        <div class="att-foot"><button class="att-btn ghost" type="button" data-a="pass-back">Back</button></div></div>`;
    },
    code(){
      return `<div class="att-body">
        <div class="att-kicker">Welcome</div>
        <h1>Enter your <em>event code</em></h1>
        <p class="att-sub">It's the 6 digits on your ticket, badge or the screen at the door.</p>
        <div class="att-code" id="attCode">${[0,1,2,3,4,5].map(i => `${i === 3 ? '<span class="gap"></span>' : ''}<input inputmode="numeric" autocomplete="one-time-code" maxlength="1" aria-label="Digit ${i + 1}" data-i="${i}">`).join('')}</div>
        <div class="att-err" id="attErr" role="alert"></div>
        <p class="att-hint">Demo code: <button type="button" data-a="democode">482 913</button></p>
        <div class="att-foot"><p class="att-note">No account or password. Your code works for this event only.</p></div>
      </div>`;
    },
    welcome(){
      if (org() && org().on === false) return `<div class="att-body">
        <div class="att-kicker">You're in</div>
        <h1>Welcome to <em>${esc(eventName())}.</em></h1>
        <p class="att-sub">Matchmaking isn't running at this event, so just enjoy the room. Say hi to someone new.</p>
        <div class="att-foot"><p class="att-note">The organizer can turn matchmaking on at any time.</p></div></div>`;
      return `<div class="att-body">
        <div class="att-kicker">You're in</div>
        <h1>Let's find <em>your people.</em></h1>
        ${st.invited ? `<p class="att-sub">You're invited to ${esc(eventName())}. Set up your profile now and get your matches before the night.</p>` : ''}
        <p class="att-sub">Everyone in this room came for a reason. Tell us yours, and we'll introduce you to people who'd love to meet you too.</p>
        <ul class="att-bul">
          <li><span class="n">1</span><div><strong>Share why you're here</strong><small>A few taps about you and what you're hoping for.</small></div></li>
          <li><span class="n">2</span><div><strong>Meet your matches</strong><small>A small group picked for you, each with a reason.</small></div></li>
          <li><span class="n">3</span><div><strong>Say hi</strong><small>When it's a yes both ways, we'll find you a time and a spot.</small></div></li>
        </ul>
        <div class="att-foot">
          <button class="att-btn" type="button" data-a="optin">Find my people</button>
          <button class="att-btn ghost" type="button" data-a="optout">Maybe later</button>
          <p class="att-note">Only fellow attendees using matchmaking can see you. Switch it off anytime.</p>
        </div></div>`;
    },
    you(){
      const m = st.me, ok = youOk(m);
      return `<div class="att-body">
        <h1>Who are you?</h1>
        <p class="att-sub">This is what people see on your card.</p>
        ${false && m.li ? `<div class="att-li-ok"><span class="att-av sm" style="${avs(m.name)}">${ini(m.name)}<i class="b">in</i></span>
            <div><b>Connected to LinkedIn</b><small>Name and photo added. Just add your role.</small></div>
            <button class="att-link" type="button" data-a="li-undo">Undo</button></div>`
          : `<button class="att-li" type="button" data-a="li" ${ui_li ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect width="24" height="24" rx="4" fill="#fff"/><path fill="#0A66C2" d="M7.1 9.5H4.6V19h2.5V9.5zM5.9 5.2a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9zM19.4 13.6c0-2.6-1.4-4.3-3.7-4.3-1.3 0-2.2.7-2.6 1.4V9.5h-2.4V19h2.5v-4.9c0-1.3.4-2.4 1.8-2.4 1.3 0 1.9 1.1 1.9 2.5V19h2.5v-5.4z"/></svg><span>${ui_li ? 'Connecting…' : 'Fill in with LinkedIn'}</span></button>
             <div class="att-or"><span>or type it in</span></div>`.replace(/[\s\S]*/, '')}
        ${sec('Your details', '')}
        <div class="att-field" style="margin-top:0">
          <input id="attName" placeholder="Your name" value="${esc(m.name)}" autocomplete="name" aria-label="Your name">
          <input id="attRole" placeholder="Role (e.g. Founder, Analyst)" ${m.li && !m.role ? 'autofocus' : ''} value="${esc(m.role)}" aria-label="Role">
          <input id="attCo" placeholder="Company or school (optional)" value="${esc(m.co)}" aria-label="Company or school">
          <input id="attEmail" type="email" inputmode="email" placeholder="Email" value="${esc(m.email)}" autocomplete="email" aria-label="Email" required ${st.inviteCode ? 'readonly' : ''}>
          <input id="attPhone" type="tel" inputmode="tel" placeholder="Phone (optional)" value="${esc(m.phone)}" autocomplete="tel" aria-label="Phone">
          <input id="attLi" type="url" inputmode="url" placeholder="LinkedIn profile link (optional)" value="${esc(m.linkedin)}" aria-label="LinkedIn profile link">
        </div>
        <p class="att-note" id="attEmailNote" style="margin-top:8px">${youNote(m)}</p>
        ${sec('What describes you best?', 'Pick 1')}
        <div class="att-chips">${Object.entries(TYPES).map(([k, l]) => chip('type', k, l, m.type === k)).join('')}</div>
        <div class="att-foot"><button class="att-btn" type="button" data-a="next" ${ok ? '' : 'disabled'}>Continue</button></div></div>`;
    },
    field(){
      const m = st.me;
      return `<div class="att-body">
        <h1>What's your <em>field</em>?</h1>
        <p class="att-sub">Pick the closest one. It helps people in the same world find each other.</p>
        ${sec('Your field', 'Pick 1')}<div class="att-chips">${Object.entries(FIELDS).map(([k, l]) => chip('field', k, l, m.field === k)).join('')}</div>
        <div class="att-foot"><button class="att-btn" type="button" data-a="next" ${m.field ? '' : 'disabled'}>Continue</button></div></div>`;
    },
    goals(){
      const m = st.me, full = m.goals.length >= 2;
      return `<div class="att-body">
        <h1>What are you <em>here for</em> today?</h1>
        <p class="att-sub">This drives matching most. We pair asks with offers. Someone raising meets someone investing.</p>
        ${sec('Your goals for today', `${m.goals.length} of 2 picked`, full)}
        <div class="att-chips">${Object.entries(GOALS).map(([k, g]) => chip('goals', k, g.l, m.goals.includes(k), full && !m.goals.includes(k), g.e)).join('')}</div>
        <div class="att-foot"><button class="att-btn" type="button" data-a="next" ${m.goals.length ? '' : 'disabled'}>Continue</button></div></div>`;
    },
    want(){
      const m = st.me, full = m.want.length >= 3;
      return `<div class="att-body">
        <h1>Who do you want to <em>meet</em>?</h1>
        <p class="att-sub">Pick the kinds of people you're after.</p>
        ${sec('Kinds of people', `${m.want.length} of 3 picked`, full)}
        <div class="att-chips">${Object.entries(TYPES).map(([k, l]) => chip('want', k, l, m.want.includes(k), full && !m.want.includes(k))).join('')}</div>
        ${sec('From which fields?', '')}
        <div class="att-seg" role="radiogroup" aria-label="Field range">
          <button type="button" role="radio" data-scope="field" class="${m.scope === 'field' ? 'on' : ''}" aria-checked="${m.scope === 'field'}">Mine + nearby</button>
          <button type="button" role="radio" data-scope="open" class="${m.scope === 'open' ? 'on' : ''}" aria-checked="${m.scope === 'open'}">Open to any field</button>
        </div>
        <div class="att-foot"><button class="att-btn" type="button" data-a="next" ${m.want.length ? '' : 'disabled'}>Continue</button></div></div>`;
    },
    when(){
      const m = st.me;
      return `<div class="att-body">
        <h1>When are you <em>free</em> tonight?</h1>
        <p class="att-sub">The night runs in short rounds. We only suggest people you can actually catch.</p>
        ${sec('Your free rounds', `${m.slots.length} picked`)}<div class="att-chips">${Object.entries(SLOTS).filter(([k]) => !org() || org().slots.includes(k)).map(([k, l]) => chip('slots', k, l, m.slots.includes(k))).join('')}</div>
        ${sec('About you', 'Optional')}
        <div class="att-field" style="margin-top:0">
          <input id="attLine" maxlength="90" placeholder="“Ask me about…” in one line" value="${esc(m.line)}" aria-label="One line about you">
        </div>
        <div class="att-foot"><button class="att-btn" type="button" data-a="finish" ${m.slots.length ? '' : 'disabled'}>Show my matches</button>
          <p class="att-note">Matches go to ${esc(m.email)}${m.phone ? ` · ${esc(m.phone)}` : ''}. You can change any of this later.</p></div></div>`;
    },
    info(){
      return `<div class="att-body">
        <div class="att-kicker">You're all set</div>
        <h1>Enjoy <em>${esc(eventName())}</em></h1>
        <p class="att-sub">Matchmaking is off, so nobody can see your profile. If you change your mind, it takes about a minute.</p>
        <div class="att-foot"><button class="att-btn" type="button" data-a="optin">Turn on matchmaking</button></div></div>`;
    },
    matches(){
      const me = st.me, list = st.paused ? [] : rank(me), c = list[0], next = list[1];
      const confirmed = st.meets.filter(x => x.ok).length;
      const tabs = `<div class="att-tabs" role="tablist">
        <button type="button" role="tab" data-view="deck" class="${st.view === 'deck' ? 'on' : ''}" aria-selected="${st.view === 'deck'}">Suggestions</button>
        <button type="button" role="tab" data-view="meets" class="${st.view === 'meets' ? 'on' : ''}" aria-selected="${st.view === 'meets'}">My meetings${confirmed ? `<span class="c">${confirmed}</span>` : ''}</button>${hasPass() ? '<button type="button" role="tab" data-a="show-pass" aria-selected="false">My pass</button>' : ''}</div>`;
      if (st.view === 'meets') return `<div class="att-body" style="padding-top:8px">${tabs}${meetsHTML()}</div>`;
      let body;
      if (st.paused) body = `<div class="att-empty"><b>Matchmaking paused</b>You're hidden from suggestions. Turn it back on below whenever you like.</div>`;
      else if (!c) body = `<div class="att-empty"><b>That's everyone for now</b>We keep the list short on purpose. New people show up as more attendees opt in${me.scope === 'field' ? '. Or widen to “Open to any field”' : ''}.</div>`;
      else {
        const p = c.p;
        body = `<div class="att-deck">
          <article class="att-pcard${next ? ' stacked' : ''}" id="attCard" aria-label="${esc(p.name)}">
                        ${c.wild ? '<span class="att-wild">Wildcard</span>' : ''}
            <div class="att-who"><span class="att-av" style="${avs(p.name)}">${ini(p.name)}</span>
              <div><h2>${esc(p.name)}</h2><p>${esc(p.role)}${p.co ? ` · ${esc(p.co)}` : ''}</p></div></div>
            <div class="att-tags"><span class="att-tag">${TYPES[p.type]}</span><span class="att-tag">${FIELDS[p.field]}</span>${p.goals.map(g => `<span class="att-tag k">${GOALS[g].e} ${GOALS[g].l}</span>`).join('')}</div>
            ${p.line ? `<p class="att-line">${esc(p.line)}</p>` : ''}
            <div class="att-why"><h3><span>Why you two</span><span>Free: ${c.overlap.map(s => SLOTS[s].split(' · ')[0]).join(', ')}</span></h3>
              <ul>${(c.why.length ? c.why : ['Different world, same goals. Worth 10 minutes']).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
            <div class="att-acts">
              <button class="att-btn ghost" type="button" data-a="pass" data-id="${p.id}">Pass</button>
              <button class="att-btn" type="button" data-a="meet" data-id="${p.id}">Meet</button>
            </div>
          </article>
          <p class="att-left">${list.length} suggestion${list.length === 1 ? '' : 's'} left · swipe or use ← →</p>
        </div>`;
      }
      return `<div class="att-body" style="padding-top:8px">${tabs}${body}
        <p class="att-note" style="margin-top:12px">Your contact: ${esc(me.email)}${me.phone ? ` · ${esc(me.phone)}` : ''}</p>
        <div class="att-pause"><div>Matchmaking ${st.paused ? 'paused' : 'on'}<small>${st.paused ? 'Nobody new will see you' : 'Visible only to people who opted in'}</small></div>
          <button class="att-sw" type="button" role="switch" aria-checked="${!st.paused}" aria-label="Matchmaking" data-a="pause"></button></div>
        <details class="att-how"><summary>How are these picked? ▾</summary>
          <ol><li>Both of you have to fit each other, not just one side.</li>
          <li>Goals count most: asks meet offers (raising ↔ investing, hiring ↔ job-hunting).</li>
          <li>Then the kind of person each of you asked for, then your field.</li>
          <li>You only see people free at the same time as you.</li>
          <li>Busy people (like investors) are spread out so nobody gets swamped.</li></ol></details>
      </div>`;
    }
  };

  function meetsHTML(){
    if (!st.meets.length) return `<div class="att-empty"><b>No meetings yet</b>Tap Meet on a suggestion. When they say yes too, it lands here with a time and place.</div>`;
    return `<div style="margin-top:8px">${st.meets.map(x => { const p = PEOPLE.find(q => q.id === x.id); if (!p) return '';
      return `<div class="att-meet"><span class="att-av sm" style="${avs(p.name)}">${ini(p.name)}</span>
        <div class="t"><b>${esc(p.name)}</b><p>${x.ok ? `${esc(x.time || SLOTS[x.slot])} · ${esc(x.spot)}` : `${esc(p.role)} · waiting for their reply`}</p></div>
        <span class="att-st ${x.ok ? 'ok' : 'wait'}">${x.ok ? 'Confirmed' : 'Sent'}</span></div>`; }).join('')}</div>`;
  }

  function paint(){
    const r = root(); if (!r) return;
    syncGoals();
    const v = VIEWS[st.step] || VIEWS.code;
    r.innerHTML = `<div class="att-in">${top()}${v()}${st.step !== 'code' ? `<div class="att-pass-links">${hasPass() && st.step !== 'pass' ? '<button class="att-link mode" type="button" data-a="show-pass">My pass</button>' : ''}<a class="att-link mode" href="/onboarding">Switch to organizer mode</a></div>` : ''}</div>`;
    document.title = st.step === 'matches' ? `Matches · ${eventName()}` : `Join · ${eventName()}`;
    if (st.step === 'code') wireCode();
    if (st.step === 'matches') wireSwipe();
  }

  // ---------- code entry ----------
  function wireCode(){
    const box = $a('attCode'), ins = [...box.querySelectorAll('input')];
    const val = () => ins.map(i => i.value).join('');
    const check = () => {
      if (val().length < 6) return;
      if (val() === EVENT_CODE) { st.code = val(); go('welcome'); }
      else { $a('attErr').textContent = "That code doesn't match an event. Check your ticket and try again.";
             box.classList.remove('bad'); void box.offsetWidth; box.classList.add('bad'); ins.forEach(i => i.value = ''); ins[0].focus(); }
    };
    const fill = (from, digits) => { digits.split('').forEach((d, k) => { if (ins[from + k]) ins[from + k].value = d; }); ins[Math.min(5, from + digits.length)].focus(); check(); };
    ins.forEach((inp, i) => {
      inp.addEventListener('input', () => { const d = inp.value.replace(/\D/g, ''); $a('attErr').textContent = '';
        if (d.length > 1) return fill(i, d.slice(0, 6 - i)); inp.value = d; if (d && i < 5) ins[i + 1].focus(); check(); });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !inp.value && i > 0) { ins[i - 1].value = ''; ins[i - 1].focus(); e.preventDefault(); }
        if (e.key === 'ArrowLeft' && i > 0) ins[i - 1].focus();
        if (e.key === 'ArrowRight' && i < 5) ins[i + 1].focus();
      });
      inp.addEventListener('paste', e => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, ''); if (d) { e.preventDefault(); fill(0, d.slice(0, 6)); } });
    });
    setTimeout(() => ins[0].focus(), 50);
    window.__attFill = () => fill(0, EVENT_CODE);
  }

  // ---------- swipe (pointer) + keyboard ----------
  function wireSwipe(){
    const card = $a('attCard'); if (!card) return;
    let x0 = null, dx = 0;
    card.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); card.style.transition = 'none'; });
    card.addEventListener('pointermove', e => { if (x0 === null) return; dx = e.clientX - x0; card.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)`; });
    const end = () => { if (x0 === null) return; x0 = null; card.style.transition = 'transform .2s';
      if (Math.abs(dx) > 90) decide(card.querySelector('[data-a="meet"]').dataset.id, dx > 0); else card.style.transform = ''; };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  }

  function decide(id, meet){
    const card = $a('attCard');
    st.seen[id] = meet ? 'meet' : 'pass';
    let pop = null;
    if (meet) {
      const p = PEOPLE.find(q => q.id === id);
      // book the shared break with the fewest meetings so far, in 15-minute blocks, so nothing double-books
      const used = s => st.meets.filter(x => x.ok && x.slot === s).length;
      const slot = p.slots.filter(s => st.me.slots.includes(s)).sort((x, y) => used(x) - used(y))[0];
      const [hh, mm] = SLOTS[slot].split(' · ')[1].split(':').map(Number), t = hh * 60 + mm + 15 * used(slot);
      const time = `${SLOTS[slot].split(' · ')[0]} · ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      const ok = accepts(p, st.me);
      const spot = SPOTS[st.meets.length % SPOTS.length];
      st.meets.push({ id, ok, slot, time, spot });
      pop = { p, ok, time, spot };
    }
    save();
    const after = () => { paint(); if (pop) toast(pop); };
    if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) { card.style.transform = ''; card.classList.add(meet ? 'out-r' : 'out-l'); setTimeout(after, 260); }
    else after();
  }

  function toast({ p, ok, time, spot }){
    const el = document.createElement('div'); el.className = 'att-toast'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="box">
      <div class="pair"><span class="att-av" style="${avs(st.me.name)}">${ini(st.me.name)}</span><span class="att-av" style="${avs(p.name)}">${ini(p.name)}</span></div>
      ${ok ? `<h2>It's a match</h2><p>You and ${esc(firstName(p.name))} both want to meet.</p>
        <div class="slot"><b>${esc(time)}</b>${esc(spot)}</div>`
           : `<h2>Request sent</h2><p>We'll let you know if ${esc(firstName(p.name))} says yes. They won't see that you asked unless they do.</p>`}
      <button class="att-btn" type="button">${ok ? 'Add to my meetings' : 'Keep going'}</button></div>`;
    document.body.appendChild(el);
    const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); } };
    el.querySelector('button').addEventListener('click', close); el.addEventListener('click', e => { if (e.target === el) close(); });
    document.addEventListener('keydown', onKey); el.querySelector('button').focus();
  }

  // ---------- events ----------
  document.addEventListener('click', e => {
    const r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
    const b = e.target.closest('button'); if (!b) return;
    const m = st.me;
    if (b.dataset.g) {
      if (b.getAttribute('aria-disabled') === 'true') return;
      const g = b.dataset.g, v = b.dataset.v;
      if (g === 'type' || g === 'field') m[g] = m[g] === v ? '' : v;
      else { const arr = m[g]; const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
      save(); keepInputs(); paint(); return;
    }
    if (b.dataset.scope) { m.scope = b.dataset.scope; save(); paint(); return; }
    if (b.dataset.view) { st.view = b.dataset.view; save(); paint(); return; }
    const a = b.dataset.a; if (!a) return;
    if (a === 'show-pass') { void openPass(); return; }
    if (a === 'pass-back') { ++passRequest; go(passReturn); return; }
    if (a === 'li') {
      // Demo stand-in. Live version: redirect to LinkedIn OAuth (scopes: openid profile email) and read name + picture from the ID token.
      keepInputs(); ui_li = true; paint();
      setTimeout(() => { ui_li = false; m.li = true; if (!m.name.trim()) m.name = 'Alex Morgan'; save(); paint(); const r = $a('attRole'); r && !r.value && r.focus(); }, 900);
      return;
    }
    if (a === 'li-undo') { m.li = false; m.name = ''; save(); paint(); return; }
    if (a === 'democode') { window.__attFill && window.__attFill(); return; }
    if (a === 'optin') { st.optin = true; sync(); go('you'); return; }
    if (a === 'optout') { st.optin = false; sync(); go('info'); return; }
    if (a === 'next') { keepInputs(); if (st.step === 'you' && !youOk(st.me)) { paint(); return; } sync(); go(PROFILE_STEPS[PROFILE_STEPS.indexOf(st.step) + 1]); return; }
    if (a === 'back') { keepInputs(); const i = PROFILE_STEPS.indexOf(st.step); go(i > 0 ? PROFILE_STEPS[i - 1] : 'welcome'); return; }
    if (a === 'finish') { keepInputs(); sync(); st.view = 'deck'; go('matches'); return; }
    if (a === 'edit') { go('you'); return; }
    if (a === 'pause') { st.paused = !st.paused; save(); paint(); return; }
    if (a === 'leave') { ++passRequest; guestPass = null; store.clear(); st = blank(); history.replaceState(null, '', location.pathname + location.hash.split('?')[0]); paint(); return; }
    if (a === 'meet' || a === 'pass') { decide(b.dataset.id, a === 'meet'); return; }
  });
  document.addEventListener('input', e => {
    const r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
    if (['attName','attRole','attCo','attEmail','attPhone','attLi','attLine'].includes(e.target.id)) {
      keepInputs(); save();
      if (st.step === 'you') { const btn = r.querySelector('[data-a="next"]'); btn.disabled = !youOk(st.me); const n = $a('attEmailNote'); if (n) n.textContent = youNote(st.me); }
    }
  });
  document.addEventListener('keydown', e => {
    const r = root(); if (!r || r.hidden || st.step !== 'matches' || st.view !== 'deck' || document.querySelector('.att-toast')) return;
    if (e.target.matches('input,textarea')) return;
    const card = $a('attCard'); if (!card) return;
    const id = card.querySelector('[data-a="meet"]').dataset.id;
    if (e.key === 'ArrowRight') decide(id, true);
    if (e.key === 'ArrowLeft') decide(id, false);
  });
  function keepInputs(){
    const v = id => { const el = $a(id); return el ? el.value : null; };
    if (v('attName') !== null) st.me.name = v('attName');
    if (v('attRole') !== null) st.me.role = v('attRole');
    if (v('attCo') !== null) st.me.co = v('attCo');
    if (v('attLine') !== null) st.me.line = v('attLine');
    if (v('attEmail') !== null) st.me.email = v('attEmail').trim();
    if (v('attPhone') !== null) st.me.phone = v('attPhone');
    if (v('attLi') !== null) st.me.linkedin = v('attLi');
  }

  // called by the main router when the hash is #join
  window.__attRoute = () => {
    const code = inviteParam();
    ++passRequest; guestPass = null; passImage = ''; externalEntry = true;
    if (code == null) {
      if (st.inviteCode) { store.clear(); st = blank(); }   // invite cache never leaks into a walk in session
      paint(); return;
    }
    const key = String(code).trim().toUpperCase();
    if (st.inviteCode !== key) { store.clear(); st = blank(); }
    if (st.step !== 'code') { paint(); }
    getGuestInvite({ data: { inviteCode: key } }).then(res => {
      if (!res || !res.found) {
        store.clear(); st = blank(); paint();
        const e = $a('attErr'); if (e) e.textContent = "That invite link isn't valid. Check the link in your email, or enter your event code.";
        return;
      }
      const fresh = st.inviteCode !== key;
      st.inviteCode = key; st.eventId = res.event.id; st.evName = res.event.name; st.invited = true; st.code = null;
      const m = st.me, g = res.guest, a = res.answers;
      externalEntry = res.externalEntry;
      guestPass = externalEntry ? null : g;
      if (externalEntry && st.step === 'pass') st.step = 'welcome';
      m.email = g.email;
      if (fresh) {
        if (a) { Object.assign(m, { name: a.name || g.name || '', role: a.role, co: a.co, linkedin: a.linkedin || normaliseLinkedIn(g.linkedin_url) || '', type: a.type, field: a.field,
          goals: a.goals || [], want: a.want || [], scope: a.scope || 'open', slots: migSlots(a.slots || []), line: a.line || '' }); if (a.optin != null) st.optin = a.optin; }
        else { m.name = g.name || ''; m.linkedin = normaliseLinkedIn(g.linkedin_url) || ''; }
        m.phone = g.phone || m.phone || '';
      }
      if (st.step === 'code') st.step = 'welcome';
      if (st.step === 'pass') { void openPass(); return; }
      save(); paint();
    }).catch(() => { paint(); });
  };

  window.__attRoute();
}
