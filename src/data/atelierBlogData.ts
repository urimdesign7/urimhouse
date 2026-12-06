import { IMAGES } from './bakeryData';

export type BlogCategory = '베이킹 일지' | '클래스 스케치' | '재료 이야기' | '계절 단상';

export interface AtelierBlogEntry {
  id: string;
  title: string;
  category: BlogCategory;
  summary: string;
  content: string;
  coverImage: string;
  uploadedImage?: string;
  authorName: string;
  publishedDate: string;
  isPublished: boolean;
  sortOrder: number;
}

export function getEffectiveBlogCoverImage(
  entry: Pick<AtelierBlogEntry, 'coverImage' | 'uploadedImage'>
): string {
  const uploaded = (entry.uploadedImage || '').trim();
  return uploaded || entry.coverImage || '';
}

export const BLOG_CATEGORIES: BlogCategory[] = [
  '베이킹 일지',
  '클래스 스케치',
  '재료 이야기',
  '계절 단상',
];

export const BLOG_IMAGE_PRESETS: { label: string; value: string }[] = [
  { label: '공방 반죽/스토리', value: IMAGES.atelierStory },
  { label: '순수화이트 케이크', value: IMAGES.pureWhiteCake },
  { label: '클래식 생크림 케이크', value: IMAGES.classicCreamCake },
  { label: '담백한 쌀 식빵', value: IMAGES.riceLoaf },
  { label: '쌀 모닝빵', value: IMAGES.riceMorningRolls },
  { label: '쌀 에그타르트', value: IMAGES.riceEggTart },
  { label: '쌀 구움과자 플래터', value: IMAGES.dessertPlatter },
  { label: '클래식 쌀 스콘', value: IMAGES.riceScone },
];

