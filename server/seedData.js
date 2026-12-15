export const CATEGORIES = [
  {
    slug: 'vegetables',
    name_en: 'Vegetables',
    name_kn: 'ತರಕಾರಿಗಳು',
    image_url: '/images/cat-vegetables.jpg',
    sort_order: 1,
  },
  {
    slug: 'fruits',
    name_en: 'Fruits',
    name_kn: 'ಹಣ್ಣುಗಳು',
    image_url: '/images/cat-fruits.jpg',
    sort_order: 2,
  },
  {
    slug: 'grains',
    name_en: 'Grains',
    name_kn: 'ಧಾನ್ಯಗಳು',
    image_url: '/images/cat-grains.jpg',
    sort_order: 3,
  },
];

export const CROPS = [
  // Vegetables – 10 Items
  { category_slug: 'vegetables', slug: 'tomato', name_en: 'Tomato', name_kn: 'ಟೊಮೆಟೊ', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'onion', name_en: 'Onion', name_kn: 'ಈರುಳ್ಳಿ', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'potato', name_en: 'Potato', name_kn: 'ಆಲೂಗಡ್ಡೆ', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'carrot', name_en: 'Carrot', name_kn: 'ಕ್ಯಾರೆಟ್', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'beans', name_en: 'Beans', name_kn: 'ಬೀನ್ಸ್', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'cabbage', name_en: 'Cabbage', name_kn: 'ಎಲೆಕೋಸು', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'brinjal', name_en: 'Brinjal', name_kn: 'ಬದನೆಕಾಯಿ', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'green-chilli', name_en: 'Green Chilli', name_kn: 'ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'cauliflower', name_en: 'Cauliflower', name_kn: 'ಹೂಕೋಸು', default_unit: '₹/Kg' },
  { category_slug: 'vegetables', slug: 'ladies-finger', name_en: 'Ladies Finger', name_kn: 'ಬೆಂಡೆಕಾಯಿ', default_unit: '₹/Kg' },

  // Fruits – 8 Items
  { category_slug: 'fruits', slug: 'banana', name_en: 'Banana', name_kn: 'ಬಾಳೆಹಣ್ಣು', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'apple', name_en: 'Apple', name_kn: 'ಸೇಬು', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'mango', name_en: 'Mango', name_kn: 'ಮಾವಿನಹಣ್ಣು', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'grapes', name_en: 'Grapes', name_kn: 'ದ್ರಾಕ್ಷಿ', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'orange', name_en: 'Orange', name_kn: 'ಕಿತ್ತಳೆ', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'papaya', name_en: 'Papaya', name_kn: 'ಪಪ್ಪಾಯಿ', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'watermelon', name_en: 'Watermelon', name_kn: 'ಕಲ್ಲಂಗಡಿ', default_unit: '₹/Kg' },
  { category_slug: 'fruits', slug: 'pomegranate', name_en: 'Pomegranate', name_kn: 'ದಾಳಿಂಬೆ', default_unit: '₹/Kg' },

  // Grains – 8 Items
  { category_slug: 'grains', slug: 'rice', name_en: 'Rice', name_kn: 'ಅಕ್ಕಿ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'ragi', name_en: 'Ragi', name_kn: 'ರಾಗಿ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'jowar', name_en: 'Jowar', name_kn: 'ಜೋಳ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'maize', name_en: 'Maize', name_kn: 'ಮೆಕ್ಕೆಜೋಳ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'wheat', name_en: 'Wheat', name_kn: 'ಗೋಧಿ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'paddy', name_en: 'Paddy', name_kn: 'ಭತ್ತ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'toor-dal', name_en: 'Toor Dal', name_kn: 'ತೊಗರಿ ಬೇಳೆ', default_unit: '₹/Quintal' },
  { category_slug: 'grains', slug: 'green-gram', name_en: 'Green Gram', name_kn: 'ಹೆಸರುಕಾಳು', default_unit: '₹/Quintal' },
];

export const DISTRICTS = [
  { slug: 'hubballi', name_en: 'Hubballi', name_kn: 'ಹುಬ್ಬಳ್ಳಿ' },
  { slug: 'davanagere', name_en: 'Davanagere', name_kn: 'ದಾವಣಗೆರೆ' },
  { slug: 'bengaluru', name_en: 'Bengaluru', name_kn: 'ಬೆಂಗಳೂರು' },
  { slug: 'mysuru', name_en: 'Mysuru', name_kn: 'ಮೈಸೂರು' },
  { slug: 'kolar', name_en: 'Kolar', name_kn: 'ಕೋಲಾರ' },
];

export const MARKETS = [
  { district_slug: 'hubballi', slug: 'amargol-apmc', name_en: 'Amargol APMC', name_kn: 'ಅಮರಗೋಳ ಎಪಿಎಂಸಿ' },
  { district_slug: 'davanagere', slug: 'davanagere-apmc', name_en: 'Davanagere APMC', name_kn: 'ದಾವಣಗೆರೆ ಎಪಿಎಂಸಿ' },
  { district_slug: 'bengaluru', slug: 'yeshwanthpur-apmc', name_en: 'Yeshwanthpur APMC', name_kn: 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ' },
  { district_slug: 'mysuru', slug: 'bandipalya-apmc', name_en: 'Bandipalya APMC', name_kn: 'ಬಂಡಿಪಾಳ್ಯ ಎಪಿಎಂಸಿ' },
  { district_slug: 'kolar', slug: 'kolar-apmc', name_en: 'Kolar APMC', name_kn: 'ಕೋಲಾರ ಎಪಿಎಂಸಿ' },
];
