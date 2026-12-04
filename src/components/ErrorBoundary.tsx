import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  detail: string | null;
}

function parseFirestoreError(rawMessage: string): { title: string; detail: string | null } {
  try {
    const parsed = JSON.parse(rawMessage) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Quota exceeded')) {
        return {
          title: '일일 데이터베이스 사용량을 초과했습니다.',
          detail: '잠시 후 또는 다음 날 다시 시도해 주세요.',
        };
      }
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return {
          title: '접근 권한이 확인되지 않았습니다.',
          detail: '로그인 상태를 확인하거나 관리자에게 문의해 주세요.',
        };
      }
      return {
        title: '데이터를 불러오는 중 문제가 발생했습니다.',
        detail: parsed.error,
      };
    }
  } catch {
    // not JSON
  }

  return {
    title: '일시적인 화면 오류가 발생했습니다.',
    detail: rawMessage || null,
  };
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      detail: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const parsed = parseFirestoreError(error.message);
    return {
      hasError: true,
      message: parsed.title,
      detail: parsed.detail,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '', detail: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E7E5E0] rounded-2xl p-8 space-y-5 text-center">
            <div className="w-12 h-12 rounded-full bg-[#F3F1EC] border border-[#E7E5E0] mx-auto flex items-center justify-center text-[#3A5A40]">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-xl font-semibold text-[#1C1917]">
                {this.state.message}
              </h1>
              {this.state.detail && (
                <p className="text-sm text-[#57534E] leading-relaxed break-words">
                  {this.state.detail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>페이지 새로고침</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
