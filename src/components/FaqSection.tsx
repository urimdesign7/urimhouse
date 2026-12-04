import { useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import { FAQ_ITEMS } from '../data/bakeryData';

export function FaqSection() {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  return (
    <section id="faq" className="py-20 sm:py-24 border-t border-[#E7E5E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-4">
          <p className="text-xs font-medium tracking-wider text-[#3A5A40] mb-3">
            자주 묻는 질문
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight text-balance">
            클래스 문의 전<br />꼭 확인해 주세요
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            수업에서 만드는 케이크 크기부터 초보자 참여 안내, 수강료 기준 및 카페마노아 연계까지 자주 여쭤보시는 내용을 정리했습니다.
          </p>
        </div>

        <div className="lg:col-span-8 divide-y divide-[#E7E5E0] border-t border-b border-[#E7E5E0]">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="py-5">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? '' : item.id)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left py-1 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A5A40]"
                >
                  <span className="font-serif text-lg font-medium text-[#1C1917] group-hover:text-[#3A5A40] transition-colors">
                    {item.question}
                  </span>
                  <span className="shrink-0 w-8 h-8 rounded-full border border-[#E7E5E0] flex items-center justify-center text-[#57534E] group-hover:border-[#3A5A40] group-hover:text-[#3A5A40] transition-colors">
                    {isOpen ? (
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="mt-3 pr-10 space-y-2.5 text-[15px] leading-relaxed text-[#44403C]">
                    {item.answer.map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                    {item.bullets && (
                      <ul className="pt-1 space-y-1.5 text-sm text-[#57534E] tabular-nums">
                        {item.bullets.map((bullet, bIdx) => (
                          <li key={bIdx} className="flex items-start gap-2.5">
                            <span className="text-[#3A5A40] mt-1.5 w-1.5 h-1.5 rounded-full bg-[#3A5A40] shrink-0" aria-hidden="true" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
