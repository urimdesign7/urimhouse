import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Check, Clock, Mail, MapPin, MessageSquare, Send } from 'lucide-react';
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  STUDIO_INFO,
  type ClassInquiryRecord,
  type ClassInquiryStatus,
  type ClassTypeOption,
} from '../data/bakeryData';
import { useAuth } from '../contexts/AuthContext';
import { clampString, db, handleFirestoreError, OperationType } from '../firebase';

const GROUP_OPTIONS = [
  '1인 프라이빗 클래스',
  '2인 동반 클래스',
  '3~4인 소그룹 클래스',
  '단체',
  '창업 · 심화 과정 상담',
];

interface OrderReservationSectionProps {
  preselectedItem: { category: string; name: string } | null;
  onClearPreselect: () => void;
  onOpenAdminPage: () => void;
}

interface FirestoreInquiryItem {
  id: string;
  inquiryNumber: string;
  applicantName: string;
  classType: ClassTypeOption;
  preferredDate: string;
  groupSize: string;
  notes: string;
  adminMemo?: string;
  status: ClassInquiryStatus;
  createdAt?: Timestamp | null;
}

function getMinDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toISOString().split('T')[0];
}

function getDefaultDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  return d.toISOString().split('T')[0];
}

function calcDaysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  const diff = target.getTime() - today.getTime();
  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)));
}

