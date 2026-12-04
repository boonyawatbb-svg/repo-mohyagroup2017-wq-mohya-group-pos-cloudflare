/* MOHYA Telepharmacy — SPA (vanilla JS, hash router, localStorage state) */
(() => {
  'use strict';
  const D = window.DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const baht = (n) => '฿' + Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  const now = () => new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const prod = (id) => D.products.find((p) => p.id === id);
  const pharm = (id) => D.pharmacists.find((p) => p.id === id);
  const storeOf = (id) => D.stores.find((s) => s.id === id) || D.stores[0];
  const isDrug = (p) => p.type !== 'product';

  /* ---------------- state ---------------- */
  const KEY = 'mohya-tele-v1';
  const defaults = {
    user: { name: 'คุณผู้ใช้', phone: '', nhso: false, verified: false, cid: '', birth: '' },
    health: { allergies: [], conditions: [], meds: [], weight: '', birth: '', pregnant: false },
    cart: {},            // id -> qty
    approved: [],        // product ids approved by pharmacist (ยาอันตราย)
    approvedBy: null,    // { ph, store, consult } เภสัชกร/ร้านที่ประเมินและจะเป็นผู้จ่ายยา
    rxUploaded: false,
    orders: [],
    consults: [],
    reminders: [
      { id: 'r1', name: 'วิตามินซี 1000 มก.', time: '08:00', note: 'หลังอาหารเช้า', taken: {} }
    ],
    points: 120,
    pdpa: false
  };
  let S;
  try { S = Object.assign(structuredClone(defaults), JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch { S = structuredClone(defaults); }
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  /* ---------------- branch context from MOHYA POS ----------------
     POS เปิดแอปด้วยลิงก์ ?branch=<รหัสสาขา>&branch_name=<ชื่อสาขา>&source=pos
     แอปจำสาขาไว้ ใช้เป็นสาขาที่ให้บริการ/รับยา/จ่ายยา แล้วลบพารามิเตอร์ออกจาก URL */
  (() => {
    const q = new URLSearchParams(location.search);
    const code = (q.get('branch') || '').trim().toUpperCase();
    if (/^[A-Z0-9_-]{2,20}$/.test(code)) {
      const name = (q.get('branch_name') || '').trim().slice(0, 80);
      S.branch = { code, name: name || (S.branch?.code === code ? S.branch.name : ''), source: q.get('source') === 'pos' ? 'pos' : 'link', at: Date.now() };
      save();
      history.replaceState(null, '', location.pathname + (location.hash || '#/'));
    }
    if (S.branch?.code && !D.stores.some((s) => s.id === S.branch.code)) {
      D.stores.unshift({ id: S.branch.code, license: 'ขย.1 (รอระบุเลขจริง)', pharmacist: 'เภสัชกรผู้มีหน้าที่ปฏิบัติการ', pharmacistLicense: '-', addr: '-',
        name: `${S.branch.name || 'สาขา'} (${S.branch.code})`, dist: 0, open: 'ตามเวลาทำการสาขา', is24: false, nhso: false, phone: '-' });
    } else if (S.branch?.name) {
      const st = D.stores.find((s) => s.id === S.branch.code);
      if (st && !st.name.includes(S.branch.name)) st.name = `${S.branch.name} (${S.branch.code})`;
    }
  })();
  const myBranch = () => (S.branch?.code ? D.stores.find((s) => s.id === S.branch.code) : null);

  const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
  const cartItems = () => Object.entries(S.cart).map(([id, q]) => ({ p: prod(id), q })).filter((x) => x.p);
  const cartTotal = () => cartItems().reduce((a, x) => a + x.p.price * x.q, 0);
  // แต้มสะสมคิดเฉพาะสินค้าที่ไม่ใช่ยา (หลีกเลี่ยงการส่งเสริมการขายยา)
  const earnPts = () => Math.floor(cartItems().filter((x) => !isDrug(x.p)).reduce((a, x) => a + x.p.price * x.q, 0) / 25);
  const cartHasDrug = () => cartItems().some((x) => isDrug(x.p));
  const dispStore = () => (cartHasDrug() && S.approvedBy ? S.approvedBy.store : co.store);
  const today = () => new Date().toISOString().slice(0, 10);

  const TYPE = {
    household: ['ยาสามัญประจำบ้าน', 'green'],
    dangerous: ['ยาอันตราย · จ่ายหลังเภสัชกรประเมิน', 'amber'],
    rx: ['ยาควบคุมพิเศษ · ต้องมีใบสั่งแพทย์', 'red'],
    product: ['สินค้าสุขภาพ', 'blue']
  };
  const typeTag = (t) => `<span class="tag ${TYPE[t][1]}">${TYPE[t][0]}</span>`;

  /* ---------------- ui helpers ---------------- */
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function sheet(html) {
    const s = $('#sheet');
    s.innerHTML = `<div class="panel" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    s.hidden = false;
    s.onclick = (e) => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); };
    return $('.panel', s);
  }
  function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }

  function topbar({ title, back, home } = {}) {
    const cart = `<a class="icon-btn" href="#/cart" aria-label="ตะกร้า">🛒${cartCount() ? `<span class="badge">${cartCount()}</span>` : ''}</a>`;
    $('#topbar').innerHTML = home
      ? `<div class="logo"><img src="/icons/icon.svg" alt=""><div>MOHYA<small>Telepharmacy · เภสัชกร 24 ชม.</small></div></div>
         <a class="icon-btn" href="#/reminders" aria-label="เตือนกินยา">⏰</a>${cart}`
      : `${back !== false ? `<button class="back" aria-label="ย้อนกลับ" data-back>‹</button>` : ''}
         <div class="title">${esc(title)}</div>${cart}`;
    const b = $('[data-back]', $('#topbar'));
    if (b) b.onclick = () => (history.length > 1 ? history.back() : go('#/'));
  }
  const go = (h) => { location.hash = h; };

  /* ---------------- MOHYA POS barcode scanner bridge ----------------
     เปิดหน้า mohya-pos-scanner เป็น popup แล้วรอผลผ่าน postMessage
     { type: 'MOHYA_BARCODE_SCAN', value, format, nonce } — โปรโตคอลเดียวกับ POS */
  function scanBarcode() {
    return new Promise((resolve, reject) => {
      const url = new URL(D.pos.scannerUrl);
      const nonce = (crypto.randomUUID?.() || String(Math.random()).slice(2));
      url.searchParams.set('nonce', nonce);
      url.searchParams.set('origin', location.origin);
      const w = window.open(url.toString(), 'mohya-scanner', 'width=480,height=800');
      if (!w) return reject(new Error('popup'));
      const onMsg = (e) => {
        const m = e.data;
        if (e.origin !== url.origin || !m || m.type !== 'MOHYA_BARCODE_SCAN' || m.nonce !== nonce) return;
        cleanup(); resolve({ value: String(m.value || '').trim(), format: m.format || '' });
      };
      const timer = setInterval(() => { if (w.closed) { cleanup(); reject(new Error('closed')); } }, 600);
      const cleanup = () => { window.removeEventListener('message', onMsg); clearInterval(timer); };
      window.addEventListener('message', onMsg);
    });
  }
  const byBarcode = (code) => D.products.find((p) => p.barcode === code);
  async function scanTo(handler) {
    try { const r = await scanBarcode(); if (r.value) handler(r.value); }
    catch (e) { if (e.message === 'popup') toast('เบราว์เซอร์บล็อกหน้าต่างสแกน — กรุณาอนุญาต pop-up'); }
  }

  /* ---------------- allergy & interaction checks ---------------- */
  const ALLERGY_MAP = { nsaids: ['ibuprofen', 'aspirin'], 'เพนิซิลลิน': ['amoxicillin'], penicillin: ['amoxicillin'] };
  function allergyHit(p) {
    if (!p.generic) return null;
    for (const a of S.health.allergies) {
      const k = a.toLowerCase().trim();
      if (!k) continue;
      const names = [p.generic, D.drugNames[p.generic] || ''];
      if (names.some((n) => n && (n.toLowerCase().includes(k) || k.includes(n.toLowerCase())))) return a;
      if ((ALLERGY_MAP[k] || []).includes(p.generic)) return a;
    }
    return null;
  }
  function normalizeDrug(s) {
    const k = s.toLowerCase().trim();
    for (const [en, th] of Object.entries(D.drugNames)) if (k === en || k === th.toLowerCase() || k.includes(en) || (th && k.includes(th))) return en;
    return k;
  }
  function findInteractions(list) {
    const g = [...new Set(list.map(normalizeDrug).filter(Boolean))];
    const out = [];
    for (const [a, b, lvl, why] of D.interactions) if (g.includes(a) && g.includes(b)) out.push({ a, b, lvl, why });
    return out;
  }
  const dn = (g) => D.drugNames[g] || g;

  /* ---------------- views ---------------- */
  const V = {};

  V.home = () => {
    topbar({ home: true });
    const online = D.pharmacists.filter((p) => p.online).length;
    const pending = S.reminders.filter((r) => !r.taken[today()]).length;
    const active = S.orders.find((o) => orderStep(o) < 4);
    return `
      ${myBranch() ? `<a class="notice ok row" href="#/stores" style="margin-bottom:12px"><span>🏪</span><span class="grow small"><b>สาขาที่ให้บริการ: ${esc(myBranch().name)}</b>${S.branch.source === 'pos' ? '<br><span class="xs">เปิดจาก MOHYA POS</span>' : ''}</span><span class="chev">›</span></a>` : ''}
      <p class="muted small">สวัสดี, ${esc(S.user.name)} 👋</p>
      <h2 style="font-size:21px;margin:2px 0 14px">วันนี้รู้สึกอย่างไรบ้าง?</h2>
      <div class="hero">
        <span class="live"><i class="dot"></i> เภสัชกรออนไลน์ ${online} คน · รอคิวประมาณ 2 นาที</span>
        <h2>ปรึกษาเภสัชกรฟรี 24 ชั่วโมง</h2>
        <p class="small" style="opacity:.9;margin-top:4px">แนะนำการใช้ยา จ่ายยา และจัดส่งถึงบ้านภายใน 1 ชม.</p>
        <div class="hero-actions">
          <button data-go="#/consult?mode=chat"><span>💬</span>แชท</button>
          <button data-go="#/consult?mode=voice"><span>📞</span>โทร</button>
          <button data-go="#/consult?mode=video"><span>📹</span>วิดีโอคอล</button>
        </div>
      </div>

      ${active ? `<a class="card row section" href="#/order/${active.id}" style="margin-top:14px">
          <div class="thumb">🛵</div><div class="grow"><b>คำสั่งซื้อ #${active.id}</b>
          <p class="small muted">${esc(STEPS(active)[orderStep(active)])}</p></div><span class="chev">›</span></a>` : ''}

      <div class="section quick">
        <a href="#/triage"><span class="qi">🩺</span>ประเมิน<br>อาการ</a>
        <a href="#/rx"><span class="qi">📄</span>ส่งใบ<br>สั่งยา</a>
        <a href="#/nhso"><span class="qi">💳</span>บัตรทอง<br>รับยาฟรี</a>
        <a href="#/stores"><span class="qi">📍</span>ร้านยา<br>ใกล้ฉัน</a>
        <a href="#/reminders"><span class="qi">⏰</span>เตือน<br>กินยา</a>
        <a href="#/interactions"><span class="qi">⚠️</span>เช็กยา<br>ตีกัน</a>
        <a href="#/shop"><span class="qi">🛍️</span>ซื้อยา<br>ออนไลน์</a>
        <a href="#/rewards"><span class="qi">🎁</span>สะสม<br>แต้ม</a>
      </div>

      <div class="section promo">${D.promos.map((p) => `<div style="background:${p.color}"><h4>${esc(p.title)}</h4><p>${esc(p.sub)}</p></div>`).join('')}</div>

      ${pending ? `<a class="card row section" href="#/reminders"><div class="thumb">⏰</div>
        <div class="grow"><b>วันนี้ยังไม่ได้กินยา ${pending} รายการ</b><p class="small muted">แตะเพื่อดูและบันทึก</p></div><span class="chev">›</span></a>` : ''}

      <div class="section">
        <div class="section-h"><h3>เภสัชกรพร้อมให้คำปรึกษา</h3><a href="#/consult">ดูทั้งหมด</a></div>
        <div class="stack">${D.pharmacists.filter((p) => p.online).slice(0, 2).map(phCard).join('')}</div>
      </div>

      <div class="section">
        <div class="section-h"><h3>สินค้าแนะนำ</h3><a href="#/shop">ร้านยาออนไลน์</a></div>
        <div class="grid2">${['m11', 'm12', 'm13', 'm15'].map((id) => prodCard(prod(id))).join('')}</div>
      </div>

      <a class="card points-card section" href="#/rewards">
        <div style="font-size:32px">🎁</div>
        <div class="grow"><p class="small muted">คะแนนสะสมของคุณ</p><div class="pt">${S.points.toLocaleString()} แต้ม</div></div>
        <span class="btn sm ghost">แลกรางวัล</span>
      </a>
      <p class="xs muted center section">ให้บริการโดยเภสัชกรที่มีใบอนุญาตประกอบวิชาชีพ · ข้อมูลในแอปไม่ใช่การวินิจฉัยโรค<br>กรณีฉุกเฉินโทร <b>1669</b></p>
    `;
  };

  function phCard(p) {
    return `<div class="card ph">
      <div class="avatar">${p.avatar}<i class="dot ${p.online ? '' : 'off'}"></i></div>
      <div class="grow">
        <h4>${esc(p.name)}</h4>
        <p class="xs muted">ใบอนุญาตฯ ${esc(p.license)} · ประสบการณ์ ${p.exp} ปี</p>
        <p class="xs muted">🏪 ${esc(storeOf(p.store).name)} (${esc(storeOf(p.store).license)})</p>
        <p class="xs"><span class="tag green">✓ ขึ้นทะเบียน Telepharmacy ${esc(p.teleReg)}</span></p>
        <p class="small"><span class="stars">★ ${p.rating}</span> <span class="muted xs">(${p.reviews.toLocaleString()} รีวิว)</span> · <span class="xs">${p.langs.join(' / ')}</span></p>
        <div class="chips wrap" style="margin-top:6px">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      </div>
      ${p.online ? `<button class="btn sm" data-consult="${p.id}">ปรึกษา</button>` : `<span class="tag">ออฟไลน์</span>`}
    </div>`;
  }

  function prodCard(p) {
    return `<div class="prod">
      <a href="#/product/${p.id}"><div class="pimg">${p.icon}</div></a>
      <a href="#/product/${p.id}"><h4>${esc(p.name)}</h4></a>
      <div>${typeTag(p.type)}</div>
      <div class="row between"><span class="price">${baht(p.price)}</span><button class="add" data-add="${p.id}" aria-label="เพิ่มลงตะกร้า">+</button></div>
    </div>`;
  }

  /* ----- consult ----- */
  let consultMode = 'chat';
  V.consult = (q) => {
    topbar({ title: 'ปรึกษาเภสัชกร' });
    if (q.mode) consultMode = q.mode;
    return `
      <h3 style="margin-bottom:10px">เลือกช่องทางการปรึกษา</h3>
      <div class="mode">
        ${[['chat', '💬', 'แชท', 'ส่งรูปได้'], ['voice', '📞', 'โทรเสียง', 'สะดวก รวดเร็ว'], ['video', '📹', 'วิดีโอคอล', 'เห็นอาการชัด']]
          .map(([m, i, t, s]) => `<button data-mode="${m}" class="${consultMode === m ? 'on' : ''}"><span>${i}</span>${t}<small>${s}</small></button>`).join('')}
      </div>
      <div class="notice ok section" style="margin-top:14px">✅ <b>ปรึกษาฟรี</b> ไม่มีค่าใช้จ่าย · ผู้มีสิทธิบัตรทองรับยา 16 กลุ่มอาการฟรี <a href="#/nhso"><u>ดูรายละเอียด</u></a></div>
      <button class="btn block section" data-consult="auto" style="margin-top:14px">⚡ จับคู่เภสัชกรที่ว่างเร็วที่สุด</button>
      <div class="section">
        <div class="section-h"><h3>หรือเลือกเภสัชกรเอง</h3></div>
        <div class="stack">${D.pharmacists.map(phCard).join('')}</div>
      </div>
      ${S.consults.length ? `<div class="section"><div class="section-h"><h3>ประวัติการปรึกษา</h3></div>
        <div class="card">${S.consults.slice().reverse().slice(0, 5).map((c) => `<a class="list-item" href="#/chat/${c.ph}?id=${c.id}">
          <div class="li">${c.mode === 'video' ? '📹' : c.mode === 'voice' ? '📞' : '💬'}</div>
          <div class="grow"><b class="small">${esc(pharm(c.ph).name)}</b><p class="xs muted">${esc(c.date)} · ${esc(c.summary || 'ปรึกษาทั่วไป')}</p></div><span class="chev">›</span></a>`).join('')}</div></div>` : ''}
    `;
  };

  function startConsult(phId) {
    if (!S.user.verified) return verifySheet(() => startConsult(phId));
    if (!S.pdpa) return pdpaSheet(() => startConsult(phId));
    const online = D.pharmacists.filter((x) => x.online);
    const p = phId === 'auto' ? (online.find((x) => x.store === S.branch?.code) || online.sort((a, b) => b.rating - a.rating)[0]) : pharm(phId);
    if (consultMode === 'chat') go(`#/chat/${p.id}`);
    else go(`#/call/${p.id}?mode=${consultMode}`);
  }

  function thaiIdOk(id) {
    if (!/^\d{13}$/.test(id)) return false;
    let s = 0; for (let i = 0; i < 12; i++) s += +id[i] * (13 - i);
    return (11 - (s % 11)) % 10 === +id[12];
  }
  // ยืนยันตัวตนผู้รับบริการก่อนเริ่มปรึกษา (ระบบจริง: เชื่อม e-KYC / ThaID / OTP จริง)
  function verifySheet(next) {
    const panel = sheet(`
      <h3>ยืนยันตัวตนผู้รับบริการ</h3>
      <p class="small muted" style="margin:6px 0 12px">ตามมาตรฐานการให้บริการเภสัชกรรมทางไกล ต้องยืนยันตัวตนก่อนเริ่มปรึกษา</p>
      <label class="field"><span>ชื่อ-นามสกุล</span><input class="input" id="vN" value="${esc(S.user.name === 'คุณผู้ใช้' ? '' : S.user.name)}"></label>
      <label class="field"><span>เลขบัตรประชาชน 13 หลัก</span><input class="input" id="vC" inputmode="numeric" maxlength="13"></label>
      <label class="field"><span>วันเกิด</span><input class="input" type="date" id="vB" value="${esc(S.user.birth)}"></label>
      <label class="field"><span>เบอร์โทรศัพท์</span><div class="row"><input class="input grow" id="vP" inputmode="tel" value="${esc(S.user.phone)}"><button class="btn sm ghost" id="vOtp">ขอ OTP</button></div></label>
      <label class="field"><span>รหัส OTP</span><input class="input" id="vO" inputmode="numeric" maxlength="6" placeholder="เดโม: 123456"></label>
      <button class="btn block" id="vGo">ยืนยันตัวตน</button>
      <p class="xs muted center" style="margin-top:8px">ผู้รับบริการอายุต่ำกว่า 18 ปี ต้องมีผู้ปกครองร่วมการปรึกษา</p>`);
    $('#vOtp', panel).onclick = () => toast('เดโม: ส่ง OTP แล้ว (ใช้ 123456)');
    $('#vGo', panel).onclick = () => {
      const name = $('#vN', panel).value.trim(), cid = $('#vC', panel).value.replace(/\D/g, ''), birth = $('#vB', panel).value, phone = $('#vP', panel).value.trim();
      if (name.split(/\s+/).length < 2) return toast('กรุณากรอกชื่อและนามสกุล');
      if (!thaiIdOk(cid)) return toast('เลขบัตรประชาชนไม่ถูกต้อง');
      if (!birth) return toast('กรุณาระบุวันเกิด');
      if (!/^0\d{8,9}$/.test(phone.replace(/\D/g, ''))) return toast('เบอร์โทรไม่ถูกต้อง');
      if ($('#vO', panel).value !== '123456') return toast('รหัส OTP ไม่ถูกต้อง');
      Object.assign(S.user, { name, cid: cid.slice(0, 1) + 'xxxxxxxx' + cid.slice(9), birth, phone, verified: true });
      if (!S.health.birth) S.health.birth = birth;
      save(); closeSheet(); toast('ยืนยันตัวตนสำเร็จ'); next();
    };
  }
  function pdpaSheet(next) {
    const panel = sheet(`
      <h3>ความยินยอมด้านข้อมูลสุขภาพ (PDPA)</h3>
      <p class="small muted" style="margin:8px 0 12px;line-height:1.6">เพื่อให้เภสัชกรให้คำแนะนำได้อย่างปลอดภัย เราจะใช้ข้อมูลสุขภาพของคุณ (ประวัติแพ้ยา โรคประจำตัว ยาที่ใช้อยู่ และบันทึกการสนทนา)
      เฉพาะเพื่อการให้บริการเภสัชกรรมทางไกล และเก็บรักษาตามกฎหมายคุ้มครองข้อมูลส่วนบุคคล คุณสามารถถอนความยินยอมได้ตลอดเวลาในหน้า "ฉัน"</p>
      <label class="row small" style="margin-bottom:14px"><input type="checkbox" id="pdpaOk"> ข้าพเจ้ายินยอมให้เก็บและใช้ข้อมูลสุขภาพตามวัตถุประสงค์ข้างต้น</label>
      <button class="btn block" id="pdpaGo" disabled>ยืนยันและเริ่มปรึกษา</button>`);
    $('#pdpaOk', panel).onchange = (e) => { $('#pdpaGo', panel).disabled = !e.target.checked; };
    $('#pdpaGo', panel).onclick = () => { S.pdpa = true; save(); closeSheet(); next(); };
  }

  /* ----- chat (simulated pharmacist) ----- */
  let chat = null;
  V.chat = (q, [phId]) => {
    const p = pharm(phId) || D.pharmacists[0];
    topbar({ title: p.name });
    const existing = q.id && S.consults.find((c) => c.id === q.id);
    if (existing) chat = existing;
    else if (!chat || chat.ph !== p.id || chat.closed) {
      chat = { id: 'C' + Date.now().toString(36).toUpperCase(), ph: p.id, mode: 'chat', date: new Date().toLocaleString('th-TH'), msgs: [], stage: 0, symptom: null };
      const h = S.health;
      chat.msgs.push({ who: 'sys', text: `เชื่อมต่อกับ ${p.name}\nใบอนุญาตประกอบวิชาชีพ ${p.license} · ทะเบียน Telepharmacy ${p.teleReg}\nให้บริการจาก ${storeOf(p.store).name} (${storeOf(p.store).license})\nผู้รับบริการ: ${S.user.name} (ยืนยันตัวตนแล้ว)\nบทสนทนาจะถูกบันทึกเป็นบันทึกการให้บริการเภสัชกรรม` });
      chat.msgs.push({ who: 'them', text: `สวัสดีครับ/ค่ะ ${S.user.name} 😊 ${p.name.split(' ')[0]} ยินดีให้คำปรึกษานะคะ\nวันนี้มีอาการอะไร หรืออยากปรึกษาเรื่องยาตัวไหนคะ?` + (h.allergies.length ? `\n\n(เห็นว่ามีประวัติแพ้: ${h.allergies.join(', ')} จะระวังให้นะคะ)` : '') });
    }
    setTimeout(bindChat, 0);
    return `<div class="chat" id="chatBox">${chat.msgs.map(msgHTML).join('')}</div>
      <div class="quick-replies" id="qr">${(chat.stage === 0 ? ['มีไข้ ปวดหัว', 'ไอ เจ็บคอ', 'ท้องเสีย', 'ผื่นคัน', 'ถามเรื่องยาที่กินอยู่'] : chat.stage === 1 ? ['เพิ่งเป็นวันนี้', '2-3 วันแล้ว', 'เกิน 1 สัปดาห์'] : [])
        .map((t) => `<button class="chip" data-qr="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <form class="composer" id="composer">
        <label class="attach" aria-label="แนบรูป" title="แนบรูปอาการ/ฉลากยา">📎<input type="file" accept="image/*" hidden id="chatFile"></label>
        <input class="input" id="chatIn" placeholder="พิมพ์ข้อความ..." autocomplete="off">
        <button class="send" aria-label="ส่ง">➤</button>
      </form>`;
  };

  function msgHTML(m) {
    if (m.who === 'sys') return `<div class="msg sys">${esc(m.text)}</div>`;
    if (m.who === 'rec') {
      return `<div class="msg them rec"><h5>📋 ใบแนะนำการใช้ยา (e-Recommendation)</h5>
        ${m.items.map((id) => { const p = prod(id); const a = allergyHit(p); return `<div class="line" style="padding:8px 0"><div class="thumb" style="width:40px;height:40px;font-size:20px">${p.icon}</div>
          <div class="grow"><b class="small">${esc(p.name)}</b><p class="xs muted">${esc(p.desc)}</p>${a ? `<p class="xs" style="color:var(--red)">⚠ แพ้ ${esc(a)} — เภสัชกรจะเปลี่ยนยาให้</p>` : ''}</div><b class="small">${baht(p.price)}</b></div>`; }).join('')}
        <p class="small" style="margin:8px 0">💡 ${esc(m.tip)}</p>
        <button class="btn sm block" data-addrec="${m.items.join(',')}">เพิ่มยาลงตะกร้า · จ่ายและจัดส่งโดยร้านของเภสัชกร</button></div>`;
    }
    if (m.img) return `<div class="msg ${m.who}"><img src="${m.img}" alt="รูปที่แนบ" style="max-width:180px;border-radius:10px;display:block"><span class="time">${m.time || ''}</span></div>`;
    return `<div class="msg ${m.who}">${esc(m.text)}${m.time ? `<span class="time">${m.time}</span>` : ''}</div>`;
  }

  function bindChat() {
    const box = $('#chatBox'); if (!box) return;
    box.scrollTop = box.scrollHeight;
    $('#composer').onsubmit = (e) => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (v) { $('#chatIn').value = ''; userSay(v); } };
    $('#chatFile').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { push({ who: 'me', img: r.result, time: now() }); reply('ได้รับรูปแล้วค่ะ ขอดูสักครู่นะคะ 🔍 จากภาพเบื้องต้น ช่วยเล่าเพิ่มเติมว่ามีอาการคัน ปวด หรือมีไข้ร่วมด้วยไหมคะ?'); };
      r.readAsDataURL(f);
    };
  }
  function push(m) {
    chat.msgs.push(m);
    const box = $('#chatBox'); if (!box) return;
    box.insertAdjacentHTML('beforeend', msgHTML(m)); box.scrollTop = box.scrollHeight;
    persistChat();
  }
  function persistChat() {
    const i = S.consults.findIndex((c) => c.id === chat.id);
    const copy = { ...chat, msgs: chat.msgs.map((m) => (m.img ? { ...m, img: '' , text: '[รูปภาพ]' } : m)) };
    if (i >= 0) S.consults[i] = copy; else S.consults.push(copy);
    save();
  }
  function reply(text, extra) {
    const box = $('#chatBox');
    box?.insertAdjacentHTML('beforeend', '<div class="typing" id="typing"><i></i><i></i><i></i></div>');
    if (box) box.scrollTop = box.scrollHeight;
    setTimeout(() => {
      $('#typing')?.remove();
      push({ who: 'them', text, time: now() });
      if (extra) setTimeout(extra, 500);
    }, 900 + Math.min(text.length * 12, 1400));
  }
  function setQR(list) {
    const qr = $('#qr'); if (!qr) return;
    qr.innerHTML = list.map((t) => `<button class="chip" data-qr="${esc(t)}">${esc(t)}</button>`).join('');
  }

  const SYMPTOM_KEYS = [
    [/ไข้|ตัวร้อน/, 'ไข้'], [/ไอ|เสมหะ/, 'ไอ'], [/เจ็บคอ|คอแห้ง/, 'เจ็บคอ'], [/ท้องเสีย|ถ่ายเหลว/, 'ท้องเสีย'],
    [/ปวดท้อง|แสบท้อง|กรดไหลย้อน|ท้องอืด/, 'ปวดท้อง'], [/ผื่น|คัน|แพ้/, 'ผื่นคัน/แพ้'], [/ปวดหัว|ปวดศีรษะ/, 'ปวดหัว'],
    [/ปวดเมื่อย|ปวดหลัง|ปวดข้อ|กล้ามเนื้อ/, 'ปวดข้อ/ปวดกล้ามเนื้อ']
  ];
  const RED = /เจ็บหน้าอก|แน่นหน้าอก|หายใจไม่ออก|หายใจลำบาก|ชัก|หมดสติ|อาเจียนเป็นเลือด|ถ่ายเป็นเลือด|ปากเบี้ยว|อ่อนแรง/;

  function userSay(text) {
    push({ who: 'me', text, time: now() });
    setQR([]);
    if (RED.test(text)) {
      return reply('⚠️ อาการที่แจ้งมาอาจเป็นภาวะฉุกเฉิน แนะนำให้ไปโรงพยาบาลที่ใกล้ที่สุดทันที หรือโทร 1669 (บริการการแพทย์ฉุกเฉิน) นะคะ\nหากต้องการ ดิฉันสามารถส่งสรุปอาการให้ทางโรงพยาบาลได้ค่ะ');
    }
    if (chat.stage === 0) {
      const hit = SYMPTOM_KEYS.find(([re]) => re.test(text));
      if (/ยาที่กิน|ยาที่ใช้|ยาตัว|กินยา/.test(text) && !hit) {
        chat.stage = 9;
        return reply('ได้เลยค่ะ พิมพ์ชื่อยาที่ใช้อยู่ทั้งหมดมาได้เลย (หรือถ่ายรูปฉลากยา) เดี๋ยวจะตรวจสอบยาตีกันและวิธีใช้ให้ค่ะ');
      }
      chat.symptom = hit ? hit[1] : null;
      chat.stage = 1;
      persistChat();
      return reply(`เข้าใจแล้วค่ะ${chat.symptom ? ` เรื่อง "${chat.symptom}"` : ''} ขอถามเพิ่มเติมนะคะ\n1) เป็นมากี่วันแล้วคะ?\n2) มีโรคประจำตัว ตั้งครรภ์/ให้นมบุตร หรือกำลังใช้ยาอะไรอยู่ไหมคะ?`, () => setQR(['เพิ่งเป็นวันนี้', '2-3 วันแล้ว', 'เกิน 1 สัปดาห์']));
    }
    if (chat.stage === 9) {
      const list = text.split(/[,\s]+/).concat(S.health.meds);
      const found = findInteractions(list);
      chat.stage = 3; persistChat();
      return reply(found.length
        ? 'ตรวจพบยาที่อาจตีกันค่ะ:\n' + found.map((f) => `• ${dn(f.a)} + ${dn(f.b)} (${f.lvl}): ${f.why}`).join('\n') + '\n\nแนะนำให้เว้นระยะ/ปรับยาตามที่จะอธิบายต่อไปนะคะ หรือปรึกษาแพทย์ผู้สั่งยาค่ะ'
        : 'จากรายการที่ให้มา ไม่พบคู่ยาที่ตีกันในฐานข้อมูลค่ะ 👍 ควรทานตามเวลาที่ระบุบนฉลาก และตั้งเตือนกินยาในแอปได้เลยนะคะ');
    }
    if (chat.stage === 1) {
      if (/สัปดาห์|อาทิตย์|เดือน/.test(text)) {
        chat.stage = 3; persistChat();
        return reply('เนื่องจากเป็นมานานเกิน 1 สัปดาห์ แนะนำให้พบแพทย์เพื่อตรวจเพิ่มเติมนะคะ 🏥 ระหว่างนี้สามารถบรรเทาอาการเบื้องต้นได้ ดิฉันจะส่งสรุปอาการ (e-Referral) ให้คุณนำไปแสดงที่โรงพยาบาลค่ะ');
      }
      chat.stage = 2; persistChat();
      const adv = D.triage.advice[chat.symptom] || { otc: ['m1'], tip: 'พักผ่อนให้เพียงพอ ดื่มน้ำมาก ๆ หากอาการไม่ดีขึ้นใน 3 วัน ควรพบแพทย์' };
      const items = adv.otc.filter((id) => !allergyHit(prod(id)));
      items.forEach((id) => { if (!S.approved.includes(id)) S.approved.push(id); });
      S.approvedBy = { ph: chat.ph, store: pharm(chat.ph).store, consult: chat.id };
      chat.record = { at: new Date().toLocaleString('th-TH'), patient: S.user.name, symptom: chat.symptom || 'ไม่ระบุ', allergies: S.health.allergies.join(', ') || 'ปฏิเสธ',
        assessment: 'อาการเล็กน้อย ดูแลตนเองได้ ไม่พบสัญญาณอันตราย', plan: items.map((id) => prod(id).name).join(', '), pharmacist: pharm(chat.ph).name, license: pharm(chat.ph).license };
      chat.summary = chat.symptom || 'ปรึกษาทั่วไป'; save();
      return reply('ขอบคุณค่ะ จากอาการที่เล่ามา ประเมินว่าเป็นอาการเล็กน้อย สามารถดูแลตัวเองได้ค่ะ ดิฉันจัดยาให้ตามนี้นะคะ 👇', () => {
        push({ who: 'rec', items: items.length ? items : ['m11'], tip: adv.tip });
        const r = chat.record;
        push({ who: 'sys', text: `📝 บันทึกการให้บริการ ${r.at}\nอาการสำคัญ: ${r.symptom} · ประวัติแพ้ยา: ${r.allergies}\nการประเมิน: ${r.assessment}\nแผน: ${r.plan}\nเภสัชกร: ${r.pharmacist} (${r.license}) · ติดตามอาการภายใน 3 วัน` });
        setTimeout(() => reply('หากมีข้อสงสัยเพิ่มเติม ถามได้ตลอดนะคะ ขอให้หายไว ๆ ค่ะ 🙏', () => setQR(['ขอบคุณค่ะ/ครับ', 'ยานี้กินอย่างไร', 'จบการสนทนา'])), 800);
      });
    }
    if (/จบ|ขอบคุณ/.test(text)) {
      chat.closed = /จบ/.test(text); persistChat();
      return reply('ยินดีค่ะ 😊 อย่าลืมให้คะแนนการบริการด้วยนะคะ', () => chat.closed && rateSheet());
    }
    if (/กิน|ทาน|ใช้/.test(text)) return reply('วิธีใช้ยาจะระบุบนฉลากที่แนบไปกับยาค่ะ โดยทั่วไป:\n• ยาแก้ปวด/ลดไข้: ทานเมื่อมีอาการ ห่างกัน 4-6 ชม.\n• ยาแก้แพ้: วันละ 1 ครั้ง\nและสามารถตั้ง "เตือนกินยา" อัตโนมัติได้ในแอปค่ะ');
    reply('รับทราบค่ะ มีอะไรให้ช่วยเพิ่มเติมอีกไหมคะ?');
  }

  function rateSheet() {
    const panel = sheet(`<h3 class="center">ให้คะแนนการปรึกษา</h3>
      <div class="center" style="font-size:36px;margin:12px 0" id="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" style="color:#cbd5e1">★</button>`).join('')}</div>
      <textarea class="input" rows="3" placeholder="ความคิดเห็นเพิ่มเติม (ไม่บังคับ)"></textarea>
      <button class="btn block" style="margin-top:12px" data-close>ส่งคะแนน (+10 แต้ม)</button>`);
    $$('[data-star]', panel).forEach((b) => (b.onclick = () => $$('[data-star]', panel).forEach((x) => (x.style.color = +x.dataset.star <= +b.dataset.star ? '#f59e0b' : '#cbd5e1'))));
    $('[data-close]', panel).addEventListener('click', () => { S.points += 10; save(); toast('ขอบคุณสำหรับคะแนน! +10 แต้ม'); });
  }

  /* ----- voice / video call (simulated) ----- */
  let callTimer, callStream;
  V.call = (q, [phId]) => {
    const p = pharm(phId) || D.pharmacists[0];
    const video = q.mode !== 'voice';
    $('#tabbar').classList.add('hidden');
    topbar({ title: video ? 'วิดีโอคอลกับเภสัชกร' : 'โทรหาเภสัชกร' });
    setTimeout(() => startCall(p, video), 0);
    return `<div class="video">
      <div class="timer" id="ctime">กำลังเชื่อมต่อ...</div>
      ${video ? `<div class="self" id="selfv">กล้องของคุณ</div>` : ''}
      <div class="remote"><div class="big pulse" id="ravatar">${p.avatar}</div><h3>${esc(p.name)}</h3><p class="small" style="opacity:.7" id="cstatus">กำลังโทร...</p></div>
      <div class="controls">
        <button id="mute" aria-label="ปิดเสียง">🎙️</button>
        ${video ? '<button id="cam" aria-label="ปิดกล้อง">📷</button>' : '<button id="spk" aria-label="ลำโพง">🔊</button>'}
        <button class="end" id="hang" aria-label="วางสาย">📞</button>
        <button id="tochat" aria-label="แชท">💬</button>
      </div></div>`;
  };
  async function startCall(p, video) {
    if (video && navigator.mediaDevices?.getUserMedia) {
      try {
        callStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        const v = document.createElement('video'); v.autoplay = true; v.muted = true; v.playsInline = true; v.srcObject = callStream;
        const self = $('#selfv'); if (self) { self.textContent = ''; self.appendChild(v); }
      } catch { /* no camera: keep placeholder */ }
    }
    let sec = 0;
    setTimeout(() => {
      if (!$('#cstatus')) return;
      $('#cstatus').textContent = 'เชื่อมต่อแล้ว';
      $('#ravatar').classList.remove('pulse');
      callTimer = setInterval(() => { sec++; const t = $('#ctime'); if (t) t.textContent = `🔴 ${String(sec / 60 | 0).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }, 1000);
    }, 2200);
    $('#mute').onclick = (e) => { e.currentTarget.classList.toggle('offb'); toast(e.currentTarget.classList.contains('offb') ? 'ปิดไมค์แล้ว' : 'เปิดไมค์แล้ว'); };
    const cam = $('#cam'); if (cam) cam.onclick = (e) => { e.currentTarget.classList.toggle('offb'); callStream?.getVideoTracks().forEach((t) => (t.enabled = !e.currentTarget.classList.contains('offb'))); };
    const spk = $('#spk'); if (spk) spk.onclick = (e) => e.currentTarget.classList.toggle('offb');
    $('#tochat').onclick = () => go(`#/chat/${p.id}`);
    $('#hang').onclick = () => {
      S.consults.push({ id: 'C' + Date.now().toString(36).toUpperCase(), ph: p.id, mode: video ? 'video' : 'voice', date: new Date().toLocaleString('th-TH'), summary: `${video ? 'วิดีโอคอล' : 'โทร'} ${$('#ctime').textContent.replace('🔴 ', '')}`, msgs: [{ who: 'sys', text: 'สรุปการโทร: เภสัชกรให้คำแนะนำเรียบร้อย' }], stage: 3 });
      save(); go('#/consult'); setTimeout(rateSheet, 300);
    };
  }
  function stopCall() {
    clearInterval(callTimer);
    callStream?.getTracks().forEach((t) => t.stop()); callStream = null;
  }

  /* ----- triage ----- */
  let tri = { step: 0, flags: [], sym: null };
  V.triage = () => {
    topbar({ title: 'ประเมินอาการเบื้องต้น' });
    if (tri.step === 0) {
      return `<div class="notice danger">🚨 <b>คุณมีอาการต่อไปนี้หรือไม่?</b> หากมีแม้ข้อเดียว กรุณาไปโรงพยาบาลหรือโทร <b>1669</b> ทันที</div>
        <div class="card section stack">${D.triage.redFlags.map((f, i) => `<label class="row small"><input type="checkbox" data-flag="${i}" ${tri.flags.includes(i) ? 'checked' : ''}> ${esc(f)}</label>`).join('')}</div>
        <button class="btn block section" data-tri="next">ถัดไป</button>`;
    }
    if (tri.step === 9) {
      return `<div class="center" style="padding:24px 0"><div style="font-size:64px">🚑</div><h2 style="color:var(--red)">ควรไปพบแพทย์ทันที</h2>
        <p class="muted" style="margin:8px 0 18px">อาการที่คุณเลือกอาจเป็นภาวะฉุกเฉิน ไม่ควรรอ</p>
        <a class="btn danger block" href="tel:1669">📞 โทร 1669 (การแพทย์ฉุกเฉิน)</a>
        <a class="btn outline block" style="margin-top:10px" href="#/stores">ดูสถานพยาบาล/ร้านยาใกล้ฉัน</a>
        <button class="btn ghost block" style="margin-top:10px" data-tri="reset">เริ่มใหม่</button></div>`;
    }
    if (tri.step === 1) {
      return `<h3>อาการหลักที่เป็นอยู่ตอนนี้</h3><p class="small muted" style="margin:4px 0 12px">เลือก 1 อาการ</p>
        <div class="grid2">${Object.keys(D.triage.advice).map((s) => `<button class="opt ${tri.sym === s ? 'on' : ''}" data-sym="${esc(s)}" style="margin:0">${esc(s)}</button>`).join('')}</div>
        <button class="btn block section" data-tri="result" ${tri.sym ? '' : 'disabled'}>ดูผลการประเมิน</button>`;
    }
    const adv = D.triage.advice[tri.sym];
    return `<div class="card"><p class="small muted">ผลการประเมินเบื้องต้น</p><h2 style="margin:4px 0">${esc(tri.sym)}</h2>
        <span class="tag green">ระดับ: ดูแลตนเองได้ / ปรึกษาเภสัชกร</span>
        <p style="margin-top:12px;line-height:1.6">💡 ${esc(adv.tip)}</p></div>
      <div class="section"><div class="section-h"><h3>ยาที่อาจช่วยบรรเทา</h3></div>
        <div class="grid2">${adv.otc.filter((id) => prod(id).type === 'household').map((id) => prodCard(prod(id))).join('') || '<p class="small muted">เภสัชกรจะเลือกยาที่เหมาะสมให้หลังซักประวัติ</p>'}</div></div>
      <div class="notice info section">ยาบางรายการเป็น "ยาอันตราย" ต้องผ่านการซักประวัติจากเภสัชกรก่อนจ่าย (ใช้เวลาเพียง 2-3 นาที)</div>
      <button class="btn block section" data-go="#/consult?mode=chat">💬 ปรึกษาเภสัชกรเกี่ยวกับอาการนี้</button>
      <button class="btn ghost block" style="margin-top:8px" data-tri="reset">ประเมินใหม่</button>`;
  };

  /* ----- shop ----- */
  let shopCat = 'all', shopQ = '';
  V.shop = (q) => {
    topbar({ title: 'ร้านยาออนไลน์', back: false });
    if (q.cat) shopCat = q.cat;
    return `<div class="row"><div class="search grow"><input class="input" id="shopQ" type="search" placeholder="ค้นหายา อาการ หรือบาร์โค้ด" value="${esc(shopQ)}"></div>
        <button class="icon-btn" id="shopScan" aria-label="สแกนบาร์โค้ด" title="สแกนบาร์โค้ด (MOHYA POS Scanner)">▥</button></div>
      <div class="row section" style="margin-top:12px;gap:8px">
        <a class="card grow row" href="#/rx" style="padding:12px"><span style="font-size:22px">📄</span><span class="small"><b>มีใบสั่งยา?</b><br><span class="muted xs">ถ่ายรูปส่งให้เภสัชกร</span></span></a>
        <a class="card grow row" href="#/stores" style="padding:12px"><span style="font-size:22px">🏪</span><span class="small"><b>รับที่สาขา</b><br><span class="muted xs">พร้อมรับใน 30 นาที</span></span></a>
      </div>
      <div class="chips section" style="margin-top:14px">${D.categories.map((c) => `<button class="chip ${shopCat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}</div>
      <div class="notice info section" style="margin-top:12px">💊 ยาอันตรายและยาควบคุมพิเศษไม่แสดงขายทั่วไป จะจ่ายได้หลังเภสัชกรซักประวัติ/ตรวจใบสั่งแพทย์ · ไม่ให้บริการยาเสพติดและวัตถุออกฤทธิ์ผ่านระบบทางไกล</div>
      <div class="grid2 section" id="plist" style="margin-top:12px">${shopList()}</div>`;
  };
  function shopList() {
    const q = shopQ.toLowerCase();
    const list = D.products.filter((p) => (p.type === 'household' || p.type === 'product' || S.approved.includes(p.id)) && (shopCat === 'all' || p.cat === shopCat) && (!q || (p.name + p.desc + p.generic + p.barcode).toLowerCase().includes(q)));
    return list.length ? list.map(prodCard).join('') : `<div class="empty" style="grid-column:1/-1"><div class="ei">🔎</div>ไม่พบสินค้า<br><button class="btn ghost sm" style="margin-top:10px" data-go="#/consult">ให้เภสัชกรช่วยหา</button></div>`;
  }

  V.product = (q, [id]) => {
    const p = prod(id); if (!p) return V.notfound();
    topbar({ title: 'รายละเอียดสินค้า' });
    const a = allergyHit(p);
    return `<div class="pimg" style="height:200px;border-radius:20px;background:var(--brand-l);display:grid;place-items:center;font-size:96px">${p.icon}</div>
      <div class="section">${typeTag(p.type)}<h2 style="margin:8px 0 4px">${esc(p.name)}</h2>
      <div class="price" style="font-size:24px;font-family:Prompt;font-weight:700;color:var(--brand-d)">${baht(p.price)}</div></div>
      ${a ? `<div class="notice danger section">⚠️ คุณมีประวัติแพ้ <b>${esc(a)}</b> — ไม่แนะนำให้ใช้สินค้านี้ กรุณาปรึกษาเภสัชกร</div>` : ''}
      <div class="card section"><h4>ข้อบ่งใช้</h4><p class="small" style="margin-top:6px;line-height:1.6">${esc(p.desc)}</p>
      ${p.generic ? `<p class="xs muted" style="margin-top:8px">ตัวยาสำคัญ: ${esc(p.generic)}</p>` : ''}
      <p class="xs muted">บาร์โค้ด (รหัสเดียวกับ POS): ${esc(p.barcode)}</p></div>
      ${p.type === 'dangerous' ? `<div class="notice warn section">💊 ยาอันตรายตามกฎหมาย ต้องได้รับการซักประวัติจากเภสัชกรก่อนจัดส่ง ${S.approved.includes(p.id) ? '<b>— เภสัชกรอนุมัติแล้ว ✅</b>' : ''}</div>` : ''}
      ${p.type === 'rx' ? `<div class="notice danger section">📄 ต้องแนบใบสั่งยาจากแพทย์ หรือได้รับการประเมินจากเภสัชกร</div>` : ''}
      <div class="sticky-bottom row"><button class="btn outline" data-go="#/chat/p1">💬 ถามเภสัชกร</button>${p.type === 'household' || p.type === 'product' || S.approved.includes(p.id) ? `<button class="btn grow" data-add="${p.id}">เพิ่มลงตะกร้า</button>` : `<button class="btn grow" data-consult="auto">ปรึกษาเภสัชกรก่อนรับยา</button>`}</div>`;
  };

  function addToCart(id, qty = 1) {
    const p = prod(id);
    if ((p.type === 'dangerous' || p.type === 'rx') && !S.approved.includes(id)) { toast('ยานี้ต้องให้เภสัชกรประเมินก่อน'); return startConsult('auto'); }
    const a = allergyHit(p);
    if (a && !confirm(`คุณมีประวัติแพ้ "${a}" ยืนยันจะเพิ่ม ${p.name} หรือไม่? (แนะนำให้ปรึกษาเภสัชกร)`)) return;
    S.cart[id] = (S.cart[id] || 0) + qty; save();
    toast(`เพิ่ม ${p.name} แล้ว`);
    topbarRefresh();
  }
  function topbarRefresh() {
    const b = $('#topbar a[href="#/cart"]');
    if (b) b.innerHTML = `🛒${cartCount() ? `<span class="badge">${cartCount()}</span>` : ''}`;
  }

  /* ----- cart & checkout ----- */
  V.cart = () => {
    topbar({ title: 'ตะกร้าสินค้า' });
    const items = cartItems();
    if (!items.length) return `<div class="empty"><div class="ei">🛒</div><p>ตะกร้ายังว่างอยู่</p><a class="btn" href="#/shop" style="margin-top:14px">เลือกซื้อสินค้า</a></div>`;
    const needConsult = items.filter((x) => x.p.type === 'dangerous' && !S.approved.includes(x.p.id));
    const needRx = items.filter((x) => x.p.type === 'rx') .length && !S.rxUploaded;
    const inter = findInteractions(items.map((x) => x.p.generic).concat(S.health.meds));
    return `<div class="card">${items.map(({ p, q }) => `<div class="line"><div class="thumb">${p.icon}</div>
        <div class="grow"><b class="small">${esc(p.name)}</b><div>${typeTag(p.type)}</div><p class="price small" style="font-weight:700;color:var(--brand-d)">${baht(p.price)}</p></div>
        <div class="qty"><button data-dec="${p.id}" aria-label="ลด">−</button><span>${q}</span><button data-inc="${p.id}" aria-label="เพิ่ม">+</button></div></div>`).join('')}</div>
      ${inter.length ? `<div class="notice danger section">⚠️ <b>ตรวจพบยาที่อาจตีกัน</b><br>${inter.map((f) => `• ${esc(dn(f.a))} + ${esc(dn(f.b))} (${f.lvl}) — ${esc(f.why)}`).join('<br>')}</div>` : ''}
      ${needConsult.length ? `<div class="notice warn section">💊 มียาอันตราย ${needConsult.length} รายการที่ต้องให้เภสัชกรซักประวัติก่อน (ฟรี ใช้เวลา 2-3 นาที)
        <button class="btn sm block" style="margin-top:8px" data-consult="auto">ปรึกษาเภสัชกรตอนนี้</button></div>` : ''}
      ${needRx ? `<div class="notice danger section">📄 มียาที่ต้องใช้ใบสั่งยา <a href="#/rx"><u>อัปโหลดใบสั่งยา</u></a></div>` : ''}
      <div class="card section">
        <div class="sumrow"><span>ยอดสินค้า</span><span>${baht(cartTotal())}</span></div>
        <div class="sumrow"><span>ค่าจัดส่ง</span><span>${cartTotal() >= 299 ? '<span style="color:var(--brand-d)">ฟรี</span>' : baht(39)}</span></div>
        <div class="sumrow total"><span>รวม</span><span>${baht(cartTotal() + (cartTotal() >= 299 ? 0 : 39))}</span></div>
        ${cartTotal() < 299 ? `<p class="xs muted">ซื้อเพิ่มอีก ${baht(299 - cartTotal())} เพื่อรับส่งฟรี</p>` : ''}
      </div>
      <div class="sticky-bottom"><button class="btn block" data-go="#/checkout" ${needConsult.length || needRx ? 'disabled' : ''}>ดำเนินการสั่งซื้อ</button></div>`;
  };

  let co = { ship: myBranch() ? 'pickup' : 'express', pay: 'promptpay', store: myBranch()?.id || D.stores[0].id, usePts: false, addr: '' };
  V.checkout = () => {
    topbar({ title: 'ชำระเงิน' });
    if (!cartCount()) { setTimeout(() => go('#/cart')); return ''; }
    const ship = { express: 39, standard: 0, pickup: 0 }[co.ship] * (cartTotal() >= 299 && co.ship === 'express' ? 0 : 1);
    const disc = co.usePts ? Math.min(Math.floor(S.points / 10), Math.floor(cartTotal() * 0.2)) : 0;
    const total = cartTotal() + ship - disc;
    return `<h3>วิธีรับสินค้า</h3><div class="section" style="margin-top:10px">
      ${[['express', '🛵', 'ส่งด่วนภายใน 1 ชม.', 'จาก' + storeOf(dispStore()).name + ' · ' + (cartTotal() >= 299 ? 'ฟรี' : '฿39')],
         ['standard', '📦', 'ส่งพัสดุ 1-2 วัน', 'ฟรีค่าจัดส่ง'],
         ['pickup', '🏪', 'รับที่สาขา (Click & Collect)', 'พร้อมรับใน 30 นาที']]
        .map(([k, i, t, s]) => `<button class="opt ${co.ship === k ? 'on' : ''}" data-ship="${k}"><span class="oi">${i}</span><span class="grow"><b>${t}</b><br><span class="xs muted">${s}</span></span></button>`).join('')}</div>
      ${co.ship === 'pickup'
        ? `<label class="field"><span>เลือกสาขา</span><select class="input" id="coStore" ${cartHasDrug() && S.approvedBy ? 'disabled' : ''}>${D.stores.map((s) => `<option value="${s.id}" ${dispStore() === s.id ? 'selected' : ''}>${esc(s.name)} (${s.dist} กม.)</option>`).join('')}</select></label>`
        : `<label class="field"><span>ที่อยู่จัดส่ง</span><textarea class="input" id="coAddr" rows="2" placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด">${esc(co.addr)}</textarea></label>`}
      <h3 class="section">ชำระเงิน</h3><div style="margin-top:10px">
      ${[['promptpay', '📱', 'พร้อมเพย์ / QR'], ['card', '💳', 'บัตรเครดิต/เดบิต'], ['cod', '💵', 'เก็บเงินปลายทาง'], ['nhso', '🩺', 'สิทธิบัตรทอง (16 กลุ่มอาการ)']]
        .map(([k, i, t]) => `<button class="opt ${co.pay === k ? 'on' : ''}" data-pay="${k}"><span class="oi">${i}</span><b class="grow">${t}</b></button>`).join('')}</div>
      ${co.pay === 'nhso' ? `<div class="notice info">ใช้สิทธิได้เฉพาะยาที่เภสัชกรจ่ายตามกลุ่มอาการ และต้องยืนยันตัวตนด้วยบัตรประชาชน รายการอื่นชำระตามปกติ</div>` : ''}
      <label class="card row section"><input type="checkbox" id="coPts" ${co.usePts ? 'checked' : ''}><span class="grow small">ใช้แต้มเป็นส่วนลด (มี ${S.points} แต้ม · 10 แต้ม = ฿1)</span></label>
      <div class="card section">
        <div class="sumrow"><span>ยอดสินค้า</span><span>${baht(cartTotal())}</span></div>
        <div class="sumrow"><span>ค่าจัดส่ง</span><span>${ship ? baht(ship) : 'ฟรี'}</span></div>
        ${disc ? `<div class="sumrow" style="color:var(--brand-d)"><span>ส่วนลดจากแต้ม</span><span>−${baht(disc)}</span></div>` : ''}
        <div class="sumrow total"><span>ยอดชำระ</span><span>${baht(total)}</span></div>
        <p class="xs muted">จะได้รับ ${earnPts()} แต้ม (คิดเฉพาะสินค้าที่ไม่ใช่ยา)</p>
        ${cartHasDrug() ? `<p class="xs muted" style="margin-top:6px">💊 ยาจ่ายโดย ${esc(storeOf(dispStore()).name)} (${esc(storeOf(dispStore()).license)})</p>` : ''}
      </div>
      <div class="sticky-bottom"><button class="btn block" id="placeOrder">ยืนยันคำสั่งซื้อ ${baht(total)}</button></div>`;
  };

  function placeOrder() {
    if (co.ship !== 'pickup' && !co.addr.trim()) { toast('กรุณากรอกที่อยู่จัดส่ง'); $('#coAddr')?.focus(); return; }
    const ship = { express: 39, standard: 0, pickup: 0 }[co.ship] * (cartTotal() >= 299 && co.ship === 'express' ? 0 : 1);
    const disc = co.usePts ? Math.min(Math.floor(S.points / 10), Math.floor(cartTotal() * 0.2)) : 0;
    const total = cartTotal() + ship - disc;
    const o = {
      id: String(Date.now()).slice(-6), at: Date.now(), items: cartItems().map(({ p, q }) => ({ id: p.id, q, price: p.price })),
      ship: co.ship, pay: co.pay, store: dispStore(), addr: co.addr, total, earned: earnPts(),
      ph: cartHasDrug() && S.approvedBy ? S.approvedBy.ph : null, consult: S.approvedBy?.consult || null,
      branch: S.branch?.code || null, channel: S.branch?.source === 'pos' ? 'pos-telepharmacy' : 'telepharmacy'
    };
    S.points = S.points - disc * 10 + o.earned;
    S.orders.unshift(o); S.cart = {}; save();
    if (co.pay === 'promptpay') {
      const panel = sheet(`<h3 class="center">สแกนเพื่อชำระเงิน</h3>
        <div style="margin:16px auto;width:200px;height:200px;border-radius:16px;background:repeating-conic-gradient(#0f172a 0 25%,#fff 0 50%) 0 0/20px 20px;border:10px solid #fff;box-shadow:var(--shadow)"></div>
        <p class="center"><b>${baht(total)}</b><br><span class="xs muted">QR ตัวอย่างสำหรับเดโม</span></p>
        <button class="btn block" style="margin-top:14px" data-close>ชำระเงินแล้ว</button>`);
      $('[data-close]', panel).addEventListener('click', () => go(`#/order/${o.id}`));
    } else go(`#/order/${o.id}`);
    toast(`สั่งซื้อสำเร็จ! ได้รับ ${o.earned} แต้ม`);
  }

  /* ----- orders ----- */
  const STEPS = (o) => o.ship === 'pickup'
    ? ['รับคำสั่งซื้อแล้ว', 'เภสัชกรตรวจสอบยา', 'กำลังจัดเตรียมยา', 'พร้อมรับที่สาขา', 'รับสินค้าแล้ว']
    : ['รับคำสั่งซื้อแล้ว', 'เภสัชกรตรวจสอบยา', 'กำลังจัดเตรียมยา', o.ship === 'express' ? 'ไรเดอร์กำลังนำส่ง' : 'อยู่ระหว่างขนส่ง', 'จัดส่งสำเร็จ'];
  // เดโม: สถานะเลื่อนทุก 25 วินาที
  const orderStep = (o) => Math.min(4, Math.floor((Date.now() - o.at) / 25000));

  V.orders = () => {
    topbar({ title: 'คำสั่งซื้อของฉัน', back: false });
    if (!S.orders.length) return `<div class="empty"><div class="ei">📦</div><p>ยังไม่มีคำสั่งซื้อ</p><a class="btn" href="#/shop" style="margin-top:14px">ไปที่ร้านยา</a></div>`;
    return `<div class="stack">${S.orders.map((o) => { const st = orderStep(o); return `<a class="card" href="#/order/${o.id}" style="display:block">
      <div class="row between"><b>#${o.id}</b><span class="tag ${st === 4 ? 'green' : 'amber'}">${STEPS(o)[st]}</span></div>
      <p class="small muted" style="margin:6px 0">${new Date(o.at).toLocaleString('th-TH')} · ${o.items.length} รายการ</p>
      <div class="row between"><span>${o.items.map((i) => prod(i.id).icon).join(' ')}</span><b>${baht(o.total)}</b></div></a>`; }).join('')}</div>`;
  };

  V.order = (q, [id]) => {
    const o = S.orders.find((x) => x.id === id); if (!o) return V.notfound();
    topbar({ title: `คำสั่งซื้อ #${o.id}` });
    const st = orderStep(o);
    const store = D.stores.find((s) => s.id === o.store);
    if (st < 4) setTimeout(() => { if (location.hash.startsWith('#/order/' + id)) render(); }, 5000);
    return `${o.ship === 'express' && st >= 3 && st < 4 ? `<div class="map"><span class="pin" style="left:30%;top:40%">🏪</span><span class="pin" style="left:44%;top:52%">🛵</span><span class="me"></span></div>
        <div class="card row section" style="margin-top:12px"><div class="avatar">🧑</div><div class="grow"><b>คุณสมชาย (ไรเดอร์)</b><p class="xs muted">ถึงในอีกประมาณ 12 นาที</p></div><button class="btn sm ghost" onclick="alert('เดโม: โทรหาไรเดอร์')">📞</button></div>` : ''}
      <div class="card section"><h4 style="margin-bottom:12px">สถานะ</h4><div class="timeline">
        ${STEPS(o).map((s, i) => `<div class="st ${i < st ? 'done' : i === st ? 'now' : ''}"><b class="small">${s}</b>${i === 1 && st >= 1 ? `<p class="xs muted">ตรวจสอบโดย ${esc(o.ph ? pharm(o.ph).name + ' (' + pharm(o.ph).license + ')' : storeOf(o.store).pharmacist + ' (' + storeOf(o.store).pharmacistLicense + ')')}</p>` : ''}</div>`).join('')}
      </div></div>
      ${o.items.some((i) => isDrug(prod(i.id))) ? `<div class="card section"><h4>🏷️ ฉลากยา</h4>${o.items.filter((i) => isDrug(prod(i.id))).map((i) => drugLabel(o, prod(i.id), i.q)).join('')}</div>` : ''}
      <div class="notice info section">📞 เภสัชกรจะติดตามอาการและผลข้างเคียงจากการใช้ยาภายใน 3 วัน หากอาการแย่ลงให้ติดต่อกลับหรือพบแพทย์</div>
      <div class="card section"><h4>รายการ</h4>${o.items.map((i) => `<div class="line"><div class="thumb">${prod(i.id).icon}</div><div class="grow small">${esc(prod(i.id).name)} × ${i.q}</div><b class="small">${baht(i.price * i.q)}</b></div>`).join('')}
        <div class="hr"></div><div class="sumrow total"><span>ยอดรวม</span><span>${baht(o.total)}</span></div>
        <p class="xs muted">${o.ship === 'pickup' ? 'รับที่ ' + esc(store?.name) : 'จัดส่งไปที่: ' + esc(o.addr)}</p></div>
      <div class="row section"><button class="btn outline grow" data-reorder="${o.id}">🔁 สั่งซ้ำ</button><button class="btn ghost grow" data-remind="${o.id}">⏰ ตั้งเตือนกินยา</button></div>`;
  };

  // ฉลากยา: ชื่อยา ความแรง จำนวน วิธีใช้ คำเตือน วันที่จ่าย ผู้รับ ร้าน/ใบอนุญาต เภสัชกรผู้จ่าย
  function drugLabel(o, p, q) {
    const st = storeOf(o.store);
    const ph = o.ph ? pharm(o.ph) : { name: st.pharmacist, license: st.pharmacistLicense };
    return `<div style="border:1.5px dashed var(--line);border-radius:12px;padding:10px 12px;margin-top:10px;font-size:13px;line-height:1.6">
      <b>${esc(st.name)}</b> · ${esc(st.license)}<br><span class="xs muted">${esc(st.addr)} · โทร ${esc(st.phone)}</span>
      <div class="hr" style="margin:6px 0"></div>
      ผู้รับยา: ${esc(S.user.name)} · วันที่จ่าย ${new Date(o.at).toLocaleDateString('th-TH')}<br>
      <b>${esc(p.name)}</b>${p.generic ? ` (${esc(p.generic)})` : ''} · จำนวน ${q}<br>
      ข้อบ่งใช้/วิธีใช้: ${esc(p.desc)}<br>
      <span style="color:var(--red)">คำเตือน: อ่านฉลากก่อนใช้ หากมีอาการแพ้ให้หยุดยาและพบแพทย์</span><br>
      <span class="xs muted">เภสัชกรผู้จ่ายยา: ${esc(ph.name)} (${esc(ph.license)})</span></div>`;
  }

  /* ----- prescription upload ----- */
  V.rx = () => {
    topbar({ title: 'ส่งใบสั่งยา' });
    return `<p class="muted small" style="margin-bottom:12px;line-height:1.6">ถ่ายรูปใบสั่งยาจากโรงพยาบาล/คลินิก เภสัชกรจะตรวจสอบ จัดยา และแจ้งราคาภายใน 15 นาที</p>
      <label class="upload" id="rxDrop"><input type="file" accept="image/*,application/pdf" hidden id="rxFile">
        <div id="rxPrev"><div style="font-size:44px">📷</div><b>แตะเพื่อถ่ายรูป / เลือกไฟล์</b><p class="xs muted">รองรับ JPG, PNG, PDF</p></div></label>
      <label class="field section"><span>หมายเหตุถึงเภสัชกร</span><textarea class="input" rows="3" placeholder="เช่น ต้องการยาเพียง 1 เดือน, แพ้ยา..."></textarea></label>
      <div class="notice info">🔒 ใบสั่งยาจะถูกเก็บเป็นความลับ และใช้เพื่อการจ่ายยาเท่านั้น</div>
      <button class="btn block section" id="rxSend" disabled>ส่งให้เภสัชกรตรวจสอบ</button>`;
  };

  /* ----- NHSO (บัตรทอง) ----- */
  V.nhso = () => {
    topbar({ title: 'สิทธิบัตรทอง รับยาฟรี' });
    return `<div class="hero" style="background:linear-gradient(135deg,#1d4ed8,#3b82f6)"><h2>บัตรทอง 30 บาท รับยาที่ร้านยาได้ฟรี</h2>
        <p class="small" style="opacity:.9;margin-top:6px">ปรึกษาเภสัชกรออนไลน์ → รับยาฟรีส่งถึงบ้าน หรือรับที่สาขาที่ร่วมโครงการ</p></div>
      <div class="card section"><h4>16 กลุ่มอาการที่ใช้สิทธิได้</h4><div class="chips wrap" style="margin-top:10px">${D.nhsoSymptoms.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div></div>
      <div class="card section"><h4>ขั้นตอน</h4><ol class="small" style="line-height:1.9;padding-left:20px;margin:8px 0 0">
        <li>ยืนยันตัวตนด้วยเลขบัตรประชาชน</li><li>ปรึกษาเภสัชกรผ่านแชท/วิดีโอคอล</li><li>เภสัชกรจ่ายยาตามอาการ (ไม่มีค่าใช้จ่าย)</li><li>รับยาที่บ้านหรือที่ร้าน · ติดตามอาการใน 3 วัน</li></ol></div>
      <label class="field section"><span>เลขบัตรประชาชน 13 หลัก</span><input class="input" id="cid" inputmode="numeric" maxlength="13" placeholder="x-xxxx-xxxxx-xx-x"></label>
      <button class="btn block" id="nhsoCheck">ตรวจสอบสิทธิ</button>
      <p class="xs muted center" style="margin-top:10px">เดโม: ระบบจริงจะเชื่อมต่อการตรวจสอบสิทธิกับ สปสช.</p>`;
  };
  function thaiIdValid(id) {
    if (!/^\d{13}$/.test(id)) return false;
    let s = 0; for (let i = 0; i < 12; i++) s += +id[i] * (13 - i);
    return (11 - (s % 11)) % 10 === +id[12];
  }

  /* ----- stores ----- */
  let only24 = false;
  V.stores = () => {
    topbar({ title: 'ร้านยาใกล้ฉัน' });
    const list = D.stores.filter((s) => !only24 || s.is24);
    return `<div class="map">${D.stores.map((s, i) => `<span class="pin" style="left:${[38, 62, 25, 78, 52][i % 5]}%;top:${[42, 30, 70, 75, 60][i % 5]}%">📍</span>`).join('')}<span class="me"></span></div>
      <div class="chips section" style="margin-top:12px"><button class="chip ${only24 ? '' : 'on'}" data-24="0">ทั้งหมด</button><button class="chip ${only24 ? 'on' : ''}" data-24="1">🌙 เปิด 24 ชม.</button></div>
      <div class="stack section" style="margin-top:12px">${list.map((s) => `<div class="card">
        <div class="row between"><b>${esc(s.name)}</b>${S.branch?.code === s.id ? '<span class="tag green">สาขาของฉัน</span>' : `<button class="btn sm ghost" data-setbranch="${esc(s.id)}">เลือกสาขานี้</button>`}</div>
        <p class="small muted" style="margin:4px 0 8px">🕘 ${esc(s.open)} · มีเภสัชกรประจำตลอดเวลาทำการ</p>
        <div class="row" style="flex-wrap:wrap;gap:6px">${s.is24 ? '<span class="tag green">24 ชม.</span>' : ''}${s.nhso ? '<span class="tag blue">ร่วมโครงการบัตรทอง</span>' : ''}<span class="tag">Click & Collect</span></div>
        <div class="row" style="margin-top:10px"><a class="btn sm outline grow" href="tel:${s.phone}">📞 โทร</a><a class="btn sm ghost grow" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('ร้านขายยา ' + s.name.replace('MOHYA สาขา', ''))}">🧭 นำทาง</a></div></div>`).join('')}</div>`;
  };

  /* ----- reminders ----- */
  V.reminders = () => {
    topbar({ title: 'เตือนกินยา' });
    const done = S.reminders.filter((r) => r.taken[today()]).length;
    const pct = S.reminders.length ? Math.round((done / S.reminders.length) * 100) : 0;
    return `<div class="card"><div class="row between"><b>วันนี้</b><span class="small muted">${done}/${S.reminders.length} รายการ</span></div>
        <div class="progress" style="margin-top:10px"><i style="width:${pct}%"></i></div></div>
      <div class="card section">${S.reminders.length ? S.reminders.slice().sort((a, b) => a.time.localeCompare(b.time)).map((r) => `<div class="list-item rem">
        <div class="time">${esc(r.time)}</div><div class="grow"><b class="small">${esc(r.name)}</b><p class="xs muted">${esc(r.note || '')}</p></div>
        <button class="check ${r.taken[today()] ? 'on' : ''}" data-take="${r.id}" aria-label="บันทึกว่ากินแล้ว">✓</button>
        <button class="small muted" data-delrem="${r.id}" aria-label="ลบ">✕</button></div>`).join('') : '<p class="muted small center">ยังไม่มีรายการ</p>'}</div>
      <button class="btn block section" id="addRem">+ เพิ่มการเตือน</button>
      <button class="btn ghost block" style="margin-top:8px" id="notif">🔔 เปิดการแจ้งเตือนบนอุปกรณ์</button>`;
  };
  function remSheet(prefill = '') {
    const panel = sheet(`<h3>เพิ่มการเตือนกินยา</h3><div class="section" style="margin-top:12px">
      <label class="field"><span>ชื่อยา</span><input class="input" id="rName" value="${esc(prefill)}" placeholder="เช่น พาราเซตามอล 500 มก."></label>
      <label class="field"><span>เวลา</span><input class="input" type="time" id="rTime" value="08:00"></label>
      <label class="field"><span>วิธีใช้</span><select class="input" id="rNote"><option>หลังอาหาร</option><option>ก่อนอาหาร 30 นาที</option><option>ก่อนนอน</option><option>เมื่อมีอาการ</option></select></label>
      <button class="btn block" id="rSave">บันทึก</button></div>`);
    $('#rSave', panel).onclick = () => {
      const name = $('#rName', panel).value.trim(); if (!name) return toast('กรุณาใส่ชื่อยา');
      S.reminders.push({ id: 'r' + Date.now(), name, time: $('#rTime', panel).value, note: $('#rNote', panel).value, taken: {} });
      save(); closeSheet(); render(); toast('เพิ่มการเตือนแล้ว');
    };
  }
  // ตรวจทุก 30 วินาที แล้วแจ้งเตือนเมื่อถึงเวลา (ขณะเปิดแอป)
  setInterval(() => {
    const hm = new Date().toTimeString().slice(0, 5);
    S.reminders.forEach((r) => {
      if (r.time === hm && !r.taken[today()] && r._n !== today() + hm) {
        r._n = today() + hm; save();
        if (window.Notification?.permission === 'granted') new Notification('ถึงเวลากินยา 💊', { body: `${r.name} · ${r.note || ''}`, icon: '/icons/icon.svg' });
        else toast(`⏰ ถึงเวลากินยา: ${r.name}`);
      }
    });
  }, 30000);

  /* ----- interaction checker ----- */
  let icList = [];
  V.interactions = () => {
    topbar({ title: 'ตรวจสอบยาตีกัน' });
    const res = findInteractions(icList);
    return `<p class="small muted" style="margin-bottom:12px">ใส่ชื่อยาที่ใช้อยู่ (ไทยหรืออังกฤษ) ระบบจะตรวจหาคู่ยาที่อาจเกิดอันตรกิริยา</p>
      <form class="row" id="icForm"><input class="input grow" id="icIn" list="drugList" placeholder="เช่น warfarin, ไอบูโพรเฟน"><button class="btn">เพิ่ม</button><button type="button" class="icon-btn" id="icScan" aria-label="สแกนกล่องยา" title="สแกนบาร์โค้ดกล่องยา">▥</button></form>
      <datalist id="drugList">${Object.entries(D.drugNames).map(([e, t]) => `<option value="${e}">${t}</option>`).join('')}</datalist>
      ${S.health.meds.length ? `<button class="btn sm ghost section" id="icMine" style="margin-top:10px">+ เพิ่มยาประจำตัวจากโปรไฟล์ (${S.health.meds.length})</button>` : ''}
      <div class="chips wrap section" style="margin-top:12px">${icList.map((d, i) => `<span class="chip">${esc(dn(normalizeDrug(d)))} <button data-icdel="${i}" aria-label="ลบ">✕</button></span>`).join('') || '<span class="muted small">ยังไม่มีรายการยา</span>'}</div>
      ${icList.length >= 2 ? (res.length
        ? `<div class="stack section">${res.map((r) => `<div class="notice ${r.lvl === 'รุนแรง' ? 'danger' : 'warn'}"><b>${esc(dn(r.a))} + ${esc(dn(r.b))}</b> · ระดับ${esc(r.lvl)}<br>${esc(r.why)}</div>`).join('')}</div>`
        : `<div class="notice ok section">✅ ไม่พบคู่ยาที่ตีกันในฐานข้อมูล</div>`) : ''}
      <div class="notice info section">ข้อมูลนี้เป็นเพียงการตรวจสอบเบื้องต้น ไม่ใช่การวินิจฉัย ควรยืนยันกับเภสัชกรเสมอ</div>
      <button class="btn block section" data-consult="auto">💬 ให้เภสัชกรตรวจสอบรายการยาของฉัน</button>`;
  };

  /* ----- rewards ----- */
  V.rewards = () => {
    topbar({ title: 'สะสมแต้ม' });
    const tiers = [['Silver', 0], ['Gold', 500], ['Platinum', 2000]];
    const cur = tiers.filter((t) => S.points >= t[1]).pop();
    const next = tiers.find((t) => t[1] > S.points);
    const rewards = [['คูปองส่วนลด ฿20', 200, '🎟️'], ['ส่งด่วนฟรี 1 ครั้ง', 150, '🛵'], ['วิตามินซี 1 ขวด', 1500, '🍊'], ['ตรวจวัดความดัน+น้ำตาลฟรีที่สาขา', 300, '🩺']];
    return `<div class="tier"><p class="small" style="opacity:.8">ระดับสมาชิก</p><div class="lvl" style="font-size:24px">${cur[0]} Member</div>
        <div style="font-size:30px;font-weight:700;font-family:Prompt;margin-top:6px">${S.points.toLocaleString()} <span style="font-size:15px">แต้ม</span></div>
        ${next ? `<div class="progress" style="margin-top:10px;background:rgba(255,255,255,.2)"><i style="width:${(S.points / next[1]) * 100}%;background:#fcd34d"></i></div><p class="xs" style="opacity:.8;margin-top:6px">อีก ${next[1] - S.points} แต้ม เพื่อเป็น ${next[0]}</p>` : ''}</div>
      <div class="notice info section">ทุก ฿25 = 1 แต้ม (เฉพาะสินค้าสุขภาพที่ไม่ใช่ยา) · ให้คะแนนเภสัชกร +10</div>
      <div class="section-h section"><h3>แลกรางวัล</h3></div>
      <div class="card">${rewards.map(([n, p, i]) => `<div class="list-item"><div class="li">${i}</div><div class="grow"><b class="small">${n}</b><p class="xs muted">${p} แต้ม</p></div>
        <button class="btn sm ${S.points >= p ? '' : 'outline'}" data-redeem="${p}" data-rname="${esc(n)}" ${S.points >= p ? '' : 'disabled'}>แลก</button></div>`).join('')}</div>`;
  };

  /* ----- profile & health ----- */
  V.profile = () => {
    topbar({ title: 'บัญชีของฉัน', back: false });
    const h = S.health;
    return `<div class="card row"><div class="avatar" style="width:60px;height:60px">🙂</div><div class="grow"><h3>${esc(S.user.name)}</h3><p class="small muted">${esc(S.user.phone || 'ยังไม่ได้ระบุเบอร์โทร')}</p></div><button class="btn sm ghost" id="editUser">แก้ไข</button></div>
      <a class="card row section" href="#/health" style="margin-top:14px"><div class="thumb">🩺</div><div class="grow"><b>ข้อมูลสุขภาพ</b>
        <p class="xs muted">แพ้ยา: ${h.allergies.length ? esc(h.allergies.join(', ')) : 'ไม่มี'} · โรคประจำตัว: ${h.conditions.length ? esc(h.conditions.join(', ')) : 'ไม่มี'}</p></div><span class="chev">›</span></a>
      <div class="card section">
        ${[['#/rewards', '🎁', 'คะแนนสะสม', S.points + ' แต้ม'], ['#/orders', '📦', 'ประวัติคำสั่งซื้อ', S.orders.length + ' รายการ'], ['#/consult', '💬', 'ประวัติการปรึกษา', S.consults.length + ' ครั้ง'],
           ['#/reminders', '⏰', 'เตือนกินยา', S.reminders.length + ' รายการ'], ['#/interactions', '⚠️', 'ตรวจสอบยาตีกัน', ''], ['#/nhso', '💳', 'สิทธิบัตรทอง', S.user.nhso ? 'ยืนยันแล้ว' : ''], ['#/stores', '📍', 'สาขาร้านยา', '']]
          .map(([h2, i, t, s]) => `<a class="list-item" href="${h2}"><div class="li">${i}</div><b class="grow small">${t}</b><span class="xs muted">${s}</span><span class="chev">›</span></a>`).join('')}
      </div>
      <div class="card section"><div class="list-item"><div class="li">🔒</div><div class="grow"><b class="small">ความยินยอม PDPA</b><p class="xs muted">${S.pdpa ? 'ให้ความยินยอมแล้ว' : 'ยังไม่ได้ให้ความยินยอม'}</p></div>
        ${S.pdpa ? '<button class="btn sm outline" id="revoke">ถอน</button>' : ''}</div>
        <div class="list-item"><div class="li">🗑️</div><b class="grow small">ล้างข้อมูลในเครื่อง</b><button class="btn sm danger" id="reset">ล้าง</button></div></div>
      <p class="xs muted center section">MOHYA Telepharmacy v1.0 · เดโมต้นแบบ</p>`;
  };

  V.health = () => {
    topbar({ title: 'ข้อมูลสุขภาพ' });
    const h = S.health;
    const field = (k, label, ph, sug) => `<div class="card section"><b>${label}</b>
      <div class="chips wrap" style="margin:10px 0">${h[k].map((v, i) => `<span class="chip on">${esc(v)} <button data-hdel="${k}:${i}" aria-label="ลบ" style="color:#fff">✕</button></span>`).join('') || '<span class="small muted">ไม่มี</span>'}</div>
      <form class="row" data-hadd="${k}"><input class="input grow" placeholder="${ph}"><button class="btn sm">เพิ่ม</button></form>
      <div class="chips wrap" style="margin-top:8px">${sug.filter((s) => !h[k].includes(s)).map((s) => `<button class="chip" data-hsug="${k}:${esc(s)}">+ ${esc(s)}</button>`).join('')}</div></div>`;
    return `<div class="notice info">ข้อมูลนี้จะแสดงให้เภสัชกรเห็นทุกครั้งที่ปรึกษา และใช้ตรวจสอบการแพ้ยา/ยาตีกันอัตโนมัติเมื่อสั่งซื้อ</div>
      ${field('allergies', '💥 ประวัติแพ้ยา', 'เช่น ibuprofen, เพนิซิลลิน', ['NSAIDs', 'เพนิซิลลิน', 'aspirin', 'ซัลฟา'])}
      ${field('conditions', '🫀 โรคประจำตัว', 'เช่น เบาหวาน', ['ความดันโลหิตสูง', 'เบาหวาน', 'หอบหืด', 'โรคไต', 'โรคกระเพาะ'])}
      ${field('meds', '💊 ยาที่ใช้ประจำ', 'เช่น warfarin', ['metformin', 'enalapril', 'warfarin', 'simvastatin'])}
      <div class="card section"><label class="field"><span>น้ำหนัก (กก.)</span><input class="input" id="hW" inputmode="decimal" value="${esc(h.weight)}"></label>
        <label class="field"><span>วันเกิด</span><input class="input" type="date" id="hB" value="${esc(h.birth)}"></label>
        <label class="row small"><input type="checkbox" id="hP" ${h.pregnant ? 'checked' : ''}> ตั้งครรภ์ / ให้นมบุตร</label></div>`;
  };

  V.notfound = () => { topbar({ title: 'ไม่พบหน้า' }); return `<div class="empty"><div class="ei">🤔</div>ไม่พบหน้าที่ต้องการ<br><a class="btn" href="#/" style="margin-top:12px">กลับหน้าแรก</a></div>`; };

  /* ---------------- router ---------------- */
  const ROUTES = { '': 'home', consult: 'consult', chat: 'chat', call: 'call', triage: 'triage', shop: 'shop', product: 'product', cart: 'cart', checkout: 'checkout', orders: 'orders', order: 'order', rx: 'rx', nhso: 'nhso', stores: 'stores', reminders: 'reminders', interactions: 'interactions', rewards: 'rewards', profile: 'profile', health: 'health' };
  const TAB = { home: 'home', consult: 'consult', chat: 'consult', call: 'consult', triage: 'home', shop: 'shop', product: 'shop', cart: 'shop', checkout: 'shop', orders: 'orders', order: 'orders', profile: 'profile', health: 'profile', rewards: 'profile' };
  let prevRaw = null, prevName = '';

  function render() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const [head, ...params] = path.split('/');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const name = ROUTES[head] || 'notfound';
    if (prevName === 'call' && name !== 'call') stopCall();
    if (name === 'triage' && prevName !== 'triage') tri = { step: 0, flags: [], sym: null };
    const routeChanged = prevRaw !== raw;
    prevRaw = raw; prevName = name;
    $('#tabbar').classList.toggle('hidden', ['chat', 'call', 'checkout'].includes(name));
    const view = $('#view');
    view.className = 'view' + (['chat', 'call'].includes(name) ? ' flush' : '');
    const scroll = view.scrollTop;
    view.innerHTML = V[name](q, params);
    if (routeChanged) view.scrollTop = 0; else view.scrollTop = scroll;
    $$('#tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === TAB[name]));
    afterRender(name, params);
  }
  window.addEventListener('hashchange', render);

  function afterRender(name) {
    if (name === 'shop') {
      const inp = $('#shopQ');
      inp.oninput = () => { shopQ = inp.value; $('#plist').innerHTML = shopList(); };
      $('#shopScan').onclick = () => scanTo((code) => {
        const p = byBarcode(code);
        if (p) go(`#/product/${p.id}`);
        else { shopQ = code; render(); toast(`ไม่พบสินค้าบาร์โค้ด ${code}`); }
      });
    }
    if (name === 'checkout') {
      $('#coAddr') && ($('#coAddr').oninput = (e) => (co.addr = e.target.value));
      $('#coStore') && ($('#coStore').onchange = (e) => (co.store = e.target.value));
      $('#coPts').onchange = (e) => { co.usePts = e.target.checked; render(); };
      $('#placeOrder').onclick = placeOrder;
    }
    if (name === 'rx') {
      $('#rxFile').onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        if (f.type.startsWith('image/')) { const r = new FileReader(); r.onload = () => ($('#rxPrev').innerHTML = `<img src="${r.result}" alt="ใบสั่งยา">`); r.readAsDataURL(f); }
        else $('#rxPrev').innerHTML = `<div style="font-size:44px">📄</div><b>${esc(f.name)}</b>`;
        $('#rxSend').disabled = false;
      };
      $('#rxSend').onclick = () => { S.rxUploaded = true; save(); toast('ส่งใบสั่งยาแล้ว เภสัชกรจะติดต่อกลับภายใน 15 นาที'); setTimeout(() => go('#/chat/p3'), 800); };
    }
    if (name === 'nhso') {
      $('#nhsoCheck').onclick = () => {
        const id = $('#cid').value.replace(/\D/g, '');
        if (!thaiIdValid(id)) return toast('เลขบัตรประชาชนไม่ถูกต้อง');
        S.user.nhso = true; save();
        sheet(`<div class="center"><div style="font-size:54px">✅</div><h3>ยืนยันสิทธิบัตรทองแล้ว</h3><p class="small muted" style="margin:8px 0 16px">คุณสามารถรับยาฟรีตาม 16 กลุ่มอาการ</p>
          <button class="btn block" data-close onclick="location.hash='#/consult?mode=chat'">ปรึกษาเภสัชกรเลย</button></div>`);
      };
    }
    if (name === 'reminders') {
      $('#addRem').onclick = () => remSheet();
      $('#notif').onclick = async () => {
        if (!('Notification' in window)) return toast('อุปกรณ์นี้ไม่รองรับการแจ้งเตือน');
        const p = await Notification.requestPermission();
        toast(p === 'granted' ? 'เปิดการแจ้งเตือนแล้ว' : 'ไม่ได้รับอนุญาตให้แจ้งเตือน');
      };
    }
    if (name === 'interactions') {
      $('#icForm').onsubmit = (e) => { e.preventDefault(); const v = $('#icIn').value.trim(); if (v) { icList.push(v); render(); } };
      $('#icScan').onclick = () => scanTo((code) => {
        const p = byBarcode(code);
        if (p?.generic) { icList.push(p.generic); render(); toast(`เพิ่ม ${p.name}`); }
        else toast(`ไม่พบยาบาร์โค้ด ${code} — พิมพ์ชื่อยาแทนได้`);
      });
      $('#icMine') && ($('#icMine').onclick = () => { icList = [...new Set(icList.concat(S.health.meds))]; render(); });
    }
    if (name === 'health') {
      $$('[data-hadd]').forEach((f) => (f.onsubmit = (e) => { e.preventDefault(); const v = $('input', f).value.trim(); if (v) { S.health[f.dataset.hadd].push(v); save(); render(); } }));
      $('#hW').onchange = (e) => { S.health.weight = e.target.value; save(); };
      $('#hB').onchange = (e) => { S.health.birth = e.target.value; save(); };
      $('#hP').onchange = (e) => { S.health.pregnant = e.target.checked; save(); };
    }
    if (name === 'profile') {
      $('#editUser').onclick = () => {
        const panel = sheet(`<h3>แก้ไขข้อมูล</h3><div style="margin-top:12px"><label class="field"><span>ชื่อ</span><input class="input" id="uN" value="${esc(S.user.name)}"></label>
          <label class="field"><span>เบอร์โทร</span><input class="input" id="uP" inputmode="tel" value="${esc(S.user.phone)}"></label><button class="btn block" id="uS">บันทึก</button></div>`);
        $('#uS', panel).onclick = () => { S.user.name = $('#uN', panel).value.trim() || 'คุณผู้ใช้'; S.user.phone = $('#uP', panel).value.trim(); save(); closeSheet(); render(); };
      };
      $('#revoke') && ($('#revoke').onclick = () => { S.pdpa = false; save(); render(); toast('ถอนความยินยอมแล้ว'); });
      $('#reset').onclick = () => { if (confirm('ล้างข้อมูลทั้งหมดในเครื่องนี้?')) { localStorage.removeItem(KEY); location.hash = '#/'; location.reload(); } };
    }
  }

  /* ---------------- global delegated clicks ---------------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-go]');
    if (!t || t.closest('#sheet') && !t.dataset.go) return;
    const d = t.dataset;
    if (d.go) { e.preventDefault(); closeSheet(); go(d.go); }
    else if (d.add) addToCart(d.add);
    else if (d.addrec) { d.addrec.split(',').forEach((id) => { S.cart[id] = (S.cart[id] || 0) + 1; }); save(); topbarRefresh(); toast('เพิ่มยาตามคำแนะนำลงตะกร้าแล้ว'); setTimeout(() => go('#/cart'), 600); }
    else if (d.consult) startConsult(d.consult);
    else if (d.mode) { consultMode = d.mode; render(); }
    else if (d.qr) userSay(d.qr);
    else if (d.cat) { shopCat = d.cat; render(); }
    else if (d.inc) { S.cart[d.inc]++; save(); render(); }
    else if (d.dec) { if (--S.cart[d.dec] <= 0) delete S.cart[d.dec]; save(); render(); }
    else if (d.ship) { co.ship = d.ship; render(); }
    else if (d.pay) { co.pay = d.pay; render(); }
    else if (d.reorder) { S.orders.find((o) => o.id === d.reorder).items.forEach((i) => { S.cart[i.id] = (S.cart[i.id] || 0) + i.q; }); save(); go('#/cart'); }
    else if (d.remind) { const o = S.orders.find((x) => x.id === d.remind); remSheet(prod(o.items[0].id).name); }
    else if (d.take) { const r = S.reminders.find((x) => x.id === d.take); r.taken[today()] = !r.taken[today()]; save(); render(); }
    else if (d.delrem) { S.reminders = S.reminders.filter((x) => x.id !== d.delrem); save(); render(); }
    else if (d.icdel) { icList.splice(+d.icdel, 1); render(); }
    else if (d.hdel) { const [k, i] = d.hdel.split(':'); S.health[k].splice(+i, 1); save(); render(); }
    else if (d.hsug) { const [k, v] = d.hsug.split(/:(.*)/s); S.health[k].push(v); save(); render(); }
    else if (d.setbranch) { const st = D.stores.find((x) => x.id === d.setbranch); S.branch = { code: st.id, name: st.name.replace(/\s*\(.*\)$/, ''), source: 'app', at: Date.now() }; co.store = st.id; save(); render(); toast(`เลือก ${st.name} แล้ว`); }
    else if (d['24'] !== undefined) { only24 = d['24'] === '1'; render(); }
    else if (d.redeem) { S.points -= +d.redeem; save(); render(); toast(`แลก "${d.rname}" สำเร็จ`); }
    else if (d.tri) {
      if (d.tri === 'next') { tri.flags = $$('[data-flag]').filter((c) => c.checked).map((c) => +c.dataset.flag); tri.step = tri.flags.length ? 9 : 1; }
      else if (d.tri === 'result') tri.step = 2;
      else tri = { step: 0, flags: [], sym: null };
      render();
    } else if (d.sym) { tri.sym = d.sym; render(); }
  });

  render();
})();
