// Cloudflare Pages Function: GET /api/health — จุดเริ่มต้นสำหรับ backend จริง (D1, R2, Realtime)
export const onRequestGet = () =>
  Response.json({ ok: true, service: 'mohya-telepharmacy', time: new Date().toISOString() });
