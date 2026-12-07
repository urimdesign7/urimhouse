import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Database,
  Edit3,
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
  writeBatch,
} from 'firebase/firestore';
import { clampString, db, handleFirestoreError, OperationType } from '../firebase';
import { INITIAL_RECIPE_BOOK, type RecipeBookEntry } from '../data/recipeBookData';
import { SafeImage } from './SafeImage';

interface RecipeBookTabProps {
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
  onCountChange?: (count: number) => void;
}

interface FirestoreRecipe extends RecipeBookEntry {
  updatedAt?: Timestamp | null;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function buildRecipePayload(entry: RecipeBookEntry) {
  const aiSummary = clampString(entry.aiSummary || '', 1000);
  return {
    title: clampString(entry.title, 100),
    storage: clampString(entry.storage || '', 300),
    cost: clampString(entry.cost || '', 100),
    recommendedPrice: clampString(entry.recommendedPrice || '', 100),
    date: clampString(entry.date || '', 30),
    coverImage: clampString(entry.coverImage || '', 500),
    ...(aiSummary ? { aiSummary } : {}),
    content: clampString(entry.content || '', 10000),
    sortOrder: Math.min(1000, Math.max(0, Number(entry.sortOrder ?? 1))),
    updatedAt: serverTimestamp(),
  };
}

function RecipeContentRenderer({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[#292524]">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-2" />;
        }
        if (trimmed === '---') {
          return <hr key={idx} className="my-4 border-[#E7E5E0]" />;
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h4
              key={idx}
              className="font-serif text-base font-semibold text-[#3A5A40] pt-3 pb-0.5"
            >
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3
              key={idx}
              className="font-serif text-lg font-semibold text-[#1C1917] pt-4 pb-1 border-b border-[#E7E5E0]"
            >
              {trimmed.slice(3)}
            </h3>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2
              key={idx}
              className="font-serif text-xl font-semibold text-[#1C1917] pt-4 pb-1 border-b border-[#E7E5E0]"
            >
              {trimmed.slice(2)}
            </h2>
          );
        }
        if (trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#3A5A40] mt-2 shrink-0"
                aria-hidden="true"
              />
              <span className="flex-1">{trimmed.slice(2)}</span>
            </div>
          );
        }
        if (trimmed.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="text-[#3A5A40] font-semibold shrink-0">·</span>
              <span className="flex-1">{trimmed.slice(2)}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {rawLine}
          </p>
        );
      })}
    </div>
  );
}

