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
    const formula = ['cause_effect', 'mistake_fix', 'step_by_step'].includes(formulaInput)
      ? formulaInput : 'cause_effect';
    const profile = selectProfile(topic);
    const sourceSteps = profile ? profile.steps : genericSteps;
    const frames = sourceSteps.map((step, index) => makeFrame(step, index, topic, formula, profile));
    return {
      schemaVersion: 1,
      topic,
      formula,
      frames,
      profile: profile ? profile.id : 'general-explainer',
      profileLabel: profile ? profile.label : 'روایت عمومی و چندمنظوره',
      continuity: profile ? profile.continuity : 'موضوع، اشیای اصلی و محیط در تمام فریم‌ها ثابت بمانند؛ هر فریم باید ادامه منطقی فریم قبل باشد.',
      planningNote: formula === 'step_by_step'
        ? 'ساختار آموزشی شش‌مرحله‌ای؛ هر مرحله باید یک اقدام قابل‌مشاهده داشته باشد.'
        : formula === 'mistake_fix'
          ? 'ساختار خطا و اصلاح؛ از آمار و نتیجه تضمین‌نشده استفاده نشده است.'
          : 'ساختار علت‌ومعلولی؛ نتیجه هر مرحله به مرحله بعد متصل است.',
      claimsPolicy: 'از ساختن آمار، درصد، زمان، تضمین یا واقعیت تخصصی بدون منبع خودداری کن.'
    };
  }

  return { build, normalize, selectProfile, profiles: profiles.map(({ id, label }) => ({ id, label })) };
});
