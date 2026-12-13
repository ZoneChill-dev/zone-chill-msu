// Serverless Function สำหรับคุยกับ Gemini AI อย่างปลอดภัยผ่าน Environment Variable (ZoneChill_API_Key)
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    // ใช้ ZoneChill_API_Key เป็นหลัก (และรองรับ GEMINI_API_KEY เผื่อไว้)
    const apiKey = (process.env.ZoneChill_API_Key || process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
        return res.status(503).json({
            error: 'NO_API_KEY',
            message: 'ไม่พบ ZoneChill_API_Key ใน Environment Variables ของ Vercel'
        });
    }

    try {
        let body = req.body;
        if (typeof body === 'string') {
            body = JSON.parse(body);
        }
        const { contents, systemInstruction } = body || {};
        if (!Array.isArray(contents)) {
            return res.status(400).json({ error: 'Invalid contents payload' });
        }

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents,
                systemInstruction,
                generationConfig: {
                    temperature: 0.45,
                    topP: 0.9,
                    maxOutputTokens: 450
                }
            })
        });

        const data = await response.json();
        if (!response.ok) {
            return res.status(response.status).json({ error: data?.error?.message || 'Gemini API Error' });
        }

        const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return res.status(200).json({ reply: replyText });
    } catch (err) {
        console.error('Chat API Error:', err);
        return res.status(500).json({ error: err.message });
    }
}
