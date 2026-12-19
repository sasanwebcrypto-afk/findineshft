import type { Viewport } from "next";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function QrLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full min-h-dvh overflow-x-hidden touch-pan-y">
      {children}
    </div>
  );
}
