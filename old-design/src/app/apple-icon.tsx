import { ImageResponse } from "next/og";
import { lanePath } from "./play/mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#07080a" }}>
      <svg width="140" height="140" viewBox="0 0 64 64">
        <path d={lanePath} fill="none" stroke="#f4f5f6" strokeWidth="10" strokeLinecap="round"/>
        <circle cx="33" cy="55" r="7" fill="#ff6a2b"/>
      </svg>
    </div>, size);
}
