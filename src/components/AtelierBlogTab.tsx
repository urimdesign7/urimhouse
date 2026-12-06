import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Feather,
  ImagePlus,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, clampString, db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLOG_CATEGORIES,
  BLOG_IMAGE_PRESETS,
  getEffectiveBlogCoverImage,
  INITIAL_ATELIER_BLOG_POSTS,
  type AtelierBlogEntry,
  type BlogCategory,
} from '../data/atelierBlogData';
import { primeBlogMediaCache, SafeImage } from './SafeImage';
import { BlogContentRenderer } from './BlogContentRenderer';
import { compressImageFile, type CompressedImageResult } from '../utils/imageUpload';

interface AtelierBlogTabProps {
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
  onCountChange?: (count: number) => void;
}

interface FirestoreBlogPost extends AtelierBlogEntry {
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function getTodayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

function buildBlogFields(entry: AtelierBlogEntry) {
  const safeDate = DATE_REGEX.test(entry.publishedDate || '')
    ? entry.publishedDate
    : getTodayDateString();
  return {
    title: clampString(entry.title, 120),
    category: BLOG_CATEGORIES.includes(entry.category) ? entry.category : '베이킹 일지',
    summary: clampString(entry.summary || '', 300),
    content: clampString(entry.content, 15000),
    coverImage: clampString(entry.coverImage || '', 500),
    uploadedImage: clampString(entry.uploadedImage || '', 500),
    authorName: clampString(entry.authorName || '우림하우스 공방', 60) || '우림하우스 공방',
    publishedDate: safeDate,
    isPublished: Boolean(entry.isPublished),
    sortOrder: Math.min(10000, Math.max(0, Number(entry.sortOrder ?? 1))),
  };
}

export function AtelierBlogTab({
  onNotifySuccess,
  onNotifyError,
  onCountChange,
}: AtelierBlogTabProps) {
  const [firestorePosts, setFirestorePosts] = useState<FirestoreBlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<'전체' | BlogCategory>('전체');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'gallery' | 'list'>('gallery');

  const [selectedPost, setSelectedPost] = useState<AtelierBlogEntry | null>(null);
  const [editingPost, setEditingPost] = useState<AtelierBlogEntry | null>(null);
  const [isNewPost, setIsNewPost] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<CompressedImageResult | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, 'blogPosts'), orderBy('publishedDate', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreBlogPost, 'id'>),
        }));
        rows.sort((a, b) => {
          const dateCmp = (b.publishedDate || '').localeCompare(a.publishedDate || '');
          if (dateCmp !== 0) return dateCmp;
          return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
        });
        setFirestorePosts(rows);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'blogPosts');
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingPost) {
          setEditingPost(null);
          setPendingUpload(null);
        } else if (selectedPost) {
          setSelectedPost(null);
          setConfirmDeleteId(null);
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editingPost, selectedPost]);

  const hasSeededInDb = firestorePosts.length > 0;
  const activePosts: AtelierBlogEntry[] = hasSeededInDb
    ? firestorePosts
    : INITIAL_ATELIER_BLOG_POSTS;

  useEffect(() => {
    onCountChange?.(activePosts.length);
  }, [activePosts.length, onCountChange]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activePosts.filter((post) => {
      if (categoryFilter !== '전체' && post.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.summary.toLowerCase().includes(q) ||
        post.content.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q)
      );
    });
  }, [activePosts, categoryFilter, searchQuery]);

  const publishedCount = useMemo(
    () => activePosts.filter((p) => p.isPublished).length,
    [activePosts]
  );

  const seedInitialPosts = async (
    overrides?: Map<string, AtelierBlogEntry>,
    excludeId?: string
  ) => {
    const batch = writeBatch(db);
    INITIAL_ATELIER_BLOG_POSTS.forEach((base) => {
      if (excludeId && base.id === excludeId) return;
      const entry = overrides?.get(base.id) ?? base;
      batch.set(doc(db, 'blogPosts', base.id), {
        ...buildBlogFields(entry),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    if (overrides) {
      overrides.forEach((entry, id) => {
        if (!INITIAL_ATELIER_BLOG_POSTS.some((b) => b.id === id) && id !== excludeId) {
          batch.set(doc(db, 'blogPosts', id), {
            ...buildBlogFields(entry),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    }
    await batch.commit();
  };

  const closeEditor = () => {
    setEditingPost(null);
    setPendingUpload(null);
  };

  const openNewForm = () => {
    setIsNewPost(true);
    setPendingUpload(null);
    setEditingPost({
      id: `blog-${Date.now()}`,
      title: '',
      category: '베이킹 일지',
      summary: '',
      content: '# 오늘의 공방 기록\n\n',
      coverImage: BLOG_IMAGE_PRESETS[0]?.value || '',
      uploadedImage: '',
      authorName: '우림하우스 공방',
      publishedDate: getTodayDateString(),
      isPublished: true,
      sortOrder: activePosts.length + 1,
    });
  };

  const openEditForm = (entry: AtelierBlogEntry) => {
    setIsNewPost(false);
    setPendingUpload(null);
    setEditingPost({ ...entry, uploadedImage: entry.uploadedImage || '' });
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessingImage(true);
    try {
      const compressed = await compressImageFile(file);
      setPendingUpload(compressed);
    } catch (error) {
      onNotifyError(
        error instanceof Error ? error.message : '이미지 파일을 처리하지 못했습니다.'
      );
    } finally {
      setProcessingImage(false);
    }
  };

  const handleRemoveUploadedImage = () => {
    setPendingUpload(null);
    if (editingPost) {
      setEditingPost({ ...editingPost, uploadedImage: '' });
    }
  };

  const handleSavePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;

    const cleanTitle = clampString(editingPost.title, 120);
    const cleanContent = clampString(editingPost.content, 15000);
    if (!cleanTitle || !cleanContent) {
      onNotifyError('제목과 본문 내용을 모두 입력해 주세요.');
      return;
    }

    const rawId = (editingPost.id || `blog-${Date.now()}`).trim();
    const safeId = VALID_ID_REGEX.test(rawId) ? rawId : `blog-${Date.now()}`;

    setSaving(true);
    try {
      let finalUploadedImage = clampString(editingPost.uploadedImage || '', 500);
      if (pendingUpload) {
        const uid = auth.currentUser?.uid;
        if (!uid) {
          onNotifyError('이미지 업로드를 위해 다시 로그인해 주세요.');
          return;
        }
        const mediaId = `bm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const mediaPath = `blogMedia/${mediaId}`;
        try {
          await setDoc(doc(db, 'blogMedia', mediaId), {
            dataUrl: pendingUpload.dataUrl,
            mimeType: pendingUpload.mimeType,
            fileName: clampString(pendingUpload.fileName, 120),
            authorUid: uid,
            createdAt: serverTimestamp(),
          });
          primeBlogMediaCache(mediaId, pendingUpload.dataUrl);
          finalUploadedImage = `media://${mediaId}`;
        } catch (mediaErr) {
          handleFirestoreError(mediaErr, OperationType.WRITE, mediaPath);
        }
      }

      const prepared: AtelierBlogEntry = {
        ...editingPost,
        id: safeId,
        title: cleanTitle,
        content: cleanContent,
        uploadedImage: finalUploadedImage,
        summary:
          clampString(editingPost.summary, 300) ||
          clampString(cleanContent.replace(/^#+\s*/gm, '').replace(/\n+/g, ' '), 140),
      };

      if (!hasSeededInDb) {
        const overrides = new Map<string, AtelierBlogEntry>();
        overrides.set(safeId, prepared);
        await seedInitialPosts(overrides);
      } else {
        const existsInDb = firestorePosts.some((p) => p.id === safeId);
        const fields = buildBlogFields(prepared);
        if (existsInDb) {
          await updateDoc(doc(db, 'blogPosts', safeId), {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'blogPosts', safeId), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      closeEditor();
      if (selectedPost && selectedPost.id === safeId) {
        setSelectedPost(prepared);
      }
      onNotifySuccess(
        isNewPost
          ? `"${cleanTitle}" 글이 공방의 하루에 등록되었습니다.`
          : `"${cleanTitle}" 글이 저장되었습니다.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `blogPosts/${safeId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (entry: AtelierBlogEntry) => {
    const updated: AtelierBlogEntry = { ...entry, isPublished: !entry.isPublished };
    try {
      if (!hasSeededInDb) {
        const overrides = new Map<string, AtelierBlogEntry>();
        overrides.set(entry.id, updated);
        await seedInitialPosts(overrides);
      } else {
        await updateDoc(doc(db, 'blogPosts', entry.id), {
          ...buildBlogFields(updated),
          updatedAt: serverTimestamp(),
        });
      }
      if (selectedPost && selectedPost.id === entry.id) {
        setSelectedPost(updated);
      }
      onNotifySuccess(
        updated.isPublished
          ? `"${entry.title}" 글이 발행 완료 상태로 변경되었습니다.`
          : `"${entry.title}" 글이 임시저장 상태로 전환되었습니다.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `blogPosts/${entry.id}`);
    }
  };

  const handleDeletePost = async (id: string) => {
    try {
      if (!hasSeededInDb) {
        await seedInitialPosts(undefined, id);
      } else {
        await deleteDoc(doc(db, 'blogPosts', id));
      }
      setConfirmDeleteId(null);
      if (selectedPost?.id === id) {
        setSelectedPost(null);
      }
      onNotifySuccess('블로그 글이 삭제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `blogPosts/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#3A5A40] mb-1">
            <Feather className="w-3.5 h-3.5" aria-hidden="true" />
            <span>우림하우스 아틀리에 저널</span>
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#1C1917]">공방의 하루</h2>
          <p className="text-xs text-[#57534E] mt-1 tabular-nums">
            쌀 베이킹 테스트, 클래스 현장의 온기, 계절 재료 이야기를 기록하고 관리합니다 (총{' '}
            {activePosts.length}편 · 발행 완료 {publishedCount}편).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>새 글 쓰기</span>
          </button>
        </div>
      </div>

      {/* Category Filter, Search & View Toggle Bar */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['전체', ...BLOG_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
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

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="제목, 요약, 본문 내용 검색"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
            />
          </div>

          <div
            role="group"
            aria-label="공방의 하루 보기 방식"
            className="inline-flex items-center self-start sm:self-auto p-1 bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg shrink-0"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'gallery'}
              onClick={() => setViewMode('gallery')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'gallery'
                  ? 'bg-white text-[#1C1917] shadow-xs border border-[#E7E5E0]'
                  : 'text-[#57534E] hover:text-[#1C1917] border border-transparent'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>카드</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#1C1917] shadow-xs border border-[#E7E5E0]'
                  : 'text-[#57534E] hover:text-[#1C1917] border border-transparent'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>목록</span>
            </button>
          </div>
        </div>
      </div>

      {/* Blog Feed */}
      {loading ? (
        <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center text-sm text-[#78716C]">
          공방의 하루 글을 불러오는 중입니다...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center space-y-2">
          <p className="font-serif text-base font-semibold text-[#1C1917]">
            조건에 맞는 블로그 글이 없습니다
          </p>
          <p className="text-xs text-[#78716C]">
            카테고리 필터를 변경하거나 새 글을 작성해 보세요.
          </p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-[#E7E5E0] rounded-xl divide-y divide-[#E7E5E0] overflow-hidden">
          {filteredPosts.map((post) => (
            <div
              key={post.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#FAF9F6] transition-colors"
            >
              <button
                type="button"
                onClick={() => setSelectedPost(post)}
                className="flex items-start sm:items-center gap-4 flex-1 min-w-0 text-left cursor-pointer"
              >
                <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F3F1EC] shrink-0 border border-[#E7E5E0]">
                  {getEffectiveBlogCoverImage(post) ? (
                    <SafeImage
                      src={getEffectiveBlogCoverImage(post)}
                      alt={post.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#A8A29E]">
                      <Feather className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-medium text-[#3A5A40] bg-[#ECFDF5] px-2 py-0.5 rounded">
                      {post.category}
                    </span>
                    <span
                      className={`font-medium px-2 py-0.5 rounded border ${
                        post.isPublished
                          ? 'bg-white text-[#1C1917] border-[#E7E5E0]'
                          : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                      }`}
                    >
                      {post.isPublished ? '발행 완료' : '임시저장'}
                    </span>
                    <span className="text-[#78716C] tabular-nums">{post.publishedDate}</span>
                  </div>
                  <h3 className="font-serif text-base font-semibold text-[#1C1917] truncate">
                    {post.title}
                  </h3>
                  <p className="text-xs text-[#57534E] truncate">{post.summary}</p>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => void handleTogglePublish(post)}
                  title={post.isPublished ? '임시저장으로 전환' : '발행 완료로 전환'}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF9F6] hover:bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg cursor-pointer"
                >
                  {post.isPublished ? (
                    <Eye className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#78716C]" aria-hidden="true" />
                  )}
                  <span>{post.isPublished ? '발행' : '숨김'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditForm(post)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>수정</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className="bg-white border border-[#E7E5E0] rounded-xl overflow-hidden flex flex-col transition-shadow hover:shadow-sm"
            >
              <button
                type="button"
                onClick={() => setSelectedPost(post)}
                className="text-left group cursor-pointer flex-1 flex flex-col"
              >
                <div className="aspect-[16/10] w-full bg-[#F3F1EC] overflow-hidden relative border-b border-[#E7E5E0]">
                  {getEffectiveBlogCoverImage(post) ? (
                    <SafeImage
                      src={getEffectiveBlogCoverImage(post)}
                      alt={post.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#A8A29E]">
                      <Feather className="w-8 h-8" aria-hidden="true" />
                    </div>
                  )}
                  <span
                    className={`absolute top-3 right-3 text-[11px] font-medium px-2.5 py-1 rounded border ${
                      post.isPublished
                        ? 'bg-white/95 text-[#3A5A40] border-[#E7E5E0]'
                        : 'bg-[#FEF3C7]/95 text-[#92400E] border-[#FDE68A]'
                    }`}
                  >
                    {post.isPublished ? '발행 완료' : '임시저장'}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#3A5A40]">{post.category}</span>
                      <span className="text-[#78716C] tabular-nums">{post.publishedDate}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#1C1917] group-hover:text-[#3A5A40] transition-colors leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-xs text-[#57534E] leading-relaxed line-clamp-2">
                      {post.summary}
                    </p>
                  </div>
                </div>
              </button>

              <div className="px-5 py-3 bg-[#FAF9F6] border-t border-[#E7E5E0] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#78716C] truncate">{post.authorName}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditForm(post)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-[#44403C] bg-white hover:bg-[#F3F1EC] border border-[#E7E5E0] rounded-md cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" aria-hidden="true" />
                    <span>수정</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPost(post)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-[#3A5A40] bg-white hover:bg-[#ECFDF5] border border-[#E7E5E0] rounded-md cursor-pointer"
                  >
                    <span>읽기</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Article Reader Modal */}
      {selectedPost && !editingPost && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="blog-reader-title"
          onClick={() => {
            setSelectedPost(null);
            setConfirmDeleteId(null);
          }}
        >
          <div
            className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#E7E5E0] px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-medium text-[#3A5A40] bg-[#ECFDF5] px-2.5 py-1 rounded">
                  {selectedPost.category}
                </span>
                <span className="text-[#78716C] tabular-nums flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {selectedPost.publishedDate}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPost(null);
                  setConfirmDeleteId(null);
                }}
                aria-label="글 닫기"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div>
                <h2
                  id="blog-reader-title"
                  className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-tight"
                >
                  {selectedPost.title}
                </h2>
                {selectedPost.summary && (
                  <p className="mt-3 text-sm text-[#57534E] leading-relaxed bg-[#F3F1EC] border border-[#E7E5E0] rounded-xl p-4">
                    {selectedPost.summary}
                  </p>
                )}
              </div>

              {getEffectiveBlogCoverImage(selectedPost) && (
                <div className="rounded-xl overflow-hidden border border-[#E7E5E0] bg-white max-h-[380px]">
                  <SafeImage
                    src={getEffectiveBlogCoverImage(selectedPost)}
                    alt={selectedPost.title}
                    className="w-full h-full max-h-[380px] object-cover"
                  />
                </div>
              )}

              <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 sm:p-7">
                <BlogContentRenderer content={selectedPost.content} />
              </div>

              <div className="pt-4 border-t border-[#E7E5E0] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#78716C]">
                  작성자 {selectedPost.authorName} ·{' '}
                  {selectedPost.isPublished ? '발행 완료' : '임시저장'}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {confirmDeleteId === selectedPost.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDeletePost(selectedPost.id)}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] rounded-lg cursor-pointer"
                      >
                        삭제 확인
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-2 text-xs font-medium text-[#57534E] bg-[#F3F1EC] rounded-lg cursor-pointer"
                      >
                        취소
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedPost.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>삭제</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleTogglePublish(selectedPost)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#44403C] bg-white hover:bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg cursor-pointer"
                  >
                    {selectedPost.isPublished ? (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{selectedPost.isPublished ? '임시저장으로 전환' : '발행 완료로 변경'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(selectedPost)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>글 수정</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Post Modal */}
      {editingPost && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="blog-editor-title"
          onClick={closeEditor}
        >
          <div
            className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white border-b border-[#E7E5E0] px-6 py-4 flex items-center justify-between">
              <h2
                id="blog-editor-title"
                className="font-serif text-lg font-semibold text-[#1C1917]"
              >
                {isNewPost ? '공방의 하루 새 글 쓰기' : '공방의 하루 글 수정'}
              </h2>
              <button
                type="button"
                onClick={closeEditor}
                aria-label="편집기 닫기"
                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSavePost(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1">
                  제목 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editingPost.title}
                  onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                  placeholder="예: 가을 햇살 아래 구운 단호박 쌀 식빵 이야기"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">
                    카테고리 *
                  </label>
                  <select
                    value={editingPost.category}
                    onChange={(e) =>
                      setEditingPost({
                        ...editingPost,
                        category: e.target.value as BlogCategory,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                  >
                    {BLOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">
                    작성일 *
                  </label>
                  <input
                    type="date"
                    required
                    value={editingPost.publishedDate}
                    onChange={(e) =>
                      setEditingPost({ ...editingPost, publishedDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917] mb-1">
                    작성자 *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={editingPost.authorName}
                    onChange={(e) =>
                      setEditingPost({ ...editingPost, authorName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1">
                  대표 이미지 선택 또는 경로 입력
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {BLOG_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() =>
                        setEditingPost({ ...editingPost, coverImage: preset.value })
                      }
                      className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
                        editingPost.coverImage === preset.value
                          ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                          : 'bg-white text-[#57534E] border-[#E7E5E0]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={500}
                  value={editingPost.coverImage}
                  onChange={(e) =>
                    setEditingPost({ ...editingPost, coverImage: e.target.value })
                  }
                  placeholder="/assets/images/..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E7E5E0] rounded-lg"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    이미지 업로드 (선택)
                  </label>
                  <span className="text-[11px] font-medium text-[#3A5A40]">
                    {pendingUpload || editingPost.uploadedImage
                      ? '업로드 이미지 우선 적용 중'
                      : '업로드 없음 · 대표 이미지 적용'}
                  </span>
                </div>

                <div className="bg-white border border-[#E7E5E0] rounded-lg p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg cursor-pointer transition-colors">
                      <ImagePlus className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
                      <span>
                        {processingImage
                          ? '이미지 최적화 중...'
                          : pendingUpload || editingPost.uploadedImage
                            ? '다른 이미지로 변경'
                            : '내 기기에서 이미지 업로드'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/*"
                        disabled={processingImage || saving}
                        onChange={(e) => void handleImageFileChange(e)}
                        className="sr-only"
                      />
                    </label>

                    {(pendingUpload || editingPost.uploadedImage) && (
                      <button
                        type="button"
                        onClick={handleRemoveUploadedImage}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>업로드 이미지 제거</span>
                      </button>
                    )}
                  </div>

                  {pendingUpload ? (
                    <div className="flex items-center gap-3 pt-1">
                      <div className="w-24 h-16 rounded-md overflow-hidden border border-[#E7E5E0] bg-[#F3F1EC] shrink-0">
                        <img
                          src={pendingUpload.dataUrl}
                          alt="업로드 미리보기"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 text-xs space-y-0.5">
                        <p className="font-medium text-[#1C1917] truncate">
                          {pendingUpload.fileName}
                        </p>
                        <p className="text-[11px] text-[#57534E] tabular-nums">
                          약 {Math.max(1, Math.round(pendingUpload.byteSize / 1024))}KB로 최적화됨 · 저장 시 글에 반영됩니다.
                        </p>
                      </div>
                    </div>
                  ) : editingPost.uploadedImage ? (
                    <div className="flex items-center gap-3 pt-1">
                      <div className="w-24 h-16 rounded-md overflow-hidden border border-[#E7E5E0] bg-[#F3F1EC] shrink-0">
                        <SafeImage
                          src={editingPost.uploadedImage}
                          alt="등록된 업로드 이미지"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 text-xs space-y-0.5">
                        <p className="font-medium text-[#1C1917]">기존 업로드 이미지 유지 중</p>
                        <p className="text-[11px] text-[#57534E]">
                          제거하면 위에서 선택한 대표 이미지가 자동으로 사용됩니다.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#78716C] leading-relaxed">
                      추가로 업로드한 이미지가 있으면 해당 이미지를 사용하고, 비어 있으면 위에서 선택한 대표 이미지를 사용합니다.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1">
                  한 줄 요약 (카드 미리보기용)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={editingPost.summary}
                  onChange={(e) => setEditingPost({ ...editingPost, summary: e.target.value })}
                  placeholder="글의 핵심 내용을 한두 문장으로 적어 주세요. (비워두면 본문 앞부분이 자동 요약됩니다)"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917] mb-1">
                  본문 내용 * (# 제목, ## 소제목, - 목록 서식 지원)
                </label>
                <textarea
                  rows={10}
                  required
                  maxLength={15000}
                  value={editingPost.content}
                  onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
                  placeholder="오늘 공방에서 있었던 베이킹 이야기와 메모를 자유롭게 기록해 보세요."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#E7E5E0] rounded-lg leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingPost.isPublished}
                    onChange={(e) =>
                      setEditingPost({ ...editingPost, isPublished: e.target.checked })
                    }
                  />
                  <span>작성 즉시 발행 완료로 표시</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#E7E5E0] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="px-4 py-2.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{saving ? '저장 중...' : '글 저장하기'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
