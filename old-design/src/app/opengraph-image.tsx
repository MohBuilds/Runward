import { ImageResponse } from "next/og";
import { lanePath } from "./play/mark";

export const alt = "Who Runs Here: three places, four weeks. Walk or run to hold them.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: 80, background: "#07080a", color: "#f4f5f6" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 110, fontWeight: 800, lineHeight: 1 }}>Who runs</div>
        <div style={{ fontSize: 110, fontWeight: 800, lineHeight: 1 }}>here?</div>
        <div style={{ fontSize: 34, color: "#9aa0a8", marginTop: 28 }}>Three places. Four weeks. Take them.</div>
      </div>
      <svg width="380" height="380" viewBox="0 0 64 64">
        <path d={lanePath} fill="none" stroke="#f4f5f6" strokeWidth="10" strokeLinecap="round"/>
        <path d={lanePath} fill="none" stroke="#07080a" strokeWidth="1.6" strokeLinecap="round"/>
        <circle cx="33" cy="55" r="7" fill="#ff6a2b"/>
      </svg>
    </div>, size);
}
