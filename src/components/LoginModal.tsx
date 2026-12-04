import { useEffect, useState } from 'react';
import { ArrowRight, LogOut, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAdminPage: () => void;
}

export function LoginModal({ isOpen, onClose, onOpenAdminPage }: LoginModalProps) {
  const { user, isAdmin, authError, clearAuthError, signInWithGoogle, signOutUser } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    clearAuthError();
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOutUser();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1C1917]/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div
        className="relative w-full max-w-md bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="로그인 창 닫기"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white border border-[#E7E5E0] flex items-center justify-center text-[#1C1917] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {!user ? (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-2">
                우림하우스 계정
              </p>
              <h2
                id="login-modal-title"
                className="font-serif text-2xl font-semibold text-[#1C1917] tracking-tight"
              >
                공방 로그인
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">
                Google 계정으로 로그인하시면 접수한 클래스 문의 내역을 확인하거나, 관리자 계정으로 공방 관리페이지에 접속하실 수 있습니다.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] rounded-lg px-4 py-3 text-xs leading-relaxed"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 text-sm font-medium text-[#1C1917] bg-white hover:bg-[#F3F1EC] border border-[#D6D3D1] rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{submitting ? '로그인 진행 중...' : 'Google 계정으로 계속하기'}</span>
            </button>

            <p className="text-xs text-[#78716C] leading-relaxed">
              별도의 비밀번호 저장 없이 Google 인증을 통해 안전하게 연결됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-2">
                로그인된 계정
              </p>
              <h2
                id="login-modal-title"
                className="font-serif text-2xl font-semibold text-[#1C1917] tracking-tight"
              >
                {user.displayName || '공방 회원'}님
              </h2>
            </div>

            <div className="bg-white border border-[#E7E5E0] rounded-xl p-4 flex items-center gap-3.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || '프로필 이미지'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[#E7E5E0] shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#F3F1EC] border border-[#E7E5E0] flex items-center justify-center text-[#3A5A40] shrink-0">
                  <UserIcon className="w-5 h-5" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-[#1C1917] truncate">
                    {user.displayName || '회원'}
                  </p>
                  <span className="text-[11px] font-medium px-2 py-0.5 border border-[#E7E5E0] bg-[#F3F1EC] text-[#3A5A40] rounded">
                    {isAdmin ? '공방 관리자' : '일반 회원'}
                  </span>
                </div>
                <p className="text-xs text-[#57534E] truncate mt-0.5">{user.email}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminPage();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
              >
                {isAdmin && <ShieldCheck className="w-4 h-4" aria-hidden="true" />}
                <span>{isAdmin ? '공방 관리페이지 열기' : '내 클래스 문의 관리'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E7E5E0] rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>로그아웃</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
