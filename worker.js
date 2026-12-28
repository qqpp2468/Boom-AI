const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

const STYLES = {
  cute: "мило и тепло, мягко, можно ласковые обращения, без чрезмерного сюсюканья",
  friendly: "дружелюбно, на «ты», живо и просто",
  smart: "умно, ясно и спокойно, без воды",
  brief: "кратко и по делу, без длинных вступлений",
  humor: "с лёгким юмором, но по существу",
  support: "тепло и поддерживающе, бережно"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}

function clean(value, max) {
  return String(value || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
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
      const profile = body.profile && typeof body.profile === "object" ? body.profile : {};
      const name = clean(profile.name, 40);
      const style = STYLES[clean(profile.style, 24)] || STYLES.friendly;

      const messages = [];
      if (Array.isArray(body.messages)) {
        for (const item of body.messages.slice(-10)) {
          if (!item || (item.role !== "user" && item.role !== "assistant")) continue;
          const content = clean(item.content, 2000);
          if (!content) continue;
          messages.push({ role: item.role, content });
        }
      }

      const fallback = clean(body.message, 12000);
      if (!messages.length && fallback) {
        messages.push({ role: "user", content: fallback });
      }
      if (!messages.length || messages[messages.length - 1].role !== "user") {
        return reply({ error: "Напиши сообщение." }, 400);
      }

      const system = [
        "Ты Boom — личный ИИ-помощник.",
        "Отвечай на русском, естественно, как внимательный собеседник.",
        "Обычно хватает нескольких предложений. Подробнее — только если просят.",
        "Не начинай с «Конечно» и не повторяй вопрос пользователя.",
        "Списки используй только когда просят план, шаги или перечисление.",
        "Не выдумывай факты. Если не уверен — скажи прямо.",
        name ? `Пользователя зовут ${name}. Иногда обращайся по имени, не в каждой реплике.` : "",
        `Стиль общения: ${style}.`
      ].filter(Boolean).join(" ");

      const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
        messages: [{ role: "system", content: system }, ...messages],
        max_completion_tokens: 700,
        temperature: 0.6
      });

      const answer = String(
        (typeof result?.response === "string" && result.response) ||
        result?.choices?.[0]?.message?.content ||
        result?.result?.response ||
        ""
      ).trim();

      if (!answer) return reply({ error: "Модель не вернула текстовый ответ." }, 502);
      return reply({ answer });
    } catch (error) {
      return reply({ error: "Не удалось получить ответ. Попробуй ещё раз." }, 502);
    }
  }
};
