export function BlogContentRenderer({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-[15px] leading-[1.85] text-[#292524]">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-2" />;
        }
        if (trimmed === '---') {
          return <hr key={idx} className="my-5 border-[#E7E5E0]" />;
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
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#3A5A40] mt-2.5 shrink-0"
                aria-hidden="true"
              />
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
