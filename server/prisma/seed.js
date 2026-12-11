const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000);

async function ensureUsers() {
  const password = await bcrypt.hash('password123', 10);

  const people = [
    {
      name: 'سارة أحمد',
      username: 'sara',
      email: 'demo@alshola.app',
      bio: 'مرحباً! أنا سارة، أحب التصوير والسفر 📸✈️',
      about: 'أحب التصوير والسفر 📸',
    },
    {
      name: 'عمر خالد',
      username: 'omar',
      email: 'omar@alshola.app',
      bio: 'مطور برمجيات ومحب للتقنية 💻',
      about: 'مشغول بالبرمجة 💻',
    },
    {
      name: 'ليلى محمد',
      username: 'layla',
      email: 'layla@alshola.app',
      bio: 'فنانة ورسامة 🎨',
      about: 'الفن حياة 🎨',
    },
    {
      name: 'خالد يوسف',
      username: 'khaled',
      email: 'khaled@alshola.app',
      bio: 'مهندس مدني ومحب للرحلات',
      about: 'في رحلة عمل ✈️',
    },
    {
      name: 'نورة علي',
      username: 'noura',
      email: 'noura@alshola.app',
      bio: 'طاهية ومهتمة بالصحة',
      about: 'الطبخ شغفي 🍰',
    },
    {
      name: 'محمد صالح',
      username: 'mohammed',
      email: 'mohammed@alshola.app',
      bio: 'مصور فوتوغرافي',
      about: 'متاح',
    },
  ];

  const users = {};
  for (const person of people) {
    users[person.username] = await prisma.user.upsert({
      where: { email: person.email },
      update: {},
      create: { ...person, password },
    });
  }

  await prisma.user.update({
    where: { id: users.omar.id },
    data: { lastSeen: minutesAgo(2) },
  });
  await prisma.user.update({
    where: { id: users.layla.id },
    data: { lastSeen: minutesAgo(14) },
  });
  await prisma.user.update({
    where: { id: users.khaled.id },
    data: { lastSeen: minutesAgo(190) },
  });
  await prisma.user.update({
    where: { id: users.noura.id },
    data: { lastSeen: minutesAgo(60) },
  });
  await prisma.user.update({
    where: { id: users.mohammed.id },
    data: { lastSeen: minutesAgo(60 * 26) },
  });

  return users;
}

async function seedSocial(users) {
  const postCount = await prisma.post.count();
  if (postCount > 0) {
    console.log('Social feed already seeded, skipping.');
    return;
  }

  const { sara, omar, layla } = users;

  await prisma.post.createMany({
    data: [
      { content: 'يوم جميل في الطبيعة 🌿 شاركتكم بعض الصور من رحلتي اليوم', userId: sara.id },
      { content: 'بدأت مشروع جديد باستخدام React و Node.js، متحمس جداً للنتيجة! 🚀', userId: omar.id },
      { content: 'أنجزت لوحة جديدة اليوم، ما رأيكم؟ 🎨', userId: layla.id },
      { content: 'السفر يفتح آفاقاً جديدة ويعلمنا الكثير عن العالم 🌍', userId: sara.id },
      { content: 'التقنية تغير العالم بسرعة، يجب أن نواكب التطور 💡', userId: omar.id },
      { content: 'الفن هو لغة المشاعر التي يفهمها الجميع ❤️', userId: layla.id },
    ],
  });

  const allPosts = await prisma.post.findMany({ orderBy: { id: 'asc' } });
  if (allPosts.length >= 2) {
    await prisma.like.createMany({
      data: [
        { userId: omar.id, postId: allPosts[0].id },
        { userId: layla.id, postId: allPosts[0].id },
        { userId: sara.id, postId: allPosts[1].id },
      ],
      skipDuplicates: true,
    });
    await prisma.comment.createMany({
      data: [
        { content: 'صور رائعة! 🌟', userId: omar.id, postId: allPosts[0].id },
        { content: 'بالتوفيق في المشروع الجديد 👏', userId: sara.id, postId: allPosts[1].id },
      ],
    });
  }
}

async function createDirect(me, other, messages, options = {}) {
  const conversation = await prisma.conversation.create({
    data: {
      members: {
        create: [
          { userId: me.id, lastReadAt: options.myLastReadAt || new Date(), pinned: !!options.pinned, archived: !!options.archived, muted: !!options.muted },
          { userId: other.id },
        ],
      },
    },
  });

  for (const message of messages) {
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: message.from.id,
        content: message.text,
        type: message.type || 'text',
        createdAt: message.at,
      },
    });
  }

  return conversation;
}

