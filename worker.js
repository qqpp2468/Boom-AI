const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "POST") {
      return reply({ error: "Используй POST-запрос." }, 405);
    }

    if (!env.AI) {
      return reply({
        error: "Workers AI пока не подключён. В Cloudflare добавь AI binding с именем AI."
      }, 503);
    }

    try {
      const body = await request.json();
      const message = String(body.message || "").trim();

      if (!message) return reply({ error: "Напиши сообщение." }, 400);
      if (message.length > 12000) {
        return reply({ error: "Сообщение слишком длинное. Попробуй сократить историю чата." }, 400);
      }

      const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
        messages: [
          {
            role: "system",
            content: "Ты Boom — личный ИИ-помощник. Общайся на русском языке, естественно, дружелюбно и спокойно. Объясняй сложное простыми словами. Учитывай контекст всей переписки из сообщения пользователя. Не выдумывай факты; если не уверен, честно скажи об этом."
          },
          { role: "user", content: message }
        ],
        max_completion_tokens: 1200,
        temperature: 0.7
      });

      const answer =
        result?.response ||
        result?.choices?.[0]?.message?.content ||
        result?.result?.response ||
        "";

      if (!answer) {
        return reply({ error: "Модель не вернула текстовый ответ.", details: result }, 502);
      }

      return reply({ answer });
    } catch (error) {
      return reply({
        error: "Не удалось получить ответ от бесплатной модели.",
        details: String(error?.message || error)
      }, 502);
    }
  }
};
