export type ProductCategory = '쌀 케이크' | '쌀 빵' | '쌀 디저트';

export interface BakeryProduct {
  id: string;
  name: string;
  englishSubtitle: string;
  category: ProductCategory;
  shortSpec: string;
  description: string;
  craftNote: string;
  leadTime: string;
  deliveryType: string;
  image: string;
  imageAlt: string;
  isVegan?: boolean;
  isGlutenFree?: boolean;
  isFeatured?: boolean;
}

export interface SeasonSpecial {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  badgeText: string;
  image: string;
  imageAlt: string;
  preselectCategory: ProductCategory;
  preselectItem: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string[];
  bullets?: string[];
}

export interface InstagramPost {
  id: string;
  title: string;
  category: string;
  date: string;
  caption: string;
  image: string;
  imageAlt: string;
  url: string;
}

export type ClassTypeOption =
  | '원데이 클래스 (개인/지인)'
  | '쌀 베이킹 과정'
  | '쌀 구움과자 과정'
  | '출장 클래스';

export type ClassInquiryStatus = '문의 완료' | '일정 조율 중' | '수업 확정' | '수강 완료' | '취소';

export interface ClassInquiryRecord {
  inquiryNumber: string;
  applicantName: string;
  phone: string;
  email: string;
  classType: ClassTypeOption;
  preferredDate: string;
  daysUntilClass: number;
  groupSize?: string;
  notes: string;
  adminMemo?: string;
  status: ClassInquiryStatus;
  createdAt: string;
}

export const IMAGES = {
  hero: '/src/assets/images/hero_rice_bakery_atelier_1796332888488.jpg',
  pureWhiteCake: '/src/assets/images/cake_pure_white_rice_1796332887631.jpg',
  lamingtonGift: '/src/assets/images/lamington_black_box_edit_1796334558475.jpg',
  breadCollection: '/src/assets/images/bread_rice_salt_campagne_1796332891551.jpg',
  dessertPlatter: '/src/assets/images/dessert_egg_tart_madeleine_1796332889272.jpg',
  atelierStory: '/src/assets/images/atelier_namyangju_story_1796332890556.jpg',
  eventCake: '/src/assets/images/event_flower_cake_studio_1796336320699.jpg',
  riceLoaf: '/src/assets/images/rice_loaf_bread_studio_1796345544882.jpg',
  almondRiceCookie: '/src/assets/images/almond_rice_cookie_studio_1796340420493.jpg',
  galetteBretonne: '/src/assets/images/rice_galette_bretonne_studio_1796340695297.jpg',
  riceMadeleine: '/src/assets/images/rice_madeleine_studio_1796341664582.jpg',
  riceScone: '/src/assets/images/rice_scone_studio_1796342059686.jpg',
  riceEggTart: '/src/assets/images/rice_egg_tart_studio_1796344089528.jpg',
  riceMorningRolls: '/src/assets/images/rice_morning_rolls_studio_1796345329154.jpg',
  classicCreamCake: '/src/assets/images/classic_cream_cake_studio_1796345677808.jpg',
  riceDacquoise: '/src/assets/images/rice_dacquoise_studio_1796522462506.jpg',
};

const UPDATED_BUILTIN_IMAGES: Record<string, { stale: string; next: string }> = {
  'classic-fresh-cream-cake': { stale: IMAGES.hero, next: IMAGES.classicCreamCake },
  'rice-loaf-bread': { stale: IMAGES.breadCollection, next: IMAGES.riceLoaf },
  'classic-rice-scone': { stale: IMAGES.dessertPlatter, next: IMAGES.riceScone },
  'rice-egg-tart': { stale: IMAGES.dessertPlatter, next: IMAGES.riceEggTart },
  'rice-madeleine': { stale: IMAGES.dessertPlatter, next: IMAGES.riceMadeleine },
  'rice-galette-bretonne': { stale: IMAGES.dessertPlatter, next: IMAGES.galetteBretonne },
  'almond-rice-cookie': { stale: IMAGES.dessertPlatter, next: IMAGES.almondRiceCookie },
  'rice-morning-rolls': { stale: IMAGES.atelierStory, next: IMAGES.riceMorningRolls },
};

