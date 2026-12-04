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

## 3. แก้ปุ่มใน POS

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
