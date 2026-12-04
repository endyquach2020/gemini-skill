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
    const parts = [
      {
        text: prompt || 'Hãy phân tích hình ảnh sản phẩm này và viết kịch bản hoàn chỉnh theo đúng hướng dẫn hệ thống.'
      }
    ];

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
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:streamGenerateContent?alt=sse`;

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

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({
        error: `Google API (${response.status}): ${errText.slice(0, 200)}`
      });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(decoder.decode(value, { stream: true }));
    }

    res.end();
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({ error: error.message });
    }
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
}