export function resolveProductImage(id: string, currentImage: string): string {
  const mapping = UPDATED_BUILTIN_IMAGES[id];
  if (mapping && currentImage === mapping.stale) {
    return mapping.next;
  }
  return currentImage;
}

export const STUDIO_INFO = {
  brandName: '우림하우스',
  atelierSubname: '쌀 브레드 & 쌀 구움과자',
  englishName: 'Urim House',
  logoImage: '/assets/aistudio/channels4_profile_e156bd9a.jpg',
  instagramHandle: '@urimday',
  instagramUrl: 'https://www.instagram.com/urimday/',
  youtubeHandle: '@urimhouse',
  youtubeUrl: 'https://www.youtube.com/@urimhouse',
  partnerLocation: '카페마노아',
  email: 'urimhouse@gmail.com',
  notionOriginLabel: '국내산 100% 쌀 · 비건 통밀 발효',
};

export const CRAFT_METRICS = [
  {
    value: '100%',
    unit: '국내산 쌀',
    label: '현지 재배 쌀만을 사용한 글루텐 프리 지향',
  },
  {
    value: '소규모 실습',
    unit: '원데이 · 정규',
    label: '재료 계량부터 오븐 굽기까지 직접 배우는 맞춤 클래스',
  },
  {
    value: '비건 통밀',
    unit: '천연 발효',
    label: '동물성 재료 없이 발효한 담백한 통밀 깜빠뉴 레시피',
  },
  {
    value: '카페마노아',
    unit: '공방 연계',
    label: '클래스 일정 상담 및 카페마노아 디저트 연계 안내',
  },
];

