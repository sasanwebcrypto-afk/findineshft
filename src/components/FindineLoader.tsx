import React from "react";

export function FindineLoader({
  label = "Loading Findine...",
  embedded = false,
}: {
  label?: string;
  embedded?: boolean;
}) {
  return (
    <div
      className={`${
        embedded ? "min-h-[65vh] rounded-[24px]" : "min-h-screen"
      } w-full bg-[#F6FAF7] flex flex-col items-center justify-center p-6 select-none`}
    >
      <div className="flex flex-col items-center gap-5 animate-fade-in bg-white border border-[#E1E7E2] rounded-[28px] px-10 py-8 shadow-[0_2px_12px_rgba(25,28,26,0.06)]">
        <div className="w-16 h-16 rounded-2xl bg-[#F0F5F1] border border-[#DCE5DE] flex items-center justify-center p-2.5">
          <img
            src="/findine-logo.png"
            alt="Findine"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="w-48 h-1 rounded-full bg-[#C4EED0] overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-[#146C2E] animate-[findineSlide_1.15s_cubic-bezier(0.2,0,0,1)_infinite]" />
        </div>
        <div className="text-xs font-medium text-[#191C1A] tracking-normal">
          {label}
        </div>
      </div>
      <style>{`
        @keyframes findineSlide {
          0% { transform: translateX(-110%); }
          50% { transform: translateX(65%); }
          100% { transform: translateX(220%); }
        }
      `}</style>
    </div>
  );
}
