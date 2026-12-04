import type { ClassInquiryStatus, ClassTypeOption } from './bakeryData';

export interface NotionOrderInquirySeed {
  id: string;
  inquiryNumber: string;
  applicantName: string;
  phone: string;
  email: string;
  classType: ClassTypeOption;
  preferredDate: string;
  groupSize: string;
  notes: string;
  adminMemo: string;
  status: ClassInquiryStatus;
}

export const NOTION_ORDER_BOARD_INQUIRIES: NotionOrderInquirySeed[] = [
  {
    id: 'notion-order-2a9ab50e',
    inquiryNumber: 'CL-1111-1001',
    applicantName: '김성희 사모',
    phone: '010-3679-2047',
    email: 'URIMDAY@GMAIL.COM',
    classType: '원데이 클래스 (개인/지인)',
    preferredDate: '2025-11-11',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes: '[품목] 순수 화이트쌀 케이크\n[요청사항] 2호',
    adminMemo: '노션 주문보드 이관 · 희망/배송일 2025-11-11',
    status: '문의 완료',
  },
  {
    id: 'notion-order-179ab50e',
    inquiryNumber: 'CL-0121-1002',
    applicantName: '노민수',
    phone: '연락처 미기재',
    email: '',
    classType: '쌀 베이킹 과정',
    preferredDate: '2025-01-21',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes: '[품목] 행사케이크',
    adminMemo: '노션 주문보드 이관 · 접수(주문)일 2025-01-11 · 원상태: 최종 완료',
    status: '수강 완료',
  },
  {
    id: 'notion-order-173ab50e',
    inquiryNumber: 'CL-0109-1003',
    applicantName: '임현숙',
    phone: '010-8181-4479',
    email: 'no@gmail.com',
    classType: '원데이 클래스 (개인/지인)',
    preferredDate: '2025-01-09',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes:
      '[품목] 순수 화이트쌀 케이크\n[요청사항] 주소: 서울시 강남구 압구정로 201, 76동1301호 (구현대아파트) 김영혜 권사님 010-2424-4384',
    adminMemo: '노션 주문보드 이관 · 접수(주문)일 2025-01-06 · 원상태: 최종 완료',
    status: '수강 완료',
  },
  {
    id: 'notion-order-16dab50e-a',
    inquiryNumber: 'CL-0105-1004',
    applicantName: '안소영',
    phone: '010-8373-4565',
    email: 'choieh28@gmail.com',
    classType: '원데이 클래스 (개인/지인)',
    preferredDate: '2025-01-05',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes: '[품목] 순수 화이트쌀 케이크',
    adminMemo: '노션 주문보드 이관 · 접수(주문)일 2025-01-01 · 노션 참고 이미지 포함 · 원상태: 최종 완료',
    status: '수강 완료',
  },
  {
    id: 'notion-order-16dab50e-b',
    inquiryNumber: 'CL-0116-1005',
    applicantName: '노민수',
    phone: '연락처 미기재',
    email: '',
    classType: '쌀 베이킹 과정',
    preferredDate: '2025-01-16',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes: '[품목] 행사케이크\n[요청사항] 꽃짜기로 데코요청',
    adminMemo: '노션 주문보드 이관 · 접수(주문)일 2025-01-16 · 원상태: 최종 완료',
    status: '수강 완료',
  },
  {
    id: 'notion-order-16cab50e',
    inquiryNumber: 'CL-0107-1006',
    applicantName: '최경희',
    phone: '010-3658-7196',
    email: 'choikh1596@hanmail.net',
    classType: '원데이 클래스 (개인/지인)',
    preferredDate: '2025-01-07',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes: '[품목] 순수 화이트쌀 케이크',
    adminMemo: '노션 주문보드 이관 · 접수(주문)일 2024-12-22 · 노션 참고 이미지 포함 · 원상태: 최종 완료',
    status: '수강 완료',
  },
  {
    id: 'notion-order-16bab50e',
    inquiryNumber: 'CL-1231-1007',
    applicantName: '노민수 2개',
    phone: '010-4608-1450',
    email: '',
    classType: '원데이 클래스 (개인/지인)',
    preferredDate: '2024-12-31',
    groupSize: '맞춤 케이크 · 주문 이관',
    notes: '[품목] 순수 화이트쌀 케이크\n[요청사항] 2개 (주문번호: 20251131-1 (2개))',
    adminMemo:
      '노션 주문보드 이관 · 접수(주문)일 2024-12-29 · 원주문번호 20251131-1 (2개) · 노션 참고 이미지 포함 · 원상태: 최종 완료',
    status: '수강 완료',
  },
];