export function OrderReservationSection({
  preselectedItem,
  onClearPreselect,
  onOpenAdminPage,
}: OrderReservationSectionProps) {
  const { user, authReady, signInWithGoogle } = useAuth();

  const [applicantName, setApplicantName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [classType, setClassType] = useState<ClassTypeOption>('원데이 클래스 (개인/지인)');
  const [preferredDate, setPreferredDate] = useState(getDefaultDateString);
  const [groupSize, setGroupSize] = useState(GROUP_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mailTriggered, setMailTriggered] = useState(false);

  const [inquiries, setInquiries] = useState<FirestoreInquiryItem[]>([]);
  const [totalInquiriesCount, setTotalInquiriesCount] = useState(0);
  const [justSubmittedInquiry, setJustSubmittedInquiry] =
    useState<ClassInquiryRecord | null>(null);

  useEffect(() => {
    if (!preselectedItem) return;
    setNotes((prev) => {
      const mention = `${preselectedItem.name} 클래스 문의`;
      if (!prev.trim()) return mention;
      if (prev.includes(preselectedItem.name)) return prev;
      return `${prev.trim()} / ${mention}`;
    });
    onClearPreselect();
  }, [preselectedItem, onClearPreselect]);

  // Listen to signed-in user's own inquiries
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setInquiries([]);
      setTotalInquiriesCount(0);
      return;
    }

    const q = query(collection(db, 'classInquiries'), where('authorUid', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreInquiryItem, 'id'>),
        }));
        rows.sort((a, b) => {
          const dateCompare = (b.preferredDate || '').localeCompare(a.preferredDate || '');
          if (dateCompare !== 0) return dateCompare;
          const ta = a.createdAt?.toMillis() ?? 0;
          const tb = b.createdAt?.toMillis() ?? 0;
          return tb - ta;
        });
        setTotalInquiriesCount(rows.length);
        setInquiries(rows.slice(0, 1));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'classInquiries');
      }
    );

    return () => unsub();
  }, [authReady, user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = clampString(applicantName, 60);
    const trimmedPhone = clampString(phone, 30);

    if (!trimmedName || trimmedPhone.length < 5) {
      setErrorMsg('신청자 성함과 정확한 연락처를 입력해 주세요.');
      return;
    }

    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(preferredDate)) {
      setErrorMsg('수업 희망 날짜를 올바르게 선택해 주세요.');
      return;
    }

    const days = calcDaysUntil(preferredDate);
    if (days < 2) {
      setErrorMsg('재료 준비와 일정 조율을 위해 최소 2일 이후 날짜를 선택해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await signInWithGoogle();
        if (!activeUser) {
          setErrorMsg(
            '클래스 문의 접수를 위해 Google 로그인이 필요합니다. 입력하신 내용은 그대로 유지됩니다.'
          );
          return;
        }
      }

      if (!activeUser.emailVerified) {
        setErrorMsg('이메일 인증이 완료된 Google 계정으로 다시 로그인해 주세요.');
        return;
      }

      const now = new Date();
      const inquiryNumber = `CL-${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

      const cleanEmail = clampString(email, 120);
      const cleanGroupSize = clampString(groupSize || GROUP_OPTIONS[0], 60);
      const cleanNotes = clampString(notes, 1000);

      try {
        await addDoc(collection(db, 'classInquiries'), {
          inquiryNumber,
          authorUid: activeUser.uid,
          applicantName: trimmedName,
          phone: trimmedPhone,
          email: cleanEmail,
          classType,
          preferredDate,
          groupSize: cleanGroupSize,
          notes: cleanNotes,
          status: '문의 완료',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'classInquiries');
      }

      setJustSubmittedInquiry({
        inquiryNumber,
        applicantName: trimmedName,
        phone: trimmedPhone,
        email: cleanEmail,
        classType,
        preferredDate,
        daysUntilClass: days,
        groupSize: cleanGroupSize,
        notes: cleanNotes,
        status: '문의 완료',
        createdAt: now.toLocaleDateString('ko-KR'),
      });
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  const daysPreview = calcDaysUntil(preferredDate);

  return (
    <section id="order" className="py-20 sm:py-24 border-t border-[#E7E5E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Left Column: Class Inquiry Guide & Contact */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-3">
                클래스 문의
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight text-balance">
                원하시는 일정에 맞춰<br />소규모 베이킹 클래스를 엽니다
              </h2>
              <p className="mt-4 text-[15px] leading-[1.75] text-[#57534E]">
                희망하시는 날짜와 수업 형태를 남겨주시면 확인 후 개별 연락을 드려 커리큘럼, 수강료 및 상세 일정을 친절히 안내해 드립니다.
              </p>

              <div className="mt-8 space-y-5 border-t border-[#E7E5E0] pt-6 text-sm">
                <div className="flex items-start gap-3.5">
                  <Clock className="w-4 h-4 text-[#3A5A40] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[#1C1917]">사전 문의 안내</p>
                    <p className="text-[#57534E] mt-0.5 leading-relaxed">
                      원데이 클래스 1주 전 · 맞춤/정규 과정 2~3주 전 문의 권장 (최소 2일 전)
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <MapPin className="w-4 h-4 text-[#3A5A40] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[#1C1917]">수업 진행 및 준비물</p>
                    <p className="text-[#57534E] mt-0.5 leading-relaxed">
                      모든 재료·도구·포장 박스 공방 제공 · {STUDIO_INFO.partnerLocation} 연계 안내
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Mail className="w-4 h-4 text-[#3A5A40] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-[#1C1917]">직접 문의 채널</p>
                      <a
                        href={`mailto:${STUDIO_INFO.email}?subject=${encodeURIComponent('[우림하우스] 클래스 문의')}`}
                        onClick={() => setMailTriggered(true)}
                        aria-label="공방으로 메일 보내기"
                        title="메일 보내기"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#3A5A40] text-white hover:bg-[#2D4732] transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                    <p className="text-[#57534E] mt-0.5 leading-relaxed">
                      메일 보내기 아이콘을 누르면 공방 담당자 메일로 바로 연결됩니다.
                    </p>
                    {mailTriggered && (
                      <p className="text-xs text-[#3A5A40] mt-1">
                        메일 앱으로 연결했습니다. 메일 앱이 실행되지 않으면 오른쪽 클래스 문의 양식을 이용해 주세요.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Class Inquiry Tracker (Live Firestore for signed-in user) */}
            {user && inquiries.length > 0 && (
              <div className="bg-[#F3F1EC] border border-[#E7E5E0] rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h3 className="font-serif text-base font-semibold text-[#1C1917]">
                    최근 접수된 나의 클래스 문의
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenAdminPage}
                    className="text-xs font-medium text-[#3A5A40] hover:underline underline-offset-4 cursor-pointer"
                  >
                    전체 관리 ({totalInquiriesCount})
                  </button>
                </div>
                <div className="space-y-3">
                  {inquiries.slice(0, 1).map((inq) => (
                    <div
                      key={inq.id}
                      className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg p-4 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#1C1917] tabular-nums">
                          {inq.inquiryNumber}
                        </span>
                        <span className="text-xs font-medium text-[#3A5A40]">
                          {inq.status} · 희망일 {calcDaysUntil(inq.preferredDate)}일 후
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] mt-1.5 tabular-nums truncate">
                        희망일 {inq.preferredDate} · {inq.classType}
                        {inq.groupSize ? ` · ${inq.groupSize}` : ''}
                      </p>
                      {inq.notes && (
                        <p className="text-xs text-[#78716C] mt-1 truncate">
                          {inq.notes.split('\n')[0]}
                        </p>
                      )}
                      {inq.adminMemo && (
                        <p className="text-xs text-[#3A5A40] mt-2 pt-2 border-t border-[#E7E5E0] truncate">
                          공방 안내: {inq.adminMemo.split('\n')[0]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Class Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-6"
            >
              {justSubmittedInquiry && (
                <div
                  role="status"
                  className="bg-[#F3F1EC] border border-[#3A5A40]/30 rounded-xl p-5 flex items-start gap-3.5"
                >
                  <div className="w-8 h-8 rounded-full bg-[#3A5A40] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm">
                    <p className="font-serif font-semibold text-[#1C1917]">
                      클래스 문의가 접수되었습니다 ({justSubmittedInquiry.inquiryNumber})
                    </p>
                    <p className="text-[#57534E] mt-1 leading-relaxed">
                      {justSubmittedInquiry.applicantName}님, 희망하신 날짜({justSubmittedInquiry.preferredDate}) 확인 후 입력하신 연락처로 수업 일정 및 수강료 안내를 드리겠습니다.
                    </p>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] rounded-lg px-4 py-3 text-sm"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inquiry-name" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                    이름 <span className="text-[#3A5A40]">*</span>
                  </label>
                  <input
                    id="inquiry-name"
                    type="text"
                    required
                    maxLength={60}
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="홍길동"
                    className="w-full px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
                  />
                </div>
                <div>
                  <label htmlFor="inquiry-phone" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                    연락처 <span className="text-[#3A5A40]">*</span>
                  </label>
                  <input
                    id="inquiry-phone"
                    type="tel"
                    required
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010-0000-0000"
                    className="w-full px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inquiry-email" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                    이메일 (커리큘럼 안내 수신용)
                  </label>
                  <input
                    id="inquiry-email"
                    type="email"
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="honggildong@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
                  />
                </div>

                <div>
                  <label htmlFor="inquiry-date" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                    수업 희망 날짜 <span className="text-[#3A5A40]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="inquiry-date"
                      type="date"
                      required
                      min={getMinDateString()}
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40] tabular-nums"
                    />
                  </div>
                  <p className="mt-1 text-xs text-[#78716C] flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#3A5A40]" aria-hidden="true" />
                    <span>선택일 기준 {daysPreview}일 후 수업 희망</span>
                  </p>
                </div>
              </div>

              {/* Class Type */}
              <div>
                <span className="block text-sm font-medium text-[#1C1917] mb-2">
                  희망 클래스 형태
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      '원데이 클래스 (개인/지인)',
                      '쌀 베이킹 과정',
                      '쌀 구움과자 과정',
                      '출장 클래스',
                    ] as const
                  ).map((method) => {
                    const active = classType === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setClassType(method)}
                        className={`px-3.5 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                            : 'bg-[#FAF9F6] text-[#44403C] border-[#E7E5E0] hover:border-[#3A5A40]/50'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="group-size-select" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                  참여 인원 · 과정 구분
                </label>
                <select
                  id="group-size-select"
                  value={groupSize}
                  onChange={(e) => setGroupSize(e.target.value)}
                  className="w-full sm:w-auto px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40]"
                >
                  {GROUP_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inquiry-notes" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                  문의 내용 (희망 수업 주제 · 시간대 · 베이킹 경험 · 비건/알레르기 등)
                </label>
                <textarea
                  id="inquiry-notes"
                  rows={4}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="예: 주말 오전 11시 2인 원데이 클래스 희망, 베이킹 입문자입니다."
                  className="w-full px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg focus:outline-none focus:border-[#3A5A40] resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? '문의 접수 중...'
                    : user
                    ? '클래스 문의 접수하기'
                    : 'Google 로그인 후 문의 접수하기'}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
