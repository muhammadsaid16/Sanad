import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const alt = "Sanad — telecom complaint and evidence assistant";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", flexDirection: "column", justifyContent: "space-between", overflow: "hidden", background: "#0b121b", padding: "54px 66px", color: "#edf4f7", fontFamily: "Arial, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
        <div style={{ display: "flex", width: 52, height: 52, alignItems: "center", justifyContent: "center", borderRadius: 17, background: "#79dbb2", color: "#071c16", fontSize: 32, fontWeight: 700 }}>S</div>
        <span style={{ fontSize: 28, fontWeight: 700 }}>SANAD</span>
          <span style={{ marginLeft: 12, border: "1px solid #314454", borderRadius: 20, padding: "8px 13px", color: "#a7b8c2", fontSize: 13 }}>LOCAL-FIRST TELECOM SUPPORT</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 54 }}>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", gap: 18 }}>
          <div style={{ color: "#79dbb2", fontSize: 17, fontWeight: 700 }}>Your line. Your record.</div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 600, fontSize: 58, fontWeight: 700, letterSpacing: -2.4, lineHeight: 1.12 }}><span>Document the issue.</span><span>Take the evidence with you.</span></div>
          <div style={{ color: "#a8b8c2", fontSize: 20 }}>Connection checks · Timestamped photos · Complaint records</div>
        </div>
        <div style={{ display: "flex", width: 340, flexDirection: "column", border: "1px solid #304b50", borderRadius: 22, background: "#11212a", padding: 23 }}>
          <span style={{ color: "#a7b8c2", fontSize: 14 }}>LATEST SPEED READING</span>
          <div style={{ display: "flex", alignItems: "baseline", gap: 9, marginTop: 13 }}><strong style={{ fontSize: 61, letterSpacing: -3 }}>-</strong><span style={{ color: "#a7b8c2", fontSize: 17 }}>Mbps</span></div>
          <div style={{ display: "flex", width: "100%", height: 7, marginTop: 13, borderRadius: 6, background: "#273a42" }}><div style={{ display: "flex", width: "0%", height: "100%", borderRadius: 6, background: "#79dbb2" }} /></div>
          <span style={{ marginTop: 10, color: "#a7b8c2", fontSize: 13 }}>Your measurement appears here</span>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #253746", paddingTop: 16, color: "#8296a5", fontSize: 13 }}><span>SANAD</span><span>Private records, ready when you need them.</span></div>
    </div>,
    { ...size },
  );
}
