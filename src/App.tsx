import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  BAKERY_PRODUCTS,
  CRAFT_METRICS,
  IMAGES,
  resolveProductImage,
  SEASON_SPECIALS,
  STUDIO_INFO,
  type BakeryProduct,
  type ProductCategory,
} from './data/bakeryData';
import { clampString, db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './contexts/AuthContext';
import { Navbar } from './components/Navbar';
import { SafeImage } from './components/SafeImage';
import { ProductDetailModal } from './components/ProductDetailModal';
import { OrderReservationSection } from './components/OrderReservationSection';
import { FaqSection } from './components/FaqSection';
import { InstagramGallery } from './components/InstagramGallery';
import { LoginModal } from './components/LoginModal';
import { AdminPage } from './components/AdminPage';
import { recordSiteVisitOnce } from './utils/visitTracker';

type FilterTab = '전체' | ProductCategory;

const FILTER_TABS: FilterTab[] = ['전체', '쌀 케이크', '쌀 빵', '쌀 디저트'];

export default function App() {
  const { user, isAdmin, authReady } = useAuth();
  const [view, setView] = useState<'storefront' | 'admin'>('storefront');
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [activeCategory, setActiveCategory] = useState<FilterTab>('전체');
  const [selectedProduct, setSelectedProduct] = useState<BakeryProduct | null>(null);
  const [preselectedItem, setPreselectedItem] = useState<{
    category: string;
    name: string;
  } | null>(null);
  const [firestoreProducts, setFirestoreProducts] = useState<BakeryProduct[] | null>(null);
  const [firestoreProductIds, setFirestoreProductIds] = useState<string[] | null>(null);

  useEffect(() => {
    void recordSiteVisitOnce();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('sortOrder', 'asc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setFirestoreProducts(null);
          setFirestoreProductIds(null);
          return;
        }
        const ids: string[] = [];
        const visibleProducts: BakeryProduct[] = [];
        snapshot.docs.forEach((d) => {
          ids.push(d.id);
          const data = d.data() as BakeryProduct & { isVisible?: boolean };
          if (data.isVisible !== false) {
            visibleProducts.push({
              id: d.id,
              name: data.name,
              englishSubtitle: data.englishSubtitle,
              category: data.category,
              shortSpec: data.shortSpec,
              description: data.description,
              craftNote: data.craftNote,
              leadTime: data.leadTime,
              deliveryType: data.deliveryType,
              image: resolveProductImage(d.id, data.image),
              imageAlt: data.imageAlt,
              isGlutenFree: data.isGlutenFree,
              isVegan: data.isVegan,
            });
          }
        });
        setFirestoreProductIds(ids);
        setFirestoreProducts(visibleProducts);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    );

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !isAdmin || !user || !firestoreProductIds) return;
    if (firestoreProductIds.includes('rice-dacquoise')) return;
    let alreadySynced = false;
    try {
      alreadySynced = localStorage.getItem('urim_sync_rice_dacquoise_v1') === '1';
    } catch {
      alreadySynced = false;
    }
    if (alreadySynced) return;

    const item = BAKERY_PRODUCTS.find((p) => p.id === 'rice-dacquoise');
    if (!item) return;

    try {
      localStorage.setItem('urim_sync_rice_dacquoise_v1', '1');
    } catch {
      // Ignore storage restrictions
    }

    const sortOrder = Math.min(1000, Math.max(1, BAKERY_PRODUCTS.length));
    void setDoc(doc(db, 'products', item.id), {
      name: clampString(item.name, 80),
      englishSubtitle: clampString(item.englishSubtitle, 100),
      category: item.category,
      shortSpec: clampString(item.shortSpec, 120),
      description: clampString(item.description, 500),
      craftNote: clampString(item.craftNote, 200),
      leadTime: clampString(item.leadTime, 80),
      deliveryType: clampString(item.deliveryType, 80),
      image: clampString(item.image, 300),
      imageAlt: clampString(item.imageAlt, 200),
      isGlutenFree: Boolean(item.isGlutenFree),
      isVegan: Boolean(item.isVegan),
      isVisible: true,
      sortOrder,
      updatedAt: serverTimestamp(),
    }).catch((error) => {
      handleFirestoreError(error, OperationType.WRITE, `products/${item.id}`);
    });
  }, [authReady, isAdmin, user, firestoreProductIds]);

  if (view === 'admin') {
    return (
      <AdminPage
        onBackToStorefront={() => {
          setView('storefront');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  const activeProducts = firestoreProducts ?? BAKERY_PRODUCTS;

  const filteredProducts =
    activeCategory === '전체'
      ? activeProducts
      : activeProducts.filter((item) => item.category === activeCategory);

  const scrollToSection = (id: string) => {
    const el = document.querySelector(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectForOrder = (category: string, name: string) => {
    setSelectedProduct(null);
    setPreselectedItem({ category, name });
    scrollToSection('#order');
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917]">
      <Navbar
        onReserveClick={() => scrollToSection('#order')}
        onAdminClick={() => {
          setView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {/* Hero Split */}
        <section className="pt-10 pb-14 sm:pt-14 sm:pb-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center py-2 lg:py-6">
                <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-4">
                  {STUDIO_INFO.atelierSubname}
                </p>
                <h1 className="font-serif text-[clamp(2.1rem,3.6vw,3.35rem)] font-semibold leading-[1.2] tracking-tight text-[#1C1917] [text-wrap:balance]">
                  순수 국내산 쌀과 비건 통밀로 빚은 편안한 식탁
                </h1>
                <p className="mt-5 text-base leading-[1.75] text-[#57534E] max-w-xl">
                  직접 만든 빵이 친구와 가족에게 주는 기쁨에서 시작했습니다. 현지에서 자란 우리 쌀만을 사용해 소화가 편안한 글루텐 프리 디저트를 굽고, 비건을 위한 구수한 통밀빵을 당일 오븐에서 꺼내 전합니다.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => scrollToSection('#order')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>클래스 문의하기</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('#catalog')}
                    className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    베이킹 카탈로그 보기
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[300px] sm:min-h-[380px] lg:min-h-[460px] rounded-2xl overflow-hidden bg-[#F3F1EC] border border-[#E7E5E0]">
                  <SafeImage
                    src={IMAGES.hero}
                    alt="우림하우스 공방의 순수화이트 쌀 케이크, 쌀 소금빵, 비건 통밀 깜빠뉴"
                    fallbackLabel="우림하우스 공방"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 4-Column Full-Width Craft Highlights Strip */}
            <div className="mt-12 sm:mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E7E5E0] divide-y sm:divide-y-0 sm:divide-x divide-[#E7E5E0]">
              {CRAFT_METRICS.map((item) => (
                <div key={item.value} className="py-6 sm:px-6 first:sm:pl-0 last:sm:pr-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-xl font-semibold text-[#1C1917] tabular-nums">
                      {item.value}
                    </span>
                    <span className="text-xs font-medium text-[#3A5A40]">{item.unit}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Studio Story & Philosophy */}
        <section id="story" className="py-20 sm:py-24 bg-[#F3F1EC] border-t border-[#E7E5E0]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#FAF9F6] border border-[#E7E5E0]">
                <SafeImage
                  src={IMAGES.atelierStory}
                  alt="국내산 쌀가루로 정성껏 반죽하는 우림하우스 공방의 모습"
                  fallbackLabel="공방 스토리"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-3">
                  우림하우스 공방 스토리
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight text-balance">
                  한국과 유럽의 전통 제법을 담아낸 정직한 베이커리
                </h2>
              </div>

              <div className="space-y-4 text-[15px] leading-[1.8] text-[#44403C]">
                <p>
                  우림하우스는 <strong>순수 우리나라에서 재배되는 쌀</strong>만을 고집하며 글루텐 프리를 지향합니다. 밀가루 특유의 무거움 없이 소화가 잘 되고 식감이 부드러워 아이부터 어르신까지 모든 연령대가 편안하게 즐기실 수 있습니다.
                </p>
                <p>
                  비건을 추구하는 분들을 위해서는 동물성 재료 없이 발효한 구수한 <strong>비건 통밀빵</strong>을 함께 굽습니다. 한국과 유럽의 전통 빵 제조법에 뿌리를 두고 두 방식의 장점을 조화롭게 엮어, 친숙하면서도 새로운 맛의 결을 선보입니다.
                </p>
              </div>

              <div className="pt-4 border-t border-[#E7E5E0] grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div>
                  <p className="font-serif font-semibold text-[#1C1917]">소규모 맞춤 클래스</p>
                  <p className="mt-1 text-[#57534E] leading-relaxed">
                    재료 계량부터 반죽, 성형, 오븐 굽기까지 1:1 또는 소그룹으로 차근차근 배워갈 수 있습니다.
                  </p>
                </div>
                <div>
                  <p className="font-serif font-semibold text-[#1C1917]">
                    {STUDIO_INFO.partnerLocation}
                  </p>
                  <p className="mt-1 text-[#57534E] leading-relaxed">
                    클래스 문의 외에도 카페마노아와 연계해 우림하우스의 디저트와 빵을 만나보실 수 있습니다.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Baking Catalog */}
        <section id="catalog" className="py-20 sm:py-24 border-t border-[#E7E5E0]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-2">
                  베이킹 카탈로그
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight text-balance">
                  당일의 온기를 담은 쌀 케이크와 구움과자
                </h2>
              </div>

              {/* Segmented Category Filter Controls */}
              <div
                role="tablist"
                aria-label="카탈로그 분류"
                className="inline-flex items-center gap-1 p-1 bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg self-start md:self-auto overflow-x-auto max-w-full"
              >
                {FILTER_TABS.map((tab) => {
                  const isActive = activeCategory === tab;
                  const count =
                    tab === '전체'
                      ? activeProducts.length
                      : activeProducts.filter((p) => p.category === tab).length;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(tab)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {tab} <span className="tabular-nums opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Column Uniform Catalog Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#E7E5E0] rounded-xl p-12 text-center text-sm text-[#78716C]">
                해당 분류에 공개된 메뉴가 없습니다.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredProducts.map((product) => (
                  <article
                    key={product.id}
                    onClick={() => setSelectedProduct(product)}
                    className="group flex flex-col bg-white border border-[#E7E5E0] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <div className="aspect-[4/3] bg-[#F3F1EC] overflow-hidden">
                      <SafeImage
                        src={product.image}
                        alt={product.imageAlt}
                        fallbackLabel={product.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-2">
                          <span className="font-medium text-[#3A5A40]">{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{product.isVegan ? '비건 발효' : '글루텐 프리 지향'}</span>
                        </div>
                        <h3 className="font-serif text-lg font-semibold text-[#1C1917] tracking-tight">
                          {product.name}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E] line-clamp-2">
                          {product.description}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-[#E7E5E0] flex items-center justify-between gap-3 text-xs">
                        <span className="text-[#78716C] truncate tabular-nums">
                          {product.shortSpec}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#3A5A40] whitespace-nowrap shrink-0 group-hover:underline underline-offset-4">
                          상세 보기
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Season Specials & Subscription */}
        <section id="specials" className="py-20 sm:py-24 bg-[#F3F1EC] border-t border-[#E7E5E0]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-2">
                스페셜 클래스
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight text-balance">
                선물용 디저트 박스와 비건 통밀빵 클래스
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {SEASON_SPECIALS.map((special) => (
                <div
                  key={special.id}
                  className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-[#EFECE6] overflow-hidden">
                    <SafeImage
                      src={special.image}
                      alt={special.imageAlt}
                      fallbackLabel={special.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#78716C] mb-2">
                        <span className="font-medium text-[#3A5A40]">{special.kicker}</span>
                        <span aria-hidden="true">·</span>
                        <span>{special.badgeText}</span>
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-[#1C1917]">
                        {special.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#78716C]">{special.subtitle}</p>
                      <p className="mt-4 text-[15px] leading-relaxed text-[#44403C]">
                        {special.description}
                      </p>

                      <ul className="mt-5 space-y-2 text-sm text-[#57534E]">
                        {special.highlights.map((hl) => (
                          <li key={hl} className="flex items-start gap-2.5">
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-[#3A5A40] mt-2 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 border-t border-[#E7E5E0]">
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectForOrder(special.preselectCategory, special.preselectItem)
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
                      >
                        <span>이 과정으로 클래스 문의하기</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Class Inquiry Section */}
        <OrderReservationSection
          preselectedItem={preselectedItem}
          onClearPreselect={() => setPreselectedItem(null)}
          onOpenAdminPage={() => {
            setView('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        {/* FAQ Accordion */}
        <FaqSection />

        {/* Instagram @urimday Showcase */}
        <InstagramGallery />
      </main>

      {/* Clean Minimalist Footer */}
      <footer className="bg-[#1C1917] text-[#E7E5E0] py-14 border-t border-[#292524]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#292524]">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <SafeImage
                  src={STUDIO_INFO.logoImage}
                  alt="우림하우스 로고"
                  className="w-10 h-10 rounded-full object-contain bg-white p-1 shrink-0"
                />
                <p className="font-serif text-xl font-semibold text-white">
                  {STUDIO_INFO.brandName}
                </p>
              </div>
              <p className="mt-2 text-sm text-[#A8A29E] leading-relaxed max-w-sm">
                {STUDIO_INFO.atelierSubname} — 순수 국내산 쌀 글루텐 프리 디저트와 비건 통밀빵을 당일 구워 전합니다.
              </p>
            </div>

            <div className="md:col-span-4 space-y-2 text-sm text-[#A8A29E]">
              <p className="font-medium text-white">클래스 및 공방 안내</p>
              <p>온라인 클래스 문의 · {STUDIO_INFO.partnerLocation} 연계</p>
              <p>문의 메일: {STUDIO_INFO.email}</p>
            </div>

            <div className="md:col-span-3 space-y-3 text-sm">
              <p className="font-medium text-white">공식 채널</p>
              <div className="flex items-center gap-3.5">
                <a
                  href={STUDIO_INFO.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`YouTube ${STUDIO_INFO.youtubeHandle}`}
                  title={`YouTube ${STUDIO_INFO.youtubeHandle}`}
                  className="inline-flex items-center justify-center rounded-lg transition-transform duration-200 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <svg
                    viewBox="0 0 28 20"
                    className="w-9 h-9"
                    aria-hidden="true"
                  >
                    <path
                      fill="#FF0000"
                      d="M27.4 3.1a3.5 3.5 0 0 0-2.5-2.5C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5c.6-2.2.6-6.9.6-6.9s0-4.7-.6-6.9z"
                    />
                    <path fill="#FFFFFF" d="M11.2 14.3 18.5 10l-7.3-4.3v8.6z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#78716C]">
            <p>© {new Date().getFullYear()} {STUDIO_INFO.brandName}. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-5">
              <a href="#story" className="hover:text-[#D6D3D1] transition-colors">
                공방 소개
              </a>
              <a href="#catalog" className="hover:text-[#D6D3D1] transition-colors">
                베이킹 메뉴
              </a>
              <a href="#order" className="hover:text-[#D6D3D1] transition-colors">
                클래스 문의
              </a>
              <a href="#faq" className="hover:text-[#D6D3D1] transition-colors">
                자주 묻는 질문
              </a>
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="hover:text-[#D6D3D1] transition-colors cursor-pointer"
              >
                {user ? '내 계정' : '로그인'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#D6D3D1] transition-colors cursor-pointer"
              >
                관리페이지
              </button>
            </div>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onSelectForOrder={(product) => handleSelectForOrder(product.category, product.name)}
      />

      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onOpenAdminPage={() => {
          setView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
