import { ImageResponse } from "next/og";
import { lanePath } from "../../play/mark";

const sizes = [96, 192, 512];
export const dynamicParams = false;
export const generateStaticParams = () => sizes.map(size => ({ size: String(size) }));

/** App icons for the home screen and alerts: the mark on white, with room for maskable cropping. */
export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  const mark = Math.round(size * 0.62);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff" }}>
      <svg width={mark} height={mark} viewBox="0 0 64 64">
        <path d={lanePath} fill="none" stroke="#0d0f12" strokeWidth="10" strokeLinecap="round"/>
        <circle cx="33" cy="55" r="7" fill="#ff6a2b"/>
      </svg>
    </div>, { width: size, height: size });
}
