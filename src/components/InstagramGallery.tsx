import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  ChevronRight,
  Feather,
  Instagram,
  X,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { INSTAGRAM_POSTS, STUDIO_INFO, type InstagramPost } from '../data/bakeryData';
import {
  BLOG_CATEGORIES,
  getEffectiveBlogCoverImage,
  INITIAL_ATELIER_BLOG_POSTS,
  type AtelierBlogEntry,
  type BlogCategory,
} from '../data/atelierBlogData';
import { db } from '../firebase';
import { SafeImage } from './SafeImage';
import { BlogContentRenderer } from './BlogContentRenderer';

export function InstagramGallery() {
  const [activeTab, setActiveTab] = useState<'moments' | 'blog'>('moments');
  const [activePost, setActivePost] = useState<InstagramPost | null>(null);
  const [activeBlogPost, setActiveBlogPost] = useState<AtelierBlogEntry | null>(null);
  const [blogCategoryFilter, setBlogCategoryFilter] = useState<'전체' | BlogCategory>('전체');
  const [firestoreBlogPosts, setFirestoreBlogPosts] = useState<AtelierBlogEntry[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'blogPosts'), where('isPublished', '==', true));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AtelierBlogEntry, 'id'>),
        }));
        rows.sort((a, b) => {
          const dateCmp = (b.publishedDate || '').localeCompare(a.publishedDate || '');
          if (dateCmp !== 0) return dateCmp;
          return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
        });
        setFirestoreBlogPosts(rows);
      },
      () => {
        // Fallback cleanly to built-in atelier journal entries if Firestore isn't seeded yet
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeBlogPost) setActiveBlogPost(null);
        else if (activePost) setActivePost(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeBlogPost, activePost]);

  const publishedBlogPosts = useMemo(() => {
    const source =
      firestoreBlogPosts.length > 0
        ? firestoreBlogPosts
        : INITIAL_ATELIER_BLOG_POSTS.filter((p) => p.isPublished);
    return [...source].sort((a, b) => {
      const dateCmp = (b.publishedDate || '').localeCompare(a.publishedDate || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });
  }, [firestoreBlogPosts]);

  const filteredBlogPosts = useMemo(() => {
    if (blogCategoryFilter === '전체') return publishedBlogPosts;
    return publishedBlogPosts.filter((p) => p.category === blogCategoryFilter);
  }, [publishedBlogPosts, blogCategoryFilter]);

  return (
    <section id="instagram" className="py-20 sm:py-24 bg-[#F3F1EC] border-t border-[#E7E5E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-2 flex items-center gap-1.5">
              {activeTab === 'moments' ? (
                <>
                  <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>공방의 하루 · {STUDIO_INFO.instagramHandle}</span>
                </>
              ) : (
                <>
                  <Feather className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>공방의 하루 · Atelier Journal</span>
                </>
              )}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight text-balance">
              {activeTab === 'moments'
                ? '오븐에서 갓 나온 따뜻한 순간들'
                : '오븐 너머, 우림하우스의 기록'}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="공방의 하루 보기 전환"
            className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl self-start lg:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'moments'}
              onClick={() => setActiveTab('moments')}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'moments'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              오븐에서 갓 나온 따뜻한 순간들
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'blog'}
              onClick={() => setActiveTab('blog')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'blog'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <span>오븐 너머, 우림하우스의 기록</span>
              <span
                className={`text-[11px] tabular-nums ${
                  activeTab === 'blog' ? 'text-white/80' : 'text-[#78716C]'
                }`}
              >
                {publishedBlogPosts.length}
              </span>
            </button>
          </div>
        </div>

        {/* Tab 1: 오늘의 공방 이미지 그리드 */}
        {activeTab === 'moments' ? (
          <div role="tabpanel" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {INSTAGRAM_POSTS.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setActivePost(post)}
                className="group text-left bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A5A40]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#EFECE6]">
                  <SafeImage
                    src={post.image}
                    alt={post.imageAlt}
                    fallbackLabel={post.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2 text-xs text-[#78716C] mb-2">
                    <span className="text-[#3A5A40] font-medium">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.date}</span>
                  </div>
                  <h3 className="font-serif text-base font-semibold text-[#1C1917] leading-snug line-clamp-2">
                    {post.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#57534E] line-clamp-2">
                    {post.caption}
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          /* Tab 2: 공방의 하루 블로그 목록 */
          <div role="tabpanel" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['전체', ...BLOG_CATEGORIES] as const).map((cat) => {
                  const active = blogCategoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBlogCategoryFilter(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                          : 'bg-[#FAF9F6] text-[#44403C] border-[#E7E5E0] hover:border-[#3A5A40]/40'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs text-[#78716C] tabular-nums">
                총 {filteredBlogPosts.length}편의 기록
              </span>
            </div>

            {filteredBlogPosts.length === 0 ? (
              <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl p-8 text-center text-sm text-[#78716C]">
                선택한 카테고리에 등록된 공방의 하루 글이 없습니다.
              </div>
            ) : (
              <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl divide-y divide-[#E7E5E0] overflow-hidden">
                {filteredBlogPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setActiveBlogPost(post)}
                    className="w-full text-left p-4 sm:px-6 sm:py-5 flex items-center gap-4 sm:gap-5 hover:bg-white transition-colors group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A5A40]"
                  >
                    <div className="w-20 h-16 sm:w-24 sm:h-16 rounded-lg overflow-hidden bg-[#EFECE6] border border-[#E7E5E0] shrink-0">
                      {getEffectiveBlogCoverImage(post) ? (
                        <SafeImage
                          src={getEffectiveBlogCoverImage(post)}
                          alt={post.title}
                          fallbackLabel={post.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#A8A29E]">
                          <Feather className="w-4 h-4" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-1">
                        <span className="font-medium text-[#3A5A40]">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{post.publishedDate}</span>
                        <span className="hidden sm:inline" aria-hidden="true">
                          ·
                        </span>
                        <span className="hidden sm:inline">{post.authorName}</span>
                      </div>
                      <h3 className="font-serif text-base sm:text-[17px] font-semibold text-[#1C1917] group-hover:text-[#3A5A40] transition-colors truncate">
                        {post.title}
                      </h3>
                      {post.summary && (
                        <p className="mt-1 text-xs sm:text-sm text-[#57534E] truncate">
                          {post.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-xs font-medium text-[#3A5A40] shrink-0">
                      <span className="hidden sm:inline">읽기</span>
                      <ChevronRight
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Instagram Image Lightbox Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/65 backdrop-blur-[2px]"
          onClick={() => setActivePost(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activePost.title}
        >
          <div
            className="relative w-full max-w-2xl bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePost(null)}
              aria-label="닫기"
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-[#FAF9F6]/90 border border-[#E7E5E0] flex items-center justify-center text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-[4/3] bg-[#EFECE6]">
              <SafeImage
                src={activePost.image}
                alt={activePost.imageAlt}
                fallbackLabel={activePost.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 sm:p-8">
              <div className="flex items-center gap-2 text-xs text-[#78716C] mb-2">
                <span className="text-[#3A5A40] font-medium">{STUDIO_INFO.instagramHandle}</span>
                <span aria-hidden="true">·</span>
                <span>{activePost.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activePost.date}</span>
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                {activePost.title}
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#44403C]">
                {activePost.caption}
              </p>
              <div className="mt-6 flex items-center justify-end">
                <a
                  href={activePost.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors"
                >
                  <span>인스타그램에서 더 보기</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Atelier Blog Article Reader Modal */}
      {activeBlogPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/65 backdrop-blur-[2px]"
          onClick={() => setActiveBlogPost(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="public-blog-reader-title"
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#E7E5E0] px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-medium text-[#3A5A40] bg-[#ECFDF5] px-2.5 py-1 rounded">
                  {activeBlogPost.category}
                </span>
                <span className="text-[#78716C] tabular-nums flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeBlogPost.publishedDate}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveBlogPost(null)}
                aria-label="글 닫기"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div>
                <h3
                  id="public-blog-reader-title"
                  className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-tight"
                >
                  {activeBlogPost.title}
                </h3>
                {activeBlogPost.summary && (
                  <p className="mt-3 text-sm text-[#57534E] leading-relaxed bg-[#F3F1EC] border border-[#E7E5E0] rounded-xl p-4">
                    {activeBlogPost.summary}
                  </p>
                )}
              </div>

              {getEffectiveBlogCoverImage(activeBlogPost) && (
                <div className="rounded-xl overflow-hidden border border-[#E7E5E0] bg-white max-h-[380px]">
                  <SafeImage
                    src={getEffectiveBlogCoverImage(activeBlogPost)}
                    alt={activeBlogPost.title}
                    fallbackLabel={activeBlogPost.title}
                    className="w-full h-full max-h-[380px] object-cover"
                  />
                </div>
              )}

              <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 sm:p-7">
                <BlogContentRenderer content={activeBlogPost.content} />
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-[#78716C]">
                <span>작성 · {activeBlogPost.authorName}</span>
                <button
                  type="button"
                  onClick={() => setActiveBlogPost(null)}
                  className="px-4 py-2 font-medium text-[#1C1917] bg-white hover:bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg cursor-pointer"
                >
                  목록으로 돌아가기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