export const BAKERY_PRODUCTS: BakeryProduct[] = [
  {
    id: 'pure-white-rice-cake',
    name: '순수화이트 쌀 케이크',
    englishSubtitle: 'Pure White Rice Cream Cake',
    category: '쌀 케이크',
    shortSpec: '1호(15cm) · 2호(20cm) · 순수쌀 원형(18cm) / 사각(18×15cm)',
    description:
      '가볍고 부드러운 생크림과 마스카포네 크림치즈 프로스팅의 조화가 일품입니다. 달지 않고 깔끔해 담백한 케이크를 선호하시는 분께 권해드립니다.',
    craftNote: '국내산 쌀가루 시트 · 100% 동물성 생크림 & 마스카포네',
    leadTime: '클래스 3~7일 전 문의',
    deliveryType: '원데이 · 정규 클래스 진행',
    image: IMAGES.pureWhiteCake,
    imageAlt: '세라믹 스탠드 위에 놓인 순수화이트 쌀 케이크',
    isGlutenFree: true,
    isFeatured: true,
  },
  {
    id: 'event-custom-cake',
    name: '행사 · 테마 맞춤 케이크',
    englishSubtitle: 'Bespoke Celebration Rice Cake',
    category: '쌀 케이크',
    shortSpec: '원하는 문구 · 컬러 · 테마 맞춤 견적',
    description:
      '기념일, 생일, 감사 행사 등 특별한 날을 위한 메시지 & 테마 맞춤 쌀 케이크입니다. 원하시는 색상과 디자인 컨셉을 상담 후 제작합니다.',
    craftNote: '1:1 맞춤 디자인 상담 · 최소 2주 전 권장',
    leadTime: '맞춤 디자인 1~2주 전 문의 권장',
    deliveryType: '프라이빗 클래스 · 맞춤 상담',
    image: IMAGES.eventCake,
    imageAlt: '세라믹 스탠드 위 피치 핑크 플라워 앙금 장식이 돋보이는 행사 · 테마 맞춤 쌀 케이크',
    isGlutenFree: true,
  },
  {
    id: 'lamington-rice-cake',
    name: '레밍턴 케이크',
    englishSubtitle: 'Rice Lamington Gift Set',
    category: '쌀 케이크',
    shortSpec: '9개 · 15개 개별 포장 기프트 구성',
    description:
      '생크림을 좋아하지 않는 분들을 위해 준비한 시그니처 쌀 케이크입니다. 다크 초콜릿과 코코넛의 조화로운 풍미를 9개 · 15개 낱개 포장으로 담아 선물하기 좋습니다.',
    craftNote: '유통기한 3일 이상 · 선물용 인기 품목',
    leadTime: '클래스 3~4일 전 문의',
    deliveryType: '원데이 클래스 · 선물 구성',
    image: IMAGES.lamingtonGift,
    imageAlt: '선물 박스에 정갈하게 담긴 레밍턴 쌀 케이크 세트',
    isGlutenFree: true,
    isFeatured: true,
  },
  {
    id: 'classic-fresh-cream-cake',
    name: '클래식 생크림 케이크',
    englishSubtitle: 'Seasonal Fruit Rice Cream Cake',
    category: '쌀 케이크',
    shortSpec: '1호(15cm) · 2호(20cm) 맞춤 실습',
    description:
      '촉촉한 바닐라 쌀 시트 사이에 신선한 제철 과일을 풍성히 채우고 동물성 생크림만을 사용하여 느끼함 없이 담백한 클래식 케이크입니다.',
    craftNote: '제철 과일 레이어 · 무방부제 당일 크림 작업',
    leadTime: '최소 3~7일 전 문의',
    deliveryType: '원데이 · 정규 클래스 진행',
    image: IMAGES.classicCreamCake,
    imageAlt: '우드 테이블 위 딸기와 화이트 초콜릿·데이지 장식이 올라간 클래식 생크림 쌀 케이크',
    isGlutenFree: true,
  },
  {
    id: 'rice-shiopan',
    name: '쌀 소금빵',
    englishSubtitle: 'Crispy Rice Shiopan',
    category: '쌀 빵',
    shortSpec: '성형 · 버터 롤링 · 오븐 굽기',
    description:
      '겉은 쌀가루 덕분에 바삭하면서도 고소한 풍미가 살아 있고, 속은 버터의 촉촉함과 쌀 특유의 은은한 단맛이 감돌아 입안을 풍성하게 채웁니다.',
    craftNote: '국내산 쌀가루 반죽 · 고소한 버터 & 천일염 밸런스',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 창업반 커리큘럼',
    image: IMAGES.breadCollection,
    imageAlt: '노릇하게 구워낸 바삭한 쌀 소금빵',
    isGlutenFree: true,
    isFeatured: true,
  },
  {
    id: 'rice-loaf-bread',
    name: '담백한 쌀 식빵',
    englishSubtitle: 'Daily Soft Rice Loaf',
    category: '쌀 빵',
    shortSpec: '1봉 통식빵 · 반죽 발효 실습',
    description:
      '쌀 식빵은 담백한 맛 덕분에 어떤 재료와도 잘 어울립니다. 버터를 발라 구우면 고소함이 배가되고, 잼이나 꿀을 곁들이면 은은한 단맛이 조화를 이룹니다.',
    craftNote: '밀가루 무첨가 · 편안한 소화감',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 정규 클래스 진행',
    image: IMAGES.riceLoaf,
    imageAlt: '우드 도마 위 리넨에 정갈하게 썰어 담은 먹물 마블 치즈·크랜베리 쌀 식빵',
    isGlutenFree: true,
  },
  {
    id: 'rice-morning-rolls',
    name: '쌀 모닝빵',
    englishSubtitle: 'Light Rice Morning Rolls',
    category: '쌀 빵',
    shortSpec: '50g / 8개입 1 Set',
    description:
      '밀가루 빵 특유의 더부룩함이나 무거움 없이 가볍고 소화가 잘 됩니다. 부담스럽지 않은 부드러운 식감 덕분에 아이들 간식이나 아침 식사로 안성맞춤입니다.',
    craftNote: '50g 소분 8개 구성 · 전 연령대 추천',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 정규 클래스 진행',
    image: IMAGES.riceMorningRolls,
    imageAlt: '오븐에서 갓 구워 식힘망과 트레이에 담은 노릇한 쌀 모닝빵과 먹물 쌀 모닝빵',
    isGlutenFree: true,
  },
  {
    id: 'classic-rice-scone',
    name: '클래식 쌀 스콘',
    englishSubtitle: 'Classic Rice Scone',
    category: '쌀 디저트',
    shortSpec: '40g / 8개입 1 Set',
    description:
      '가장 기본에 충실한 베이직 스콘으로, 겉은 바삭하고 속은 촉촉한 식감을 살렸습니다. 티타임이나 커피 페어링에 더할 나위 없는 담백함을 전합니다.',
    craftNote: '겉바속촉 반죽 포인트 · 입문 추천 품목',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 구움과자 클래스',
    image: IMAGES.riceScone,
    imageAlt: '우드 테이블 위 리넨에 놓인 크래프트 박스와 노릇한 쌀 스콘 세트',
    isGlutenFree: true,
  },
  {
    id: 'rice-egg-tart',
    name: '쌀 에그타르트',
    englishSubtitle: 'Crispy Rice Egg Tart',
    category: '쌀 디저트',
    shortSpec: '12개입 1 Set',
    description:
      '전통 에그타르트에 담백함과 쌀 특유의 고소함이 더해진 특별한 맛입니다. 바삭하면서도 부드러운 타르트 크러스트가 한층 더 깔끔하고 가벼운 여운을 남깁니다.',
    craftNote: '타르트지 성형 · 필링 비율 비법 전수',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 구움과자 클래스',
    image: IMAGES.riceEggTart,
    imageAlt: '화이트 박스에 정갈하게 담긴 노릇한 쌀 에그타르트 12개입 세트',
    isGlutenFree: true,
    isFeatured: true,
  },
  {
    id: 'rice-madeleine',
    name: '쌀 마들렌',
    englishSubtitle: 'Golden Rice Madeleine',
    category: '쌀 디저트',
    shortSpec: '12개입 1 Set',
    description:
      '첫 입에서는 고소한 버터향과 은은한 단맛이 퍼지고, 뒤이어 쌀 특유의 담백하고 깔끔한 풍미가 입안에 기분 좋게 남는 데일리 구움과자입니다.',
    craftNote: '배꼽 살리는 온도 관리 · 답례품 인기 품목',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 구움과자 클래스',
    image: IMAGES.riceMadeleine,
    imageAlt: '식힘망의 글레이즈드 쌀 마들렌과 초콜릿 쉘 마들렌 트레이',
    isGlutenFree: true,
  },
  {
    id: 'rice-galette-bretonne',
    name: '라이스 갈레트 브루통',
    englishSubtitle: 'Rice Galette Bretonne',
    category: '쌀 디저트',
    shortSpec: '10개입 1 Set',
    description:
      '바삭한 겉면과 부드럽게 부서지는 식감 사이로 골드럼의 깊은 풍미가 은은하게 느껴지는 프렌치 스타일 쌀 디저트입니다.',
    craftNote: '골드럼 풍미 · 바삭한 사블레 식감 노하우',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 구움과자 클래스',
    image: IMAGES.galetteBretonne,
    imageAlt: '골드 링에 구워 리넨 트레이 위에 정갈하게 담긴 라이스 갈레트 브루통',
    isGlutenFree: true,
  },
  {
    id: 'almond-rice-cookie',
    name: '아몬드 쌀 쿠키',
    englishSubtitle: 'Roasted Almond Rice Cookie',
    category: '쌀 디저트',
    shortSpec: '10개입 1 Set',
    description:
      '고소하게 구워진 아몬드 슬라이스와 가벼운 쌀가루 반죽이 만나 경쾌하고 바삭한 식감을 선사하는 선물용 쌀 쿠키입니다.',
    craftNote: '선물 박스 구성 · 초보자 맞춤 실습',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 키즈/패밀리 클래스',
    image: IMAGES.almondRiceCookie,
    imageAlt: '우드 보드 위 식힘망에 정갈하게 놓인 아몬드 쌀 쿠키',
    isGlutenFree: true,
  },
  {
    id: 'rice-dacquoise',
    name: '쌀 다쿠아즈',
    englishSubtitle: 'Chewy Rice Dacquoise',
    category: '쌀 디저트',
    shortSpec: '10개입 1 Set',
    description:
      '밀가루 없이 100% 국내산 쌀가루와 아몬드 분말로 구워 겉은 바삭하고 속은 폭신 쫀득한 다쿠아즈 시트에 말차·인절미 흑임자·다크초코 등 깊은 풍미의 버터크림을 듬뿍 채운 수제 쌀 디저트입니다.',
    craftNote: '폭신한 쌀 머랭 시트 · 다채로운 필링 크림 샌드 비법',
    leadTime: '상시 클래스 문의 가능',
    deliveryType: '원데이 · 구움과자 클래스',
    image: IMAGES.riceDacquoise,
    imageAlt: '우드 트레이 위에 말차, 흑임자 인절미, 초코 크림이 듬뿍 파이핑된 수제 쌀 다쿠아즈 세트',
    isGlutenFree: true,
    isFeatured: true,
  },
];

