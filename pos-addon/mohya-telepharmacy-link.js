/*!
 * MOHYA POS add-on: ปุ่ม "Mohya TelePharmacy" → เปิดแอป Telepharmacy ของสาขาที่ล็อกอินอยู่
 *
 * ไม่แก้หน้าตา ฟีเจอร์ หรือโค้ดเดิมของ POS — แค่รับคลิกของปุ่มนี้ปุ่มเดียว
 * (ปุ่มเดิม: <button class="ribbon-btn main" data-action="block" data-name="Mohya TelePharmacy">)
 *
 * ติดตั้ง: วางไฟล์นี้ในโฟลเดอร์ public/ ของ POS แล้วเพิ่มใน index.html ก่อน </body>
 *   <script src="/mohya-telepharmacy-link.js" defer></script>
 * เปลี่ยน URL ได้โดยตั้ง window.MOHYA_TELEPHARMACY_URL ก่อนโหลดไฟล์นี้
 */
(function () {
  'use strict';
  var DEFAULT_URL = 'https://mohya-telepharmacy.pages.dev/';
  var SELECTOR = 'button.ribbon-btn[data-name="Mohya TelePharmacy"]';

  function baseUrl() { return window.MOHYA_TELEPHARMACY_URL || DEFAULT_URL; }

  // สาขาจาก session ที่ POS เก็บไว้ (window.__legacyDb.session) หรือถาม /api/auth/session
  function getBranch() {
    var s = window.__legacyDb && window.__legacyDb.session;
    if (s && s.branchId) return Promise.resolve({ id: s.branchId, name: s.branchName || '' });
    return fetch('/api/auth/session', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) {
        var x = (j && (j.session || j)) || {};
        var id = x.branchId || localStorage.getItem('mohya_login_branch') || '';
        return { id: id, name: x.branchName || '' };
      })
      .catch(function () { return { id: localStorage.getItem('mohya_login_branch') || '', name: '' }; });
  }

  function buildUrl(b) {
    var u = new URL(baseUrl());
    if (b.id) u.searchParams.set('branch', b.id);
    if (b.name) u.searchParams.set('branch_name', b.name);
    u.searchParams.set('source', 'pos');
    return u.toString();
  }

  // ใช้ capture บน window เพื่อรับคลิกก่อน React และไม่ให้แสดงข้อความ "ยังไม่เปิดใช้" เดิม
  window.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest && e.target.closest(SELECTOR);
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // เปิดหน้าต่างทันทีในจังหวะคลิก (กัน pop-up blocker) แล้วค่อยใส่ URL ที่มีรหัสสาขา
    var w = window.open('', 'mohya-telepharmacy');
    getBranch().then(function (b) {
      var url = buildUrl(b);
      if (w) { try { w.opener = null; } catch (_) {} w.location.href = url; }
      else window.location.assign(url);
    });
  }, true);
})();
