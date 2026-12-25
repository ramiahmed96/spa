export type SiteCopyField = {
  key: string
  label: string
  fallback: string
  group: string
  multiline?: boolean
  optional?: boolean
}

export const siteCopyFields: readonly SiteCopyField[] = [
  { key: 'site_name', label: 'Site name', fallback: 'Renee Niuvell Spa', group: 'Welcome' },
  { key: 'announcement', label: 'Announcement bar', fallback: 'A little more you-time looks good on you.', group: 'Welcome' },
  { key: 'hero_kicker', label: 'Hero eyebrow', fallback: 'A LITTLE ESCAPE IN CAIRO & PHILADELPHIA', group: 'Welcome' },
  { key: 'hero_script', label: 'Hero script greeting', fallback: 'Hey, Besties.', group: 'Welcome' },
  { key: 'hero_title', label: 'Hero headline', fallback: 'Pamper & Indulge Yourself Here', group: 'Welcome' },
  { key: 'hero_intro', label: 'Hero introduction', fallback: 'Your moment to exhale, reconnect, and leave feeling a little more like you.', group: 'Welcome', multiline: true },
  { key: 'hero_cta', label: 'Hero button', fallback: 'Find your feel-good', group: 'Welcome' },
  { key: 'hero_note', label: 'Hero corner note', fallback: 'Come as you are. Leave a little lighter.', group: 'Welcome' },
  { key: 'hero_image_caption', label: 'Hero photo caption', fallback: 'MAKE ROOM FOR YOU', group: 'Welcome' },
  { key: 'marquee_text', label: 'Scrolling banner words (comma-separated)', fallback: 'PAMPER, INDULGE, REJUVENATE, BESTIES', group: 'Welcome' },

  { key: 'philosophy_kicker', label: 'Our story eyebrow', fallback: 'THE HEART OF IT', group: 'Our story' },
  { key: 'philosophy_heading', label: 'Our story heading', fallback: 'Care that feels like a deep breath.', group: 'Our story' },
  { key: 'philosophy_copy_1', label: 'Our story paragraph 1', fallback: 'Renee Niuvell Spa is dedicated to giving our Besties quality and luxury services. As a full-service spa, rejuvenation is the goal: a balanced, harmonious, and relaxing space where you can truly let go.', group: 'Our story', multiline: true },
  { key: 'philosophy_copy_2', label: 'Our story paragraph 2', fallback: 'From spa treatments and waxing to massages and henna, we always strive to leave you feeling pleased, restored, and very much yourself.', group: 'Our story', multiline: true },

  { key: 'setting_kicker', label: 'Spa setting eyebrow', fallback: 'A LITTLE SPACE TO RESET', group: 'Spa setting' },
  { key: 'setting_heading', label: 'Spa setting heading', fallback: 'Leave the world outside. This moment is yours.', group: 'Spa setting' },
  { key: 'setting_copy', label: 'Spa setting paragraph', fallback: 'Take a slower breath, find a little quiet, and give yourself room to enjoy the moment before the rest of your day.', group: 'Spa setting', multiline: true },
  { key: 'setting_photo_caption', label: 'Spa setting photo caption', fallback: 'A MOMENT OF CALM', group: 'Spa setting' },

  { key: 'services_kicker', label: 'Services eyebrow', fallback: 'A LITTLE SOMETHING FOR EVERY YOU', group: 'Services' },
  { key: 'services_heading', label: 'Services heading', fallback: 'Find your feel-good.', group: 'Services' },
  { key: 'services_intro', label: 'Services introduction', fallback: "We have a variety of services to support your wellness. Choose what you're looking to book and let us take it from there.", group: 'Services', multiline: true },

  { key: 'pricing_kicker', label: 'Pricing eyebrow', fallback: 'CARE THAT COMES TO YOU', group: 'Pricing & WhatsApp' },
  { key: 'pricing_heading', label: 'Pricing heading', fallback: 'Massage & waxing, at your place.', group: 'Pricing & WhatsApp' },
  { key: 'pricing_lead', label: 'Pricing subtitle', fallback: 'Licensed esthetician · 4 years of experience · Mobile treatments at your home', group: 'Pricing & WhatsApp' },
  { key: 'pricing_note', label: 'Pricing footnote', fallback: 'Prices in EGP. Travel fees are not included. Outside-area prices are 10% higher.', group: 'Pricing & WhatsApp', multiline: true },
  { key: 'pricing_whatsapp_1', label: 'WhatsApp number 1 (Egypt)', fallback: '+20 104 145 0849', group: 'Pricing & WhatsApp' },
  { key: 'pricing_whatsapp_2', label: 'WhatsApp number 2 (USA)', fallback: '+1 267 258 3670', group: 'Pricing & WhatsApp' },
  { key: 'pricing_instagram_handle', label: 'Pricing Instagram handle', fallback: '@reneenouvellespa', group: 'Pricing & WhatsApp' },
  { key: 'pricing_instagram_url', label: 'Pricing Instagram URL', fallback: 'https://instagram.com/reneenouvellespa', group: 'Pricing & WhatsApp' },

  { key: 'treats_kicker', label: 'Gifts eyebrow', fallback: 'FOR YOU OR YOUR FAVORITE HUMAN', group: 'Gifts & gallery' },
  { key: 'treats_heading', label: 'Gifts heading', fallback: 'Give a little glow.', group: 'Gifts & gallery' },
  { key: 'treats_intro', label: 'Gifts introduction', fallback: 'Never miss the opportunity to pamper yourself or others.', group: 'Gifts & gallery', multiline: true },
  { key: 'gallery_kicker', label: 'Gallery eyebrow', fallback: 'A REAL MOMENT, JUST FOR YOU', group: 'Gifts & gallery' },
  { key: 'gallery_heading', label: 'Gallery heading', fallback: 'Little details. A softer day.', group: 'Gifts & gallery' },
  { key: 'gallery_intro', label: 'Gallery introduction', fallback: 'Step inside for a glimpse of the gentle care and quiet moments waiting for you.', group: 'Gifts & gallery', multiline: true },

  { key: 'film_kicker', label: 'Video eyebrow', fallback: 'A QUIET MOMENT, IN MOTION', group: 'Studio & locations' },
  { key: 'film_heading', label: 'Video heading', fallback: 'Take a breath. Stay awhile.', group: 'Studio & locations' },
  { key: 'film_intro', label: 'Video description', fallback: 'A short, silent moving collage made from moments around the spa.', group: 'Studio & locations', multiline: true },
  { key: 'instagram_kicker', label: 'Instagram eyebrow', fallback: 'A LITTLE MORE FROM THE STUDIO', group: 'Studio & locations' },
  { key: 'instagram_heading', label: 'Instagram heading', fallback: 'Come see the little rituals.', group: 'Studio & locations' },
  { key: 'instagram_copy', label: 'Instagram description', fallback: 'Follow Renee for more spa moments and videos from the studio.', group: 'Studio & locations', multiline: true },
  { key: 'instagram_handle', label: 'Instagram badge handle', fallback: '@RENEENIUVELLSPA', group: 'Social Media' },
  { key: 'instagram_url', label: 'Instagram URL', fallback: 'https://www.instagram.com/reneeniuvellespa/', group: 'Social Media' },
  { key: 'facebook_url', label: 'Facebook URL (optional)', fallback: 'https://www.facebook.com/', group: 'Social Media', optional: true },
  { key: 'tiktok_url', label: 'TikTok URL (optional)', fallback: 'https://www.tiktok.com/', group: 'Social Media', optional: true },
  { key: 'locations_intro', label: 'Locations introduction', fallback: 'Choose the city that works for you, then send your appointment request right here on our website.', group: 'Studio & locations', multiline: true },

  { key: 'booking_kicker', label: 'Booking eyebrow', fallback: 'LET’S FIND YOUR MOMENT', group: 'Booking & footer' },
  { key: 'booking_heading', label: 'Booking heading', fallback: 'Let’s make room for you.', group: 'Booking & footer' },
  { key: 'booking_intro', label: 'Booking introduction', fallback: 'Choose your location and service, send a request right here, and we’ll contact you to confirm a time that works.', group: 'Booking & footer', multiline: true },
  { key: 'closing_kicker', label: 'Closing banner eyebrow', fallback: 'YOUR SOFT PLACE TO LAND', group: 'Booking & footer' },
  { key: 'closing_heading', label: 'Closing banner heading', fallback: 'We hope to see you soon, Bestie.', group: 'Booking & footer' },
  { key: 'closing_cta', label: 'Closing banner button', fallback: 'Request your visit', group: 'Booking & footer' },
  { key: 'footer_tagline', label: 'Footer tagline', fallback: 'A little care goes a long way.', group: 'Booking & footer' },

  { key: 'seo_title', label: 'SEO page title (browser tab & Google)', fallback: 'Renee Niuvell Spa | Luxury Spa, Massage, Waxing & Henna in Cairo & Philadelphia', group: 'SEO & Search' },
  { key: 'seo_description', label: 'SEO meta description (Google snippet)', fallback: 'Find your feel-good at Renee Niuvell Spa in Cairo, Egypt and Philadelphia, USA. Book mobile massage, waxing, facials, and henna art directly on our website.', group: 'SEO & Search', multiline: true },
  { key: 'seo_keywords', label: 'SEO keywords (comma-separated)', fallback: 'reneeniuvellespa, Renee Niuvell Spa, spa Cairo, spa Philadelphia, mobile massage Cairo, waxing Cairo, henna art Philadelphia, esthetics', group: 'SEO & Search' },

  { key: 'hero_video', label: 'Hero background video URL', fallback: '/videos/spa-video-1.mp4', group: 'Videos' },
  { key: 'setting_video', label: 'Sanctuary section video URL', fallback: '/videos/spa-video-2.mp4', group: 'Videos' },
  { key: 'studio_video', label: 'Studio feature video URL', fallback: '/aestheticali-spa-moments.mp4', group: 'Videos' },
  { key: 'closing_video', label: 'Closing CTA background video URL', fallback: '/videos/spa-video-2.mp4', group: 'Videos' },
]

export const siteImageSlots = [
  { key: 'hero_image', label: 'Hero main photo', description: 'Top right hero image on the homepage', fallback: '/aestheticali-hero.png' },
  { key: 'setting_image', label: 'Spa setting / conservatory photo', description: 'Featured in the "Leave the world outside" section', fallback: '/images/aestheticali-greenhouse.jpg' },
  { key: 'film_poster', label: 'Video preview poster', description: 'Thumbnail shown before the spa montage video plays', fallback: '/images/spa-massage.png' },
  { key: 'instagram_image', label: 'Instagram studio photo', description: 'Featured in the studio Instagram section', fallback: '/images/spa-room.png' },
  { key: 'philadelphia_image', label: 'Philadelphia location photo', description: 'Card photo for the Philadelphia, USA location', fallback: '/images/philadelphia-location.png' },
  { key: 'cairo_image', label: 'Cairo location photo', description: 'Card photo for the Cairo, Egypt location', fallback: '/images/cairo-location.png' },
] as const

export type SiteImageKey = (typeof siteImageSlots)[number]['key']