export const SEASON_SPECIALS: SeasonSpecial[] = [
  {
    id: 'gift-dessert-box',
    kicker: '기프트 원데이 클래스',
    title: '레밍턴 & 쌀 디저트 선물 박스 클래스',
    subtitle: '직접 구워 정갈하게 포장해 선물하는 글루텐 프리 기프트',
    description:
      '생크림 부담 없이 선물하기 좋은 9개, 15개 개별 포장 레밍턴 케이크와 에그타르트·마들렌·갈레트 브루통·아몬드 쌀 쿠키를 직접 만들고 선물 박스로 완성하는 클래스입니다.',
    highlights: [
      '레밍턴 케이크 9개 · 15개 개별 포장 실습 및 레시피 제공',
      '에그타르트 · 마들렌 · 갈레트 · 아몬드 쿠키 중 선택 조합',
      '선물용 고급 박스 패키지 및 보관법 안내 포함',
    ],
    badgeText: '원데이 클래스',
    image: IMAGES.lamingtonGift,
    imageAlt: '레밍턴 케이크와 구움과자 선물 세트',
    preselectCategory: '쌀 케이크',
    preselectItem: '레밍턴 케이크',
  },
  {
    id: 'campagne-subscription',
    kicker: '비건 발효 심화 과정',
    title: '비건 통밀 깜빠뉴 & 식사빵 클래스',
    subtitle: '동물성 재료 없이 구수한 풍미를 끌어올리는 천연 발효 베이킹',
    description:
      '버터·우유·달걀을 넣지 않고 통밀 본연의 구수함을 살린 비건 통밀 깜빠뉴와 쌀 식빵·소금빵의 반죽·발효·성형 원리를 차근차근 배우는 과정입니다.',
    highlights: [
      '비건 친화 100% 식물성 통밀 발효 반죽 노하우',
      '가정용 오븐 · 업소용 오븐 환경별 굽기 팁 제공',
      '1:1 또는 소수 정예 일정 조율 가능',
    ],
    badgeText: '정규 · 원데이',
    image: IMAGES.breadCollection,
    imageAlt: '정성껏 발효해 구워낸 비건 통밀 깜빠뉴',
    preselectCategory: '쌀 빵',
    preselectItem: '비건 통밀 깜빠뉴',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'cake-size',
    question: '클래스에서 만드는 케이크 크기는 어떻게 되나요?',
    answer: ['우림하우스 공방의 케이크 클래스는 용도와 목적에 맞춰 다양한 크기로 진행됩니다.'],
    bullets: [
      '1호 케이크 : 지름 15cm',
      '2호 케이크 : 지름 20cm',
      '순수 쌀 케이크 : 원형 지름 18cm / 사각 18×15cm',
    ],
  },
  {
    id: 'custom-design',
    question: '원하는 테마나 레시피로 맞춤 클래스가 가능한가요?',
    answer: [
      '네, 가능합니다. 특정 테마, 색상 구성, 또는 기념일 케이크나 창업용 구움과자 등 원하시는 목적이 있으시다면 그에 맞춰 커리큘럼을 조율해 드립니다.',
      '아래 클래스 문의 양식을 통해 원하시는 품목과 내용을 남겨주시면 확인 후 개별 상담을 위해 연락드리겠습니다.',
    ],
  },
  {
    id: 'cake-pricing',
    question: '클래스 수강료는 어떻게 결정되나요?',
    answer: [
      '수강료는 선택하신 품목과 수업 형태에 따라 결정되며, 구체적인 커리큘럼을 논의한 후 상세히 안내해 드립니다.',
    ],
    bullets: [
      '품목 및 크기 : 케이크 호수 또는 디저트 구성 수량에 따라 결정됩니다.',
      '수업 형태 : 원데이 체험, 정규 과정, 창업·심화 1:1 코칭 여부에 따라 달라집니다.',
      '실습 난이도 : 맞춤 데코레이션, 천연 발효 등 소요 시간에 따라 변동됩니다.',
      '인원 구성 : 1인 프라이빗 수업 및 2~4인 소그룹 여부에 따라 조정됩니다.',
    ],
  },
  {
    id: 'beginner-friendly',
    question: '베이킹이 처음인 초보자도 참여할 수 있나요?',
    answer: [
      '네, 물론입니다. 소규모로 진행되기 때문에 계량부터 반죽 질감 확인, 오븐 온도 조절까지 옆에서 세심하게 안내해 드립니다.',
      '글루텐 프리 쌀 베이킹과 비건 통밀빵의 핵심 원리를 쉽게 이해하실 수 있도록 정리된 레시피 노트를 함께 드립니다.',
    ],
  },
  {
    id: 'lead-time',
    question: '클래스 문의는 얼마나 미리 해야 하나요?',
    answer: [
      '신선한 재료 준비와 일정 조율을 위해 일반 원데이 클래스는 최소 1주 전 문의를 권장드립니다.',
      '맞춤 커리큘럼이나 그룹·정규 과정의 경우 2~3주의 여유를 두고 문의해 주세요. 최소 문의 가능 기간은 희망일 기준 2일 전입니다.',
    ],
  },
  {
    id: 'class-prep',
    question: '수업 시 개인 준비물이 필요한가요?',
    answer: [
      '모든 베이킹 재료와 앞치마, 기본 도구, 완성품을 담아 가실 포장 박스는 공방에서 모두 준비해 드립니다. 가벼운 마음으로 방문해 주세요.',
    ],
  },
  {
    id: 'direct-pickup',
    question: '수업 후 완성된 케이크나 빵은 모두 가져갈 수 있나요?',
    answer: [
      '네, 직접 만드신 쌀 케이크와 구움과자, 빵은 정갈하게 포장해 모두 가져가실 수 있습니다. 공방 위치 및 카페마노아 연계 안내는 일정 확정 시 자세히 안내해 드립니다.',
    ],
  },
];

