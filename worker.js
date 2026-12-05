/**
 * Cloudflare Worker cho hệ thống VTTKiemTraTrucTuyen.EDU pro
 * - Phục vụ giao diện tĩnh (index.html) qua env.ASSETS
 * - Cung cấp API POST /api/digitize để AI Chuyên gia Số hóa Dữ liệu Khảo thí phân tích đề thi bất kỳ bố cục
 *   (hỗ trợ OpenAI / Gemini / Cloudflare Workers AI)
 */

const DEFAULT_SYSTEM_PROMPT = `Vai trò: Bạn là chuyên gia số hóa dữ liệu khảo thí.
Nhiệm vụ: Đọc toàn bộ văn bản đề thi được cung cấp (bất kể bố cục trình bày thế nào) và trích xuất chính xác danh sách câu hỏi cùng đáp án đúng.

Quy tắc nhận dạng linh hoạt:
1. Cấu trúc câu hỏi: Tự động nhận diện các dạng câu hỏi (trắc nghiệm 4 lựa chọn A/B/C/D, trắc nghiệm Đúng/Sai a/b/c/d, trả lời ngắn, hoặc điền khuyết) dù tiêu đề câu bắt đầu bằng "Câu 1.", "Câu 1:", "1/", "Bài 1" hay không đánh số.
2. Nhận diện đáp án đúng: Tự động phát hiện phương án đúng thông qua bất kỳ dấu hiệu nào có trong văn bản gốc, bao gồm: chữ được in đậm, gạch chân, in nghiêng, bôi màu (đỏ, xanh, vàng...), đánh dấu sao (*A.), hoặc đối chiếu với bảng đáp án nằm ở cuối đề.
3. Xử lý bố cục: Bỏ qua các yếu tố gây nhiễu như tiêu đề trang (Header/Footer), số trang, khung bảng chia cột A-B-C-D, hoặc ngắt dòng giữa chừng.

Định dạng đầu ra: Xuất kết quả dưới dạng JSON chuẩn gồm mảng "questions", mỗi phần tử có:
- "stt": số thứ tự câu (số nguyên)
- "type": "MCQ" | "TF" | "SA"
- "text": nội dung câu hỏi đã làm sạch
- "options": mảng 4 phương án (với MCQ hoặc 4 ý a,b,c,d với TF, rỗng với SA)
- "correctIndex": chỉ số 0..3 (với MCQ)
- "tfAnswers": mảng 4 boolean [true/false,...] (với TF)
- "shortAnswer": chuỗi đáp án ngắn (với SA)
- "points": điểm gợi ý (0.25 cho MCQ, 1.0 cho TF, 0.5 cho SA)`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Xử lý CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Endpoint AI Số hóa Khảo thí
    if (url.pathname === '/api/digitize' && request.method === 'POST') {
      return handleDigitizeExam(request, env);
    }

    // Phục vụ tệp tĩnh (index.html) từ thư mục public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('VTTKiemTraTrucTuyen.EDU pro Worker đang hoạt động.', {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
};

async function handleDigitizeExam(request, env) {
  try {
    const body = await request.json();
    const systemPrompt = body.systemPrompt || DEFAULT_SYSTEM_PROMPT;
    const rawText = (body.text || '').trim();
    const rawHtml = (body.html || '').trim();

    if (!rawText && !rawHtml) {
      return jsonResponse({ error: 'Thiếu nội dung đề thi đầu vào.' }, 400);
    }

    const authHeader = request.headers.get('Authorization') || '';
    const clientApiKey = authHeader.replace(/^Bearer\s+/i, '').trim();
    const openaiKey = clientApiKey.startsWith('sk-') ? clientApiKey : (env.OPENAI_API_KEY || '');
    const geminiKey = clientApiKey.startsWith('AIza') ? clientApiKey : (env.GEMINI_API_KEY || '');

    const userContent = rawHtml
      ? `VĂN BẢN ĐỀ THI:\n${rawText}\n\nMÃ HTML ĐỊNH DẠNG (CHỨA IN ĐẬM/GẠCH CHÂN/MÀU SẮC):\n${rawHtml.slice(0, 24000)}`
      : `VĂN BẢN ĐỀ THI:\n${rawText}`;

    // Ưu tiên 1: Gọi Gemini API nếu có GEMINI_API_KEY
    if (geminiKey) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userContent }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1
          }
        })
      });

      if (res.ok) {
        const data = await res.json();
        const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(textOut);
        const questions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return jsonResponse({ source: 'gemini', questions });
      }
    }

    // Ưu tiên 2: Gọi OpenAI API nếu có OPENAI_API_KEY
    if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
          ]
        })
      });

      if (res.ok) {
        const data = await res.json();
        const textOut = data?.choices?.[0]?.message?.content || '{}';
        const parsed = JSON.parse(textOut);
        const questions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return jsonResponse({ source: 'openai', questions });
      }
    }

    // Ưu tiên 3: Cloudflare Workers AI binding (nếu cấu hình [ai] trong wrangler.toml)
    if (env.AI) {
      const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ]
      });
      const rawOut = aiRes?.response || '{}';
      const jsonMatch = rawOut.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const questions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return jsonResponse({ source: 'workers-ai', questions });
      }
    }

    // Trả về 204/fallback để frontend tự chạy bộ phân tích cục bộ không cần API key
    return jsonResponse({
      source: 'local-fallback',
      questions: [],
      message: 'Chưa cấu hình AI API Key trên Worker; giao diện sẽ dùng bộ số hóa thông minh cục bộ.'
    });
  } catch (err) {
    return jsonResponse({ error: err.message || 'Lỗi xử lý số hóa đề thi.' }, 500);
  }
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}
