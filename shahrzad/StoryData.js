export const CHARACTER_ASSETS = {
  female: {
    surprise: {
      character: require('./assets/fem_suprise.png'),
      frame: require('./assets/fsuprise.png'),
    },
    happy: {
      character: require('./assets/fem_happy.png'),
      frame: require('./assets/fhappy.png'),
    },
    neutral: {
      character: require('./assets/fem_neutral.png'),
      frame: require('./assets/fneutral.png'),
    },
    angry: null,
  },
  male: {
    happy: {
      character: require('./assets/male_happy.png'),
      frame: require('./assets/fhappy.png'),
    },
    angry: {
      character: require('./assets/male_angry.png'),
      frame: require('./assets/fangry.png'),
    },
    surprise: {
      character: require('./assets/male_suprise.png'),
      frame: require('./assets/fsuprise.png'),
    },
    neutral: {
      character: require('./assets/male_neutral.png'),
      frame: require('./assets/fneutral.png'),
    },
  },
};

// ---- بک‌گراندها: برای هر ژانر یک تصویر. اگر فایل نداری این require ها را موقتاً null بگذار ----
export const BACKGROUNDS = {
  romance: null, // require('./assets/bg_romance.png'),
  crime: null,   // require('./assets/bg_crime.png'),
  fantasy: null, // require('./assets/bg_fantasy.png'),
  horror: null,
  history: null,
  action: null,
};

// رنگ بک‌گراند جایگزین (وقتی تصویر ندارد)
export const BG_COLORS = {
  romance: ['#3D1A3A', '#12060F'],
  crime: ['#101C3A', '#050A18'],
  fantasy: ['#2A1050', '#0D0620'],
  horror: ['#141414', '#050505'],
  history: ['#3A2410', '#120B04'],
  action: ['#3A1410', '#120504'],
};

