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
    // Luôn có câu lệnh kích hoạt nếu người dùng chỉ gửi ảnh mà không gõ chữ
    parts.push({ text: prompt || 'Hãy phân tích hình ảnh sản phẩm này và viết kịch bản hoàn chỉnh theo đúng hướng dẫn hệ thống.' });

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

    const selectedModel = model || 'gemini-3.5-flash';
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction || 'Bạn là trợ lý AI hữu ích.' }]
        },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.7
        }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Lỗi từ Google Gemini API');
    }

    // Gộp tất cả các đoạn text trả về (tránh sót nội dung ở parts[1], parts[2]...)
    const candidateParts = data.candidates?.[0]?.content?.parts || [];
    const reply = candidateParts
      .filter(p => p.text && !p.thought)
      .map(p => p.text)
      .join('\n') || 'Không có phản hồi.';

    return res.status(200).json({ reply, quotaText: ALLOWED_USERS[userEmail] });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
