import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Globe,
  Link2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
} from 'lucide-react';
import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  getSeoulDateString,
  VISIT_SOURCE_CATEGORIES,
  type SiteVisitRecord,
  type VisitDeviceType,
  type VisitSourceCategory,
} from '../utils/visitTracker';

interface TrafficStatsTabProps {
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
  onTotalCountChange?: (count: number) => void;
}

type PeriodFilter = 'all' | 'today' | '7d' | '30d';

const CHANNEL_SHARE_PRESETS: {
  id: string;
  label: string;
  utmSource: string;
  utmMedium: string;
  helper: string;
}[] = [
  {
    id: 'instagram',
    label: '인스타그램 프로필 링크',
    utmSource: 'instagram',
    utmMedium: 'social',
    helper: '인스타 인앱 브라우저에서도 100% 정확하게 집계됩니다.',
  },
  {
    id: 'youtube',
    label: '유튜브 채널 · 영상 설명란',
    utmSource: 'youtube',
    utmMedium: 'video',
    helper: '유튜브 소개글이나 고정 댓글 링크로 활용해 보세요.',
  },
  {
    id: 'naver',
    label: '네이버 블로그 · 플레이스',
    utmSource: 'naver',
    utmMedium: 'blog_place',
    helper: '네이버 플레이스 홈페이지 URL이나 블로그에 등록하세요.',
  },
  {
    id: 'kakao',
    label: '카카오톡 채널 · 오픈채팅',
    utmSource: 'kakao',
    utmMedium: 'messenger',
    helper: '카카오톡은 리퍼러를 숨기는 경우가 많아 이 링크가 효과적입니다.',
  },
];

function getOffsetSeoulDate(daysAgo: number): string {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  return getSeoulDateString(now);
}

function formatVisitDateTime(record: SiteVisitRecord): string {
  if (record.createdAt) {
    try {
      return record.createdAt.toDate().toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } catch {
      return record.visitDate;
    }
  }
  return record.visitDate;
}

function DeviceIcon({ device }: { device: VisitDeviceType }) {
  if (device === '모바일') return <Smartphone className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />;
  if (device === '태블릿') return <Tablet className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />;
  return <Monitor className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />;
}