export const INITIAL_ATELIER_BLOG_POSTS: AtelierBlogEntry[] = [
  {
    id: 'blog-morning-rice-dough',
    title: '새벽 오븐을 열며: 당일 도정 쌀가루로 반죽하는 아침',
    category: '베이킹 일지',
    summary:
      '물과 온도에 민감한 국내산 100% 쌀가루의 수분감을 맞춰가며 오늘의 첫 식빵 반죽을 올린 아침 기록입니다.',
    content: `# 아침 반죽의 첫 온도

오전 7시, 공방 창문으로 차가운 아침 햇살이 들어올 때 가장 먼저 하는 일은 체 온도와 실내 습도를 확인하는 일입니다.

밀가루 글루텐이 없는 쌀 베이킹은 그날의 습도와 쌀가루의 수분 흡수율에 따라 반죽의 질감이 크게 달라집니다. 오늘처럼 공기가 맑고 건조한 날에는 평소보다 따뜻한 미온수를 3~4% 더 천천히 나누어 부어 주어야 속까지 촉촉한 결이 살아납니다.

## 오늘 테스트한 포인트
- 1차 발효 온도 28℃, 습도 75% 유지
- 굽기 직전 윗면에 쌀유 살짝 브러싱
- 210℃ 예열 후 190℃로 내려 28분간 굽기

오븐에서 갓 나온 식빵이 식힘망 위에서 바스락거리며 식어가는 소리를 들을 때면, 하루를 가장 단정하게 시작했다는 마음이 듭니다.`,
    coverImage: IMAGES.atelierStory,
    authorName: '우림하우스 공방',
    publishedDate: '2026-12-01',
    isPublished: true,
    sortOrder: 1,
  },
  {
    id: 'blog-egg-tart-test',
    title: '바삭한 쌀 타르트지 위에 얹은 따끈한 커스터드 한 입',
    category: '베이킹 일지',
    summary:
      '여러 번의 오븐 온도 테스트 끝에 찾은 쌀 에그타르트의 얇고 파삭한 식감 비결을 정리했습니다.',
    content: `# 쌀 타르트지의 식감을 잡기까지

쌀가루만으로 파삭하게 부서지는 타르트지를 만드는 일은 생각보다 섬세한 손길이 필요합니다. 너무 오래 치대면 딱딱해지고, 버터 온도가 높으면 구웠을 때 틀에서 흘러내리기 쉽습니다.

### 작업 메모
- 차가운 무염버터와 쌀가루를 모래알처럼 고슬고슬하게 비벼주기
- 반죽 휴지 최소 1시간 이상 냉장 보관
- 필링은 바닐라빈을 우린 생크림과 노른자 비율을 조정해 묵직하지 않게 마무리

클래스에 오시는 수강생분들도 한 입 드시고 "이게 정말 밀가루 없이 만든 타르트지가 맞나요?" 하고 놀라실 때마다 가장 보람을 느낍니다.`,
    coverImage: IMAGES.riceEggTart,
    authorName: '우림하우스 공방',
    publishedDate: '2026-11-24',
    isPublished: true,
    sortOrder: 2,
  },
  {
    id: 'blog-oneday-class-sketch',
    title: '두 분과 함께한 토요일 오후, 순수화이트 쌀 케이크 클래스',
    category: '클래스 스케치',
    summary:
      '부모님 기념일을 위해 직접 제누와즈부터 생크림 아이싱까지 차분히 완성하신 소규모 원데이 클래스 풍경입니다.',
    content: `# 서툴지만 정성스러웠던 두 시간 반

이번 주말 오후에는 어머님 생신 케이크를 직접 만들고 싶다고 신청해 주신 두 분의 수강생과 함께했습니다.

처음 스패출러를 잡아보신다며 긴장하셨지만, 100% 쌀 제누와즈 시트가 폭신하게 구워져 나오자 공방 안이 금세 웃음소리로 채워졌습니다.

## 클래스에서 나눈 작은 팁
- 생크림은 75~80% 휘핑 상태에서 멈추어야 아이싱 중 거칠어지지 않습니다.
- 시트 사이에는 얇게 시럽을 발라 하루 뒤에도 촉촉함이 유지되도록 합니다.
- 마무리 데코레이션은 여백을 남겨 두어야 가장 우아하게 완성됩니다.

직접 포장 상자에 리본을 묶어 들고 가시던 뒷모습이 오래 기억에 남는 오후였습니다.`,
    coverImage: IMAGES.pureWhiteCake,
    authorName: '우림하우스 공방',
    publishedDate: '2026-11-18',
    isPublished: true,
    sortOrder: 3,
  },
  {
    id: 'blog-morning-bread-notes',
    title: '담백한 쌀 모닝빵과 식빵이 식탁 위에 오르기까지',
    category: '재료 이야기',
    summary:
      '아이부터 어른까지 속 편하게 즐길 수 있는 데일리 쌀빵을 위해 비건·저당 배합을 다듬고 있습니다.',
    content: `# 매일 먹어도 부담 없는 빵 한 조각

우림하우스에서 가장 자주 묻는 질문 중 하나는 "매일 아침 아이 간식으로 먹일 수 있는 담백한 빵도 배울 수 있나요?"입니다.

설탕과 버터의 자극적인 맛 대신, 국내산 쌀 특유의 은은한 단맛과 구수한 향이 살아나는 배합을 오래 고민해 왔습니다.

### 원재료 체크리스트
- 국내산 멥쌀가루 (제빵용 고운 입자)
- 천연 발효종 및 저당 비정제 원당
- 구운 뒤 냉동 보관 시에도 복원력이 좋은 수분 비율

앞으로도 화려하기만 한 디저트보다, 매일의 식탁에서 속이 편안한 한 조각을 나눌 수 있는 레시피를 계속 다듬어 나가겠습니다.`,
    coverImage: IMAGES.riceMorningRolls,
    authorName: '우림하우스 공방',
    publishedDate: '2026-11-08',
    isPublished: true,
    sortOrder: 4,
  },
];