async function seedChat(users) {
  const conversationCount = await prisma.conversation.count();
  if (conversationCount > 0) {
    console.log('Chat data already seeded, skipping.');
    return;
  }

  const { sara, omar, layla, khaled, noura, mohammed } = users;

  // 1) عمر — محادثة مثبتة مع رسائل غير مقروءة
  await createDirect(
    sara,
    omar,
    [
      { from: sara, text: 'أهلاً عمر! هل انتهيت من المشروع الجديد؟', at: minutesAgo(150) },
      { from: omar, text: 'أهلاً سارة 👋 تقريباً، بقيت صفحة الإعدادات فقط', at: minutesAgo(140) },
      { from: sara, text: 'رائع! أرني النتيجة عندما تنتهي', at: minutesAgo(120) },
      { from: omar, text: 'بالتأكيد، سأرسل لك رابط المعاينة الليلة', at: minutesAgo(18) },
      { from: omar, text: 'تمام، نتقابل الساعة ٨ إن شاء الله 👍', at: minutesAgo(4) },
    ],
    { pinned: true, myLastReadAt: minutesAgo(30) }
  );

  // 2) ليلى — مقروءة
  await createDirect(sara, layla, [
    { from: layla, text: 'سارة، ما رأيك باللوحة الجديدة؟ 🎨', at: minutesAgo(300) },
    { from: sara, text: 'مذهلة! الألوان هادئة جداً ❤️', at: minutesAgo(290) },
    { from: layla, text: 'شكراً لك 🌸 سأعرضها في المعرض الأسبوع القادم', at: minutesAgo(280) },
    { from: sara, text: 'بالتوفيق، سأحضر بالتأكيد', at: minutesAgo(270) },
  ]);

  // 3) خالد — رسالة غير مقروءة
  await createDirect(
    sara,
    khaled,
    [
      { from: sara, text: 'خالد، وصلت إلى عدن؟', at: minutesAgo(240) },
      { from: khaled, text: 'نعم وصلت بحمد الله، الجو رائع هنا 🌊', at: minutesAgo(220) },
      { from: khaled, text: 'سأرسل لك صور البحر مساءً', at: minutesAgo(35) },
    ],
    { myLastReadAt: minutesAgo(200) }
  );

  // 4) نورة — مقروءة
  await createDirect(sara, noura, [
    { from: noura, text: 'سارة، أرسلت لك وصفة الكيك الجديدة 🍰', at: minutesAgo(60 * 5) },
    { from: sara, text: 'وصلت! سأجربها اليوم وأخبرك بالنتيجة', at: minutesAgo(60 * 4.8) },
    { from: noura, text: 'لا تنسي القرفة، سر النكهة 😄', at: minutesAgo(60 * 4.5) },
    { from: sara, text: 'أكيد! 😋', at: minutesAgo(60 * 4.4) },
  ]);

  // 5) محمد — محادثة مؤرشفة
  await createDirect(
    sara,
    mohammed,
    [
      { from: mohammed, text: 'أرسلت لك الصور بعد التعديل 📷', at: minutesAgo(60 * 27) },
      { from: sara, text: 'وصلت، الصور احترافية جداً شكراً لك!', at: minutesAgo(60 * 26.5) },
    ],
    { archived: true, myLastReadAt: minutesAgo(60 * 26) }
  );

  // 6) مجموعة العائلة
  const group = await prisma.conversation.create({
    data: {
      isGroup: true,
      name: 'عائلة الشعلة',
      avatar: '🏡',
      members: {
        create: [
          { userId: sara.id, lastReadAt: minutesAgo(10) },
          { userId: omar.id },
          { userId: layla.id },
          { userId: noura.id },
        ],
      },
    },
  });

  const groupMessages = [
    { from: noura, text: 'السلام عليكم، الغداء عندنا اليوم الساعة ٢ 🍽️', at: minutesAgo(180) },
    { from: layla, text: 'وعليكم السلام، سأحضر إن شاء الله', at: minutesAgo(170) },
    { from: sara, text: 'أنا أيضاً! هل أحضر الحلوى؟', at: minutesAgo(160) },
    { from: noura, text: 'نعم من فضلك، كيك الشوكولاتة المفضل 😍', at: minutesAgo(150) },
    { from: omar, text: 'سأتأخر قليلاً بسبب العمل، أبدأوا بدوني', at: minutesAgo(12) },
  ];

  for (const message of groupMessages) {
    await prisma.message.create({
      data: {
        conversationId: group.id,
        senderId: message.from.id,
        content: message.text,
        createdAt: message.at,
      },
    });
  }

  // الحالات
  await prisma.status.createMany({
    data: [
      { userId: sara.id, content: 'صباح الخير من صنعاء ☀️', background: '#075E54', createdAt: minutesAgo(90), expiresAt: new Date(Date.now() + 22 * 60 * 60 * 1000) },
      { userId: layla.id, content: 'لوحة جديدة قريباً 🎨', background: '#7C3AED', createdAt: minutesAgo(70), expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000) },
      { userId: omar.id, content: 'شغل حتى وقت متأخر 💻☕', background: '#0F766E', createdAt: minutesAgo(50), expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000) },
      { userId: khaled.id, content: 'رحلة إلى عدن 🌊', background: '#0369A1', createdAt: minutesAgo(30), expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000) },
      { userId: noura.id, content: 'وصفة كيك اليوم 🍰', background: '#BE185D', createdAt: minutesAgo(15), expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000) },
    ],
  });

  // المكالمات
  await prisma.call.createMany({
    data: [
      { callerId: omar.id, calleeId: sara.id, type: 'voice', status: 'answered', duration: 245, createdAt: minutesAgo(40) },
      { callerId: sara.id, calleeId: layla.id, type: 'video', status: 'answered', duration: 512, createdAt: minutesAgo(180) },
      { callerId: khaled.id, calleeId: sara.id, type: 'voice', status: 'missed', duration: 0, createdAt: minutesAgo(65) },
      { callerId: sara.id, calleeId: omar.id, type: 'video', status: 'answered', duration: 132, createdAt: minutesAgo(60 * 25) },
      { callerId: noura.id, calleeId: sara.id, type: 'voice', status: 'answered', duration: 60, createdAt: minutesAgo(60 * 28) },
    ],
  });

  console.log('Chat seed completed successfully.');
}

async function main() {
  const users = await ensureUsers();
  await seedSocial(users);
  await seedChat(users);
  console.log('Seed completed successfully.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
