// Stable Unsplash CDN photos (verified 200 image/jpeg with a cross-origin
// referer on 2026-12-20). Sized via CDN params; lazy-loaded at render.
const img = (id, w = 900) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

export const IMAGES = {
  thali: { src: img('1546833999-b9f581a1996d', 1200), alt: 'Steel thali with roti, dal and sabzi' },
  curryBowls: { src: img('1585937421612-70a008356fbe'), alt: 'Indian curries with rice, served in bowls' },
  naanCurry: { src: img('1565557623262-b51c2513a641'), alt: 'Naan with a rich Indian curry' },
  paneer: { src: img('1631452180519-c014fe946bc7'), alt: 'Paneer butter masala with rice' },
  biryani: { src: img('1589302168068-964664d93dc0'), alt: 'Biryani with raita' },
  samosa: { src: img('1601050690597-df0568f70950'), alt: 'Samosas with chutney' },
  pavBhaji: { src: img('1606491956689-2ea866880c84'), alt: 'Pav bhaji with buttered pav' },
  eggToast: { src: img('1525351484163-7529414344d8'), alt: 'Egg on toast for breakfast' },
  fruitBowl: { src: img('1490474418585-ba9bad8fd0ea'), alt: 'Fresh fruit bowl' },
  curd: { src: img('1488477181946-6428a0291777'), alt: 'Curd cups with strawberries' },
  proteinBowl: { src: img('1546069901-ba9599a7e63c'), alt: 'Protein bowl with eggs, paneer and vegetables' },
  saladBowl: { src: img('1512621776951-a57141f2eefd'), alt: 'Chickpea and vegetable salad bowl' },
  ricePan: { src: img('1512058564366-18510be2db19'), alt: 'Spiced rice cooked in a pan' },
  gym: { src: img('1534438327276-14e5300c3a48', 1200), alt: 'Dumbbell rack in a gym' },
  deadlift: { src: img('1517836357463-d25dfeac3438'), alt: 'Deadlift with a barbell' },
  homeWorkout: { src: img('1571019613454-1cb2f99b2d8b'), alt: 'Bodyweight core workout at home' },
  dumbbellRow: { src: img('1583454110551-21f2fa2afe61'), alt: 'Dumbbell row training' },
};

export const MEAL_IMAGES = {
  breakfast: IMAGES.eggToast,
  lunch: IMAGES.thali,
  snack: IMAGES.fruitBowl,
  dinner: IMAGES.paneer,
};

const CATEGORY_IMAGES = [
  [/egg|breakfast|poha|idli|dosa|oats|upma/i, IMAGES.eggToast],
  [/paneer|curd|milk|dairy|cheese/i, IMAGES.curd],
  [/chicken|fish|meat|non.?veg/i, IMAGES.biryani],
  [/fruit|banana|apple|mango/i, IMAGES.fruitBowl],
  [/salad|vegetable|sabzi|veg/i, IMAGES.saladBowl],
  [/rice|biryani|khichdi/i, IMAGES.ricePan],
  [/snack|samosa|chaat/i, IMAGES.samosa],
  [/dal|lentil|chana|rajma|pulse|soy/i, IMAGES.curryBowls],
  [/roti|bread|paratha|naan/i, IMAGES.naanCurry],
];

export function foodImage(food) {
  const haystack = `${food?.category || ''} ${food?.name || ''}`;
  for (const [pattern, image] of CATEGORY_IMAGES) {
    if (pattern.test(haystack)) return image;
  }
  return IMAGES.proteinBowl;
}

export const FOOD_STRIP = [
  { ...IMAGES.thali, label: 'Dal, roti, sabzi' },
  { ...IMAGES.paneer, label: 'Paneer nights' },
  { ...IMAGES.eggToast, label: 'Protein breakfasts' },
  { ...IMAGES.biryani, label: 'Sunday biryani, planned' },
  { ...IMAGES.pavBhaji, label: 'Pav bhaji, portioned' },
  { ...IMAGES.curd, label: 'Curd & chaas' },
  { ...IMAGES.samosa, label: 'Snacks without guilt' },
  { ...IMAGES.fruitBowl, label: 'Seasonal fruit' },
];
