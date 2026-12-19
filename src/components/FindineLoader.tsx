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
        embedded ? "min-h-[65vh] rounded-2xl" : "min-h-screen"
      } w-full bg-[#F8F8F5] flex flex-col items-center justify-center p-6 select-none`}
    >
      <div className="flex flex-col items-center gap-5 animate-fade-in">
        <div className="w-20 h-20 rounded-3xl bg-white border border-[#E8EBE7] shadow-lg flex items-center justify-center p-3">
          <img
            src="/findable-logo.png"
            alt="Findable"
            className="w-full h-full object-contain animate-pulse"
          />
        </div>
        <div className="w-44 h-1.5 rounded-full bg-[#E8EFE5] overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-[#176B50] animate-[findineSlide_1.1s_ease-in-out_infinite]" />
        </div>
        <div className="text-xs font-semibold text-[#176B50] tracking-wide">
          {label}
        </div>
      </div>
      <style>{`
        @keyframes findineSlide {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(60%); }
          100% { transform: translateX(220%); }
        }
      `}</style>
    </div>
  );
}
