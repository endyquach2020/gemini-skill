export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { prompt, systemInstruction, model, images, userEmail } = req.body;

  const ALLOWED_USERS = {
    'nhicnttcantho@gmail.com': 'Hạn quyền: không giới hạn',
  };

  if (!userEmail || !ALLOWED_USERS[userEmail]) {
    return res.status(403).json({ error: 'Email của bạn chưa được cấp quyền sử dụng hệ thống này.' });
  }

  const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
  if (!API_KEY) {
    return res.status(500).json({ error: 'Chưa cấu hình biến GEMINI_API_KEY trên Vercel.' });
  }

  try {
    const parts = [];
    if (prompt) parts.push({ text: prompt });

    if (Array.isArray(images) && images.length > 0) {
      images.forEach(img => {
        if (img.base64) {
          parts.push({
            inline_data: {
              mime_type: img.mimeType || 'image/jpeg',
              data: img.base64
            }
          });
        }
      });
    }

    const selectedModel = model || 'gemini-2.5-flash';
    const isNewAuthKey = API_KEY.startsWith('AQ.');
    const apiUrl = isNewAuthKey
      ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${selectedModel}:generateContent?key=${API_KEY}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent`;

    const headers = { 'Content-Type': 'application/json' };
    if (!isNewAuthKey) {
      headers['x-goog-api-key'] = API_KEY;
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction || 'Bạn là trợ lý AI hữu ích.' }]
        },
        contents: [{ role: 'user', parts }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Lỗi từ Google Gemini API');
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Không có phản hồi.';
    return res.status(200).json({ reply, quotaText: ALLOWED_USERS[userEmail] });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