export function TrafficStatsTab({
  onNotifySuccess,
  onNotifyError,
  onTotalCountChange,
}: TrafficStatsTabProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [visits, setVisits] = useState<SiteVisitRecord[]>([]);
  const [serverTotals, setServerTotals] = useState({
    allTime: 0,
    today: 0,
    last7Days: 0,
    thisMonth: 0,
  });

  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<'전체' | VisitSourceCategory>('전체');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      const todayStr = getSeoulDateString();
      const monthStr = todayStr.slice(0, 7);
      const sevenDaysAgoStr = getOffsetSeoulDate(6);

      try {
        const visitsCol = collection(db, 'siteVisits');
        const [allCountSnap, todayCountSnap, weekCountSnap, monthCountSnap, recentSnap] =
          await Promise.all([
            getCountFromServer(visitsCol),
            getCountFromServer(query(visitsCol, where('visitDate', '==', todayStr))),
            getCountFromServer(query(visitsCol, where('visitDate', '>=', sevenDaysAgoStr))),
            getCountFromServer(query(visitsCol, where('visitMonth', '==', monthStr))),
            getDocs(query(visitsCol, orderBy('createdAt', 'desc'), limit(500))),
          ]);

        const allCount = allCountSnap.data().count;
        setServerTotals({
          allTime: allCount,
          today: todayCountSnap.data().count,
          last7Days: weekCountSnap.data().count,
          thisMonth: monthCountSnap.data().count,
        });
        onTotalCountChange?.(allCount);

        const rows: SiteVisitRecord[] = recentSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SiteVisitRecord, 'id'>),
        }));
        setVisits(rows);

        if (isManualRefresh) {
          onNotifySuccess('접속 통계를 최신 상태로 새로고침했습니다.');
        }
      } catch (error) {
        onNotifyError('접속 통계를 불러오지 못했습니다.');
        handleFirestoreError(error, OperationType.LIST, 'siteVisits');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onNotifyError, onNotifySuccess, onTotalCountChange]
  );

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  const todayStr = getSeoulDateString();
  const sevenDaysAgoStr = getOffsetSeoulDate(6);
  const thirtyDaysAgoStr = getOffsetSeoulDate(29);

  const periodFilteredVisits = useMemo(() => {
    return visits.filter((v) => {
      if (periodFilter === 'today') return v.visitDate === todayStr;
      if (periodFilter === '7d') return v.visitDate >= sevenDaysAgoStr;
      if (periodFilter === '30d') return v.visitDate >= thirtyDaysAgoStr;
      return true;
    });
  }, [visits, periodFilter, todayStr, sevenDaysAgoStr, thirtyDaysAgoStr]);

  const sourceBreakdown = useMemo(() => {
    const counts = new Map<VisitSourceCategory, number>();
    VISIT_SOURCE_CATEGORIES.forEach((cat) => counts.set(cat, 0));
    periodFilteredVisits.forEach((v) => {
      const key = VISIT_SOURCE_CATEGORIES.includes(v.sourceCategory)
        ? v.sourceCategory
        : '기타 외부 유입';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    const total = periodFilteredVisits.length;
    return Array.from(counts.entries())
      .map(([category, count]) => ({
        category,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [periodFilteredVisits]);

  const topChannel = useMemo(() => {
    const first = sourceBreakdown[0];
    if (!first || first.count === 0) return null;
    return first;
  }, [sourceBreakdown]);

  const deviceBreakdown = useMemo(() => {
    const counts: Record<VisitDeviceType, number> = {
      모바일: 0,
      PC: 0,
      태블릿: 0,
    };
    periodFilteredVisits.forEach((v) => {
      if (v.deviceType in counts) {
        counts[v.deviceType] += 1;
      } else {
        counts.PC += 1;
      }
    });
    const total = periodFilteredVisits.length;
    return (['모바일', 'PC', '태블릿'] as VisitDeviceType[]).map((device) => ({
      device,
      count: counts[device],
      percent: total > 0 ? Math.round((counts[device] / total) * 100) : 0,
    }));
  }, [periodFilteredVisits]);

  const topReferrerHosts = useMemo(() => {
    const map = new Map<
      string,
      { host: string; category: VisitSourceCategory; count: number }
    >();
    periodFilteredVisits.forEach((v) => {
      const hostLabel =
        v.referrerHost === 'direct'
          ? '직접 입력 · 즐겨찾기'
          : v.utmSource
            ? `${v.referrerHost} (utm: ${v.utmSource})`
            : v.referrerHost;
      const existing = map.get(hostLabel);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(hostLabel, {
          host: hostLabel,
          category: v.sourceCategory,
          count: 1,
        });
      }
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [periodFilteredVisits]);

  const dailySeries = useMemo(() => {
    const days: { date: string; shortLabel: string; count: number }[] = [];
    const dateCounts = new Map<string, number>();
    visits.forEach((v) => {
      dateCounts.set(v.visitDate, (dateCounts.get(v.visitDate) ?? 0) + 1);
    });
    for (let i = 13; i >= 0; i -= 1) {
      const dateStr = getOffsetSeoulDate(i);
      days.push({
        date: dateStr,
        shortLabel: dateStr.slice(5).replace('-', '/'),
        count: dateCounts.get(dateStr) ?? 0,
      });
    }
    return days;
  }, [visits]);

  const maxDailyCount = useMemo(
    () => Math.max(1, ...dailySeries.map((d) => d.count)),
    [dailySeries]
  );

  const visibleLogs = useMemo(() => {
    const list =
      sourceFilter === '전체'
        ? periodFilteredVisits
        : periodFilteredVisits.filter((v) => v.sourceCategory === sourceFilter);
    return list.slice(0, 40);
  }, [periodFilteredVisits, sourceFilter]);

  const handleCopyChannelLink = async (
    id: string,
    utmSource: string,
    utmMedium: string
  ) => {
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const url = `${baseUrl}?utm_source=${encodeURIComponent(utmSource)}&utm_medium=${encodeURIComponent(utmMedium)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      onNotifySuccess('추적 가능한 공유 링크가 클립보드에 복사되었습니다.');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      onNotifyError('링크 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#3A5A40] mb-1">
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>방문자 및 유입 분석</span>
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#1C1917]">접속 통계</h2>
          <p className="text-xs text-[#57534E] mt-1">
            방문자 수와 유입 경로(네이버·인스타그램·유튜브·구글·직접 접속 등)를 세션당 1회 기준으로 집계합니다.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => void loadAnalytics(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] border border-[#D6D3D1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#3A5A40] ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? '불러오는 중...' : '새로고침'}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7E5E0] rounded-xl p-5">
          <p className="text-xs text-[#78716C]">누적 총 방문</p>
          <p className="font-serif text-2xl font-semibold text-[#1C1917] mt-1 tabular-nums">
            {loading ? '-' : serverTotals.allTime.toLocaleString('ko-KR')}
          </p>
          <p className="text-[11px] text-[#78716C] mt-1">전체 기간 누적 세션</p>
        </div>

        <div className="bg-white border border-[#E7E5E0] rounded-xl p-5">
          <p className="text-xs text-[#78716C]">오늘 방문</p>
          <p className="font-serif text-2xl font-semibold text-[#3A5A40] mt-1 tabular-nums">
            {loading ? '-' : serverTotals.today.toLocaleString('ko-KR')}
          </p>
          <p className="text-[11px] text-[#78716C] mt-1 tabular-nums">{todayStr} 기준</p>
        </div>

        <div className="bg-white border border-[#E7E5E0] rounded-xl p-5">
          <p className="text-xs text-[#78716C]">최근 7일 방문</p>
          <p className="font-serif text-2xl font-semibold text-[#1C1917] mt-1 tabular-nums">
            {loading ? '-' : serverTotals.last7Days.toLocaleString('ko-KR')}
          </p>
          <p className="text-[11px] text-[#78716C] mt-1 tabular-nums">
            이번 달 {loading ? '-' : serverTotals.thisMonth.toLocaleString('ko-KR')}회
          </p>
        </div>

        <div className="bg-white border border-[#E7E5E0] rounded-xl p-5">
          <p className="text-xs text-[#78716C]">최다 유입 경로</p>
          <p className="font-serif text-2xl font-semibold text-[#1C1917] mt-1 truncate">
            {loading ? '-' : topChannel ? topChannel.category : '집계 대기'}
          </p>
          <p className="text-[11px] text-[#78716C] mt-1 tabular-nums">
            {loading
              ? '불러오는 중'
              : topChannel
                ? `선택 기간의 ${topChannel.percent}% (${topChannel.count}회)`
                : '방문 기록이 쌓이면 표시됩니다'}
          </p>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: '전체 (최근 500건)' },
              { id: 'today', label: '오늘' },
              { id: '7d', label: '최근 7일' },
              { id: '30d', label: '최근 30일' },
            ] as { id: PeriodFilter; label: string }[]
          ).map((tab) => {
            const active = periodFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriodFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                    : 'bg-[#FAF9F6] text-[#44403C] border-[#E7E5E0] hover:border-[#3A5A40]/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#57534E] tabular-nums">
          분석 대상 <span className="font-medium text-[#1C1917]">{periodFilteredVisits.length}</span>건
        </p>
      </div>

      {/* Breakdown Grid: Referrer Sources + 14-Day Trend & Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Source Breakdown */}
        <div className="lg:col-span-6 bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">유입 경로별 비중</h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                채널을 클릭하면 아래 방문 목록에서 해당 경로만 필터링합니다.
              </p>
            </div>
            {sourceFilter !== '전체' && (
              <button
                type="button"
                onClick={() => setSourceFilter('전체')}
                className="text-xs font-medium text-[#3A5A40] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                전체 보기
              </button>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-9 rounded-lg bg-[#F3F1EC] animate-pulse" />
              ))}
            </div>
          ) : periodFilteredVisits.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#78716C] border border-dashed border-[#E7E5E0] rounded-xl">
              선택한 기간에 집계된 방문 기록이 아직 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {sourceBreakdown.map((item) => {
                const isSelected = sourceFilter === item.category;
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() =>
                      setSourceFilter((prev) =>
                        prev === item.category ? '전체' : item.category
                      )
                    }
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F3F1EC] border-[#3A5A40]'
                        : 'bg-[#FAF9F6] border-transparent hover:border-[#E7E5E0]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#1C1917]">{item.category}</span>
                      <span className="text-[#57534E] tabular-nums">
                        {item.count}회 · {item.percent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E7E5E0] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#3A5A40] transition-all duration-300"
                        style={{ width: `${item.count > 0 ? Math.max(4, item.percent) : 0}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 14-Day Daily Trend + Devices */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                  최근 14일 일별 방문 추이
                </h3>
                <p className="text-xs text-[#78716C] mt-0.5">한국 표준시(KST) 기준</p>
              </div>
            </div>

            {loading ? (
              <div className="h-40 rounded-lg bg-[#F3F1EC] animate-pulse" />
            ) : (
              <div className="pt-4">
                <div className="h-36 flex items-end gap-1.5 border-b border-[#E7E5E0] pb-2">
                  {dailySeries.map((day) => {
                    const heightPct =
                      day.count > 0 ? Math.max(10, Math.round((day.count / maxDailyCount) * 100)) : 4;
                    const isToday = day.date === todayStr;
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count}회 방문`}
                        className="flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0"
                      >
                        <span className="text-[10px] text-[#57534E] tabular-nums leading-none">
                          {day.count > 0 ? day.count : ''}
                        </span>
                        <div
                          className={`w-full rounded-t transition-all ${
                            day.count === 0
                              ? 'bg-[#E7E5E0]'
                              : isToday
                                ? 'bg-[#3A5A40]'
                                : 'bg-[#3A5A40]/70'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-1 pt-2 text-[10px] text-[#78716C] tabular-nums">
                  <span>{dailySeries[0]?.shortLabel}</span>
                  <span>{dailySeries[6]?.shortLabel}</span>
                  <span className="font-medium text-[#3A5A40]">오늘 ({dailySeries[13]?.shortLabel})</span>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">접속 기기 비율</h3>
            <div className="grid grid-cols-3 gap-3">
              {deviceBreakdown.map((d) => (
                <div
                  key={d.device}
                  className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E7E5E0] space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
                    <DeviceIcon device={d.device} />
                    <span>{d.device}</span>
                  </div>
                  <p className="font-serif text-lg font-semibold text-[#1C1917] tabular-nums">
                    {d.percent}%
                  </p>
                  <p className="text-[11px] text-[#78716C] tabular-nums">{d.count}회</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top Referrer Hosts + Channel UTM Link Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#3A5A40]" aria-hidden="true" />
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">상세 유입 출처 순위</h3>
          </div>

          {topReferrerHosts.length === 0 ? (
            <p className="text-xs text-[#78716C] py-6 text-center">
              아직 집계된 상세 유입 도메인이 없습니다.
            </p>
          ) : (
            <div className="divide-y divide-[#E7E5E0]">
              {topReferrerHosts.map((row) => (
                <div
                  key={row.host}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#1C1917] truncate">{row.host}</p>
                    <p className="text-[11px] text-[#78716C]">{row.category}</p>
                  </div>
                  <span className="font-medium text-[#3A5A40] tabular-nums shrink-0">
                    {row.count}회
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E7E5E0] rounded-xl p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#3A5A40]" aria-hidden="true" />
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                채널별 유입 추적 링크 복사
              </h3>
            </div>
            <p className="text-xs text-[#78716C] mt-1">
              인스타그램이나 카카오톡 인앱 브라우저는 출처 정보를 숨기는 경우가 있습니다. 아래 전용 링크를 프로필이나 공지에 붙여넣으면 유입 경로가 정확히 구분됩니다.
            </p>
          </div>

          <div className="space-y-2.5">
            {CHANNEL_SHARE_PRESETS.map((preset) => {
              const isCopied = copiedId === preset.id;
              return (
                <div
                  key={preset.id}
                  className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E7E5E0] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#1C1917]">{preset.label}</p>
                    <p className="text-[11px] text-[#78716C] truncate">{preset.helper}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyChannelLink(preset.id, preset.utmSource, preset.utmMedium)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCopied
                        ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                        : 'bg-white text-[#1C1917] border-[#D6D3D1] hover:border-[#3A5A40]'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>링크 복사</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Visits Log Table */}
      <div className="bg-white border border-[#E7E5E0] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E5E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">최근 방문 기록</h3>
            <p className="text-xs text-[#78716C]">
              {sourceFilter === '전체'
                ? '최신 40건의 접속 이력을 시간순으로 표시합니다.'
                : `'${sourceFilter}' 채널로 유입된 최신 접속 기록입니다.`}
            </p>
          </div>
          {sourceFilter !== '전체' && (
            <button
              type="button"
              onClick={() => setSourceFilter('전체')}
              className="text-xs font-medium text-[#3A5A40] hover:underline self-start sm:self-auto cursor-pointer"
            >
              필터 해제
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-2.5">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 rounded bg-[#F3F1EC] animate-pulse" />
            ))}
          </div>
        ) : visibleLogs.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#78716C]">
            표시할 방문 기록이 없습니다. 홈페이지에 방문이 발생하면 이곳에 자동으로 기록됩니다.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E7E5E0] text-[#57534E]">
                  <th className="py-3 px-4 font-medium whitespace-nowrap">접속 일시</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">유입 경로</th>
                  <th className="py-3 px-4 font-medium">상세 출처 · 도메인</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">캠페인 (UTM)</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">기기</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E0]">
                {visibleLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="py-3 px-4 text-[#57534E] tabular-nums whitespace-nowrap">
                      {formatVisitDateTime(row)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#1C1917] whitespace-nowrap">
                      {row.sourceCategory}
                    </td>
                    <td className="py-3 px-4 text-[#44403C] max-w-[260px] truncate">
                      {row.referrerHost === 'direct'
                        ? '직접 접속'
                        : row.referrerUrl || row.referrerHost}
                    </td>
                    <td className="py-3 px-4 text-[#78716C] whitespace-nowrap">
                      {row.utmSource
                        ? [row.utmSource, row.utmMedium, row.utmCampaign].filter(Boolean).join(' / ')
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-[#57534E] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <DeviceIcon device={row.deviceType} />
                        <span>{row.deviceType}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
