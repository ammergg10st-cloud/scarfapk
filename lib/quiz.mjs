// Expanding Anime Quiz question bank + dynamic generator from real Scarf DB anime

export const STATIC_QUESTIONS = [
  // JoJo's Bizarre Adventure
  { q: "ما هو اسم «ستاند» جوتارو كوجو في أنمي JoJo؟", anime: "JoJo", opts: ["The World", "Star Platinum", "Gold Experience", "Crazy Diamond"], ans: 1, info: "Star Platinum يتميز بسرعة خارقة وقوة مدمّرة وقدرة إيقاف الزمن!" },
  { q: "ما اسم «ستاند» ديو براندو في الجزء الثالث من JoJo؟", anime: "JoJo", opts: ["The World", "Killer Queen", "King Crimson", "Made in Heaven"], ans: 0, info: "The World — ZA WARUDO! يوقف الزمن لثوانٍ كاملة!" },
  { q: "من هو صاحب «الستاند» Killer Queen في JoJo؟", anime: "JoJo", opts: ["ديافولو", "يوشيكاغي كيرا", "إينريكو بوتشي", "فاني فالنتاين"], ans: 1, info: "كيرا يعيش بهدوء في موريو ويحول أي شيء يلمسه إلى قنبلة." },
  { q: "أي شخصية من JoJo تمتلك جملة «Yare Yare Daze»؟", anime: "JoJo", opts: ["جوزيف جوستار", "جوتارو كوجو", "جيورنو جيوفانا", "جوني جوستار"], ans: 1, info: "الجملة الأشهر لجوتارو كوجو!" },
  { q: "ما اسم «ستاند» برونو بوتشاراتي في Golden Wind؟", anime: "JoJo", opts: ["Sticky Fingers", "Moody Blues", "Sex Pistols", "Aerosmith"], ans: 0, info: "Sticky Fingers يفتح سحّابات (سوست) على أي سطح!" },
  { q: "من هو قائد عصابة Passione وصاحب King Crimson؟", anime: "JoJo", opts: ["جيورنو", "ديافولو", "كارس", "فاني فالنتاين"], ans: 1, info: "ديافولو يمحو الزمن لمدة تصل إلى 10 ثوانٍ بمساعدة Epitaph." },
  { q: "ما هو حلم جيورنو جيوفانا في JoJo Part 5؟", anime: "JoJo", opts: ["أن يصبح ملك القراصنة", "أن يصبح Gang-Star", "أن يصبح هوكاجي", "أن يصبح صائدًا"], ans: 1, info: "«لدي حلم!» — جيورنو يسعى لقيادة باسيوني وتطهير المدينة." },
  { q: "ما هي التقنية القتالية التي يتقنها جوناثان وجوزيف جوستار؟", anime: "JoJo", opts: ["النين", "الهامون (Hamon)", "الشاكرا", "الهاكي"], ans: 1, info: "الهامون هي طاقة الشمس التي تقضي على مصاصي الدماء." },
  { q: "من هو زعيم «رجال العمود» الذي وصل للشكل الكائن المثالي؟", anime: "JoJo", opts: ["وامو", "إيسيديسي", "كارس (Kars)", "ديو"], ans: 2, info: "كارس استخدم الحجر الأحمر لأجا مع القناع الحجري!" },
  { q: "ما اسم «ستاند» تورّو في الجزء الثامن JoJolion؟", anime: "JoJo", opts: ["Wonder of U", "Soft & Wet", "Tusk", "D4C"], ans: 0, info: "Wonder of U يطلق الكوارث على أي شخص يحاول مطاردته!" },

  // Jujutsu Kaisen
  { q: "ما هو اسم «الأسلوب اللانهائي» الذي يستخدمه ساتورو غوجو؟", anime: "Jujutsu Kaisen", opts: ["Limitless", "Malevolent Shrine", "Ten Shadows", "Blood Manipulation"], ans: 0, info: "قدرة Limitless مع الست أعين تجعل غوجو شبه مستحيل لمسه!" },
  { q: "ما هي القدرة المميزة لتوجي فوشيجورو؟", anime: "Jujutsu Kaisen", opts: ["طاقة ملعونة لا نهائية", "القيد السماوي (بلا طاقة ملعونة)", "استدعاء الأرواح", "النسخ الزمني"], ans: 1, info: "القيد السماوي منح توجي قوة بدنية وحواس خارقة!" },
  { q: "من هو صاحب «توسيع المجال: الضريح الخبيث»؟", anime: "Jujutsu Kaisen", opts: ["ماهيتو", "ريومين سوكونا", "كينجاكو", "جوغو"], ans: 1, info: "Malevolent Shrine هو المجال الأسطوري لملك اللعنات سوكونا." },
  { q: "كم عدد أصابع سوكونا الموجودة إجمالًا؟", anime: "Jujutsu Kaisen", opts: ["10 أصابع", "15 إصبعًا", "20 إصبعًا", "25 إصبعًا"], ans: 2, info: "ابتلع يوجي إيتادوري أول إصبع ليحفظ أصدقاءه!" },
  { q: "ما اسم «أداة اللعنة» الأيقونية التي استخدمها توجي ضد غوجو؟", anime: "Jujutsu Kaisen", opts: ["Inverted Spear of Heaven", "Playful Cloud", "Dragon Bone", "Slaughter Demon"], ans: 0, info: "رمح السماء المقلوب يُلغي أي تقنية ملعونة عند ملامستها!" },
  { q: "من أي عائلة تنتمي ماكي زينين؟", anime: "Jujutsu Kaisen", opts: ["عائلة غوجو", "عائلة زينين", "عائلة كامو", "عائلة إينوماكي"], ans: 1, info: "ماكي تحدّت ظلم عائلة زينين لتصبح من أقوى المقاتلات." },

  // One Piece
  { q: "من هو أول عضو انضم لطاقم قبعة القش بعد لوفي؟", anime: "One Piece", opts: ["نامي", "أوسوب", "رورونوا زورو", "سانجي"], ans: 2, info: "زورو هو اليد اليمنى للوفي وأول من انضم للطاقم." },
  { q: "ما اسم سيف رورونوا زورو الذي حصل عليه من مملكة وانو؟", anime: "One Piece", opts: ["شوسوي", "إنما (Enma)", "وادو إتشيمونجي", "سانداي كيتيتسو"], ans: 1, info: "إنما هو السيف الذي جرح به كوزوكي أودين كايدو!" },
  { q: "ما اسم فاكهة الشيطان التي أكلها مونكي دي لوفي (الاسم الحقيقي)؟", anime: "One Piece", opts: ["ميرا ميرا نو مي", "هيتو هيتو نو مي: نيكا", "غورا غورا نو مي", "أوبي أوبي نو مي"], ans: 1, info: "الفاكهة الأسطورية التي أيقظت المحارب نيكا (Gear 5)!" },
  { q: "ما هو حلم سانجي في أنمي One Piece؟", anime: "One Piece", opts: ["اكتشاف الـ All Blue", "رسم خريطة العالم", "صناعة علاج لكل الأمراض", "أن يصبح أعظم سياف"], ans: 0, info: "الـ All Blue هو البحر الأسطوري الذي يجتمع فيه كل أنواع الأسماك." },
  { q: "من هو طبيب طاقم قبعة القش؟", anime: "One Piece", opts: ["بروك", "فرانكي", "توني توني تشوبر", "جينبي"], ans: 2, info: "تشوبر أكل فاكهة هيتو هيتو نو مي ويطمح لعلاج جميع الأمراض." },

  // Naruto
  { q: "ما هي التقنية التي اخترعها ميناتو ناميكازي (الهوكاجي الرابع)؟", anime: "Naruto", opts: ["تشيدوري", "راسينغان", "أماراتيراس", "الظل الناسخ"], ans: 1, info: "راسينغان استغرقت من ميناتو 3 سنوات لإتقانها!" },
  { q: "من هو الشخص الذي يُلقّب بـ «الوميض الأصفر» في كونوها؟", anime: "Naruto", opts: ["كاكاشي هاتاكي", "جيرايا", "ميناتو ناميكازي", "توبيراما سينجو"], ans: 2, info: "سرعة ميناتو الخارقة مع الكوناي الموسوم أكسبته هذا اللقب." },
  { q: "ما اسم وحش الذيل التسعة المختوم داخل ناروتو؟", anime: "Naruto", opts: ["شوكاكو", "كوراما", "غيووكي", "ماتاتابي"], ans: 1, info: "كوراما (الكيوبي) أصبح لاحقًا أعظم شريك وصديق لناروتو." },
  { q: "ما هي اسم المنظمة التي ترتدي العباءات السوداء بالغيوم الحمراء؟", anime: "Naruto", opts: ["الأنبو", "الأكاتسوكي", "الروت", "تاكا"], ans: 1, info: "الأكاتسوكي كانت تجمع وحوش البيجو بقيادة باين وأوبيتو." },
  { q: "من كان مدرّب الفريق السابع (ناروتو، ساسكي، ساكورا)؟", anime: "Naruto", opts: ["أسوما", "كاكاشي هاتاكي", "مايت غاي", "إيروكا"], ans: 1, info: "كاكاشي — نينجا النسخ وصاحب الشارينغان!" },

  // Bleach
  { q: "ما اسم «الزانباكتو» الخاص بإيتشيغو كوروساكي؟", anime: "Bleach", opts: ["سينبونزاكورا", "زانغيتسو", "هيورينمارو", "بينيهيمي"], ans: 1, info: "زانغيتسو (القمر القاطع) هو سيف إيتشيغو الأيقوني!" },
  { q: "من هو قائد الفرقة السادسة في Bleach؟", anime: "Bleach", opts: ["توشيرو هيتسوغايا", "بياكويا كوتشيكي", "كينباتشي زاراكي", "سوسكي آيزن"], ans: 1, info: "بياكويا يستخدم بانكاي سينبونزاكورا كاغييوشي." },
  { q: "ما اسم القائدة/المساعدة ذات الشعر البرتقالي وصديقة إيتشيغو المقربة؟", anime: "Bleach", opts: ["روكيا كوتشيكي", "أوريهيمي إينوي", "يورويتشي", "رانجيكو"], ans: 1, info: "أوريهيمي تمتلك قدرة «شون شون ريكا» التي ترفض الأحداث!" },

  // Attack on Titan
  { q: "ما هو اسم «فيلق الاستكشاف» بالإنجليزية في Attack on Titan؟", anime: "Attack on Titan", opts: ["Garrison Regiment", "Military Police", "Survey Corps", "Titans Guard"], ans: 2, info: "فيلق الاستكشاف (أجنحة الحرية) يقاتل خارج الأسوار!" },
  { q: "من هو أقوى جندي في البشرية داخل أسوار Attack on Titan؟", anime: "Attack on Titan", opts: ["إيروين سميث", "ليفاي أكرمان", "أرمين أرليرت", "جان كيرشتاين"], ans: 1, info: "القائد ليفاي أكرمان لا يُقهر في استخدام عتاد المناورة." },
  { q: "ما هو اسم العملاق الذي يمتلكه إيرين ييغر في البداية؟", anime: "Attack on Titan", opts: ["العملاق المدرّع", "العملاق المهاجم", "العملاق الضخم", "العملاق الأنثى"], ans: 1, info: "العملاق المهاجم يقاتل دائمًا من أجل الحرية!" },

  // Demon Slayer
  { q: "ما هي أول «تنفس» يتعلّمها تانجيرو في Demon Slayer؟", anime: "Demon Slayer", opts: ["تنفس اللهب", "تنفس البرق", "تنفس الماء", "تنفس الرياح"], ans: 2, info: "درّبه أروكوداكي على تنفس الماء قبل اكتشاف تنفس الشمس." },
  { q: "من هو هاشيرا اللهب الأسطوري في فيلم قطار موغن؟", anime: "Demon Slayer", opts: ["تنجين أوزوي", "كيوجورو رينغوكو", "غيّو توميوكا", "سانيمي"], ans: 1, info: "«أضرم النار في قلبك!» — كيوجورو رينغوكو." },
  { q: "من هو ملك الشياطين الذي يبحث عن زهرة العنكبوت الزرقاء؟", anime: "Demon Slayer", opts: ["أكازا", "دوما", "موزان كيبوتسوجي", "كوكوشيبو"], ans: 2, info: "موزان هو أصل كل الشياطين في العالم." },

  // Hunter x Hunter
  { q: "ما نوع «نين» غون فريكس في Hunter x Hunter؟", anime: "Hunter x Hunter", opts: ["التعزيز (Enhancer)", "التحوّل (Transmuter)", "التحكّم (Manipulator)", "التجسيد (Conjurer)"], ans: 0, info: "اختبار الماء والورقة كشف أن غون معزّز (Enhancer)!" },
  { q: "من هو صديق غون المقرب من عائلة القتلة المأجورين؟", anime: "Hunter x Hunter", opts: ["كورابيكا", "ليوريو", "كيلوا زولديك", "هيسوكا"], ans: 2, info: "كيلوا يتقن تنقية الكهرباء (Godspeed)." },
  { q: "ما اسم عصابة اللصوص الخطيرة في مدينة يوركشين؟", anime: "Hunter x Hunter", opts: ["الأكاتسوكي", "فانتوم تروب (العناكب)", "فرقة 13", "الهيئة"], ans: 1, info: "فرقة العناكب بقيادة كرولو لوسيفر!" },

  // Death Note & Classics
  { q: "ما اسم «L» الحقيقي في أنمي Death Note؟", anime: "Death Note", opts: ["لايت ياغامي", "إل لوليت (L Lawliet)", "ميهيل كيهل", "نيت ريفر"], ans: 1, info: "أعظم محقق في العالم — إل لوليت!" },
  { q: "ما اسم الشينيغامي الذي أسقط مذكرة الموت لعالم البشر؟", anime: "Death Note", opts: ["ريم", "ريوك", "سيدو", "ديرو"], ans: 1, info: "ريوك يعشق التفاح وأسقط المذكرة بدافع الملل!" },
  { q: "من هو البطل صاحب قدرة «الظلال» في أنمي Solo Leveling؟", anime: "Solo Leveling", opts: ["سونغ جين-وو", "دينجي", "إيتادوري", "أستا"], ans: 0, info: "ARISE! سونغ جين-وو يجمع جيشًا من الظلال." },
  { q: "ما هو الاسم الأول لبطل أنمي Chainsaw Man؟", anime: "Chainsaw Man", opts: ["آكي", "دينجي", "باور", "غوتس"], ans: 1, info: "دينجي اندمج مع شيطان المنشار الصغير «بوتشيتا»!" },
  { q: "ما هو اسم «الكويرك» (القوة) الذي ورثه إيزوكو ميدوريا؟", anime: "My Hero Academia", opts: ["All For One", "One For All", "Explosion", "Half-Cold Half-Hot"], ans: 1, info: "أعطاه إياه أول مايت بعد أن رأى شجاعته!" },
  { q: "ما اسم الشقيق الأصغر لإدوارد إلريك في Fullmetal Alchemist؟", anime: "Fullmetal Alchemist", opts: ["ألفونس إلريك", "روي موستانغ", "هيوغز", "غريد"], ans: 0, info: "روحه خُتمت داخل درع معدني ضخم!" },
  { q: "ما نوع الكائن الذي يتحوّل إليه كانيكي كين في Tokyo Ghoul؟", anime: "Tokyo Ghoul", opts: ["مصاص دماء", "غول (نصف بشري نصف غول)", "شيطان", "ساحر"], ans: 1, info: "حادثة الأعضاء زرعت فيه قوة الغول «ريزي»." },
];