export function RecipeBookTab({
  onNotifySuccess,
  onNotifyError,
  onCountChange,
}: RecipeBookTabProps) {
  const [firestoreRecipes, setFirestoreRecipes] = useState<FirestoreRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'gallery' | 'list'>('gallery');

  const [selectedRecipe, setSelectedRecipe] = useState<RecipeBookEntry | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<RecipeBookEntry | null>(null);
  const [isNewRecipe, setIsNewRecipe] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, 'recipes'), orderBy('sortOrder', 'asc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreRecipe, 'id'>),
        }));
        setFirestoreRecipes(rows);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'recipes');
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingRecipe) {
          setEditingRecipe(null);
        } else if (selectedRecipe) {
          setSelectedRecipe(null);
          setConfirmDeleteId(null);
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editingRecipe, selectedRecipe]);

  const hasSeededInDb = firestoreRecipes.length > 0;
  const activeRecipes: RecipeBookEntry[] = hasSeededInDb
    ? firestoreRecipes
    : INITIAL_RECIPE_BOOK;

  useEffect(() => {
    onCountChange?.(activeRecipes.length);
  }, [activeRecipes.length, onCountChange]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeRecipes;
    return activeRecipes.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        (item.storage || '').toLowerCase().includes(q)
    );
  }, [activeRecipes, searchQuery]);

  const seedAllToFirestore = async (
    overrides?: Map<string, RecipeBookEntry>,
    excludeId?: string
  ) => {
    const batch = writeBatch(db);
    INITIAL_RECIPE_BOOK.forEach((base) => {
      if (excludeId && base.id === excludeId) return;
      const entry = overrides?.get(base.id) ?? base;
      batch.set(doc(db, 'recipes', base.id), buildRecipePayload(entry));
    });
    if (overrides) {
      overrides.forEach((entry, id) => {
        if (!INITIAL_RECIPE_BOOK.some((b) => b.id === id) && id !== excludeId) {
          batch.set(doc(db, 'recipes', id), buildRecipePayload(entry));
        }
      });
    }
    await batch.commit();
  };

  const handleSeedAll = async () => {
    setSeeding(true);
    try {
      await seedAllToFirestore();
      onNotifySuccess(
        `노션 쌀 디저트 레시피 북 ${INITIAL_RECIPE_BOOK.length}종이 데이터베이스에 저장되었습니다.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'recipes');
    } finally {
      setSeeding(false);
    }
  };

  const openNewForm = () => {
    setIsNewRecipe(true);
    setEditingRecipe({
      id: `recipe-${Date.now()}`,
      title: '',
      storage: '',
      cost: '',
      recommendedPrice: '',
      date: new Date().toISOString().split('T')[0],
      coverImage: INITIAL_RECIPE_BOOK[0]?.coverImage || '',
      content: '# 재료\n\n# 요리법\n',
      sortOrder: activeRecipes.length + 1,
    });
  };

  const openEditForm = (entry: RecipeBookEntry) => {
    setIsNewRecipe(false);
    setEditingRecipe({ ...entry });
  };

  const handleSaveRecipe = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRecipe) return;

    const title = clampString(editingRecipe.title, 100);
    if (!title) {
      onNotifyError('레시피 제목을 입력해 주세요.');
      return;
    }

    const rawId = (editingRecipe.id || `recipe-${Date.now()}`).trim();
    const safeId = VALID_ID_REGEX.test(rawId) ? rawId : `recipe-${Date.now()}`;
    const prepared: RecipeBookEntry = {
      ...editingRecipe,
      id: safeId,
      title,
    };

    setSaving(true);
    try {
      if (!hasSeededInDb) {
        const overrides = new Map<string, RecipeBookEntry>();
        overrides.set(safeId, prepared);
        await seedAllToFirestore(overrides);
      } else {
        await setDoc(doc(db, 'recipes', safeId), buildRecipePayload(prepared));
      }

      setEditingRecipe(null);
      if (selectedRecipe && selectedRecipe.id === safeId) {
        setSelectedRecipe(prepared);
      }
      onNotifySuccess(
        isNewRecipe
          ? `"${title}" 레시피가 레시피 북에 추가되었습니다.`
          : `"${title}" 레시피가 저장되었습니다.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `recipes/${safeId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecipe = async (id: string) => {
    try {
      if (!hasSeededInDb) {
        await seedAllToFirestore(undefined, id);
      } else {
        await deleteDoc(doc(db, 'recipes', id));
      }
      setConfirmDeleteId(null);
      if (selectedRecipe?.id === id) {
        setSelectedRecipe(null);
      }
      onNotifySuccess('레시피가 삭제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `recipes/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#3A5A40] mb-1">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>관리자 전용 레시피 아카이브</span>
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
            쌀 디저트 레시피 북
          </h2>
          <p className="text-xs text-[#57534E] mt-1 tabular-nums">
            노션 레시피 북 전체 자료(사진 {activeRecipes.filter((r) => r.coverImage).length}장 · 총{' '}
            {activeRecipes.length}종)가 연결되어 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!hasSeededInDb && !loading && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedAll()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
              <span>{seeding ? '저장 중...' : `노션 레시피 ${INITIAL_RECIPE_BOOK.length}종 DB 저장`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>새 레시피 등록</span>
          </button>
        </div>
      </div>

      {/* Search & View Switcher Bar */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#57534E] tabular-nums">
          총 {filteredRecipes.length}개의 레시피
        </span>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="레시피명, 재료, 보관법 검색"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
            />
          </div>

          <div
            role="group"
            aria-label="레시피 북 보기 방식"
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
              <span>갤러리</span>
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

      {/* Recipe List / Gallery */}
      {loading ? (
        <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center text-sm text-[#78716C]">
          레시피 북 데이터를 불러오는 중입니다...
        </div>
      ) : filteredRecipes.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center space-y-2">
          <p className="font-serif text-base font-semibold text-[#1C1917]">
            검색 조건에 맞는 레시피가 없습니다
          </p>
          <p className="text-xs text-[#78716C]">검색어를 변경해 보세요.</p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-[#E7E5E0] rounded-xl overflow-hidden divide-y divide-[#E7E5E0]">
          {filteredRecipes.map((recipe) => (
            <article
              key={recipe.id}
              onClick={() => {
                setSelectedRecipe(recipe);
                setConfirmDeleteId(null);
              }}
              className="group p-4 sm:px-5 sm:py-4 flex items-center gap-4 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
            >
              <div className="w-20 h-16 sm:w-28 sm:h-20 rounded-lg overflow-hidden bg-[#F3F1EC] border border-[#E7E5E0] shrink-0">
                <SafeImage
                  src={recipe.coverImage}
                  alt={recipe.title}
                  fallbackLabel={recipe.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="text-[11px] font-medium text-[#78716C] tabular-nums shrink-0">
                    #{String(recipe.sortOrder).padStart(2, '0')}
                  </span>
                  <h3 className="font-serif text-sm sm:text-base font-semibold text-[#1C1917] truncate">
                    {recipe.title}
                  </h3>
                </div>

                <p className="text-xs text-[#57534E] line-clamp-1">
                  {recipe.content.replace(/^#+\s*/gm, '').replace(/\n+/g, ' · ') ||
                    '등록된 공정 메모를 확인하세요.'}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#78716C] pt-0.5">
                  {recipe.storage && (
                    <span className="truncate max-w-[260px]">보관: {recipe.storage}</span>
                  )}
                  {recipe.recommendedPrice && (
                    <span className="tabular-nums">추천단가: {recipe.recommendedPrice}</span>
                  )}
                  {recipe.cost && <span className="tabular-nums">원가: {recipe.cost}</span>}
                  {recipe.date && <span className="tabular-nums">{recipe.date}</span>}
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-1 text-xs font-medium text-[#3A5A40] shrink-0">
                <span className="group-hover:underline underline-offset-4">열기</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRecipes.map((recipe) => (
            <article
              key={recipe.id}
              onClick={() => {
                setSelectedRecipe(recipe);
                setConfirmDeleteId(null);
              }}
              className="group bg-white border border-[#E7E5E0] rounded-xl overflow-hidden flex flex-col hover:border-[#3A5A40]/50 transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] bg-[#F3F1EC] overflow-hidden">
                <SafeImage
                  src={recipe.coverImage}
                  alt={recipe.title}
                  fallbackLabel={recipe.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <span className="block text-[11px] font-medium text-[#78716C] tabular-nums mb-1.5">
                    #{String(recipe.sortOrder).padStart(2, '0')}
                  </span>
                  <h3 className="font-serif text-base font-semibold text-[#1C1917] leading-snug">
                    {recipe.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                    {recipe.content.replace(/^#+\s*/gm, '').replace(/\n+/g, ' · ') ||
                      '등록된 공정 메모를 확인하세요.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E7E5E0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716C]">
                  <span className="truncate max-w-[70%]">
                    {recipe.storage
                      ? `보관: ${recipe.storage}`
                      : recipe.recommendedPrice
                      ? `추천단가: ${recipe.recommendedPrice}`
                      : '상세 레시피 보기'}
                  </span>
                  <span className="font-medium text-[#3A5A40] group-hover:underline underline-offset-4">
                    열기
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Unified Recipe Detail / In-Place Edit Modal */}
      {(selectedRecipe || editingRecipe) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1C1917]/60 backdrop-blur-[2px]"
          onClick={() => {
            if (editingRecipe) {
              setEditingRecipe(null);
            } else {
              setSelectedRecipe(null);
              setConfirmDeleteId(null);
            }
          }}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {editingRecipe ? (
              <>
                <div className="sticky top-0 z-10 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E7E5E0] px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {!isNewRecipe && (
                      <span className="text-xs font-medium text-[#3A5A40] tabular-nums shrink-0">
                        #{String(editingRecipe.sortOrder).padStart(2, '0')}
                      </span>
                    )}
                    <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#1C1917] truncate">
                      {isNewRecipe ? '새 레시피 등록' : `${editingRecipe.title || '레시피'} 수정`}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingRecipe(null)}
                    aria-label={selectedRecipe ? '수정 취소하고 보기로 돌아가기' : '닫기'}
                    className="w-8 h-8 rounded-full bg-white border border-[#E7E5E0] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={(e) => void handleSaveRecipe(e)} className="p-6 sm:p-8 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">
                      레시피 제목 *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={editingRecipe.title}
                      onChange={(e) =>
                        setEditingRecipe({ ...editingRecipe, title: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1">
                        정렬 순서
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={editingRecipe.sortOrder}
                        onChange={(e) =>
                          setEditingRecipe({
                            ...editingRecipe,
                            sortOrder: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1">
                        기록일
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={editingRecipe.date}
                        onChange={(e) =>
                          setEditingRecipe({ ...editingRecipe, date: e.target.value })
                        }
                        placeholder="2024-09-13"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1">
                        원가
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={editingRecipe.cost}
                        onChange={(e) =>
                          setEditingRecipe({ ...editingRecipe, cost: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1">
                        추천단가
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={editingRecipe.recommendedPrice}
                        onChange={(e) =>
                          setEditingRecipe({
                            ...editingRecipe,
                            recommendedPrice: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">
                      보관방법
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={editingRecipe.storage}
                      onChange={(e) =>
                        setEditingRecipe({ ...editingRecipe, storage: e.target.value })
                      }
                      placeholder="예: 냉동 2주 / 냉장 3일"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">
                      레시피 사진 경로
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2 max-h-24 overflow-y-auto p-1 bg-[#F3F1EC] rounded-lg border border-[#E7E5E0]">
                      {INITIAL_RECIPE_BOOK.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setEditingRecipe({ ...editingRecipe, coverImage: item.coverImage })
                          }
                          className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                            editingRecipe.coverImage === item.coverImage
                              ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                              : 'bg-white text-[#57534E] border-[#E7E5E0]'
                          }`}
                        >
                          {item.title}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      maxLength={500}
                      value={editingRecipe.coverImage}
                      onChange={(e) =>
                        setEditingRecipe({ ...editingRecipe, coverImage: e.target.value })
                      }
                      placeholder="/assets/recipes/recipe_01_0.png"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E7E5E0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1">
                      재료 및 요리법 본문 (# 제목, ### 소제목, • / - 목록 지원)
                    </label>
                    <textarea
                      rows={12}
                      maxLength={10000}
                      value={editingRecipe.content}
                      onChange={(e) =>
                        setEditingRecipe({ ...editingRecipe, content: e.target.value })
                      }
                      className="w-full px-3 py-2.5 text-sm bg-white border border-[#E7E5E0] rounded-lg font-sans leading-relaxed"
                    />
                  </div>

                  <div className="pt-4 border-t border-[#E7E5E0] flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingRecipe(null)}
                      className="px-4 py-2.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                    >
                      {selectedRecipe ? '보기 화면으로' : '취소'}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{saving ? '저장 중...' : '레시피 저장하기'}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              selectedRecipe && (
                <>
                  <div className="sticky top-0 z-10 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E7E5E0] px-6 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-medium text-[#3A5A40] tabular-nums shrink-0">
                        #{String(selectedRecipe.sortOrder).padStart(2, '0')}
                      </span>
                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#1C1917] truncate">
                        {selectedRecipe.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(selectedRecipe)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>편집</span>
                      </button>

                      {confirmDeleteId === selectedRecipe.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteRecipe(selectedRecipe.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#991B1B] rounded-lg cursor-pointer"
                          >
                            삭제 확인
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] rounded-lg cursor-pointer"
                          >
                            취소
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedRecipe.id)}
                          aria-label="레시피 삭제"
                          className="p-2 text-[#78716C] hover:text-[#991B1B] rounded-lg hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRecipe(null);
                          setConfirmDeleteId(null);
                        }}
                        aria-label="레시피 닫기"
                        className="w-8 h-8 rounded-full bg-white border border-[#E7E5E0] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 space-y-6">
                    {selectedRecipe.coverImage && (
                      <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#F3F1EC] border border-[#E7E5E0]">
                        <SafeImage
                          src={selectedRecipe.coverImage}
                          alt={selectedRecipe.title}
                          fallbackLabel={selectedRecipe.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    {/* Properties Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white border border-[#E7E5E0] rounded-xl p-4 text-xs">
                      <div>
                        <p className="text-[#78716C]">보관방법</p>
                        <p className="font-medium text-[#1C1917] mt-1">
                          {selectedRecipe.storage || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#78716C]">원가</p>
                        <p className="font-medium text-[#1C1917] mt-1 tabular-nums">
                          {selectedRecipe.cost || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#78716C]">추천단가</p>
                        <p className="font-medium text-[#1C1917] mt-1 tabular-nums">
                          {selectedRecipe.recommendedPrice || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#78716C]">기록일</p>
                        <p className="font-medium text-[#1C1917] mt-1 tabular-nums flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
                          <span>{selectedRecipe.date || '-'}</span>
                        </p>
                      </div>
                    </div>

                    {/* Recipe Body */}
                    <div className="bg-white border border-[#E7E5E0] rounded-xl p-6">
                      {selectedRecipe.content ? (
                        <RecipeContentRenderer content={selectedRecipe.content} />
                      ) : (
                        <p className="text-sm text-[#78716C]">
                          아직 작성된 레시피 본문이 없습니다. 상단의 &lsquo;편집&rsquo; 버튼을 눌러 내용을 채워보세요.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