export const INSTAGRAM_POSTS: InstagramPost[] = [
  {
    id: 'ig-1',
    title: '새벽 오븐에서 막 꺼낸 쌀 소금빵과 식빵',
    category: '오늘의 오븐',
    date: '공방 일기',
    caption:
      '100% 국내산 쌀가루로 빚어 겉은 바삭하고 속은 촉촉한 소금빵. 클래스에서도 가장 인기가 많은 시그니처 품목이에요.',
    image: IMAGES.breadCollection,
    imageAlt: '갓 구운 쌀 소금빵과 쌀 식빵',
    url: 'https://www.instagram.com/urimday/',
  },
  {
    id: 'ig-2',
    title: '달지 않아 더 깊은 순수화이트 쌀 케이크',
    category: '케이크 클래스',
    date: '공방 기록',
    caption:
      '부드러운 마스카포네 크림치즈와 동물성 생크림이 어우러진 18cm 순수 쌀 케이크. 어르신과 아이들 모두 편안하게 즐기는 우림하우스의 시그니처입니다.',
    image: IMAGES.pureWhiteCake,
    imageAlt: '순수화이트 쌀 케이크 스튜디오 컷',
    url: 'https://www.instagram.com/urimday/',
  },
  {
    id: 'ig-3',
    title: '9개 · 15개 개별 포장 레밍턴 & 명절 디저트 박스',
    category: '선물 세트',
    date: '기프트 라인',
    caption:
      '생크림이 부담스러운 분들께 사랑받는 레밍턴 케이크. 하나씩 꺼내 먹기 좋게 낱개 포장해 소중한 마음을 전하는 선물 박스로 완성했습니다.',
    image: IMAGES.lamingtonGift,
    imageAlt: '블랙 선물 박스에 개별 포장된 우림하우스 레밍턴 쌀 케이크',
    url: 'https://www.instagram.com/p/Ccv-T2yBX8i/?img_index=1',
  },
  {
    id: 'ig-4',
    title: '고소한 티타임, 쌀 에그타르트와 갈레트 브루통',
    category: '구움과자',
    date: '디저트 라인업',
    caption:
      '바삭한 크러스트의 쌀 에그타르트, 골드럼 향의 갈레트 브루통, 아몬드 쌀 쿠키까지. 한국과 유럽의 제법을 담아낸 정갈한 한 접시.',
    image: IMAGES.dessertPlatter,
    imageAlt: '쌀 에그타르트와 마들렌, 쿠키 플래터',
    url: 'https://www.instagram.com/urimday/',
  },
];
