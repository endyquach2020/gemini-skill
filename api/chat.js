export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { prompt, systemInstruction, model, images, userEmail } = req.body;

  const ALLOWED_USERS = {
    'nhicnttcantho@gmail.com': 'H?n quy?n: kh?ng gi?i h?n',
  };

  if (!userEmail || !ALLOWED_USERS[userEmail]) {
    return res.status(403).json({ error: 'Email c?a b?n ch?a ???c c?p quy?n s? d?ng h? th?ng n?y.' });
  }

  const API_KEY = process.env.GEMINI_API_KEY || 'AQ.Ab8RN6JN3u3YOapAYV_VMgoNd9_79M4dNmvDn_pkJXgb24FVmA';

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
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${API_KEY}`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction || 'B?n l? tr? l? AI h?u ?ch.' }]
        },
        contents: [{ role: 'user', parts }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'L?i t? Google Gemini API');
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Kh?ng c? ph?n h?i.';
    return res.status(200).json({ reply, quotaText: ALLOWED_USERS[userEmail] });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
