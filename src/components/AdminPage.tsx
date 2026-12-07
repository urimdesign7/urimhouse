import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Database,
  Eye,
  EyeOff,
  Feather,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  clampString,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  BAKERY_PRODUCTS,
  IMAGES,
  resolveProductImage,
  STUDIO_INFO,
  type BakeryProduct,
  type ClassInquiryStatus,
  type ClassTypeOption,
  type ProductCategory,
} from '../data/bakeryData';
import { SafeImage } from './SafeImage';
import { RecipeBookTab } from './RecipeBookTab';
import { AtelierBlogTab } from './AtelierBlogTab';
import { TrafficStatsTab } from './TrafficStatsTab';
import { INITIAL_RECIPE_BOOK } from '../data/recipeBookData';
import { INITIAL_ATELIER_BLOG_POSTS } from '../data/atelierBlogData';
import { NOTION_ORDER_BOARD_INQUIRIES } from '../data/notionOrdersData';

interface AdminPageProps {
  onBackToStorefront: () => void;
}

type AdminTab = 'inquiries' | 'products' | 'recipes' | 'blog' | 'stats' | 'admins';

interface FirestoreInquiry {
  id: string;
  inquiryNumber: string;
  authorUid: string;
  applicantName: string;
  phone: string;
  email: string;
  classType: ClassTypeOption;
  preferredDate: string;
  groupSize: string;
  notes: string;
  adminMemo?: string;
  status: ClassInquiryStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface FirestoreProduct extends BakeryProduct {
  isVisible: boolean;
  sortOrder: number;
  updatedAt?: Timestamp | null;
}

interface FirestoreAdminRole {
  uid: string;
  email: string;
  role: 'admin';
  createdAt?: Timestamp | null;
}

interface FirestoreUserRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

const INQUIRY_STATUSES: ClassInquiryStatus[] = [
  '문의 완료',
  '일정 조율 중',
  '수업 확정',
  '수강 완료',
  '취소',
];

const CLASS_TYPES: ClassTypeOption[] = [
  '원데이 클래스 (개인/지인)',
  '쌀 베이킹 과정',
  '쌀 구움과자 과정',
  '출장 클래스',
];

const GROUP_OPTIONS = [
  '1인 프라이빗 클래스',
  '2인 동반 클래스',
  '3~4인 소그룹 클래스',
  '단체',
  '창업 · 심화 과정 상담',
  '맞춤 케이크 · 주문 이관',
];

const IMAGE_PRESETS: { label: string; value: string }[] = [
  { label: '순수화이트 케이크', value: IMAGES.pureWhiteCake },
  { label: '행사 · 테마 맞춤 케이크', value: IMAGES.eventCake },
  { label: '레밍턴 선물 박스', value: IMAGES.lamingtonGift },
  { label: '클래식 생크림 케이크', value: IMAGES.classicCreamCake },
  { label: '쌀 빵 (소금빵·식빵)', value: IMAGES.breadCollection },
  { label: '담백한 쌀 식빵', value: IMAGES.riceLoaf },
  { label: '쌀 모닝빵', value: IMAGES.riceMorningRolls },
  { label: '쌀 구움과자 플래터', value: IMAGES.dessertPlatter },
  { label: '클래식 쌀 스콘', value: IMAGES.riceScone },
  { label: '쌀 에그타르트', value: IMAGES.riceEggTart },
  { label: '쌀 마들렌', value: IMAGES.riceMadeleine },
  { label: '라이스 갈레트 브루통', value: IMAGES.galetteBretonne },
  { label: '아몬드 쌀 쿠키', value: IMAGES.almondRiceCookie },
  { label: '쌀 다쿠아즈', value: IMAGES.riceDacquoise },
  { label: '공방 반죽/스토리', value: IMAGES.atelierStory },
];

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return '-';
  try {
    return ts.toDate().toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '-';
  }
}

function statusStyle(status: ClassInquiryStatus): string {
  switch (status) {
    case '문의 완료':
      return 'bg-[#F3F1EC] text-[#44403C] border-[#D6D3D1]';
    case '일정 조율 중':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
    case '수업 확정':
      return 'bg-[#ECFDF5] text-[#166534] border-[#BBF7D0]';
    case '수강 완료':
      return 'bg-[#3A5A40] text-white border-[#3A5A40]';
    case '취소':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#F3F1EC] text-[#44403C] border-[#D6D3D1]';
  }
}

function getDefaultInquiryDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  return d.toISOString().split('T')[0];
}