export const STORY_DETAILS = {
  '1': {
    description:
      'قلب‌های سرد: مینا، پزشک جوان و سردخوی شهر، مجبور می‌شود با آرش، همکار سابق و عشق ازدست‌رفته‌اش، شیفت شب بخش اورژانس را مشترک کار کند. خاطره‌های قدیمی و راز یک شب بارانی، دیگر اجازه نمی‌دهد به رابطه‌شان «سرد» بگویند.',
    author: 'شهرزاد',
    status: 'در حال انتشار',
    downloadUrl: '', // لینک PDF فصل‌ها را اینجا بگذار؛ خالی بودن یعنی فقط خواندن داخل اپ
    chapters: [
      {
        id: '1-1',
        title: 'فصل اول: اولین شیفت مشترک',
        description: 'بعد از سه سال سکوت، مینا و آرش پشت در اورژانس به هم می‌رسند.',
        unlockCost: 0,
        scene: {
          background: BACKGROUNDS.romance,
          bgColors: BG_COLORS.romance,
          lines: [
            { who: 'female', name: 'مینا', emotion: 'surprise', text: 'آرش؟ تو... چرا شیفت من رو گرفتی؟' },
            { who: 'male', name: 'آرش', emotion: 'neutral', text: 'مسئول شیفت گفت فقط من می‌تونم بلند شب رو بپوشونم. تصادفی بود، قسم می‌خورم.' },
            { who: 'female', name: 'مینا', emotion: 'angry', text: 'تصادفی؟ سه ساله بهت حرفی نمی‌زنم و حالا باید تا صبح پیشم باشی؟' },
            { who: 'male', name: 'آرش', emotion: 'happy', text: 'خب... شاید این شبه مجالی باشه برای اون حرفی که اون شب بارونی نگفتم.' },
            { who: 'female', name: 'مینا', emotion: 'neutral', text: 'اول بیمارها. بعد... شاید حرفت رو شنیدم.' },
          ],
        },
      },
      {
        id: '1-2',
        title: 'فصل دوم: صدای ضبط‌شده',
        description: 'یک نوار قدیمی در locker اتاق پزشکان، کل حقیقت را لو می‌دهد.',
        unlockCost: 10,
        scene: {
          background: BACKGROUNDS.romance,
          bgColors: BG_COLORS.romance,
          lines: [
            { who: 'female', name: 'مینا', emotion: 'surprise', text: 'این نوار... صدای خودمه! مال آخرین شب دانشگاه.' },
            { who: 'male', name: 'آرش', emotion: 'surprise', text: 'پس همه این سالا فکر می‌کردی من پیغامت رو نشنیدم؟' },
            { who: 'female', name: 'مینا', emotion: 'happy', text: 'یعنی... تو شنیدیش؟ و همچنان ساکت موندی؟' },
            { who: 'male', name: 'آرش', emotion: 'angry', text: 'ساکتم! چون از رئیس بخش شنیدم که نوار رو مخفی کردن، نه از تو!' },
            { who: 'female', name: 'مینا', emotion: 'neutral', text: 'پس بیا اینجا تمومش کنیم. همه چیز رو، از اول.' },
          ],
        },
      },
    ],
  },

  '2': {
    description:
      'سایه‌های شهر: کارآگر یاسین در شهری مه‌گرفته دنبال قاتلی است که هر بار یک ساعت فسفرئ سبز در صحنه جرم جا می‌گذارد. تنها سرنخ، همسایه‌ای است که هیچ‌وقت چهره‌اش را ندیده.',
    author: 'شهرزاد',
    status: 'کامل',
    downloadUrl: '',
    chapters: [
      {
        id: '2-1',
        title: 'فصل اول: ساعتِ سبز',
        description: 'جسد سومین قربانی در بندر پیدا می‌شود و یاسین اولین تماس تلفنی قاتل را می‌گیرد.',
        unlockCost: 0,
        scene: {
          background: BACKGROUNDS.crime,
          bgColors: BG_COLORS.crime,
          lines: [
            { who: 'male', name: 'یاسین', emotion: 'surprise', text: 'باز یه ساعت سبز! دقیقاً کنار بدن، مثل دوتا قبلی.' },
            { who: 'female', name: 'لیلا', emotion: 'neutral', text: 'یاسین، خط نگاه نکن. اول دستمال بذار، بعد عکس بگیر.' },
            { who: 'male', name: 'یاسین', emotion: 'angry', text: 'لیلا، سه نفر مُردن. این دفعه به من اجازه بده اسمش رو صدا کنم!' },
            { who: 'female', name: 'لیلا', emotion: 'surprise', text: 'زنگ خورد؟ کی؟' },
            { who: 'male', name: 'یاسین', emotion: 'happy', text: 'همون همسایه‌ی اسرارآمیز. گفت: «دو تا مونده، کارآگر.»' },
          ],
        },
      },
    ],
  },

  '3': {
    description:
      'ملکه اژدها: آرزو، دختر زغال‌فروش، در سال امتحان اژدهایان به‌طور تصادفی تخمِ اژدهای ملکه را از چنگ شکارچیان نجات می‌دهد و از آن لحظه، زندگی‌اش گره می‌خورد به سرنوشت یک پادشاهی.',
    author: 'شهرزاد',
    status: 'در حال انتشار',
    downloadUrl: '',
    chapters: [
      {
        id: '3-1',
        title: 'فصل اول: تخمِ در حال شکفتن',
        description: 'در جنگل سوخته، آرزو و شاگرد شکارچی، کاوه، هر دو به یک تخم می‌رسند.',
        unlockCost: 0,
        scene: {
          background: BACKGROUNDS.fantasy,
          bgColors: BG_COLORS.fantasy,
          lines: [
            { who: 'female', name: 'آرزو', emotion: 'surprise', text: 'کاوه! دست نگه‌دار... این تخم داره می‌شکافته!' },
            { who: 'male', name: 'کاوه', emotion: 'angry', text: 'آفرین! من هفت ماه دنبالشم تا جایزه شکارچی‌ها رو بگیرم.' },
            { who: 'female', name: 'آرزو', emotion: 'neutral', text: 'جایزه؟ اون توش یه بچه‌ست، نه طلا.' },
            { who: 'male', name: 'کاوه', emotion: 'surprise', text: 'چشمش... داشت به من نگاه می‌کرد. تو می‌دونستین اونا همین‌قدر... انسانین؟' },
            { who: 'female', name: 'آرزو', emotion: 'happy', text: 'حالا که می‌دونی، کنارم وایسا. مامای اژدها شدی، شکارچی!' },
          ],
        },
      },
    ],
  },
};

// برای داستان‌هایی که هنوز سناریو ندارند، یک نمونه‌ی عمومی ساخته می‌شود تا دکمه «خواندن» کار کند
export function getChapters(story) {
  const detail = STORY_DETAILS[story.id];
  if (detail) return detail.chapters;
  return [
    {
      id: `${story.id}-1`,
      title: 'فصل اول: شروع ماجرا',
      description: `آغاز داستان «${story.title}».`,
      unlockCost: 0,
      scene: {
        background: BACKGROUNDS[story.genreId] || null,
        bgColors: BG_COLORS[story.genreId] || BG_COLORS.fantasy,
        lines: [
          { who: 'female', name: 'شهرزاد', emotion: 'neutral', text: `قصه‌ی «${story.title}» رو از همین‌جا شروع می‌کنیم...` },
          { who: 'male', name: 'راوی', emotion: 'happy', text: 'هر قصه‌ای که انتخاب کنی، با خودت یه اژدهای دیگه میاره. آماده‌ای؟' },
          { who: 'female', name: 'شهرزاد', emotion: 'happy', text: 'حالا بخون، ببین سرنوشت به کدوم طرف می‌چرخه!' },
        ],
      },
    },
  ];
}