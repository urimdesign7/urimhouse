import { useEffect } from 'react';
import { X, ArrowRight } from 'lucide-react';
import type { BakeryProduct } from '../data/bakeryData';
import { SafeImage } from './SafeImage';

interface ProductDetailModalProps {
  product: BakeryProduct | null;
  onClose: () => void;
  onSelectForOrder: (product: BakeryProduct) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onSelectForOrder,
}: ProductDetailModalProps) {
  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1C1917]/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div
        className="relative w-full max-w-3xl bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="상세 정보 닫기"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-[#FAF9F6]/90 border border-[#E7E5E0] flex items-center justify-center text-[#1C1917] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="aspect-[4/3] md:aspect-auto md:h-full bg-[#F3F1EC] overflow-hidden">
          <SafeImage
            src={product.image}
            alt={product.imageAlt}
            fallbackLabel={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3">
              <span className="font-medium text-[#3A5A40]">{product.category}</span>
              {product.isGlutenFree && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>글루텐 프리 지향</span>
                </>
              )}
              {product.isVegan && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>100% 비건</span>
                </>
              )}
            </div>

            <h3
              id="modal-product-title"
              className="font-serif text-2xl font-semibold text-[#1C1917] tracking-tight"
            >
              {product.name}
            </h3>
            <p className="text-xs text-[#78716C] mt-1 font-medium">
              {product.englishSubtitle}
            </p>

            <p className="mt-4 text-[15px] leading-relaxed text-[#44403C]">
              {product.description}
            </p>

            <dl className="mt-6 pt-5 border-t border-[#E7E5E0] space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#78716C] shrink-0">구성 및 규격</dt>
                <dd className="text-[#1C1917] font-medium text-right tabular-nums">
                  {product.shortSpec}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#78716C] shrink-0">재료 · 특징</dt>
                <dd className="text-[#1C1917] text-right">{product.craftNote}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#78716C] shrink-0">일정 안내</dt>
                <dd className="text-[#1C1917] text-right tabular-nums">{product.leadTime}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#78716C] shrink-0">진행 형태</dt>
                <dd className="text-[#3A5A40] font-medium text-right">{product.deliveryType}</dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={() => onSelectForOrder(product)}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors duration-150 cursor-pointer"
          >
            <span>이 품목으로 클래스 문의하기</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
