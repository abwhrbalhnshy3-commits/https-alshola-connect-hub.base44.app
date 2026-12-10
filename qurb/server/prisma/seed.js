const bcrypt = require('bcryptjs');
const prisma = require('../src/lib/prisma');

const PASSWORD = 'qurb1234';

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: 'qurb@demo.app' } });
  if (existing) {
    console.log('قُرب: البيانات التجريبية موجودة مسبقاً');
    return;
  }

  const password = await bcrypt.hash(PASSWORD, 10);
  const people = [
    { name: 'قُرب', username: 'qurb', email: 'qurb@demo.app', color: '#2DD4BF', about: 'مرحباً بك في قُرب 👋' },
    { name: 'سارة', username: 'sara', email: 'sara@demo.app', color: '#F472B6', about: 'دائماً قريبة' },
    { name: 'خالد', username: 'khaled', email: 'khaled@demo.app', color: '#60A5FA', about: 'أحب الهدوء' },
    { name: 'ليان', username: 'layan', email: 'layan@demo.app', color: '#FBBF24', about: 'قهوة أولاً ☕' },
  ];

  const users = {};
  for (const person of people) {
    users[person.username] = await prisma.user.create({ data: { ...person, password } });
  }

  const chats = [
    {
      a: 'qurb',
      b: 'sara',
      messages: [
        ['sara', 'مرحباً! وصلني التطبيق أخيراً 🎉'],
        ['qurb', 'أهلاً سارة! جرّبي إرسال رسالة الآن، كل شيء فوري.'],
        ['sara', 'واو، الرسالة تظهر مباشرة بدون تحديث الصفحة!'],
        ['qurb', 'هذه قوة قُرب — نحن دائماً قريبون 😄'],
      ],
    },
    {
      a: 'qurb',
      b: 'khaled',
      messages: [
        ['khaled', 'هل نلتقي الليلة؟'],
        ['qurb', 'أكيد، أرسل لي الموقع هنا.'],
      ],
    },
    {
      a: 'qurb',
      b: 'layan',
      messages: [['layan', 'صباح الخير ☀️']],
    },
    {
      a: 'sara',
      b: 'khaled',
      messages: [['khaled', 'شكراً على المساعدة أمس 🙏']],
    },
  ];

  const now = Date.now();
  for (let chatIndex = 0; chatIndex < chats.length; chatIndex += 1) {
    const chat = chats[chatIndex];
    const conversation = await prisma.conversation.create({
      data: {
        members: { create: [{ userId: users[chat.a].id }, { userId: users[chat.b].id }] },
      },
    });

    const start = now - (chatIndex + 1) * 40 * 60 * 1000;
    for (let index = 0; index < chat.messages.length; index += 1) {
      const [sender, body] = chat.messages[index];
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderId: users[sender].id,
          body,
          createdAt: new Date(start + index * 5 * 60 * 1000),
        },
      });
    }
  }

  console.log(`قُرب: تم إنشاء ${people.length} حسابات تجريبية، كلمة المرور ${PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
