export const config = {
  runtime: 'edge',
};

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { prompt, systemInstruction, model, images, userEmail } = await req.json();

    const ALLOWED_USERS = {
      'nhicnttcantho@gmail.com': 'Hạn quyền: không giới hạn',
    };

    if (!userEmail || !ALLOWED_USERS[userEmail]) {
      return new Response(
        JSON.stringify({ error: 'Email của bạn chưa được cấp quyền sử dụng hệ thống này.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
    if (!API_KEY) {
      return new Response(
        JSON.stringify({ error: 'Chưa cấu hình biến GEMINI_API_KEY trên Vercel.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const parts = [
      {
        text: prompt || 'Hãy phân tích hình ảnh sản phẩm này và viết kịch bản hoàn chỉnh theo đúng hướng dẫn hệ thống.',
      },
    ];

    if (Array.isArray(images) && images.length > 0) {
      images.forEach((img) => {
        if (img.base64) {
          parts.push({
            inline_data: {
              mime_type: img.mimeType || 'image/jpeg',
              data: img.base64,
            },
          });
        }
      });
    }

    const selectedModel = model || 'gemini-3.5-flash';
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:streamGenerateContent?alt=sse`;

    const geminiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction || 'Bạn là trợ lý AI hữu ích.' }],
        },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.7,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errData = await geminiRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || `Lỗi từ Google Gemini API (${geminiRes.status})`);
    }

    // Chuyển tiếp trực tiếp luồng dữ liệu từ Google về trình duyệt (0 độ trễ, không giới hạn timeout)
    return new Response(geminiRes.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
