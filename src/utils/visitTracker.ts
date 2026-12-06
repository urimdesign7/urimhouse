import { doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { auth, clampString, db, OperationType } from '../firebase';

export const VISIT_SOURCE_CATEGORIES = [
  '직접 접속',
  '네이버',
  '구글',
  '인스타그램',
  '유튜브',
  '카카오',
  '다음',
  '기타 외부 유입',
] as const;

export type VisitSourceCategory = (typeof VISIT_SOURCE_CATEGORIES)[number];

export type VisitDeviceType = '모바일' | '태블릿' | 'PC';

export interface SiteVisitRecord {
  id: string;
  visitDate: string;
  visitMonth: string;
  sourceCategory: VisitSourceCategory;
  referrerHost: string;
  referrerUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  landingPath: string;
  deviceType: VisitDeviceType;
  createdAt?: Timestamp | null;
}

const SESSION_LOGGED_KEY = 'urim_visit_logged_v1';

export function getSeoulDateString(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${year}-${month}-${day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function detectDeviceType(): VisitDeviceType {
  if (typeof navigator === 'undefined') return 'PC';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    return '태블릿';
  }
  if (
    /mobile|iphone|ipod|android|blackberry|iemobile|kindle|opera mini/i.test(ua) ||
    (typeof window !== 'undefined' && window.innerWidth < 768)
  ) {
    return '모바일';
  }
  return 'PC';
}

function classifyByKeyword(raw: string): VisitSourceCategory | null {
  const s = raw.toLowerCase();
  if (!s) return null;
  if (s.includes('naver')) return '네이버';
  if (s.includes('google')) return '구글';
  if (s === 'ig' || s.includes('instagram') || s.includes('ig.me') || s.includes('igshid')) {
    return '인스타그램';
  }
  if (s === 'yt' || s.includes('youtube') || s.includes('youtu.be')) return '유튜브';
  if (s.includes('kakao')) return '카카오';
  if (s.includes('daum')) return '다음';
  return null;
}

function extractTrafficSource(): {
  sourceCategory: VisitSourceCategory;
  referrerHost: string;
  referrerUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  landingPath: string;
} {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const params = new URLSearchParams(search);

  const rawUtmSource = params.get('utm_source') || params.get('ref') || params.get('source') || '';
  const utmSource = clampString(rawUtmSource, 80);
  const utmMedium = clampString(params.get('utm_medium') || '', 80);
  const utmCampaign = clampString(params.get('utm_campaign') || '', 100);

  const rawPathname = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  const landingPath = clampString(rawPathname, 200) || '/';

  let parsedReferrer: URL | null = null;
  if (typeof document !== 'undefined' && document.referrer) {
    try {
      const url = new URL(document.referrer);
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
      if (url.hostname && url.hostname !== currentHost) {
        parsedReferrer = url;
      }
    } catch {
      parsedReferrer = null;
    }
  }

  const refHost = parsedReferrer ? parsedReferrer.hostname.toLowerCase() : '';
  const safeRefUrl = parsedReferrer
    ? clampString(`${parsedReferrer.origin}${parsedReferrer.pathname}`, 500)
    : '';

  // 1. Prioritize explicit UTM / campaign tags (reliable even when in-app browsers strip referrer)
  const utmCategory = classifyByKeyword(utmSource);
  if (utmCategory) {
    return {
      sourceCategory: utmCategory,
      referrerHost: clampString(refHost || `utm:${utmSource}`, 150),
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }

  // 2. Check known ad/click identifiers when referrer is absent or external
  if (params.has('NaPm') || params.has('n_media')) {
    return {
      sourceCategory: '네이버',
      referrerHost: clampString(refHost || 'naver.ad', 150),
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }
  if (params.has('igshid')) {
    return {
      sourceCategory: '인스타그램',
      referrerHost: clampString(refHost || 'instagram.com', 150),
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }
  if (params.has('gclid')) {
    return {
      sourceCategory: '구글',
      referrerHost: clampString(refHost || 'google.com', 150),
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }

  // 3. Classify by external document.referrer hostname
  if (refHost) {
    const refCategory = classifyByKeyword(refHost) ?? '기타 외부 유입';
    return {
      sourceCategory: refCategory,
      referrerHost: clampString(refHost, 150),
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }

  // 4. Custom utm_source not in major Korean channels
  if (utmSource) {
    return {
      sourceCategory: '기타 외부 유입',
      referrerHost: clampString(`utm:${utmSource}`, 150),
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }

  if (params.has('fbclid')) {
    return {
      sourceCategory: '기타 외부 유입',
      referrerHost: 'meta-link',
      referrerUrl: safeRefUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      landingPath,
    };
  }

  // 5. Direct visit (bookmarks, typed URL, QR code, or untracked link)
  return {
    sourceCategory: '직접 접속',
    referrerHost: 'direct',
    referrerUrl: '',
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    landingPath,
  };
}

export async function recordSiteVisitOnce(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if (window.sessionStorage.getItem(SESSION_LOGGED_KEY) === '1') {
      return;
    }
    window.sessionStorage.setItem(SESSION_LOGGED_KEY, '1');
  } catch {
    // Proceed even if sessionStorage is restricted in private browsing
  }

  const visitDate = getSeoulDateString();
  const visitMonth = visitDate.slice(0, 7);
  const source = extractTrafficSource();
  const deviceType = detectDeviceType();
  const visitId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    await setDoc(doc(db, 'siteVisits', visitId), {
      visitDate,
      visitMonth,
      sourceCategory: source.sourceCategory,
      referrerHost: source.referrerHost,
      referrerUrl: source.referrerUrl,
      utmSource: source.utmSource,
      utmMedium: source.utmMedium,
      utmCampaign: source.utmCampaign,
      landingPath: source.landingPath,
      deviceType,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Log structured context without interrupting public visitors if offline or blocked
    console.error(
      'Firestore Visit Log Error:',
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.CREATE,
        path: `siteVisits/${visitId}`,
        userId: auth.currentUser?.uid ?? null,
      })
    );
  }
}
