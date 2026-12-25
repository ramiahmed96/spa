import type { LaravelCategory, LaravelProduct } from './laravel-api'

export const DEFAULT_CATEGORIES: LaravelCategory[] = [
  { id: 1, slug: 'cleansers', name: 'Cleansers', name_arabic: 'منظفات البشرة', active: true, sort_order: 1 },
  { id: 2, slug: 'toners-mists', name: 'Toners & Mists', name_arabic: 'تونر ومرطبات', active: true, sort_order: 2 },
  { id: 3, slug: 'serums', name: 'Serums', name_arabic: 'السيروم العلاجي', active: true, sort_order: 3 },
  { id: 4, slug: 'moisturizers', name: 'Moisturizers', name_arabic: 'المرطبات', active: true, sort_order: 4 },
]

export const DEFAULT_PRODUCTS: LaravelProduct[] = [
  {
    id: 1,
    slug: 'green-tea-citrus-cleanser',
    name: 'Green Tea Citrus Cleanser',
    name_arabic: 'غسول الشاي الأخضر والحمضيات',
    category: 'Cleansers',
    category_arabic: 'منظفات البشرة',
    size: '190 ml / 6.4 oz',
    short_description:
      'Antioxidant-rich foaming cleanser with green tea and citrus to refresh normal, combination, and sensitive skin.',
    short_description_arabic:
      'غسول لطيف غني بمضادات الأكسدة من الشاي الأخضر والحمضيات لتنقية البشرة الحساسة والمختلطة.',
    description:
      'A gentle, soothing antioxidant cleanser formulated with green tea polyphenols, lemon peel, and yucca extract. Removes daily impurities and excess surface oil without stripping your skin barrier, leaving a calm, balanced botanical glow.',
    description_arabic:
      'غسول لطيف غني بمستخلص الشاي الأخضر والحمضيات ينقي المسام بلطف ويزيل الشوائب اليومية دون جفاف، ليمنح بشرتكِ إشراقة متوازنة وهادئة.',
    ingredients: 'Green Tea Leaf Extract (Camellia Sinensis), Yucca Schidigera Root, Lemon Peel Oil, Citric Acid, Glycerin.',
    how_to_use: 'Massage 1–2 pumps onto damp skin morning and evening for 60 seconds, then rinse with lukewarm water.',
    price_egp: 1150,
    price_usd: 34,
    image: '/images/products/green-tea-citrus-cleanser.jpg',
    stock: 30,
    active: true,
    sort_order: 1,
  },
  {
    id: 2,
    slug: 'cucumber-hydration-toner',
    name: 'Cucumber Hydration Toner',
    name_arabic: 'تونر الخيار للترطيب العميق',
    category: 'Toners & Mists',
    category_arabic: 'تونر ومرطبات',
    size: '100 ml / 3.3 oz',
    short_description:
      'Cooling botanical mist with cucumber extract and hyaluronic acid to rehydrate and balance skin lipids.',
    short_description_arabic: 'رذاذ منعش بخلاصة الخيار وحمض الهيالورونيك لترطيب وتهدئة البشرة فوراً.',
    description:
      'An ultra-refreshing, alcohol-free hydration mist infused with cucumber fruit extract, sodium hyaluronate, and heavy water to calm redness, replenish moisture, and prep skin for serums and moisturizers.',
    description_arabic:
      'تونر مهدئ خالٍ من الكحول غني بخلاصة الخيار وحمض الهيالورونيك، يعيد توازن رطوبة البشرة ويهيئها لامتصاص السيروم بشكل أفضل.',
    ingredients: 'Cucumis Sativus (Cucumber) Fruit Extract, Sodium Hyaluronate, Panthenol (Pro-Vitamin B5), Allantoin.',
    how_to_use: 'Mist evenly onto cleansed face and neck morning and night, or throughout the day for a cooling refresh.',
    price_egp: 980,
    price_usd: 28,
    image: '/images/products/cucumber-hydration-toner.jpg',
    stock: 28,
    active: true,
    sort_order: 2,
  },
  {
    id: 3,
    slug: 'vitamin-c-green-tea-serum',
    name: 'Vitamin C / Green Tea Serum',
    name_arabic: 'سيروم فيتامين سي والشاي الأخضر',
    category: 'Serums',
    category_arabic: 'السيروم العلاجي',
    size: '30 ml / 1.0 oz',
    short_description:
      '15% Vitamin C antioxidant defense serum with green tea to brighten tone and support collagen.',
    short_description_arabic:
      'سيروم مضاد للأكسدة بتركيز ١٥٪ فيتامين سي مع الشاي الأخضر لتوحيد اللون وإشراقة البشرة.',
    description:
      'A concentrated clinical-grade brightening serum combining stabilized 15% L-ascorbic acid with soothing green tea and vitamin E. Helps visibly brighten uneven skin tone, protect against environmental stress, and promote firmer-looking skin.',
    description_arabic:
      'سيروم مركز يجمع بين فيتامين سي النقي بنسبة ١٥٪ ومضادات الأكسدة من الشاي الأخضر لتفتيح التصبغات وتحفيز نضارة البشرة.',
    ingredients: '15% L-Ascorbic Acid (Vitamin C), Camellia Sinensis (Green Tea) Extract, Tocopherol (Vitamin E), Ferulic Acid.',
    how_to_use: 'Apply 3–4 drops onto clean, toned skin every morning before moisturizer and SPF.',
    price_egp: 1650,
    price_usd: 48,
    image: '/images/products/vitamin-c-green-tea-serum.jpg',
    stock: 22,
    active: true,
    sort_order: 3,
  },
  {
    id: 4,
    slug: 'ageless-skin-hydrating-serum',
    name: 'Ageless Skin Hydrating Serum',
    name_arabic: 'سيروم الترطيب وتجديد البشرة',
    category: 'Serums',
    category_arabic: 'السيروم العلاجي',
    size: '30 ml / 1.0 oz',
    short_description:
      'Lightweight, deeply plumping hyaluronic gel serum with honey and peptides for supple, dewy skin.',
    short_description_arabic: 'سيروم جل خفيف بحمض الهيالورونيك والببتيدات لامتلاء ونعومة البشرة.',
    description:
      'A silky oil-free hydrating gel serum powered by multi-weight hyaluronic acid, botanical peptides, and soothing honey extract. Draws lasting moisture into dehydrated skin and softens fine dehydration lines.',
    description_arabic:
      'سيروم خالٍ من الزيوت غني بحمض الهيالورونيك والببتيدات وخلاصة العسل الطبيعي لمنح البشرة امتلاءً ونعومة تدوم طوال اليوم.',
    ingredients: 'Sodium Hyaluronate, Palmitoyl Tripeptide-5, Honey Extract, Sodium PCA, Aloe Barbadensis.',
    how_to_use: 'Press 2–3 drops into damp skin morning and evening after toning, followed by your favorite moisturizer.',
    price_egp: 1520,
    price_usd: 44,
    image: '/images/products/ageless-skin-hydrating-serum.jpg',
    stock: 24,
    active: true,
    sort_order: 4,
  },
  {
    id: 5,
    slug: 'cacteen-balancing-moisturizer',
    name: 'Cacteen Balancing Moisturizer',
    name_arabic: 'كريم الصبار المتوازن للبشرة الحساسة',
    category: 'Moisturizers',
    category_arabic: 'المرطبات',
    size: '60 ml / 2.0 oz',
    short_description:
      'Calming botanical moisturizer with prickly pear cactus to soothe redness and restore comfort.',
    short_description_arabic: 'مرطب نباتي مهدئ بخلاصة التين الشوكي لتخفيف الاحمرار وحماية البشرة.',
    description:
      'Formulated specifically for reactive, sensitive, or redness-prone skin. Prickly pear cactus, bisabolol, and squalane replenish the moisture barrier while delivering a weightless, velvety finish.',
    description_arabic:
      'تركيبة مهدئة للبشرة الحساسة والمائلة للاحمرار غنية بخلاصة الصبار والسكوالان لإعادة بناء حاجز البشرة بنعومة مخملية.',
    ingredients: 'Opuntia Ficus-Indica (Prickly Pear) Stem Extract, Squalane, Bisabolol, Shea Butter, Jojoba Esters.',
    how_to_use: 'Smooth a pearl-sized amount over face and neck morning and evening after serum.',
    price_egp: 1380,
    price_usd: 39,
    image: '/images/products/cacteen-balancing-moisturizer.jpg',
    stock: 26,
    active: true,
    sort_order: 5,
  },
  {
    id: 6,
    slug: 'light-aloe-moisturizer',
    name: 'Light Aloe Moisturizer',
    name_arabic: 'مرطب الألوفيرا الخفيف',
    category: 'Moisturizers',
    category_arabic: 'المرطبات',
    size: '60 ml / 2.0 oz',
    short_description: 'Oil-free, breathable aloe vera gel-cream for combination and blemish-prone skin.',
    short_description_arabic: 'كريم جل خفيف خالٍ من الزيوت بالألوفيرا للبشرة المختلطة والدهنية.',
    description:
      'An ultra-lightweight, non-comedogenic moisturizer featuring organic aloe vera juice, green tea, and niacinamide to hydrate without heaviness or shine.',
    description_arabic:
      'مرطب خفيف الوزن سريع الامتصاص بخلاصة الألوفيرا والشاي الأخضر والنياسيناميد، يرطب البشرة دون سد المسام.',
    ingredients: 'Aloe Barbadensis Leaf Juice, Niacinamide, Camellia Sinensis Extract, Panthenol, Glycerin.',
    how_to_use: 'Apply evenly onto face and neck morning and night after cleansing and serum.',
    price_egp: 1190,
    price_usd: 35,
    image: '/images/products/light-aloe-moisturizer.jpg',
    stock: 30,
    active: true,
    sort_order: 6,
  },
]
