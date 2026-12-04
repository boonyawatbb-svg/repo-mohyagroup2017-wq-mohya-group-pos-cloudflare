// ข้อมูลตัวอย่าง (mock data) สำหรับเดโม — ในระบบจริงให้ดึงจาก API / D1
window.DATA = {
  // เชื่อมกับระบบ MOHYA POS — หน้าสแกนบาร์โค้ดตัวเดียวกับที่ POS ใช้ (repo: mohyagroup2017-wq/mohya-pos-scanner)
  // เปลี่ยน URL ให้ตรงกับที่ deploy จริง หรือกำหนดผ่าน localStorage key 'mohya-scanner-url'
  pos: {
    scannerUrl: localStorage.getItem('mohya-scanner-url') || 'https://mohyagroup2017-wq.github.io/mohya-pos-scanner/'
  },
  pharmacists: [
    { id: 'p1', store: 's1', teleReg: 'TP-0001', name: 'ภก. ธนพล ใจดี', license: 'ภ.12345', exp: 9, rating: 4.9, reviews: 1284, langs: ['ไทย', 'English'], tags: ['โรคเรื้อรัง', 'ยาเด็ก'], online: true, avatar: '👨‍⚕️' },
    { id: 'p2', store: 's2', teleReg: 'TP-0002', name: 'ภญ. ศิริพร แสงทอง', license: 'ภ.23456', exp: 6, rating: 4.8, reviews: 932, langs: ['ไทย', 'English', '中文'], tags: ['ผิวหนัง', 'เวชสำอาง'], online: true, avatar: '👩‍⚕️' },
    { id: 'p3', store: 's1', teleReg: 'TP-0003', name: 'ภญ. กมลชนก วงศ์ใหญ่', license: 'ภ.34567', exp: 12, rating: 4.9, reviews: 2011, langs: ['ไทย'], tags: ['ผู้สูงอายุ', 'เบาหวาน/ความดัน'], online: true, avatar: '👩‍⚕️' },
    { id: 'p4', store: 's3', teleReg: 'TP-0004', name: 'ภก. ณัฐวุฒิ พรมมา', license: 'ภ.45678', exp: 4, rating: 4.7, reviews: 418, langs: ['ไทย', 'English'], tags: ['สมุนไพร', 'วิตามิน'], online: false, avatar: '👨‍⚕️' }
  ],

  // 16 กลุ่มอาการที่ใช้สิทธิบัตรทอง (สปสช.) รับยาที่ร้านยาได้ — ตัวอย่างแสดงผล
  nhsoSymptoms: [
    'ปวดหัว', 'เวียนหัว', 'ปวดข้อ/ปวดกล้ามเนื้อ', 'ไข้', 'ไอ', 'เจ็บคอ', 'ปวดท้อง', 'ท้องผูก',
    'ท้องเสีย', 'ถ่ายปัสสาวะขัด', 'ตกขาวผิดปกติ', 'ปวดประจำเดือน', 'ผื่นคัน/แพ้', 'บาดแผล', 'อาการทางตา', 'อาการทางหู'
  ],

  categories: [
    { id: 'all', name: 'ทั้งหมด', icon: '🛒' },
    { id: 'cold', name: 'หวัด/ไอ', icon: '🤧' },
    { id: 'pain', name: 'แก้ปวด/ไข้', icon: '🌡️' },
    { id: 'stomach', name: 'ระบบทางเดินอาหาร', icon: '🫄' },
    { id: 'skin', name: 'ผิวหนัง', icon: '🧴' },
    { id: 'vitamin', name: 'วิตามิน', icon: '💊' },
    { id: 'device', name: 'อุปกรณ์การแพทย์', icon: '🩺' },
    { id: 'mom', name: 'แม่และเด็ก', icon: '🍼' }
  ],

  // type: household = ยาสามัญประจำบ้าน, dangerous = ยาอันตราย (ต้องปรึกษาเภสัชกรก่อนซื้อ),
  //       rx = ยาควบคุมพิเศษ (ต้องมีใบสั่งยา), product = สินค้าทั่วไป
  products: [
    { id: 'm1', barcode: '8850000000010', name: 'พาราเซตามอล 500 มก. (10 เม็ด)', cat: 'pain', price: 25, type: 'household', icon: '💊', generic: 'paracetamol', desc: 'บรรเทาปวด ลดไข้ ไม่ควรเกิน 8 เม็ด/วัน' },
    { id: 'm2', barcode: '8850000000027', name: 'ไอบูโพรเฟน 400 มก. (10 เม็ด)', cat: 'pain', price: 45, type: 'dangerous', icon: '💊', generic: 'ibuprofen', desc: 'ยาต้านการอักเสบ (NSAIDs) ทานหลังอาหารทันที' },
    { id: 'm3', barcode: '8850000000034', name: 'ยาแก้ไอน้ำดำ 60 มล.', cat: 'cold', price: 35, type: 'household', icon: '🧪', generic: 'brown mixture', desc: 'บรรเทาอาการไอ ขับเสมหะ' },
    { id: 'm4', barcode: '8850000000041', name: 'คลอร์เฟนิรามีน 4 มก. (10 เม็ด)', cat: 'cold', price: 15, type: 'dangerous', icon: '💊', generic: 'chlorpheniramine', desc: 'ยาแก้แพ้ ลดน้ำมูก อาจทำให้ง่วง' },
    { id: 'm5', barcode: '8850000000058', name: 'ลอราทาดีน 10 มก. (10 เม็ด)', cat: 'cold', price: 60, type: 'dangerous', icon: '💊', generic: 'loratadine', desc: 'ยาแก้แพ้ ชนิดไม่ง่วง' },
    { id: 'm6', barcode: '8850000000065', name: 'ผงเกลือแร่ ORS (5 ซอง)', cat: 'stomach', price: 30, type: 'household', icon: '🥤', generic: 'ors', desc: 'ทดแทนน้ำและเกลือแร่ เมื่อท้องเสีย' },
    { id: 'm7', barcode: '8850000000072', name: 'ยาลดกรด (อะลูมินา-แมกนีเซีย) 240 มล.', cat: 'stomach', price: 75, type: 'household', icon: '🧪', generic: 'antacid', desc: 'บรรเทาอาการแสบร้อนกลางอก ท้องอืด' },
    { id: 'm8', barcode: '8850000000089', name: 'โอเมพราโซล 20 มก. (14 แคปซูล)', cat: 'stomach', price: 120, type: 'dangerous', icon: '💊', generic: 'omeprazole', desc: 'ลดการหลั่งกรด ทานก่อนอาหารเช้า' },
    { id: 'm9', barcode: '8850000000096', name: 'ครีมไฮโดรคอร์ติโซน 1% 5 กรัม', cat: 'skin', price: 55, type: 'dangerous', icon: '🧴', generic: 'hydrocortisone', desc: 'ลดผื่นคัน อักเสบ ไม่ควรใช้ต่อเนื่องนาน' },
    { id: 'm10', barcode: '8850000000102', name: 'คาลาไมน์โลชั่น 120 มล.', cat: 'skin', price: 59, type: 'household', icon: '🧴', generic: 'calamine', desc: 'บรรเทาอาการคันจากผื่น ยุงกัด' },
    { id: 'm11', barcode: '8850000000119', name: 'วิตามินซี 1000 มก. (30 เม็ด)', cat: 'vitamin', price: 290, type: 'product', icon: '🍊', generic: 'vitamin c', desc: 'เสริมภูมิคุ้มกัน' },
    { id: 'm12', barcode: '8850000000126', name: 'วิตามินบีรวม (30 เม็ด)', cat: 'vitamin', price: 185, type: 'product', icon: '🟡', generic: 'vitamin b', desc: 'บำรุงระบบประสาท' },
    { id: 'm13', barcode: '8850000000133', name: 'ปรอทวัดไข้ดิจิทัล', cat: 'device', price: 149, type: 'product', icon: '🌡️', generic: '', desc: 'วัดผลไว 10 วินาที' },
    { id: 'm14', barcode: '8850000000140', name: 'เครื่องวัดความดันดิจิทัล', cat: 'device', price: 1290, type: 'product', icon: '🩺', generic: '', desc: 'วัดที่ต้นแขน จำค่าได้ 60 ครั้ง' },
    { id: 'm15', barcode: '8850000000157', name: 'หน้ากากอนามัย (50 ชิ้น)', cat: 'device', price: 99, type: 'product', icon: '😷', generic: '', desc: 'กรอง 3 ชั้น' },
    { id: 'm16', barcode: '8850000000164', name: 'พาราเซตามอลน้ำเชื่อมเด็ก 60 มล.', cat: 'mom', price: 40, type: 'household', icon: '🍼', generic: 'paracetamol', desc: 'ลดไข้สำหรับเด็ก ขนาดยาตามน้ำหนักตัว' },
    { id: 'm17', barcode: '8850000000171', name: 'แอสไพริน 81 มก. (30 เม็ด)', cat: 'pain', price: 50, type: 'dangerous', icon: '💊', generic: 'aspirin', desc: 'ใช้ตามคำแนะนำแพทย์/เภสัชกรเท่านั้น' },
    { id: 'm18', barcode: '8850000000188', name: 'อะม็อกซีซิลลิน 500 มก.', cat: 'cold', price: 80, type: 'dangerous', icon: '💊', generic: 'amoxicillin', desc: 'ยาปฏิชีวนะ จ่ายเมื่อเภสัชกรประเมินว่าจำเป็นเท่านั้น' }
  ],

  stores: [
    // สาขาจริงจาก MOHYA POS (รหัสสาขาตรงกับ POS) — สาขาอื่นที่ส่งมาจาก POS ทาง ?branch= จะถูกเพิ่มอัตโนมัติ
    { id: 'DKT001', license: 'ขย.1 (รอระบุเลขจริง)', pharmacist: 'เภสัชกรผู้มีหน้าที่ปฏิบัติการ', pharmacistLicense: '-', addr: 'ด่านขุนทด นครราชสีมา', name: 'หมอยาด่านขุนทด (DKT001)', dist: 0, open: 'ตามเวลาทำการสาขา', is24: false, nhso: true, phone: '-' },
    { id: 's1', license: 'ขย.1 10/2569 (ตัวอย่าง)', pharmacist: 'ภญ. กมลชนก วงศ์ใหญ่', pharmacistLicense: 'ภ.34567', addr: '24 ซ.สุขุมวิท 24 คลองเตย กรุงเทพฯ', name: 'MOHYA สาขาสุขุมวิท 24', dist: 0.8, open: '24 ชั่วโมง', is24: true, nhso: true, phone: '02-000-0001' },
    { id: 's2', license: 'ขย.1 11/2569 (ตัวอย่าง)', pharmacist: 'ภญ. ศิริพร แสงทอง', pharmacistLicense: 'ภ.23456', addr: '99 ถ.พหลโยธิน สามเสนใน พญาไท กรุงเทพฯ', name: 'MOHYA สาขาอารีย์', dist: 2.3, open: '08:00 - 22:00', is24: false, nhso: true, phone: '02-000-0002' },
    { id: 's3', license: 'ขย.1 12/2569 (ตัวอย่าง)', pharmacist: 'ภก. ณัฐวุฒิ พรมมา', pharmacistLicense: 'ภ.45678', addr: '5 ถ.บางนา-ตราด บางนา กรุงเทพฯ', name: 'MOHYA สาขาบางนา', dist: 5.1, open: '09:00 - 21:00', is24: false, nhso: false, phone: '02-000-0003' },
    { id: 's4', license: 'ขย.1 13/2569 (ตัวอย่าง)', pharmacist: 'ภก. ธนพล ใจดี', pharmacistLicense: 'ภ.12345', addr: '88 ถ.พหลโยธิน ประชาธิปัตย์ ธัญบุรี ปทุมธานี', name: 'MOHYA สาขารังสิต', dist: 18.6, open: '24 ชั่วโมง', is24: true, nhso: true, phone: '02-000-0004' }
  ],

  // ข้อมูลยาตีกันตัวอย่าง (generic, generic, ระดับ, คำอธิบาย) — ไม่ใช่ฐานข้อมูลทางคลินิกฉบับสมบูรณ์
  interactions: [
    ['warfarin', 'aspirin', 'รุนแรง', 'เพิ่มความเสี่ยงเลือดออกอย่างมาก'],
    ['warfarin', 'ibuprofen', 'รุนแรง', 'เพิ่มความเสี่ยงเลือดออกในทางเดินอาหาร'],
    ['ibuprofen', 'aspirin', 'ปานกลาง', 'ลดผลป้องกันหัวใจของแอสไพริน และเพิ่มความเสี่ยงแผลในกระเพาะ'],
    ['simvastatin', 'clarithromycin', 'รุนแรง', 'เพิ่มระดับยาลดไขมัน เสี่ยงกล้ามเนื้อสลาย'],
    ['sildenafil', 'nitroglycerin', 'รุนแรง', 'ความดันโลหิตต่ำอย่างรุนแรง ห้ามใช้ร่วมกัน'],
    ['ibuprofen', 'enalapril', 'ปานกลาง', 'ลดประสิทธิภาพยาลดความดัน และอาจกระทบการทำงานของไต'],
    ['omeprazole', 'clopidogrel', 'ปานกลาง', 'อาจลดประสิทธิภาพของยาต้านเกล็ดเลือด'],
    ['chlorpheniramine', 'alcohol', 'ปานกลาง', 'เพิ่มอาการง่วงซึม ห้ามขับขี่'],
    ['paracetamol', 'alcohol', 'ปานกลาง', 'เพิ่มความเสี่ยงต่อตับเมื่อดื่มสุราเป็นประจำ'],
    ['metformin', 'alcohol', 'ปานกลาง', 'เพิ่มความเสี่ยงภาวะกรดแลคติกคั่ง']
  ],
  drugNames: {
    paracetamol: 'พาราเซตามอล', ibuprofen: 'ไอบูโพรเฟน', aspirin: 'แอสไพริน', warfarin: 'วาร์ฟาริน',
    simvastatin: 'ซิมวาสแตติน', clarithromycin: 'คลาริโทรมัยซิน', sildenafil: 'ซิลเดนาฟิล',
    nitroglycerin: 'ไนโตรกลีเซอรีน', enalapril: 'อีนาลาพริล', omeprazole: 'โอเมพราโซล',
    clopidogrel: 'โคลพิโดเกรล', chlorpheniramine: 'คลอร์เฟนิรามีน', alcohol: 'แอลกอฮอล์',
    metformin: 'เมทฟอร์มิน', loratadine: 'ลอราทาดีน', amoxicillin: 'อะม็อกซีซิลลิน'
  },

  // ตัวประเมินอาการเบื้องต้น
  triage: {
    redFlags: [
      'เจ็บแน่นหน้าอก / หายใจลำบาก',
      'แขนขาอ่อนแรงครึ่งซีก ปากเบี้ยว พูดไม่ชัด',
      'ซึม สับสน หรือหมดสติ',
      'ไข้สูงเกิน 39.5°C ร่วมกับชัก หรือคอแข็ง',
      'อาเจียน/ถ่ายเป็นเลือด',
      'แพ้ยารุนแรง: ปากบวม ตาบวม หายใจมีเสียงวี้ด'
    ],
    advice: {
      'ไข้': { otc: ['m1', 'm13'], tip: 'ดื่มน้ำมาก ๆ เช็ดตัวด้วยน้ำอุณหภูมิห้อง พักผ่อน หากไข้เกิน 3 วันควรพบแพทย์' },
      'ไอ': { otc: ['m3'], tip: 'จิบน้ำอุ่น งดน้ำเย็น หากไอเกิน 2 สัปดาห์ หรือมีเลือดปน ควรพบแพทย์' },
      'เจ็บคอ': { otc: ['m1'], tip: 'กลั้วคอด้วยน้ำเกลือ หากมีหนอง/ไข้สูง เภสัชกรจะประเมินความจำเป็นของยาปฏิชีวนะ' },
      'ท้องเสีย': { otc: ['m6'], tip: 'จิบผงเกลือแร่บ่อย ๆ ทานอาหารอ่อน หากถ่ายเป็นน้ำมากกว่า 8 ครั้ง/วัน ควรพบแพทย์' },
      'ปวดท้อง': { otc: ['m7'], tip: 'หลีกเลี่ยงอาหารเผ็ด/มัน หากปวดรุนแรงบริเวณท้องน้อยขวา ควรพบแพทย์ทันที' },
      'ผื่นคัน/แพ้': { otc: ['m10', 'm5'], tip: 'หลีกเลี่ยงสิ่งกระตุ้น ไม่เกา หากผื่นลามเร็วหรือมีไข้ ควรพบแพทย์' },
      'ปวดหัว': { otc: ['m1'], tip: 'พักผ่อน ดื่มน้ำ หากปวดรุนแรงฉับพลันแบบไม่เคยเป็น ควรพบแพทย์ทันที' },
      'ปวดข้อ/ปวดกล้ามเนื้อ': { otc: ['m1', 'm2'], tip: 'ประคบเย็นใน 48 ชม.แรก แล้วจึงประคบร้อน' }
    }
  },

  promos: [
    { title: 'ส่งฟรี! เมื่อสั่งครบ 299.-', sub: 'จัดส่งจากร้านยาของเภสัชกรผู้ให้บริการ ติดตามได้ตลอดทาง', color: 'linear-gradient(135deg,#0f9d8a,#38c3a8)' },
    { title: 'บัตรทองรับยาฟรี', sub: 'ปรึกษาเภสัชกร 16 กลุ่มอาการ ไม่มีค่าใช้จ่าย', color: 'linear-gradient(135deg,#2563eb,#60a5fa)' },
    { title: 'คะแนน x2 ทุกวันพุธ', sub: 'เฉพาะสินค้าสุขภาพที่ไม่ใช่ยา', color: 'linear-gradient(135deg,#f97316,#fb923c)' }
  ]
};