function getDDayBadge(dateStr: string): { label: string; tone: string } | null {
  if (!DATE_REGEX.test(dateStr)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return { label: '오늘 수업', tone: 'text-[#92400E] bg-[#FEF3C7]' };
  if (diff > 0 && diff <= 14) return { label: `D-${diff}`, tone: 'text-[#3A5A40] bg-[#ECFDF5]' };
  if (diff > 14) return { label: `D-${diff}`, tone: 'text-[#57534E] bg-[#F3F1EC]' };
  return { label: '지난 일정', tone: 'text-[#78716C] bg-[#F3F1EC]' };
}

const ADMIN_MEMO_TEMPLATES = [
  '수강료 및 커리큘럼 안내를 완료했습니다.',
  '희망 날짜와 시간으로 클래스 일정이 확정되었습니다.',
  '앞치마와 포장 상자는 공방에 준비되어 있습니다. 편한 복장으로 오시면 됩니다.',
];

export function AdminPage({ onBackToStorefront }: AdminPageProps) {
  const {
    user,
    authReady,
    isAdmin,
    adminCheckLoading,
    authError,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('inquiries');
  const [recipesCount, setRecipesCount] = useState(INITIAL_RECIPE_BOOK.length);
  const [blogPostsCount, setBlogPostsCount] = useState(INITIAL_ATELIER_BLOG_POSTS.length);
  const [siteVisitsCount, setSiteVisitsCount] = useState<number | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);

  // Admin: Inquiries state
  const [inquiries, setInquiries] = useState<FirestoreInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'전체' | ClassInquiryStatus>('전체');
  const [classTypeFilter, setClassTypeFilter] = useState<'전체' | ClassTypeOption>('전체');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [editApplicantName, setEditApplicantName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editStatus, setEditStatus] = useState<ClassInquiryStatus>('문의 완료');
  const [editPreferredDate, setEditPreferredDate] = useState('');
  const [editClassType, setEditClassType] = useState<ClassTypeOption>('원데이 클래스 (개인/지인)');
  const [editGroupSize, setEditGroupSize] = useState(GROUP_OPTIONS[0]);
  const [editNotes, setEditNotes] = useState('');
  const [editAdminMemo, setEditAdminMemo] = useState('');
  const [savingInquiry, setSavingInquiry] = useState(false);
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState<string | null>(null);

  const [showNewInquiryModal, setShowNewInquiryModal] = useState(false);
  const [creatingInquiry, setCreatingInquiry] = useState(false);
  const [importingNotionOrders, setImportingNotionOrders] = useState(false);
  const [newInquiry, setNewInquiry] = useState({
    applicantName: '',
    phone: '',
    email: '',
    classType: '원데이 클래스 (개인/지인)' as ClassTypeOption,
    preferredDate: getDefaultInquiryDate(),
    groupSize: GROUP_OPTIONS[0],
    notes: '',
    adminMemo: '',
    status: '문의 완료' as ClassInquiryStatus,
  });

  // Admin: Products state
  const [products, setProducts] = useState<FirestoreProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [seedingProducts, setSeedingProducts] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<FirestoreProduct> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Admin: Admins & Users state
  const [adminRoles, setAdminRoles] = useState<FirestoreAdminRole[]>([]);
  const [usersList, setUsersList] = useState<FirestoreUserRecord[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmDeleteAdminUid, setConfirmDeleteAdminUid] = useState<string | null>(null);

  // Customer MyPage state
  const [myInquiries, setMyInquiries] = useState<FirestoreInquiry[]>([]);
  const [myInquiriesLoading, setMyInquiriesLoading] = useState(true);
  const [editingMyInquiryId, setEditingMyInquiryId] = useState<string | null>(null);
  const [myEditDate, setMyEditDate] = useState('');
  const [myEditNotes, setMyEditNotes] = useState('');
  const [savingMyInquiry, setSavingMyInquiry] = useState(false);

  // Subscribe to Firestore collections based on role
  useEffect(() => {
    if (!authReady || adminCheckLoading || !user) return;

    if (isAdmin) {
      setInquiriesLoading(true);
      const qInq = query(collection(db, 'classInquiries'), orderBy('createdAt', 'desc'));
      const unsubInq = onSnapshot(
        qInq,
        (snapshot) => {
          const rows = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FirestoreInquiry, 'id'>),
          }));
          rows.sort((a, b) => {
            const dateCompare = (b.preferredDate || '').localeCompare(a.preferredDate || '');
            if (dateCompare !== 0) return dateCompare;
            const ta = a.createdAt?.toMillis() ?? 0;
            const tb = b.createdAt?.toMillis() ?? 0;
            return tb - ta;
          });
          setInquiries(rows);
          setInquiriesLoading(false);
        },
        (error) => {
          setInquiriesLoading(false);
          handleFirestoreError(error, OperationType.LIST, 'classInquiries');
        }
      );

      setProductsLoading(true);
      const qProd = query(collection(db, 'products'), orderBy('sortOrder', 'asc'));
      const unsubProd = onSnapshot(
        qProd,
        (snapshot) => {
          const rows = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FirestoreProduct, 'id'>),
          }));
          setProducts(rows);
          setProductsLoading(false);
        },
        (error) => {
          setProductsLoading(false);
          handleFirestoreError(error, OperationType.LIST, 'products');
        }
      );

      const unsubAdmins = onSnapshot(
        collection(db, 'admins'),
        (snapshot) => {
          const rows = snapshot.docs.map((d) => d.data() as FirestoreAdminRole);
          setAdminRoles(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'admins');
        }
      );

      const unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snapshot) => {
          const rows = snapshot.docs.map((d) => d.data() as FirestoreUserRecord);
          rows.sort((a, b) => {
            const ta = a.lastLoginAt?.toMillis() ?? 0;
            const tb = b.lastLoginAt?.toMillis() ?? 0;
            return tb - ta;
          });
          setUsersList(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'users');
        }
      );

      void Promise.all([
        getCountFromServer(collection(db, 'siteVisits')),
        getCountFromServer(collection(db, 'recipes')),
        getCountFromServer(collection(db, 'blogPosts')),
      ])
        .then(([visitsSnap, recipesSnap, blogSnap]) => {
          setSiteVisitsCount(visitsSnap.data().count);
          if (recipesSnap.data().count > 0) {
            setRecipesCount(recipesSnap.data().count);
          }
          if (blogSnap.data().count > 0) {
            setBlogPostsCount(blogSnap.data().count);
          }
        })
        .catch(() => {
          // Detailed error surfaced if admin opens individual tabs
        });

      return () => {
        unsubInq();
        unsubProd();
        unsubAdmins();
        unsubUsers();
      };
    }

    // Regular signed-in user: listen only to own inquiries
    setMyInquiriesLoading(true);
    const qMine = query(
      collection(db, 'classInquiries'),
      where('authorUid', '==', user.uid)
    );
    const unsubMine = onSnapshot(
      qMine,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreInquiry, 'id'>),
        }));
        rows.sort((a, b) => {
          const dateCompare = (b.preferredDate || '').localeCompare(a.preferredDate || '');
          if (dateCompare !== 0) return dateCompare;
          const ta = a.createdAt?.toMillis() ?? 0;
          const tb = b.createdAt?.toMillis() ?? 0;
          return tb - ta;
        });
        setMyInquiries(rows);
        setMyInquiriesLoading(false);
      },
      (error) => {
        setMyInquiriesLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'classInquiries');
      }
    );

    return () => unsubMine();
  }, [authReady, adminCheckLoading, user, isAdmin]);

  const selectedInquiry = useMemo(
    () => inquiries.find((item) => item.id === selectedInquiryId) ?? null,
    [inquiries, selectedInquiryId]
  );

  useEffect(() => {
    if (!selectedInquiry) return;
    setEditApplicantName(selectedInquiry.applicantName || '');
    setEditPhone(selectedInquiry.phone || '');
    setEditEmail(selectedInquiry.email || '');
    setEditStatus(selectedInquiry.status);
    setEditPreferredDate(selectedInquiry.preferredDate);
    setEditClassType(selectedInquiry.classType);
    setEditGroupSize(selectedInquiry.groupSize);
    setEditNotes(selectedInquiry.notes || '');
    setEditAdminMemo(selectedInquiry.adminMemo || '');
    setConfirmDeleteInquiryId(null);
  }, [selectedInquiry]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== '전체' && item.status !== statusFilter) return false;
      if (classTypeFilter !== '전체' && item.classType !== classTypeFilter) return false;
      if (!q) return true;
      return (
        item.applicantName.toLowerCase().includes(q) ||
        item.inquiryNumber.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.adminMemo || '').toLowerCase().includes(q)
      );
    });
  }, [inquiries, statusFilter, classTypeFilter, searchQuery]);

  // Auto-select first visible inquiry when none is selected
  useEffect(() => {
    if (inquiriesLoading) return;
    if (filteredInquiries.length === 0) return;
    if (!selectedInquiryId || !filteredInquiries.some((i) => i.id === selectedInquiryId)) {
      setSelectedInquiryId(filteredInquiries[0].id);
    }
  }, [inquiriesLoading, filteredInquiries, selectedInquiryId]);

  const inquiryMetrics = useMemo(() => {
    return {
      total: inquiries.length,
      pending: inquiries.filter(
        (i) => i.status === '문의 완료' || i.status === '일정 조율 중'
      ).length,
      confirmed: inquiries.filter((i) => i.status === '수업 확정').length,
      completed: inquiries.filter((i) => i.status === '수강 완료').length,
    };
  }, [inquiries]);

  const notifySuccess = (msg: string) => {
    setErrorFeedback(null);
    setStatusFeedback(msg);
  };

  const notifyError = (msg: string) => {
    setStatusFeedback(null);
    setErrorFeedback(msg);
  };

  const handleSaveInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;

    const cleanName = clampString(editApplicantName, 60);
    const cleanPhone = clampString(editPhone, 30);
    const cleanEmail = clampString(editEmail, 120);

    if (!cleanName || cleanPhone.length < 5) {
      notifyError('신청자 성함과 정확한 연락처(5자 이상)를 입력해 주세요.');
      return;
    }

    if (!DATE_REGEX.test(editPreferredDate.trim())) {
      notifyError('희망 날짜는 YYYY-MM-DD 형식이어야 합니다.');
      return;
    }

    setSavingInquiry(true);
    const path = `classInquiries/${selectedInquiry.id}`;
    try {
      await updateDoc(doc(db, 'classInquiries', selectedInquiry.id), {
        applicantName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        status: editStatus,
        preferredDate: editPreferredDate.trim(),
        classType: editClassType,
        groupSize: clampString(editGroupSize || GROUP_OPTIONS[0], 60),
        notes: clampString(editNotes, 1000),
        adminMemo: clampString(editAdminMemo, 1000),
        updatedAt: serverTimestamp(),
      });
      notifySuccess(`문의(${selectedInquiry.inquiryNumber}) 변경사항이 저장되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingInquiry(false);
    }
  };

  const openNewInquiryModal = () => {
    setNewInquiry({
      applicantName: '',
      phone: '',
      email: '',
      classType: '원데이 클래스 (개인/지인)',
      preferredDate: getDefaultInquiryDate(),
      groupSize: GROUP_OPTIONS[0],
      notes: '',
      adminMemo: '',
      status: '문의 완료',
    });
    setShowNewInquiryModal(true);
  };

  const handleCreateInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const cleanName = clampString(newInquiry.applicantName, 60);
    const cleanPhone = clampString(newInquiry.phone, 30);
    const cleanEmail = clampString(newInquiry.email, 120);
    const cleanNotes = clampString(newInquiry.notes, 1000);
    const cleanAdminMemo = clampString(newInquiry.adminMemo, 1000);

    if (!cleanName || cleanPhone.length < 5) {
      notifyError('신청자 성함과 연락처(5자 이상)를 입력해 주세요.');
      return;
    }
    if (!DATE_REGEX.test(newInquiry.preferredDate.trim())) {
      notifyError('수업 희망 날짜를 선택해 주세요.');
      return;
    }

    const now = new Date();
    const inquiryNumber = `CL-${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

    setCreatingInquiry(true);
    try {
      const created = await addDoc(collection(db, 'classInquiries'), {
        inquiryNumber,
        authorUid: user.uid,
        applicantName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        classType: newInquiry.classType,
        preferredDate: newInquiry.preferredDate.trim(),
        groupSize: clampString(newInquiry.groupSize || GROUP_OPTIONS[0], 60),
        notes: cleanNotes,
        ...(cleanAdminMemo ? { adminMemo: cleanAdminMemo } : {}),
        status: newInquiry.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowNewInquiryModal(false);
      setStatusFilter('전체');
      setClassTypeFilter('전체');
      setSelectedInquiryId(created.id);
      notifySuccess(`새 클래스 문의(${inquiryNumber})가 등록되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'classInquiries');
    } finally {
      setCreatingInquiry(false);
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    const path = `classInquiries/${id}`;
    try {
      await deleteDoc(doc(db, 'classInquiries', id));
      if (selectedInquiryId === id) {
        setSelectedInquiryId(null);
      }
      setConfirmDeleteInquiryId(null);
      notifySuccess('선택한 클래스 문의가 삭제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const missingNotionOrders = useMemo(
    () => NOTION_ORDER_BOARD_INQUIRIES.filter((n) => !inquiries.some((i) => i.id === n.id)),
    [inquiries]
  );

  const handleImportNotionOrders = async (silent = false) => {
    if (!user || !isAdmin || missingNotionOrders.length === 0) return;
    setImportingNotionOrders(true);
    try {
      const batch = writeBatch(db);
      missingNotionOrders.forEach((item) => {
        batch.set(doc(db, 'classInquiries', item.id), {
          inquiryNumber: item.inquiryNumber,
          authorUid: user.uid,
          applicantName: clampString(item.applicantName, 60),
          phone: clampString(item.phone, 30),
          email: clampString(item.email, 120),
          classType: item.classType,
          preferredDate: item.preferredDate,
          groupSize: clampString(item.groupSize, 60),
          notes: clampString(item.notes, 1000),
          adminMemo: clampString(item.adminMemo, 1000),
          status: item.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      try {
        localStorage.setItem('urim_notion_orders_imported_v1', '1');
      } catch {
        // Ignore storage restrictions
      }
      if (!silent) {
        notifySuccess(
          `노션 주문보드 내역 ${missingNotionOrders.length}건이 클래스 문의 관리로 이관되었습니다.`
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'classInquiries');
    } finally {
      setImportingNotionOrders(false);
    }
  };

  useEffect(() => {
    if (!authReady || adminCheckLoading || !isAdmin || !user || inquiriesLoading) return;
    if (missingNotionOrders.length === 0) return;
    let alreadyAutoImported = false;
    try {
      alreadyAutoImported = localStorage.getItem('urim_notion_orders_imported_v1') === '1';
    } catch {
      alreadyAutoImported = false;
    }
    if (alreadyAutoImported) return;
    try {
      localStorage.setItem('urim_notion_orders_imported_v1', '1');
    } catch {
      // Ignore storage restrictions
    }
    void handleImportNotionOrders(true);
  }, [authReady, adminCheckLoading, isAdmin, user, inquiriesLoading, missingNotionOrders.length]);

  const handleSeedDefaultProducts = async () => {
    setSeedingProducts(true);
    try {
      const batch = writeBatch(db);
      BAKERY_PRODUCTS.forEach((item, index) => {
        const docRef = doc(db, 'products', item.id);
        batch.set(docRef, {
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
          sortOrder: index + 1,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      notifySuccess(`기본 메뉴 ${BAKERY_PRODUCTS.length}종이 공방 카탈로그에 등록되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    } finally {
      setSeedingProducts(false);
    }
  };

  const openNewProductForm = () => {
    setIsNewProduct(true);
    setEditingProduct({
      id: `menu-${Date.now()}`,
      name: '',
      englishSubtitle: '',
      category: '쌀 케이크',
      shortSpec: '',
      description: '',
      craftNote: '',
      leadTime: '상시 클래스 문의 가능',
      deliveryType: '원데이 · 정규 클래스 진행',
      image: IMAGES.pureWhiteCake,
      imageAlt: '',
      isGlutenFree: true,
      isVegan: false,
      isVisible: true,
      sortOrder: products.length + 1,
    });
  };

  const openEditProductForm = (product: FirestoreProduct) => {
    setIsNewProduct(false);
    setEditingProduct({
      ...product,
      image: resolveProductImage(product.id, product.image),
    });
  };

  const staleBuiltinProducts = useMemo(
    () => products.filter((p) => resolveProductImage(p.id, p.image) !== p.image),
    [products]
  );

  const missingBuiltinProducts = useMemo(() => {
    if (products.length === 0) return [];
    return BAKERY_PRODUCTS.filter((b) => !products.some((p) => p.id === b.id));
  }, [products]);

  const handleSyncMissingBuiltinProducts = async (silent = false) => {
    if (missingBuiltinProducts.length === 0) return;
    setSeedingProducts(true);
    try {
      const batch = writeBatch(db);
      missingBuiltinProducts.forEach((item) => {
        const index = BAKERY_PRODUCTS.findIndex((b) => b.id === item.id);
        batch.set(doc(db, 'products', item.id), {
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
          sortOrder: index >= 0 ? index + 1 : products.length + 1,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      try {
        localStorage.setItem('urim_sync_rice_dacquoise_v1', '1');
      } catch {
        // Ignore storage restrictions
      }
      if (!silent) {
        notifySuccess(
          `신규 기본 메뉴 ${missingBuiltinProducts.length}종이 공방 카탈로그 DB에 추가되었습니다.`
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    } finally {
      setSeedingProducts(false);
    }
  };

  useEffect(() => {
    if (!authReady || adminCheckLoading || !isAdmin || !user || productsLoading) return;
    if (!missingBuiltinProducts.some((p) => p.id === 'rice-dacquoise')) return;
    let alreadySynced = false;
    try {
      alreadySynced = localStorage.getItem('urim_sync_rice_dacquoise_v1') === '1';
    } catch {
      alreadySynced = false;
    }
    if (alreadySynced) return;
    try {
      localStorage.setItem('urim_sync_rice_dacquoise_v1', '1');
    } catch {
      // Ignore storage restrictions
    }
    void handleSyncMissingBuiltinProducts(true);
  }, [authReady, adminCheckLoading, isAdmin, user, productsLoading, missingBuiltinProducts]);

  const handleSyncBuiltinImages = async () => {
    if (staleBuiltinProducts.length === 0) return;
    setSeedingProducts(true);
    try {
      const batch = writeBatch(db);
      staleBuiltinProducts.forEach((prod) => {
        const matched = BAKERY_PRODUCTS.find((b) => b.id === prod.id);
        batch.update(doc(db, 'products', prod.id), {
          image: resolveProductImage(prod.id, prod.image),
          imageAlt: clampString(matched?.imageAlt || prod.imageAlt, 200),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      notifySuccess(`메뉴 ${staleBuiltinProducts.length}종의 최신 이미지가 DB에 반영되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'products');
    } finally {
      setSeedingProducts(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const rawId = (editingProduct.id || `menu-${Date.now()}`).trim();
    const safeId = VALID_ID_REGEX.test(rawId) ? rawId : `menu-${Date.now()}`;

    const name = clampString(editingProduct.name || '', 80);
    const englishSubtitle = clampString(
      editingProduct.englishSubtitle || name || 'Rice Bakery',
      100
    );
    const shortSpec = clampString(editingProduct.shortSpec || '', 120);
    const description = clampString(editingProduct.description || '', 500);
    const craftNote = clampString(editingProduct.craftNote || '', 200);
    const leadTime = clampString(editingProduct.leadTime || '상시 클래스 문의 가능', 80);
    const deliveryType = clampString(
      editingProduct.deliveryType || '원데이 · 정규 클래스 진행',
      80
    );
    const image = clampString(editingProduct.image || IMAGES.pureWhiteCake, 300);
    const imageAlt = clampString(editingProduct.imageAlt || name, 200);
    const sortOrder = Math.min(1000, Math.max(0, Number(editingProduct.sortOrder ?? 1)));

    if (!name || !shortSpec || !description || !craftNote) {
      notifyError('메뉴명, 규격, 설명, 재료·특징을 모두 입력해 주세요.');
      return;
    }

    setSavingProduct(true);
    const path = `products/${safeId}`;
    try {
      await setDoc(doc(db, 'products', safeId), {
        name,
        englishSubtitle,
        category: (editingProduct.category as ProductCategory) || '쌀 케이크',
        shortSpec,
        description,
        craftNote,
        leadTime,
        deliveryType,
        image,
        imageAlt,
        isGlutenFree: Boolean(editingProduct.isGlutenFree),
        isVegan: Boolean(editingProduct.isVegan),
        isVisible: editingProduct.isVisible !== false,
        sortOrder,
        updatedAt: serverTimestamp(),
      });
      setEditingProduct(null);
      notifySuccess(isNewProduct ? '새 메뉴가 등록되었습니다.' : '메뉴 정보가 수정되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductVisibility = async (product: FirestoreProduct) => {
    const path = `products/${product.id}`;
    try {
      await updateDoc(doc(db, 'products', product.id), {
        name: clampString(product.name, 80),
        englishSubtitle: clampString(product.englishSubtitle, 100),
        category: product.category,
        shortSpec: clampString(product.shortSpec, 120),
        description: clampString(product.description, 500),
        craftNote: clampString(product.craftNote, 200),
        leadTime: clampString(product.leadTime, 80),
        deliveryType: clampString(product.deliveryType, 80),
        image: clampString(product.image, 300),
        imageAlt: clampString(product.imageAlt, 200),
        isGlutenFree: Boolean(product.isGlutenFree),
        isVegan: Boolean(product.isVegan),
        isVisible: !product.isVisible,
        sortOrder: product.sortOrder,
        updatedAt: serverTimestamp(),
      });
      notifySuccess(
        !product.isVisible
          ? `"${product.name}" 메뉴가 카탈로그에 공개되었습니다.`
          : `"${product.name}" 메뉴가 비공개로 전환되었습니다.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const path = `products/${id}`;
    try {
      await deleteDoc(doc(db, 'products', id));
      setConfirmDeleteProductId(null);
      notifySuccess('메뉴가 카탈로그에서 삭제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    const uid = newAdminUid.trim();
    const email = clampString(newAdminEmail, 120);

    if (!uid || !VALID_ID_REGEX.test(uid)) {
      notifyError('올바른 Firebase 사용자 UID를 입력해 주세요.');
      return;
    }
    if (!email || !email.includes('@')) {
      notifyError('올바른 관리자 이메일 주소를 입력해 주세요.');
      return;
    }

    setSavingAdmin(true);
    const path = `admins/${uid}`;
    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      notifySuccess(`${email} 계정에 공방 관리자 권한이 부여되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    const path = `admins/${uid}`;
    try {
      await deleteDoc(doc(db, 'admins', uid));
      setConfirmDeleteAdminUid(null);
      notifySuccess('추가 관리자 권한이 해제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveMyInquiry = async (e: FormEvent, inquiry: FirestoreInquiry) => {
    e.preventDefault();
    if (!DATE_REGEX.test(myEditDate.trim())) {
      notifyError('희망 날짜 형식을 확인해 주세요.');
      return;
    }
    setSavingMyInquiry(true);
    const path = `classInquiries/${inquiry.id}`;
    try {
      await updateDoc(doc(db, 'classInquiries', inquiry.id), {
        preferredDate: myEditDate.trim(),
        notes: clampString(myEditNotes, 1000),
        updatedAt: serverTimestamp(),
      });
      setEditingMyInquiryId(null);
      notifySuccess('문의 내용이 수정되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingMyInquiry(false);
    }
  };

  // 1. Auth Initialization State
  if (!authReady || adminCheckLoading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 max-w-sm w-full text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#3A5A40] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-serif text-lg font-semibold">계정 정보를 확인하고 있습니다</p>
          <p className="text-xs text-[#78716C]">잠시만 기다려 주세요.</p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated View
  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex flex-col">
        <header className="bg-white border-b border-[#E7E5E0] h-16 px-5 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3 text-sm">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-[#1C1917] hover:text-[#3A5A40] transition-colors cursor-pointer"
            >
              <SafeImage
                src={STUDIO_INFO.logoImage}
                alt="우림하우스 로고"
                className="w-8 h-8 rounded-full object-contain bg-white border border-[#E7E5E0] p-1 shrink-0"
              />
              <span>우림하우스</span>
            </button>
            <ChevronRight className="w-4 h-4 text-[#A8A29E]" aria-hidden="true" />
            <span className="text-[#57534E] font-medium">관리페이지</span>
          </div>
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>공방 홈으로</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E7E5E0] rounded-2xl p-8 space-y-6">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-2">
                우림하우스 관리 및 마이페이지
              </p>
              <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">
                Google 계정으로 로그인하세요
              </h1>
              <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
                관리자 계정으로 로그인하면 클래스 문의 관리, 메뉴 카탈로그 편집, 관리자 권한 설정 화면으로 바로 이동합니다. 일반 회원은 본인의 클래스 문의 내역을 확인·수정할 수 있습니다.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] rounded-lg px-4 py-3 text-xs"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
            >
              <span>Google 계정으로 로그인</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // 3. Non-admin Signed-in User View (My Page)
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex flex-col">
        <header className="bg-white border-b border-[#E7E5E0] h-16 px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm min-w-0">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-[#1C1917] hover:text-[#3A5A40] whitespace-nowrap cursor-pointer"
            >
              <SafeImage
                src={STUDIO_INFO.logoImage}
                alt="우림하우스 로고"
                className="w-8 h-8 rounded-full object-contain bg-white border border-[#E7E5E0] p-1 shrink-0"
              />
              <span>우림하우스</span>
            </button>
            <ChevronRight className="w-4 h-4 text-[#A8A29E] shrink-0" aria-hidden="true" />
            <span className="text-[#57534E] font-medium truncate">내 클래스 문의</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>공방 홈</span>
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>로그아웃</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[960px] w-full mx-auto px-5 sm:px-8 py-10 space-y-6">
          <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#3A5A40] mb-1">로그인 계정 · 일반 회원</p>
              <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">
                {user.displayName || '회원'}님의 클래스 문의 내역
              </h1>
              <p className="text-xs text-[#78716C] mt-1">{user.email}</p>
            </div>
            <div className="text-xs text-[#57534E] bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg px-4 py-3 max-w-xs leading-relaxed">
              공방 전체 관리 기능은 지정된 공방 관리자 계정으로 로그인 시 활성화됩니다.
            </div>
          </div>

          {statusFeedback && (
            <div className="bg-[#ECFDF5] border border-[#BBF7D0] text-[#166534] rounded-lg px-4 py-3 text-sm flex items-center justify-between">
              <span>{statusFeedback}</span>
              <button type="button" onClick={() => setStatusFeedback(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorFeedback && (
            <div className="bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] rounded-lg px-4 py-3 text-sm flex items-center justify-between">
              <span>{errorFeedback}</span>
              <button type="button" onClick={() => setErrorFeedback(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {myInquiriesLoading ? (
            <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center text-sm text-[#78716C]">
              접수된 클래스 문의를 불러오는 중입니다...
            </div>
          ) : myInquiries.length === 0 ? (
            <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center space-y-4">
              <p className="font-serif text-lg font-semibold text-[#1C1917]">
                접수된 클래스 문의가 아직 없습니다
              </p>
              <p className="text-sm text-[#57534E]">
                공방 홈페이지의 클래스 문의 양식을 통해 원하는 일정과 수업을 남겨보세요.
              </p>
              <button
                type="button"
                onClick={onBackToStorefront}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
              >
                클래스 문의하러 가기
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myInquiries.map((inq) => {
                const locked = inq.status === '수강 완료' || inq.status === '취소';
                const isEditing = editingMyInquiryId === inq.id;
                return (
                  <div
                    key={inq.id}
                    className="bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="font-serif text-base font-semibold text-[#1C1917] tabular-nums">
                          {inq.inquiryNumber}
                        </span>
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 border rounded ${statusStyle(
                            inq.status
                          )}`}
                        >
                          {inq.status}
                        </span>
                      </div>
                      <span className="text-xs text-[#78716C] tabular-nums">
                        접수일 {formatTimestamp(inq.createdAt)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg p-4">
                      <div>
                        <p className="text-xs text-[#78716C]">클래스 형태</p>
                        <p className="font-medium text-[#1C1917] mt-0.5">{inq.classType}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#78716C]">희망 수업일</p>
                        <p className="font-medium text-[#1C1917] mt-0.5 tabular-nums">
                          {inq.preferredDate}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#78716C]">인원 · 구분</p>
                        <p className="font-medium text-[#1C1917] mt-0.5">{inq.groupSize}</p>
                      </div>
                    </div>

                    {inq.notes && (
                      <div className="text-sm text-[#44403C]">
                        <p className="text-xs text-[#78716C] mb-1">문의 내용</p>
                        <p className="whitespace-pre-wrap leading-relaxed">{inq.notes}</p>
                      </div>
                    )}

                    {inq.adminMemo && (
                      <div className="bg-[#F3F1EC] border border-[#E7E5E0] rounded-lg p-4 text-sm">
                        <p className="text-xs font-medium text-[#3A5A40] mb-1">공방 답변 메모</p>
                        <p className="text-[#1C1917] whitespace-pre-wrap leading-relaxed">
                          {inq.adminMemo}
                        </p>
                      </div>
                    )}

                    {!locked && !isEditing && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMyInquiryId(inq.id);
                            setMyEditDate(inq.preferredDate);
                            setMyEditNotes(inq.notes || '');
                          }}
                          className="text-xs font-medium text-[#3A5A40] hover:underline underline-offset-4 cursor-pointer"
                        >
                          희망 날짜 또는 문의 내용 수정하기
                        </button>
                      </div>
                    )}

                    {isEditing && (
                      <form
                        onSubmit={(e) => void handleSaveMyInquiry(e, inq)}
                        className="pt-4 border-t border-[#E7E5E0] space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#1C1917] mb-1">
                              희망 수업일
                            </label>
                            <input
                              type="date"
                              required
                              value={myEditDate}
                              onChange={(e) => setMyEditDate(e.target.value)}
                              className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg tabular-nums"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            문의 내용
                          </label>
                          <textarea
                            rows={3}
                            value={myEditNotes}
                            onChange={(e) => setMyEditNotes(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingMyInquiry}
                            className="px-4 py-2 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer"
                          >
                            {savingMyInquiry ? '저장 중...' : '수정 저장'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMyInquiryId(null)}
                            className="px-4 py-2 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                          >
                            취소
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  // 4. Full Admin Management Workspace
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex flex-col">
      {/* SaaS Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E7E5E0] h-16 px-5 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-sm min-w-0">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-[#1C1917] hover:text-[#3A5A40] whitespace-nowrap cursor-pointer"
          >
            <SafeImage
              src={STUDIO_INFO.logoImage}
              alt="우림하우스 로고"
              className="w-8 h-8 rounded-full object-contain bg-white border border-[#E7E5E0] p-1 shrink-0"
            />
            <span>우림하우스</span>
          </button>
          <ChevronRight className="w-4 h-4 text-[#A8A29E] shrink-0" aria-hidden="true" />
          <span className="font-medium text-[#3A5A40] whitespace-nowrap">공방 관리페이지</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-xs text-[#57534E]">{user.email}</span>
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>공방 홈으로</span>
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>로그아웃</span>
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 py-8 flex flex-col lg:flex-row gap-8">
        {/* Left Operational Sidebar */}
        <aside className="lg:w-60 shrink-0 space-y-6">
          <nav aria-label="관리 메뉴" className="bg-white border border-[#E7E5E0] rounded-xl p-2 space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab('inquiries')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'inquiries'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#44403C] hover:bg-[#F3F1EC]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>클래스 문의 관리</span>
              </span>
              <span className="text-xs tabular-nums opacity-80">{inquiries.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'products'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#44403C] hover:bg-[#F3F1EC]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Package className="w-4 h-4" aria-hidden="true" />
                <span>메뉴 카탈로그</span>
              </span>
              <span className="text-xs tabular-nums opacity-80">
                {products.length > 0 ? products.length : BAKERY_PRODUCTS.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('recipes')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'recipes'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#44403C] hover:bg-[#F3F1EC]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>레시피 북</span>
              </span>
              <span className="text-xs tabular-nums opacity-80">
                {recipesCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('blog')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'blog'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#44403C] hover:bg-[#F3F1EC]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Feather className="w-4 h-4" aria-hidden="true" />
                <span>공방의 하루</span>
              </span>
              <span className="text-xs tabular-nums opacity-80">{blogPostsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'stats'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#44403C] hover:bg-[#F3F1EC]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BarChart3 className="w-4 h-4" aria-hidden="true" />
                <span>접속 통계</span>
              </span>
              {siteVisitsCount !== null && (
                <span className="text-xs tabular-nums opacity-80">
                  {siteVisitsCount.toLocaleString('ko-KR')}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admins')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'admins'
                  ? 'bg-[#3A5A40] text-white'
                  : 'text-[#44403C] hover:bg-[#F3F1EC]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Shield className="w-4 h-4" aria-hidden="true" />
                <span>관리자 · 회원</span>
              </span>
              <span className="text-xs tabular-nums opacity-80">{usersList.length}</span>
            </button>
          </nav>

          <div className="bg-[#F3F1EC] border border-[#E7E5E0] rounded-xl p-4 text-xs text-[#57534E] space-y-2 leading-relaxed">
            <p className="font-medium text-[#1C1917]">실시간 데이터베이스 연동</p>
            <p>
              접수된 클래스 문의와 수정된 메뉴 카탈로그는 공방 홈페이지에 즉시 반영됩니다.
            </p>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 space-y-6">
          {statusFeedback && (
            <div
              role="status"
              className="bg-[#ECFDF5] border border-[#BBF7D0] text-[#166534] rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{statusFeedback}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusFeedback(null)}
                aria-label="알림 닫기"
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorFeedback && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4"
            >
              <span>{errorFeedback}</span>
              <button
                type="button"
                onClick={() => setErrorFeedback(null)}
                aria-label="오류 닫기"
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 1: CLASS INQUIRIES */}
          {activeTab === 'inquiries' && (
            <div className="space-y-6">
              {/* Tab Header */}
              <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                    클래스 문의 내용 관리
                  </h2>
                  <p className="text-xs text-[#57534E] mt-1">
                    온라인·전화·DM으로 접수된 클래스 문의 내용과 희망 일정, 상담 답변 메모를 실시간으로 관리합니다.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {missingNotionOrders.length > 0 && (
                    <button
                      type="button"
                      disabled={importingNotionOrders}
                      onClick={() => void handleImportNotionOrders(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg transition-colors cursor-pointer"
                    >
                      <Database className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
                      <span>
                        {importingNotionOrders
                          ? '이관 중...'
                          : `노션 주문보드 불러오기 (${missingNotionOrders.length}건)`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openNewInquiryModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>새 클래스 문의 등록</span>
                  </button>
                </div>
              </div>

              {/* Summary Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 bg-white border border-[#E7E5E0] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E7E5E0]">
                <div className="p-5">
                  <p className="text-xs text-[#78716C]">전체 클래스 문의</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                    {inquiryMetrics.total}건
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#78716C]">확인 · 일정 조율 중</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#92400E] tabular-nums">
                    {inquiryMetrics.pending}건
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#78716C]">수업 확정</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#3A5A40] tabular-nums">
                    {inquiryMetrics.confirmed}건
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#78716C]">수강 완료</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                    {inquiryMetrics.completed}건
                  </p>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="bg-white border border-[#E7E5E0] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['전체', ...INQUIRY_STATUSES] as const).map((st) => {
                    const active = statusFilter === st;
                    const count =
                      st === '전체'
                        ? inquiries.length
                        : inquiries.filter((i) => i.status === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer tabular-nums ${
                          active
                            ? 'bg-[#3A5A40] text-white'
                            : 'bg-[#F3F1EC] text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
                  <select
                    aria-label="클래스 과정 필터"
                    value={classTypeFilter}
                    onChange={(e) =>
                      setClassTypeFilter(e.target.value as '전체' | ClassTypeOption)
                    }
                    className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
                  >
                    <option value="전체">전체 클래스 과정</option>
                    {CLASS_TYPES.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ))}
                  </select>

                  <div className="relative w-full sm:w-64">
                    <Search
                      className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="이름, 연락처, 문의 내용 검색"
                      className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
                    />
                  </div>
                </div>
              </div>

              {/* Inquiries Master-Detail */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 bg-white border border-[#E7E5E0] rounded-xl overflow-hidden">
                  {inquiriesLoading ? (
                    <div className="p-10 text-center text-sm text-[#78716C]">
                      문의 내역을 불러오는 중입니다...
                    </div>
                  ) : filteredInquiries.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className="font-serif text-base font-semibold text-[#1C1917]">
                        조건에 해당하는 클래스 문의가 없습니다
                      </p>
                      <p className="text-xs text-[#78716C]">
                        {inquiries.length === 0
                          ? '고객이 홈페이지에서 문의를 남기거나 상단 "새 클래스 문의 등록"으로 직접 등록할 수 있습니다.'
                          : '상태 필터 또는 검색어를 변경해 보세요.'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E7E5E0]">
                      {filteredInquiries.map((inq) => {
                        const isSelected = selectedInquiryId === inq.id;
                        const dDay = getDDayBadge(inq.preferredDate);
                        return (
                          <button
                            key={inq.id}
                            type="button"
                            onClick={() => setSelectedInquiryId(inq.id)}
                            className={`w-full text-left p-5 transition-colors cursor-pointer block ${
                              isSelected ? 'bg-[#F3F1EC]' : 'hover:bg-[#FAF9F6]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-sm text-[#1C1917] truncate">
                                  {inq.applicantName}
                                </span>
                                <span className="text-xs text-[#78716C] tabular-nums shrink-0">
                                  {inq.inquiryNumber}
                                </span>
                                {dDay && (
                                  <span
                                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded tabular-nums shrink-0 ${dDay.tone}`}
                                  >
                                    {dDay.label}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] font-medium px-2 py-0.5 border rounded shrink-0 ${statusStyle(
                                  inq.status
                                )}`}
                              >
                                {inq.status}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#57534E] tabular-nums">
                              <span>희망일 {inq.preferredDate}</span>
                              <span>·</span>
                              <span>{inq.classType}</span>
                              <span>·</span>
                              <span>{inq.groupSize}</span>
                              <span>·</span>
                              <span>{inq.phone}</span>
                            </div>

                            {inq.notes && (
                              <p className="mt-2.5 text-xs text-[#44403C] line-clamp-2 leading-relaxed flex items-start gap-1.5">
                                <MessageSquare
                                  className="w-3.5 h-3.5 text-[#78716C] mt-0.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{inq.notes}</span>
                              </p>
                            )}

                            {inq.adminMemo && (
                              <p className="mt-1.5 text-[11px] text-[#3A5A40] line-clamp-1 font-medium">
                                공방 메모: {inq.adminMemo}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Inquiry Detail / Editor Panel */}
                <div className="xl:col-span-5 bg-white border border-[#E7E5E0] rounded-xl p-6">
                  {!selectedInquiry ? (
                    <div className="py-12 text-center space-y-2">
                      <p className="font-serif text-base font-semibold text-[#1C1917]">
                        문의를 선택해 주세요
                      </p>
                      <p className="text-xs text-[#78716C]">
                        왼쪽 목록에서 문의를 클릭하면 문의 내용 수정, 진행 상태 변경 및 관리자 메모를 저장할 수 있습니다.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleSaveInquiry(e)} className="space-y-4">
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E7E5E0]">
                        <div>
                          <p className="text-xs text-[#3A5A40] font-medium tabular-nums">
                            {selectedInquiry.inquiryNumber} · 접수 {formatTimestamp(selectedInquiry.createdAt)}
                          </p>
                          <h2 className="font-serif text-xl font-semibold text-[#1C1917] mt-1">
                            {selectedInquiry.applicantName}님 문의 관리
                          </h2>
                          <p className="text-xs text-[#57534E] mt-1 tabular-nums">
                            {selectedInquiry.phone}
                            {selectedInquiry.email ? ` · ${selectedInquiry.email}` : ''}
                          </p>
                        </div>

                        {confirmDeleteInquiryId === selectedInquiry.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteInquiry(selectedInquiry.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#991B1B] rounded-lg cursor-pointer"
                            >
                              삭제 확인
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteInquiryId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] rounded-lg cursor-pointer"
                            >
                              취소
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteInquiryId(selectedInquiry.id)}
                            aria-label="문의 삭제"
                            className="p-2 text-[#78716C] hover:text-[#991B1B] rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                          진행 상태
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {INQUIRY_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setEditStatus(st)}
                              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                editStatus === st
                                  ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                                  : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E5E0] hover:border-[#3A5A40]/50'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                            신청자 성함
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={60}
                            value={editApplicantName}
                            onChange={(e) => setEditApplicantName(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                            연락처
                          </label>
                          <input
                            type="tel"
                            required
                            maxLength={30}
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                          이메일
                        </label>
                        <input
                          type="email"
                          maxLength={120}
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="example@gmail.com"
                          className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                            수업 희망일
                          </label>
                          <input
                            type="date"
                            required
                            value={editPreferredDate}
                            onChange={(e) => setEditPreferredDate(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                            인원 · 과정 구분
                          </label>
                          <select
                            value={editGroupSize}
                            onChange={(e) => setEditGroupSize(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                          >
                            {editGroupSize && !GROUP_OPTIONS.includes(editGroupSize) && (
                              <option value={editGroupSize}>{editGroupSize}</option>
                            )}
                            {GROUP_OPTIONS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                          희망 클래스 형태
                        </label>
                        <select
                          value={editClassType}
                          onChange={(e) => setEditClassType(e.target.value as ClassTypeOption)}
                          className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                        >
                          {CLASS_TYPES.map((ct) => (
                            <option key={ct} value={ct}>
                              {ct}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                          신청자 문의 내용
                        </label>
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="수강 희망 품목, 알레르기·선호 시간대 등 문의 내용을 기록·정리하세요."
                          className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                          관리자 상담 메모 (수강생 마이페이지에도 안내 표시)
                        </label>
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={editAdminMemo}
                          onChange={(e) => setEditAdminMemo(e.target.value)}
                          placeholder="수강료 안내, 일정 확정 시간, 준비 사항 등을 기록하세요."
                          className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ADMIN_MEMO_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl}
                              type="button"
                              onClick={() =>
                                setEditAdminMemo((prev) =>
                                  prev.trim() ? `${prev.trim()}\n${tpl}` : tpl
                                )
                              }
                              className="text-[11px] px-2 py-1 rounded bg-[#F3F1EC] hover:bg-[#E7E5E0] text-[#57534E] transition-colors cursor-pointer"
                            >
                              + {tpl.slice(0, 14)}…
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={savingInquiry}
                        className="w-full py-3 px-5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {savingInquiry ? '저장 중...' : '변경사항 저장하기'}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* New Class Inquiry Modal */}
              {showNewInquiryModal && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/60 backdrop-blur-[2px]"
                  onClick={() => setShowNewInquiryModal(false)}
                >
                  <div
                    className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 shadow-xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between pb-4 border-b border-[#E7E5E0]">
                      <div>
                        <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                          새 클래스 문의 등록
                        </h3>
                        <p className="text-xs text-[#57534E] mt-0.5">
                          전화, 인스타그램 DM, 공방 방문으로 접수된 문의를 바로 등록합니다.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowNewInquiryModal(false)}
                        aria-label="닫기"
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[#57534E] hover:bg-[#E7E5E0] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={(e) => void handleCreateInquiry(e)} className="mt-5 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            신청자 성함 *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={60}
                            value={newInquiry.applicantName}
                            onChange={(e) =>
                              setNewInquiry({ ...newInquiry, applicantName: e.target.value })
                            }
                            placeholder="홍길동"
                            className="w-full px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            연락처 *
                          </label>
                          <input
                            type="tel"
                            required
                            maxLength={30}
                            value={newInquiry.phone}
                            onChange={(e) =>
                              setNewInquiry({ ...newInquiry, phone: e.target.value })
                            }
                            placeholder="010-0000-0000"
                            className="w-full px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            이메일
                          </label>
                          <input
                            type="email"
                            maxLength={120}
                            value={newInquiry.email}
                            onChange={(e) =>
                              setNewInquiry({ ...newInquiry, email: e.target.value })
                            }
                            placeholder="honggildong@gmail.com"
                            className="w-full px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            진행 상태
                          </label>
                          <select
                            value={newInquiry.status}
                            onChange={(e) =>
                              setNewInquiry({
                                ...newInquiry,
                                status: e.target.value as ClassInquiryStatus,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          >
                            {INQUIRY_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            수업 희망일 *
                          </label>
                          <input
                            type="date"
                            required
                            value={newInquiry.preferredDate}
                            onChange={(e) =>
                              setNewInquiry({ ...newInquiry, preferredDate: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            인원 · 과정 구분
                          </label>
                          <select
                            value={newInquiry.groupSize}
                            onChange={(e) =>
                              setNewInquiry({ ...newInquiry, groupSize: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          >
                            {GROUP_OPTIONS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          희망 클래스 형태
                        </label>
                        <select
                          value={newInquiry.classType}
                          onChange={(e) =>
                            setNewInquiry({
                              ...newInquiry,
                              classType: e.target.value as ClassTypeOption,
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                        >
                          {CLASS_TYPES.map((ct) => (
                            <option key={ct} value={ct}>
                              {ct}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          신청자 문의 내용
                        </label>
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={newInquiry.notes}
                          onChange={(e) =>
                            setNewInquiry({ ...newInquiry, notes: e.target.value })
                          }
                          placeholder="원하시는 메뉴(예: 쌀 에그타르트, 순수화이트 케이크), 요청사항 등을 입력하세요."
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          관리자 상담 메모 (선택)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={newInquiry.adminMemo}
                          onChange={(e) =>
                            setNewInquiry({ ...newInquiry, adminMemo: e.target.value })
                          }
                          placeholder="상담 내용, 확정 시간 등 안내 메모"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div className="pt-4 border-t border-[#E7E5E0] flex justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setShowNewInquiryModal(false)}
                          className="px-4 py-2.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                        >
                          취소
                        </button>
                        <button
                          type="submit"
                          disabled={creatingInquiry}
                          className="px-5 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          {creatingInquiry ? '등록 중...' : '문의 등록하기'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRODUCTS CATALOG */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                    베이킹 메뉴 카탈로그 관리
                  </h2>
                  <p className="text-xs text-[#57534E] mt-1">
                    카탈로그 메뉴 추가·수정, 노출 순서 및 공개/비공개 상태를 관리합니다.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {missingBuiltinProducts.length > 0 && (
                    <button
                      type="button"
                      disabled={seedingProducts}
                      onClick={() => void handleSyncMissingBuiltinProducts(false)}
                      className="px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg transition-colors cursor-pointer"
                    >
                      {seedingProducts
                        ? '추가 중...'
                        : `신규 메뉴 DB 추가 (${missingBuiltinProducts.length}종)`}
                    </button>
                  )}
                  {staleBuiltinProducts.length > 0 && (
                    <button
                      type="button"
                      disabled={seedingProducts}
                      onClick={() => void handleSyncBuiltinImages()}
                      className="px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg transition-colors cursor-pointer"
                    >
                      {seedingProducts ? '동기화 중...' : '최신 메뉴 이미지 DB 반영'}
                    </button>
                  )}
                  {products.length === 0 && (
                    <button
                      type="button"
                      disabled={seedingProducts}
                      onClick={() => void handleSeedDefaultProducts()}
                      className="px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg transition-colors cursor-pointer"
                    >
                      {seedingProducts
                        ? '불러오는 중...'
                        : `기본 메뉴 ${BAKERY_PRODUCTS.length}종 불러오기`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openNewProductForm}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>새 메뉴 등록</span>
                  </button>
                </div>
              </div>

              {productsLoading ? (
                <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center text-sm text-[#78716C]">
                  메뉴 카탈로그를 불러오는 중입니다...
                </div>
              ) : products.length === 0 ? (
                <div className="bg-white border border-[#E7E5E0] rounded-xl p-10 text-center space-y-4">
                  <p className="font-serif text-lg font-semibold text-[#1C1917]">
                    데이터베이스에 등록된 메뉴가 아직 없습니다
                  </p>
                  <p className="text-sm text-[#57534E] max-w-md mx-auto">
                    현재 홈페이지에는 기본 메뉴 {BAKERY_PRODUCTS.length}종이 표시되고 있습니다. 위의 &lsquo;기본 메뉴 {BAKERY_PRODUCTS.length}종 불러오기&rsquo; 버튼을 누르면 기존 메뉴를 데이터베이스로 가져와 바로 편집·순서 변경을 하실 수 있습니다.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-[#E7E5E0] rounded-xl divide-y divide-[#E7E5E0]">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F3F1EC] border border-[#E7E5E0] shrink-0">
                          <SafeImage
                            src={resolveProductImage(prod.id, prod.image)}
                            alt={prod.imageAlt}
                            fallbackLabel={prod.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                            <span className="tabular-nums font-medium text-[#3A5A40]">
                              #{prod.sortOrder}
                            </span>
                            <span>·</span>
                            <span>{prod.category}</span>
                            <span>·</span>
                            <span className={prod.isVisible ? 'text-[#166534]' : 'text-[#991B1B]'}>
                              {prod.isVisible ? '공개 중' : '비공개'}
                            </span>
                          </div>
                          <h3 className="font-serif text-base font-semibold text-[#1C1917] mt-0.5 truncate">
                            {prod.name}
                          </h3>
                          <p className="text-xs text-[#57534E] truncate">{prod.shortSpec}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleProductVisibility(prod)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#44403C] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors cursor-pointer"
                        >
                          {prod.isVisible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>숨기기</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>공개</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProductForm(prod)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
                        >
                          편집
                        </button>

                        {confirmDeleteProductId === prod.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(prod.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#991B1B] rounded-lg cursor-pointer"
                            >
                              삭제 확인
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProductId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] rounded-lg cursor-pointer"
                            >
                              취소
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProductId(prod.id)}
                            aria-label={`${prod.name} 삭제`}
                            className="p-2 text-[#78716C] hover:text-[#991B1B] rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Product Edit / Create Modal */}
              {editingProduct && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/60 backdrop-blur-[2px]"
                  onClick={() => setEditingProduct(null)}
                >
                  <div
                    className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 shadow-xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E7E5E0]">
                      <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                        {isNewProduct ? '새 메뉴 등록' : '메뉴 정보 수정'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        aria-label="닫기"
                        className="w-8 h-8 rounded-full bg-white border border-[#E7E5E0] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={(e) => void handleSaveProduct(e)} className="mt-6 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            메뉴명 *
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProduct.name || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, name: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            영문 부제 *
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProduct.englishSubtitle || ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                englishSubtitle: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            카테고리 *
                          </label>
                          <select
                            value={editingProduct.category || '쌀 케이크'}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                category: e.target.value as ProductCategory,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          >
                            <option value="쌀 케이크">쌀 케이크</option>
                            <option value="쌀 빵">쌀 빵</option>
                            <option value="쌀 디저트">쌀 디저트</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            노출 순서
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={1000}
                            value={editingProduct.sortOrder ?? 1}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                sortOrder: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            진행 형태
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProduct.deliveryType || ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                deliveryType: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            구성 및 규격 *
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProduct.shortSpec || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, shortSpec: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1C1917] mb-1">
                            문의 일정 안내 *
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProduct.leadTime || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, leadTime: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          재료 · 특징 노트 *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProduct.craftNote || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, craftNote: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          상세 설명 *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editingProduct.description || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, description: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          공방 이미지 선택 또는 경로 입력
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {IMAGE_PRESETS.map((preset) => (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() =>
                                setEditingProduct({ ...editingProduct, image: preset.value })
                              }
                              className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
                                editingProduct.image === preset.value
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
                          required
                          value={editingProduct.image || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, image: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1C1917] mb-1">
                          이미지 대체 설명 (Alt) *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProduct.imageAlt || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, imageAlt: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#E7E5E0] rounded-lg"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-6 pt-2 text-sm">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(editingProduct.isGlutenFree)}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                isGlutenFree: e.target.checked,
                              })
                            }
                          />
                          <span>글루텐 프리 지향</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(editingProduct.isVegan)}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                isVegan: e.target.checked,
                              })
                            }
                          />
                          <span>비건 발효</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingProduct.isVisible !== false}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                isVisible: e.target.checked,
                              })
                            }
                          />
                          <span>카탈로그 공개</span>
                        </label>
                      </div>

                      <div className="pt-4 border-t border-[#E7E5E0] flex justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(null)}
                          className="px-4 py-2.5 text-xs font-medium text-[#57534E] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                        >
                          취소
                        </button>
                        <button
                          type="submit"
                          disabled={savingProduct}
                          className="px-5 py-2.5 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg cursor-pointer"
                        >
                          {savingProduct ? '저장 중...' : '메뉴 저장하기'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2.5: RECIPE BOOK */}
          {activeTab === 'recipes' && (
            <RecipeBookTab
              onNotifySuccess={notifySuccess}
              onNotifyError={notifyError}
              onCountChange={setRecipesCount}
            />
          )}

          {/* TAB 2.6: ATELIER BLOG ("공방의 하루") */}
          {activeTab === 'blog' && (
            <AtelierBlogTab
              onNotifySuccess={notifySuccess}
              onNotifyError={notifyError}
              onCountChange={setBlogPostsCount}
            />
          )}

          {/* TAB 2.7: TRAFFIC ANALYTICS ("접속 통계") */}
          {activeTab === 'stats' && (
            <TrafficStatsTab
              onNotifySuccess={notifySuccess}
              onNotifyError={notifyError}
              onTotalCountChange={setSiteVisitsCount}
            />
          )}

          {/* TAB 3: ADMINS & USERS */}
          {activeTab === 'admins' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Admin list & add form */}
                <div className="lg:col-span-6 bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                      관리자 권한 계정
                    </h2>
                    <p className="text-xs text-[#57534E] mt-1">
                      기본 공방 관리자 외에 함께 운영할 관리자를 추가하거나 해제할 수 있습니다.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {BOOTSTRAPPED_ADMIN_EMAILS.map((email) => (
                      <div
                        key={email}
                        className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg px-4 py-3 flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="font-medium text-[#1C1917] truncate">{email}</span>
                        <span className="text-xs font-medium text-[#3A5A40] shrink-0">
                          기본 대표 관리자
                        </span>
                      </div>
                    ))}

                    {adminRoles.map((admin) => (
                      <div
                        key={admin.uid}
                        className="bg-white border border-[#E7E5E0] rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#1C1917] truncate">{admin.email}</p>
                          <p className="text-xs text-[#78716C] truncate tabular-nums">
                            UID: {admin.uid}
                          </p>
                        </div>

                        {confirmDeleteAdminUid === admin.uid ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleRemoveAdmin(admin.uid)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#991B1B] rounded cursor-pointer"
                            >
                              해제 확인
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdminUid(null)}
                              className="px-2.5 py-1 text-xs font-medium text-[#57534E] bg-[#F3F1EC] rounded cursor-pointer"
                            >
                              취소
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAdminUid(admin.uid)}
                            className="text-xs text-[#991B1B] hover:underline shrink-0 cursor-pointer"
                          >
                            권한 해제
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => void handleAddAdmin(e)}
                    className="pt-4 border-t border-[#E7E5E0] space-y-3"
                  >
                    <p className="text-xs font-medium text-[#1C1917] flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
                      <span>새 관리자 직접 추가</span>
                    </p>
                    <input
                      type="text"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="사용자 UID (오른쪽 회원 목록에서 선택 가능)"
                      className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                    />
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="관리자 이메일 (example@gmail.com)"
                      className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={savingAdmin}
                      className="w-full py-2.5 px-4 text-xs font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
                    >
                      {savingAdmin ? '등록 중...' : '관리자 권한 부여'}
                    </button>
                  </form>
                </div>

                {/* Signed-in Users Directory */}
                <div className="lg:col-span-6 bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                        방문 로그인 회원 목록
                      </h2>
                      <p className="text-xs text-[#57534E] mt-1">
                        Google 로그인을 완료한 회원 기록입니다. 선택 시 관리자 추가 양식에 자동 입력됩니다.
                      </p>
                    </div>
                    <Users className="w-5 h-5 text-[#3A5A40]" aria-hidden="true" />
                  </div>

                  {usersList.length === 0 ? (
                    <p className="text-xs text-[#78716C] py-8 text-center">
                      아직 로그인한 회원이 없습니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E7E5E0] border border-[#E7E5E0] rounded-lg">
                      {usersList.map((u) => (
                        <div
                          key={u.uid}
                          className="p-3.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#1C1917] truncate">
                              {u.displayName} ({u.email})
                            </p>
                            <p className="text-[#78716C] truncate mt-0.5 tabular-nums">
                              최근 접속 {formatTimestamp(u.lastLoginAt)} · UID {u.uid}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setNewAdminUid(u.uid);
                              setNewAdminEmail(u.email);
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium text-[#3A5A40] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded shrink-0 cursor-pointer"
                          >
                            선택
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
