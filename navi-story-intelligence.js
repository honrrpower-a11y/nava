(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NAVIStoryIntelligence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PALETTE = {
    nature: 'nature_green',
    winter: 'winter_blue',
    warm: 'warm_sunset',
    tech: 'tech_cyan',
    earth: 'terracotta'
  };

  const PRESETS = {
    intro: 'studio_character',
    place: 'outdoor_field',
    process: 'diagram_flow',
    work: 'indoor_room',
    compare: 'split_compare',
    result: 'metric_card'
  };

  const profiles = [
    {
      id: 'poultry-compost',
      label: 'چرخه پرورش طیور و کمپوست',
      match: /مرغ|بلدرچین|طیور|جوجه|تخم.?مرغ|کمپوست|کود مرغی/,
      palette: PALETTE.nature,
      particle: 'snow',
      continuity: 'یک گله، یک جایگاه و یک مزرعه در تمام فریم‌ها حفظ شود؛ تغییر فصل یا زاویه نباید هویت محیط را عوض کند.',
      steps: [
        ['زیستگاه امن', 'برای شروع، جایگاه خشک و دارای تهویه مناسب فراهم کن؛ از کوران مستقیم و بستر خیس دوری کن.', 'جایگاه خشک', PRESETS.place],
        ['آب و خوراک', 'آب تمیز و خوراک متعادل را در دسترس گله نگه دار و وضعیت آن‌ها را مرتب بررسی کن.', 'آب و خوراک', PRESETS.work],
        ['مراقبت و تخم‌گذاری', 'لانه و بستر را تمیز نگه دار و رفتار و سلامت گله را زیر نظر بگیر.', 'مراقبت روزانه', PRESETS.process],
        ['جمع‌آوری کود', 'کود را جدا از خوراک و آب جمع‌آوری کن و برای فرآوری به محل مناسب منتقل کن.', 'جمع‌آوری', PRESETS.work],
        ['ساخت کمپوست', 'مواد خشک کربنی را با کود مخلوط کن و رطوبت و هوادهی توده را کنترل کن.', 'هوادهی', PRESETS.process],
        ['بازگشت به خاک', 'پس از رسیدن کامل کمپوست، آن را به خاک برگردان؛ کمپوست نارس را مستقیم مصرف نکن.', 'کمپوست رسیده', PRESETS.result]
      ]
    },
    {
      id: 'saffron-crop',
      label: 'چرخه کشت و فرآوری زعفران',
      match: /زعفران|کروکوس|پیاز زعفران/,
      palette: PALETTE.warm,
      particle: 'dust',
      continuity: 'یک قطعه زمین و یک نوع گیاه در تمام مراحل حفظ شود؛ پیاز، گل و رشته زعفران باید مراحل یک چرخه واحد باشند.',
      steps: [
        ['انتخاب پیاز', 'پیازهای سالم و مناسب کشت را انتخاب کن و از آسیب‌دیدگی آن‌ها جلوگیری کن.', 'پیاز سالم', PRESETS.place],
        ['آماده‌سازی زمین', 'زمین با زهکشی مناسب را آماده کن تا آب در اطراف پیازها جمع نشود.', 'خاک مناسب', PRESETS.work],
        ['کاشت پیازها', 'پیازها را با فاصله و عمق متناسب با شرایط منطقه در خاک قرار بده.', 'کاشت', PRESETS.process],
        ['گل‌دهی و برداشت', 'در زمان گل‌دهی، گل‌ها را با دقت و بدون آسیب به گیاه جمع‌آوری کن.', 'برداشت گل', PRESETS.place],
        ['جداسازی و خشک‌کردن', 'کلاله‌ها را از گل جدا کن و با روش کنترل‌شده خشک کن تا کیفیت حفظ شود.', 'فرآوری', PRESETS.work],
        ['نگهداری محصول', 'زعفران خشک را در ظرف مناسب، دور از نور و رطوبت نگهداری کن.', 'محصول نهایی', PRESETS.result]
      ]
    },
    {
      id: 'quail-life-cycle',
      label: 'چرخه پرورش بلدرچین',
      match: /بلدرچین/,
      palette: PALETTE.nature,
      particle: 'dust',
      continuity: 'گونه و ظاهر پرنده‌ها در همه فریم‌ها ثابت بماند؛ اندازه جوجه‌ها فقط با گذر مراحل رشد تغییر کند.',
      steps: [
        ['انتخاب تخم نطفه‌دار', 'تخم‌های سالم و مناسب جوجه‌کشی را انتخاب و جداگانه بررسی کن.', 'تخم سالم', PRESETS.place],
        ['جوجه‌کشی', 'دما، رطوبت و چرخش تخم‌ها باید مطابق دستورالعمل دستگاه و شرایط گونه کنترل شود.', 'جوجه‌کشی', PRESETS.work],
        ['هچ و انتقال', 'پس از خروج جوجه‌ها، آن‌ها را با احتیاط به محیط گرم و ایمن منتقل کن.', 'جوجه تازه', PRESETS.process],
        ['رشد و تغذیه', 'آب، خوراک مناسب سن و فضای کافی را فراهم کن و رشد گله را پایش کن.', 'رشد', PRESETS.place],
        ['گله بالغ', 'با رسیدن پرنده‌ها به بلوغ، شرایط نگهداری و سلامت گله را منظم بررسی کن.', 'بلوغ', PRESETS.work],
        ['تولید نسل بعد', 'در صورت مدیریت گله مولد، تخم‌گذاری و چرخه بعدی را با پایش سلامت ادامه بده.', 'چرخه بعد', PRESETS.result]
      ]
    },
    {
      id: 'plant-growth',
      label: 'چرخه رشد گیاه و کشاورزی',
      match: /گیاه|بذر|دانه|نهال|گلخانه|کشاورزی|کاشت|باغ|درخت|قارچ|سبزی|محصول/,
      palette: PALETTE.nature,
      particle: 'dust',
      continuity: 'گونه گیاه، بستر کشت و ظرف یا قطعه زمین باید بین فریم‌ها ثابت بمانند؛ رشد تدریجی باشد و پرش ناگهانی نداشته باشد.',
      steps: [
        ['آماده‌سازی بستر', 'بستر کشت و شرایط نور، آب و زهکشی را متناسب با نوع گیاه آماده کن.', 'بستر کشت', PRESETS.place],
        ['کاشت بذر', 'بذر سالم را در عمق و فاصله مناسب قرار بده و بستر را مرطوب نگه دار.', 'کاشت', PRESETS.work],
        ['جوانه‌زنی', 'با فراهم بودن شرایط مناسب، جوانه ظاهر می‌شود؛ رطوبت را کنترل کن و از آبیاری افراطی بپرهیز.', 'جوانه', PRESETS.process],
        ['رشد و مراقبت', 'نور، آب، تغذیه و فضای رشد را متناسب با مرحله گیاه تنظیم کن.', 'مراقبت', PRESETS.place],
        ['گل‌دهی یا برداشت', 'مرحله گل‌دهی یا برداشت را با توجه به نوع محصول و زمان مناسب مدیریت کن.', 'محصول', PRESETS.work],
        ['جمع‌بندی چرخه', 'محصول را جمع‌آوری کن و بقایای سالم گیاهی را برای چرخه بعدی مدیریت کن.', 'چرخه بعد', PRESETS.result]
      ]
    },
    {
      id: 'lost-dog-search',
      label: 'داستان جست‌وجوی سگ گمشده',
      match: /سگ|توله|حیوان خانگی/,
      palette: PALETTE.warm,
      particle: 'dots',
      continuity: 'مرد جست‌وجوگر با همان چهره، مو، کت و شلوار در همه صحنه‌ها حفظ شود؛ سگ با همان رنگ و نشانه‌های ظاهری در تمام صحنه‌ها یکسان بماند.',
      steps: [
        ['پیوند مرد و سگ', 'مرد و سگش را در خانه و در لحظه‌ای صمیمی معرفی کن؛ ظاهر هر دو از اینجا تا پایان ثابت بماند.', 'خانه', PRESETS.intro],
        ['ناپدیدشدن سگ', 'مرد متوجه بازماندن در و نبودن سگ می‌شود؛ جای خالی قلاده یا ظرف آب، گم‌شدن سگ را روشن می‌کند.', 'جای خالی', PRESETS.place],
        ['جست‌وجو در محله', 'مرد با عکس سگ از همسایه‌ها سراغ می‌گیرد و رد پنجه‌ها را در مسیر پارک دنبال می‌کند.', 'رد پنجه', PRESETS.process],
        ['جست‌وجوی دشوار', 'با تاریک‌شدن هوا، مرد کوچه‌ها و گوشه‌های پناه‌گرفته را با نگرانی می‌گردد؛ امیدش کم‌رنگ می‌شود.', 'شب', PRESETS.work],
        ['پیدا کردن سگ', 'صدای ضعیفی از پشت نیمکت یا گوشه‌ای امن می‌شنود و سگ خسته را پیدا می‌کند؛ هر دو یکدیگر را می‌شناسند.', 'پیدا شد', PRESETS.compare],
        ['بازگشت و وصال', 'مرد سگ را در آغوش می‌گیرد و با قلاده به خانه برمی‌گرداند؛ داستان با آرامش و شادی پایان می‌یابد.', 'بازگشت', PRESETS.result]
      ]
    },
    {
      id: 'winter-story',
      label: 'روایت محیطی و آب‌وهوایی',
      match: /برف|زمستان|یخ|سرما|طوفان|باران|باد|پاییز|بهار|تابستان/,
      palette: PALETTE.winter,
      particle: 'snow',
      continuity: 'شخصیت اصلی، لباس، مکان و جهت نور در تمام فریم‌ها ثابت بمانند؛ تغییرات آب‌وهوا پیوسته و قابل‌درک باشند.',
      steps: [
        ['معرفی محیط', 'مکان و زمان را نشان بده و شخصیت اصلی را در همان محیط معرفی کن.', 'محیط', PRESETS.place],
        ['پیدا شدن چالش', 'تغییر شرایط آب‌وهوا یا یک اتفاق طبیعی، مسئله داستان را ایجاد می‌کند.', 'چالش', PRESETS.intro],
        ['واکنش شخصیت', 'شخصیت با توجه به امکانات و شرایط محیط تصمیم می‌گیرد.', 'تصمیم', PRESETS.process],
        ['اقدام', 'اقدام اصلی را به شکل قابل‌مشاهده و مرحله‌به‌مرحله نشان بده.', 'اقدام', PRESETS.work],
        ['حل مسئله', 'نتیجه اقدام را نشان بده و پیوند آن را با چالش آغازین حفظ کن.', 'راه‌حل', PRESETS.compare],
        ['پایان روایت', 'داستان را با یک تصویر پایانی روشن و مرتبط با آغاز جمع‌بندی کن.', 'پایان', PRESETS.result]
      ]
    },
    {
      id: 'repair-tutorial',
      label: 'آموزش فنی و تعمیرات',
      match: /تعمیر|تعویض|نصب|بازکردن|بستن|مونتاژ|سرویس|روغن|لاستیک|پنچر|دوچرخه|موتور|ماشین|ابزار/,
      palette: PALETTE.tech,
      particle: 'none',
      continuity: 'همان وسیله، قطعات و ابزار در همه فریم‌ها حفظ شوند؛ وضعیت قطعه فقط در نتیجه هر اقدام تغییر کند.',
      steps: [
        ['تعریف مسئله', 'وسیله و نشانه مشکل را واضح نشان بده و پیش از شروع، خطرهای احتمالی را بررسی کن.', 'عیب‌یابی', PRESETS.intro],
        ['ایمن‌سازی و ابزار', 'وسیله را در وضعیت ایمن قرار بده و ابزار لازم را آماده کن.', 'آماده‌سازی', PRESETS.work],
        ['بازرسی قطعه', 'قطعه مرتبط را بررسی کن تا علت مشکل و ترتیب کار مشخص شود.', 'بازرسی', PRESETS.process],
        ['اجرای تعمیر', 'قطعه را طبق ترتیب درست تعمیر یا تعویض کن و اتصالات را دوباره بررسی کن.', 'تعمیر', PRESETS.work],
        ['آزمون عملکرد', 'پس از مونتاژ، عملکرد و ایمنی را بررسی کن؛ در صورت وجود ایراد، کار را متوقف کن.', 'آزمون', PRESETS.compare],
        ['چک‌لیست پایانی', 'ابزار را جمع کن و کنترل نهایی قطعات، اتصالات و عملکرد را انجام بده.', 'کنترل نهایی', PRESETS.result]
      ]
    }
  ];

  const genericSteps = [
    ['قلاب و هدف', 'موضوع «{topic}» را معرفی کن و نتیجه‌ای را که قرار است مخاطب بفهمد یا ببیند روشن کن.', 'هدف', PRESETS.intro],
    ['زمینه و آماده‌سازی', 'شرایط شروع، مواد یا اطلاعات لازم برای «{topic}» را نشان بده.', 'آماده‌سازی', PRESETS.place],
    ['مرحله اصلی', 'اولین اقدام اصلی را با جزئیات دیداری و قابل‌فهم نمایش بده.', 'اقدام', PRESETS.work],
    ['ادامه فرایند', 'گام بعدی را به نتیجه مرحله قبل وصل کن؛ از پرش منطقی بین مراحل خودداری کن.', 'ادامه', PRESETS.process],
    ['نتیجه و بررسی', 'نتیجه را نشان بده و معیار واقعی بررسی آن را توضیح بده؛ عدد یا ادعای ساختگی اضافه نکن.', 'بررسی', PRESETS.compare],
    ['جمع‌بندی', 'مراحل انجام‌شده را خلاصه کن و یک پایان روشن و مرتبط با هدف بساز.', 'پایان', PRESETS.result]
  ];

  function normalize(value) {
    return String(value || '')
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[\u200c\u200f\u202a-\u202e]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const storySteps = [
    ['قهرمان و دنیای او', 'شخصیت اصلی ماجرای «{topic}» را در محیط زندگی‌اش معرفی کن؛ مخاطب باید بفهمد قهرمان کیست و چه چیزی برایش مهم است.', 'قهرمان', PRESETS.intro],
    ['جرقه آغاز ماجرا', 'اتفاقی در «{topic}» تعادل زندگی قهرمان را به هم می‌زند و هدف یا خواسته‌ای تازه پیش روی او می‌گذارد.', 'آغاز ماجرا', PRESETS.place],
    ['مانع و کشمکش', 'قهرمان با مانع اصلی روبه‌رو می‌شود؛ مانع باید در تصویر قابل‌دیدن باشد و از دل اتفاق قبلی به وجود آمده باشد.', 'مانع', PRESETS.process],
    ['تلاش و انتخاب', 'قهرمان برای عبور از مانع تلاش می‌کند، تصمیمی می‌گیرد و پیامد آن را می‌بینیم؛ شخصیت و محیط بین فریم‌ها ثابت بمانند.', 'تلاش', PRESETS.work],
    ['اوج ماجرا', 'مهم‌ترین لحظه داستان «{topic}» را نشان بده؛ انتخاب قهرمان نتیجه تلاش‌های قبلی را مشخص می‌کند.', 'اوج', PRESETS.compare],
    ['پایان و دگرگونی', 'ماجرا را با نتیجه روشن و احساسی جمع‌بندی کن؛ پایان باید به اتفاق آغازین وصل باشد و تغییر قهرمان را نشان بدهد.', 'پایان', PRESETS.result]
  ];

  const educationalSteps = [
    ['هدف آموزش', 'موضوع «{topic}» را دقیق معرفی کن و در پایان این آموزش مشخص کن مخاطب چه مهارتی یا دانشی به دست می‌آورد.', 'هدف', PRESETS.intro],
    ['پیش‌نیاز و ابزار', 'ابزار، مواد، اطلاعات و شرایط لازم برای انجام «{topic}» را نشان بده؛ مورد ضروری را جا نینداز.', 'پیش‌نیاز', PRESETS.place],
    ['مرحله اول', 'اولین اقدام را به‌صورت عملی و قابل‌مشاهده نمایش بده؛ ترتیب و جزئیات باید روشن باشد.', 'گام ۱', PRESETS.work],
    ['مرحله دوم', 'گام بعدی را به نتیجه مرحله قبل وصل کن و همان ابزار و اجزای اصلی را حفظ کن.', 'گام ۲', PRESETS.process],
    ['کنترل و خطایابی', 'نتیجه کار را بررسی کن، خطای رایج و روش تشخیص آن را نشان بده و از ادعای ساختگی پرهیز کن.', 'بررسی', PRESETS.compare],
    ['نتیجه و ایمنی', 'خروجی نهایی را نشان بده و چک‌لیست تکمیل، نکات ایمنی و زمان توقف در صورت خطر را جمع‌بندی کن.', 'تکمیل', PRESETS.result]
  ];

  const promotionalSteps = [
    ['نیاز مخاطب', 'نیاز یا مسئله‌ای را نشان بده که مخاطب هدف در ارتباط با «{topic}» با آن روبه‌روست.', 'نیاز', PRESETS.intro],
    ['معرفی پیشنهاد', 'محصول، خدمت یا ایده «{topic}» را واضح و بدون ادعای تأییدنشده معرفی کن.', 'پیشنهاد', PRESETS.place],
    ['ارزش اصلی', 'مهم‌ترین مزیت قابل‌اثبات را در یک موقعیت واقعی و قابل‌درک نمایش بده.', 'ارزش', PRESETS.work],
    ['نحوه استفاده', 'نشان بده مخاطب چگونه از پیشنهاد استفاده می‌کند یا به آن دسترسی پیدا می‌کند.', 'کاربرد', PRESETS.process],
    ['اعتماد و شفافیت', 'جزئیات مهم، محدودیت‌ها یا شرایط را شفاف نشان بده؛ قیمت و آمار را حدس نزن.', 'شفافیت', PRESETS.compare],
    ['دعوت به اقدام', 'یک اقدام بعدی روشن و متناسب با هدف معرفی کن؛ از وعده قطعی و اغراق دوری کن.', 'اقدام', PRESETS.result]
  ];

  const presentationSteps = [
    ['عنوان و مسئله', 'موضوع «{topic}» و مسئله یا پرسش اصلی ارائه را در یک قاب روشن معرفی کن.', 'موضوع', PRESETS.intro],
    ['زمینه و اهمیت', 'زمینه شکل‌گیری موضوع و دلیل اهمیت آن را با عناصر دیداری مرتبط توضیح بده.', 'زمینه', PRESETS.place],
    ['ایده یا راهکار اصلی', 'مفهوم یا راهکار اصلی را با یک تصویر یا نمودار ساده و قابل‌فهم نمایش بده.', 'ایده اصلی', PRESETS.process],
    ['جزئیات و اجرا', 'اجزای مهم و نحوه اجرا را به ترتیب منطقی نشان بده.', 'اجرا', PRESETS.work],
    ['نتیجه و ارزیابی', 'نتیجه قابل‌مشاهده و معیار ارزیابی را ارائه کن؛ داده یا عدد بدون منبع نساز.', 'نتیجه', PRESETS.compare],
    ['جمع‌بندی', 'سه پیام اصلی را جمع‌بندی کن و با نتیجه‌ای مرتبط با پرسش آغازین پایان بده.', 'جمع‌بندی', PRESETS.result]
  ];

  function classifyIntent(topic) {
    if (/داستان|قصه|ماجرا|روایت داستانی|شخصیت.?اصلی|قهرمان|پایان داستان/.test(topic)) return 'story';
    if (/تبلیغ|آگهی|کمپین|معرفی محصول|فروش محصول|بازاریابی/.test(topic)) return 'promotion';
    if (/ارائه|پرزنت|گزارش تصویری|اسلاید|معرفی پروژه/.test(topic)) return 'presentation';
    if (/آموزش|آموزشی|یاد بگیر|چگونه|چطور|راهنما|مرحله.?به.?مرحله|گام.?به.?گام|tutorial|how to/.test(topic)) return 'education';
    return 'explainer';
  }

  function selectProfile(topic) {
    if (/بلدرچین/.test(topic)) return profiles.find(profile => profile.id === 'quail-life-cycle');
    return profiles.find(profile => profile.match.test(topic)) || null;
  }

  function makeFrame(step, index, topic, formula, profile) {
    let title = step[0];
    let subtitle = step[1].replace(/\{topic\}/g, topic);
    if (formula === 'step_by_step') title = 'گام ' + (index + 1) + ': ' + title;
    if (formula === 'mistake_fix' && index === 2) {
      title = 'خطای قابل‌پیشگیری';
      subtitle = 'مرحله «' + step[0] + '» را حذف نکن؛ ترتیب فرایند را حفظ کن و پیش از ادامه، شرایط را بررسی کن.';
    } else if (formula === 'mistake_fix' && index === 3) {
      title = 'اصلاح و ادامه';
      subtitle = 'پس از بررسی مرحله قبل، «' + step[0] + '» را کامل انجام بده و نتیجه را ثبت کن.';
    }
    const mood = index === 0 ? 'happy' : (index === 2 ? 'thinking' : 'normal');
    const cameras = ['zoom_in', 'pan_right', 'zoom_out', 'pan_left', 'zoom_in', 'zoom_out'];
    const metric = ['شروع', '۰۱', '۰۲', '۰۳', 'بررسی', 'پایان'][index];
    return {
      title,
      subtitle,
      keyword: step[2],
      preset: step[3],
      mood,
      palette: profile ? profile.palette : PALETTE.tech,
      particle: profile ? profile.particle : 'dots',
      camera: cameras[index],
      metric,
      customImg: null,
      imgMode: 'replace'
    };
  }

  function build(topicInput, formulaInput) {
    const topic = normalize(topicInput) || 'موضوع دلخواه';
    const intent = classifyIntent(topic);
    const requestedFormula = ['cause_effect', 'mistake_fix', 'step_by_step'].includes(formulaInput) ? formulaInput : 'auto';
    const formula = requestedFormula === 'auto'
      ? (intent === 'education' ? 'step_by_step' : 'cause_effect')
      : requestedFormula;
    const matchedProfile = selectProfile(topic);
    const storyMode = intent === 'story';
    const profile = matchedProfile;
    const sourceSteps = storyMode ? (matchedProfile && matchedProfile.id === 'lost-dog-search' ? matchedProfile.steps : storySteps)
      : intent === 'promotion' ? promotionalSteps
      : intent === 'presentation' ? presentationSteps
      : intent === 'education' ? (profile ? profile.steps : educationalSteps)
      : profile ? profile.steps : genericSteps;
    const frames = sourceSteps.map((step, index) => makeFrame(step, index, topic, formula, profile));
    if (storyMode && matchedProfile && matchedProfile.id === 'lost-dog-search') {
      frames.forEach((frame, index) => {
        frame.storyScene = 'lost-dog-search';
        frame.storyBeat = ['bond', 'missing', 'neighborhood-search', 'night-search', 'discovery', 'reunion'][index];
        frame.mood = ['happy', 'shocked', 'thinking', 'worried', 'surprised', 'happy'][index];
      });
    }
    const profileId = storyMode ? (matchedProfile ? matchedProfile.id : 'story-narrative')
      : intent === 'promotion' ? 'promotional-storyboard'
      : intent === 'presentation' ? 'presentation-storyboard'
      : profile ? profile.id : (intent === 'education' ? 'educational-storyboard' : 'general-explainer');
    const profileLabel = storyMode ? (matchedProfile ? 'داستان شخصیت‌محور در ' + matchedProfile.label : 'داستان و روایت شخصیت‌محور')
      : intent === 'promotion' ? 'استوری‌بورد تبلیغاتی'
      : intent === 'presentation' ? 'ارائه و معرفی تصویری'
      : profile ? profile.label
      : intent === 'education' ? 'آموزش مرحله‌به‌مرحله' : 'توضیح و معرفی عمومی';
    const continuity = storyMode
      ? 'قهرمان، ظاهر، لباس، مکان و اشیای کلیدی در همه فریم‌ها ثابت بمانند؛ هر صحنه ادامه علت‌مند صحنه قبل باشد.' + (matchedProfile ? ' ' + matchedProfile.continuity : '')
      : profile ? profile.continuity : 'موضوع و عناصر اصلی در تمام فریم‌ها ثابت بمانند؛ هر فریم باید ادامه منطقی فریم قبل باشد.';
    return {
      schemaVersion: 1,
      topic,
      intent,
      formula,
      frames,
      profile: profileId,
      profileLabel,
      continuity,
      planningNote: storyMode
        ? 'ساختار داستانی شش‌پرده‌ای: قهرمان، جرقه، مانع، تلاش، اوج و پایان.'
        : intent === 'promotion'
          ? 'ساختار تبلیغاتی: نیاز مخاطب، پیشنهاد، ارزش، کاربرد، شفافیت و دعوت به اقدام.'
          : intent === 'presentation'
            ? 'ساختار ارائه: مسئله، زمینه، ایده، اجرا، ارزیابی و جمع‌بندی.'
            : formula === 'step_by_step'
              ? 'ساختار آموزشی شش‌مرحله‌ای؛ هر مرحله باید یک اقدام قابل‌مشاهده داشته باشد.'
              : formula === 'mistake_fix'
                ? 'ساختار خطا و اصلاح؛ از آمار و نتیجه تضمین‌نشده استفاده نشده است.'
                : 'ساختار توضیحی علت‌ومعلولی؛ نتیجه هر مرحله به مرحله بعد متصل است.',
      claimsPolicy: 'از ساختن آمار، درصد، زمان، تضمین یا واقعیت تخصصی بدون منبع خودداری کن.'
    };
  }

  return { build, normalize, selectProfile, classifyIntent, profiles: profiles.map(({ id, label }) => ({ id, label })) };
});
