# เชื่อมปุ่ม "Mohya TelePharmacy" ใน MOHYA POS

POS: `https://mohya-pos.mohyagroup.workers.dev` (Cloudflare Workers + D1)

## 1. Deploy แอป Telepharmacy (ครั้งเดียว)

Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git
- Repository: `boonyawatbb-svg/repo-mohyagroup2017-wq-mohya-group-pos-cloudflare`
- Production branch: `claude/telepharmacy-app-jq8fz8` (หรือ `main` หลัง merge)
- Build command: *(เว้นว่าง)* · Build output directory: `public`
- Project name: `mohya-telepharmacy` → ได้ URL `https://mohya-telepharmacy.pages.dev`

หรือใช้คำสั่ง: `npx wrangler pages deploy public --project-name mohya-telepharmacy`

## 2. รูปแบบลิงก์ (ใช้ได้ทุกสาขา)

```
https://mohya-telepharmacy.pages.dev/?branch=<รหัสสาขา>&branch_name=<ชื่อสาขา>&source=pos
```

ตัวอย่าง: `https://mohya-telepharmacy.pages.dev/?branch=DKT001&branch_name=หมอยาด่านขุนทด&source=pos`

| พารามิเตอร์ | จำเป็น | ความหมาย |
|---|---|---|
| `branch` | ✔ | รหัสสาขาใน POS (A-Z, 0-9, `-`, `_` ยาว 2–20 ตัว) |
| `branch_name` | | ชื่อสาขาที่แสดงในแอป |
| `source` | | ใส่ `pos` เพื่อบันทึกว่าเปิดจาก POS |

แอปจะจำสาขาไว้ ใช้สาขานี้เป็นค่าเริ่มต้นในการรับยา/จ่ายยา และจับคู่เภสัชกรของสาขาก่อน
คำสั่งซื้อจะบันทึก `branch` และ `channel: 'pos-telepharmacy'` แล้วลบพารามิเตอร์ออกจาก URL หลังอ่าน
**ห้ามส่งข้อมูลส่วนบุคคล** (ชื่อพนักงาน/ลูกค้า เลขบัตร) ทาง URL

## 3. เชื่อมปุ่มใน POS แบบไม่แก้หน้าตา/ฟีเจอร์เดิม (แนะนำ)

ใช้ไฟล์ add-on `pos-addon/mohya-telepharmacy-link.js` — **ไม่แตะโค้ด React ของ POS**
มันรับคลิกเฉพาะปุ่ม `data-name="Mohya TelePharmacy"` ปุ่มเดียว อ่านรหัส/ชื่อสาขาจาก session ที่ POS มีอยู่แล้ว
(`window.__legacyDb.session` หรือ `/api/auth/session`) แล้วเปิดแอป Telepharmacy ในแท็บใหม่ ปุ่มอื่นทำงานเหมือนเดิมทุกอย่าง

1. คัดลอก `mohya-telepharmacy-link.js` ไปไว้ในโฟลเดอร์ `public/` ของโปรเจกต์ POS
2. เพิ่ม 1 บรรทัดใน `index.html` ของ POS ก่อน `</body>`:
   ```html
   <script src="/mohya-telepharmacy-link.js" defer></script>
   ```
3. ถ้า URL ของแอปไม่ใช่ `https://mohya-telepharmacy.pages.dev/` ให้เพิ่มก่อนบรรทัดข้างบน:
   ```html
   <script>window.MOHYA_TELEPHARMACY_URL = 'https://<url-ที่ได้จริง>/';</script>
   ```
4. Build/deploy POS ตามปกติ

## 3b. (ทางเลือก) แก้ใน source ของ POS โดยตรง

### สิ่งที่พบจาก POS ที่ deploy อยู่ (ตรวจ 4 ธ.ค. 2569)