export function buildDynamicAnimeQuestions(animeList = []) {
  const valid = (animeList || []).filter((a) => a && a.title);
  if (valid.length < 4) return [];
  const out = [];
  const catsPool = Array.from(new Set(valid.map((a) => String(a.category || "").split(",")[0].trim()).filter(Boolean)));
  const yearsPool = Array.from(new Set(valid.map((a) => Number(a.year)).filter((y) => y > 1960)));

  for (const a of valid.slice(0, 30)) {
    const mainCat = String(a.category || "").split(",")[0].trim();
    if (mainCat && catsPool.length >= 4) {
      const distractors = catsPool.filter((c) => c !== mainCat).sort(() => Math.random() - 0.5).slice(0, 3);
      if (distractors.length === 3) {
        const opts = [mainCat, ...distractors].sort(() => Math.random() - 0.5);
        out.push({
          q: `ما هو التصنيف الأساسي لأنمي «${a.title}» على Scarf؟`,
          anime: "Scarf DB",
          opts,
          ans: opts.indexOf(mainCat),
          info: `أنمي «${a.title}» موجود حاليًا في قسم ${mainCat} على موقع Scarf!`,
        });
      }
    }
    const yr = Number(a.year);
    if (yr > 1960 && yearsPool.length >= 2) {
      const candidates = new Set([yr, yr - 1, yr + 1, yr - 2, yr + 2]);
      const opts = Array.from(candidates).slice(0, 4).map(String).sort(() => Math.random() - 0.5);
      out.push({
        q: `في أي سنة صدر أنمي «${a.title}»؟`,
        anime: "Scarf DB",
        opts,
        ans: opts.indexOf(String(yr)),
        info: `صدر أنمي «${a.title}» عام ${yr}.`,
      });
    }
  }
  return out;
}
