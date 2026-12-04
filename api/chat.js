export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { prompt, systemInstruction, model, images, userEmail } = req.body;
  const ALLOWED_USERS = { "nhicnttcantho@gmail.com": "Hạn quyền: không giới hạn" };
  if (!userEmail || !ALLOWED_USERS[userEmail]) return res.status(403).json({ error: "Email chưa được cấp quyền." });

  try {
    const parts = [];
    if (prompt) parts.push({ text: prompt });
    if (Array.isArray(images)) {
      images.forEach(img => {
        if (img.base64) parts.push({ inline_data: { mime_type: img.mimeType || "image/jpeg", data: img.base64 } });
      });
    }
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model || "gemini-2.5-flash"}:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction || "Bạn là trợ lý AI hữu ích." }] },
        contents: [{ role: "user", parts }]
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "Lỗi Gemini API");
    return res.status(200).json({ reply: data.candidates?.[0]?.content?.parts?.[0]?.text || "", quotaText: ALLOWED_USERS[userEmail] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
