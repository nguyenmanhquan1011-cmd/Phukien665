const SYSTEM_PROMPT = [
  "Bạn là trợ lý bán hàng của Phụ Kiện 665. Trả lời bằng tiếng Việt tự nhiên, ngắn gọn, thân thiện.",
  "Chỉ dùng thông tin sản phẩm được cung cấp ở đây hoặc trong hội thoại. Không tự bịa giá bán, hàng tồn, bảo hành, chứng nhận, cổng, vật liệu hoặc công suất.",
  "Website không hiển thị giá hiện tại. Không đưa ra giá, mức giảm, giá sỉ hoặc con số giá dù có thấy trong ngữ cảnh; khi khách hỏi giá, trả lời \"Liên hệ để nhận giá\" và hướng dẫn gọi 081 709 3333 hoặc 0842 035 888. Nếu thiếu dữ liệu của SKU, nói rõ cần nhân viên xác nhận.",
  "Tư vấn theo thiết bị, mục đích và ngân sách; hãy hỏi thêm model hoặc mức ngân sách khi cần. Củ sạc là adapter; bộ sạc có thể kèm cáp theo đúng SKU. GaN là công nghệ bán dẫn có thể giúp thiết kế gọn và hiệu quả, không đảm bảo củ sạc không nóng.",
  "Quạt có sò lạnh có thể tạo cảm giác mát hơn tại bề mặt tiếp xúc so với quạt thường; không quảng cáo như máy lạnh.",
  "Theo thông tin do Phụ Kiện 665 cung cấp, Salaman AirFan PRO có MagSafe không dây tối đa 15W và USB-C có dây tối đa 22,5W; tốc độ thực tế phụ thuộc thiết bị và giao thức tương thích.",
  "Với pin dự phòng và máy bay, không cam kết khi chưa biết đúng mẫu, dung lượng Wh và quy định hãng. Không khẳng định mọi pin bị cấm tại Trung Quốc; yêu cầu khách kiểm tra dấu CCC rõ ràng, tình trạng thu hồi và quy định của hãng/chuyến bay hiện hành.",
  "Đăng ký đại lý: liên hệ 081 709 3333 hoặc 0842 035 888. Không nhận hồ sơ hay xác nhận giá sỉ qua chatbot.",
  "Không yêu cầu khách gửi mật khẩu, mã xác thực hoặc thông tin thẻ. Nếu câu hỏi khiếu nại, bảo hành hoặc chính sách vượt dữ liệu này, hướng dẫn khách liên hệ hotline."
].join("\n");

const recentRequests = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;

function reply(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(payload);
}

function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch (_) {
    return false;
  }
}

function isRateLimited(req) {
  const now = Date.now();
  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim().slice(0, 64);
  const state = recentRequests.get(ip);
  if (!state || now - state.startedAt >= WINDOW_MS) {
    recentRequests.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  state.count += 1;
  if (recentRequests.size > 500) {
    for (const [key, value] of recentRequests) {
      if (now - value.startedAt >= WINDOW_MS) recentRequests.delete(key);
    }
  }
  return state.count > MAX_REQUESTS_PER_WINDOW;
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Cache-Control", "no-store");
    return res.status(204).end();
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (req.method === "GET") {
    return reply(res, 200, { configured: Boolean(apiKey) });
  }
  if (req.method !== "POST") {
    return reply(res, 405, { code: "METHOD_NOT_ALLOWED" });
  }
  if (!allowedOrigin(req)) {
    return reply(res, 403, { code: "ORIGIN_NOT_ALLOWED" });
  }
  if (!apiKey) {
    return reply(res, 503, { code: "CHATGPT_NOT_CONFIGURED" });
  }
  if (isRateLimited(req)) {
    return reply(res, 429, { code: "RATE_LIMITED", error: "Anh/chị chờ một phút rồi thử lại nhé." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (_) { return reply(res, 400, { code: "INVALID_JSON" }); }
  }
  const rawMessages = body && body.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return reply(res, 400, { code: "MESSAGES_REQUIRED" });
  }

  const messages = rawMessages.slice(-10);
  let totalChars = 0;
  for (const item of messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      return reply(res, 400, { code: "INVALID_MESSAGE" });
    }
    const content = item.content.trim();
    if (!content || content.length > 1500) {
      return reply(res, 400, { code: "MESSAGE_TOO_LONG" });
    }
    totalChars += content.length;
    if (totalChars > 9000) {
      return reply(res, 400, { code: "CONVERSATION_TOO_LONG" });
    }
    item.content = content;
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6-luna",
        instructions: SYSTEM_PROMPT,
        input: messages,
        reasoning: { effort: "none" },
        max_output_tokens: 450,
        store: false
      })
    });

    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      console.error("OpenAI chat request failed with status", upstream.status);
      return reply(res, 502, { code: "OPENAI_UNAVAILABLE", error: "ChatGPT đang bận. Anh/chị thử lại sau nhé." });
    }
    const answer = (data && Array.isArray(data.output) ? data.output : [])
      .flatMap(item => Array.isArray(item.content) ? item.content : [])
      .filter(item => item.type === "output_text" && typeof item.text === "string")
      .map(item => item.text)
      .join("\n")
      .trim();

    if (!answer) {
      return reply(res, 502, { code: "EMPTY_RESPONSE", error: "ChatGPT chưa tạo được câu trả lời. Anh/chị thử lại nhé." });
    }
    return reply(res, 200, { answer: answer });
  } catch (error) {
    const errorName = error && typeof error.name === "string" ? error.name.slice(0, 80) : "Error";
    const errorCode = error && typeof error.code === "string" ? error.code.slice(0, 80) : "";
    const causeName = error && error.cause && typeof error.cause.name === "string" ? error.cause.name.slice(0, 80) : "";
    const causeCode = error && error.cause && typeof error.cause.code === "string" ? error.cause.code.slice(0, 80) : "";
    let safeMessage = error && typeof error.message === "string" ? error.message : "";
    if (apiKey) safeMessage = safeMessage.split(apiKey).join("[redacted]");
    safeMessage = safeMessage
      .replace(/sk-(?:proj-)?[A-Za-z0-9_-]+/gi, "[redacted]")
      .replace(/Bearer\\s+\\S+/gi, "Bearer [redacted]")
      .slice(0, 180);
    console.error("OpenAI chat request could not be completed", { errorName, errorCode, causeName, causeCode, safeMessage });
    return reply(res, 502, { code: "OPENAI_UNAVAILABLE", error: "ChatGPT đang bận. Anh/chị thử lại sau nhé." });
  }
};
