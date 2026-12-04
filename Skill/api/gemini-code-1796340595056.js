export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { prompt, systemInstruction, model, imageBase64, mimeType, userEmail } = req.body;

  // Danh sách email được cấp quyền truy cập (Bạn có thể thêm email học viên/khách vào đây)
  const ALLOWED_USERS = {
    'nhicnttcantho@gmail.com': 'Hạn quyền: không giới hạn',
    // 'hocvien1@gmail.com': 'Hạn quyền: 30 ngày'
  };

  if (!userEmail || !ALLOWED_USERS[userEmail]) {
    return res.status(403).json({ error: 'Email của bạn chưa được cấp quyền sử dụng hệ thống này.' });
  }

  try {
    const parts = [];
    if (prompt) parts.push({ text: prompt });
    if (imageBase64) {
      parts.push({
        inline_data: {
          mime_type: mimeType || 'image/jpeg',
          data: imageBase64
        }
      });
    }

    const selectedModel = model || 'gemini-2.5-flash-lite';
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${process.env.AQ.Ab8RN6KRICXzMzEqivXqR_MWSyAzmhKg-_A4N4fhYWv-h-zuXw}`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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