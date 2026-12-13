// Serverless Function สำหรับอ่านและบันทึกข้อมูลสถานที่ + หมวดหมู่ลง Vercel Storage (Upstash Redis)
export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    const STORE_KEY = 'zone_chill_msu_places_v4';

    if (!redisUrl || !redisToken) {
        return res.status(503).json({
            error: 'ยังไม่ได้เชื่อมต่อ Storage ใน Vercel'
        });
    }

    try {
        if (req.method === 'GET') {
            const response = await fetch(redisUrl, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${redisToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(['GET', STORE_KEY])
            });
            const data = await response.json();
            if (!response.ok || data.error) {
                throw new Error(data.error || 'Upstash GET error');
            }
            const parsed = data.result ? JSON.parse(data.result) : { zones: [], categories: [] };
            if (Array.isArray(parsed)) {
                return res.status(200).json({ zones: parsed, categories: [] });
            }
            return res.status(200).json({
                zones: Array.isArray(parsed.zones) ? parsed.zones : [],
                categories: Array.isArray(parsed.categories) ? parsed.categories : []
            });
        }

        if (req.method === 'POST') {
            const { zones, categories, pin } = req.body || {};

            if (pin !== '1234') {
                return res.status(401).json({ error: 'รหัสผ่านแอดมินไม่ถูกต้อง' });
            }
            if (!Array.isArray(zones)) {
                return res.status(400).json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' });
            }

            const payloadToSave = {
                zones,
                categories: Array.isArray(categories) ? categories : []
            };

            const response = await fetch(redisUrl, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${redisToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(['SET', STORE_KEY, JSON.stringify(payloadToSave)])
            });

            const data = await response.json();
            if (!response.ok || data.error) {
                throw new Error(data.error || 'Failed to write to Upstash Redis');
            }

            return res.status(200).json({ success: true });
        }

        return res.status(405).json({ error: 'Method Not Allowed' });
    } catch (err) {
        console.error('Vercel Storage API Error:', err);
        return res.status(500).json({ error: err.message });
    }
}