- POS เป็นแอป React (Vite) บน Cloudflare Workers
- ปุ่มริบบอนตอนนี้เป็น `cs({ act: a, a: "block", n: "Mohya TelePharmacy", cls: "main" })`
  โดย action `"block"` คือ placeholder ของฟีเจอร์ที่ยังไม่เปิดใช้ (ปุ่มอื่นที่ยังไม่ทำก็ใช้ `"block"` เหมือนกัน)
- ฟังก์ชันจัดการ action ใช้รูปแบบ `if (action === "branchreceive") return ...`
- ข้อมูลผู้ใช้ที่ล็อกอิน (`s`) มี `s.branchId` (เช่น `DKT001`) และ `s.branchName` (เช่น `หมอยาด่านขุนทด`)

### แก้ใน source ของ POS (2 จุด)

**จุดที่ 1 — ปุ่มริบบอน:** เปลี่ยน action จาก `"block"` เป็น `"telepharmacy"`

```jsx
<RibbonButton act={act} a="telepharmacy" n="Mohya TelePharmacy" cls="main">🌐 Mohya TelePharmacy</RibbonButton>
```

**จุดที่ 2 — ตัวจัดการ action:** เพิ่มก่อนบรรทัด `if (action === "branchreceive") ...`
(`session` คือ object ผู้ใช้ที่ล็อกอิน ตัวเดียวกับที่มี `branchId` / `branchName`)

```js
if (action === "telepharmacy") {
  const u = new URL("https://mohya-telepharmacy.pages.dev/");
  u.searchParams.set("branch", session.branchId);
  if (session.branchName) u.searchParams.set("branch_name", session.branchName);
  u.searchParams.set("source", "pos");
  window.open(u.toString(), "mohya-telepharmacy", "noopener");
  return;
}
```

ชื่อ `RibbonButton`, `act`, `action`, `session` เป็นชื่อสมมติ ใน build ถูกย่อเป็น `cs`, `a`, `s` — ให้ใช้ชื่อจริงใน source

### ตัวอย่างทั่วไป

ในโค้ด POS ให้ปุ่ม Mohya TelePharmacy เรียกฟังก์ชันนี้ โดยใช้รหัสและชื่อสาขาที่ล็อกอินอยู่
(ปรับชื่อตัวแปร `currentBranch` ให้ตรงกับที่ POS ใช้เก็บสาขาปัจจุบัน เช่น `DKT001`)

```js
const TELEPHARMACY_URL = 'https://mohya-telepharmacy.pages.dev/';

function openTelePharmacy() {
  const u = new URL(TELEPHARMACY_URL);
  u.searchParams.set('branch', currentBranch.code);   // เช่น 'DKT001'
  u.searchParams.set('branch_name', currentBranch.name); // เช่น 'หมอยาด่านขุนทด'
  u.searchParams.set('source', 'pos');
  window.open(u.toString(), 'mohya-telepharmacy', 'noopener');
}
```

ถ้าปุ่มเป็นลิงก์ `<a>` ที่สร้างฝั่ง Worker (HTML) ให้ใส่ href แบบนี้ (encode ชื่อสาขา):

```js
const href = `${TELEPHARMACY_URL}?branch=${encodeURIComponent(branch.code)}&branch_name=${encodeURIComponent(branch.name)}&source=pos`;
// <a href="${href}" target="_blank" rel="noopener">🌐 Mohya TelePharmacy</a>
```

## 4. ส่วนที่ใช้ร่วมกับ POS อยู่แล้ว

- สแกนบาร์โค้ดผ่าน `mohya-pos-scanner` (โปรโตคอล `MOHYA_BARCODE_SCAN`)

## ขั้นต่อไป (ต้องมีโค้ด/API ของ POS)

ดึงสินค้า ราคา และสต็อกแต่ละสาขาจาก D1 ของ POS · ส่งคำสั่งซื้อเข้า POS ตัดสต็อกสาขา · ใช้สมาชิก/แต้มร่วมกัน
