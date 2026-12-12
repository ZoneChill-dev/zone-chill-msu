// Serverless Function สำหรับอ่านและบันทึกข้อมูลสถานที่ลง Vercel Storage (Upstash Redis / Vercel KV)
export default async function handler(req, res) {
    // รองรับทั้งชื่อตัวแปรของ Vercel KV เดิม และ Upstash Redis ใหม่ในหน้า Storage
    const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    const STORE_KEY = 'zone_chill_msu_places_v2';

    if (!redisUrl || !redisToken) {
        return res.status(503).json({
            error: 'ยังไม่ได้เชื่อมต่อ Storage ใน Vercel (กรุณากด Create Database > Upstash Redis ในหน้า Storage ของ Vercel)'
        });
    }

    try {
        // 1. ดึงข้อมูลสถานที่ทั้งหมด (GET)
        if (req.method === 'GET') {
            const response = await fetch(`${redisUrl}/get/${STORE_KEY}`, {
                headers: { Authorization: `Bearer ${redisToken}` }
            });
            const data = await response.json();
            const zones = data.result ? JSON.parse(data.result) : [];
            return res.status(200).json({ zones });
        }

        // 2. บันทึกข้อมูลสถานที่ทั้งหมด (POST)
        if (req.method === 'POST') {
            const { zones, pin } = req.body || {};

            // ตรวจสอบรหัสแอดมินฝั่ง Server เพื่อความปลอดภัย
            if (pin !== '1234') {
                return res.status(401).json({ error: 'รหัสผ่านแอดมินไม่ถูกต้อง' });
            }
            if (!Array.isArray(zones)) {
                return res.status(400).json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' });
            }

            const response = await fetch(`${redisUrl}/set/${STORE_KEY}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${redisToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(JSON.stringify(zones))
            });

            if (!response.ok) {
                throw new Error('Failed to write to Vercel Storage');
            }

            return res.status(200).json({ success: true });
        }

        return res.status(405).json({ error: 'Method Not Allowed' });
    } catch (err) {
        console.error('Vercel Storage API Error:', err);
        return res.status(500).json({ error: err.message });
    }
}
