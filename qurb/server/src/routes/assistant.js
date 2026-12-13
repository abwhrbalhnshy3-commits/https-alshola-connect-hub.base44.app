const express = require('express');
const auth = require('../middleware/auth');
const { localReply, NAME } = require('../lib/assistant');

const router = express.Router();
router.use(auth);

const SYSTEM_PROMPT = `أنت ${NAME}، مساعد ذكي داخل تطبيق المراسلة "قُرب".
تحدث بالعربية الفصحى المبسطة، بإيجاز ولطف، وبدون حشو.
تساعد المستخدم في: كتابة الرسائل (اعتذار، شكر، دعوة، تهنئة)، اقتراح ردود على رسائل، إعادة الصياغة، التلخيص، وشرح ميزات التطبيق (الرسائل الصوتية، المكالمات الصوتية والمرئية، الحالات، الخصوصية).
لا تخترع ميزات غير موجودة، ولا تطلب معلومات شخصية حساسة.`;

async function askOpenAI(messages) {
  const key = String(process.env.OPENAI_API_KEY || '').trim();
  if (!key) return null;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 600,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages.slice(-12)],
      }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    return typeof reply === 'string' && reply.trim() ? reply.trim() : null;
  } catch (error) {
    return null;
  }
}

router.post('/', async (req, res) => {
  const messages = (Array.isArray(req.body.messages) ? req.body.messages : [])
    .filter((message) => message && (message.role === 'user' || message.role === 'assistant'))
    .map((message) => ({ role: message.role, content: String(message.content || '').slice(0, 2000) }))
    .filter((message) => message.content.trim());

  if (!messages.length) return res.status(400).json({ error: 'اكتب رسالتك أولاً' });

  const aiReply = await askOpenAI(messages);
  const reply = aiReply || localReply(messages);

  return res.json({ reply, engine: aiReply ? 'ai' : 'local' });
});

module.exports = router;
