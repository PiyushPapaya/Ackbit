import { ImageResponse } from "next/og";

export const alt = "Ackbit: see the datasheet line behind every value";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The TMP117 configuration register: name, reset bits. */
const FIELDS = [["HIGH", "0"], ["LOW", "0"], ["RDY", "0"], ["BUSY", "0"], ["MOD", "00"], ["CONV", "100"], ["AVG", "01"], ["T/nA", "0"], ["POL", "0"], ["DR", "0"], ["RST", "0"], ["", " "]];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0d0f14", color: "#eef0f4", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 38, fontWeight: 700 }}>
          <svg width="52" height="52" viewBox="0 0 32 32" fill="none" stroke="#eef0f4" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"><path d="M2.5 9H9l5 14 9-14h6.5" /></svg>
          Ackbit
        </div>
        <div style={{ fontSize: 80, fontWeight: 700, lineHeight: 1.05, letterSpacing: -3, maxWidth: 900 }}>See the datasheet line behind every value</div>
        <div style={{ display: "flex", border: "2px solid #687081", borderRadius: 10, height: 124, overflow: "hidden" }}>
          {FIELDS.map(([name, bits], i) => (
            <div key={i} style={{
              flexGrow: bits.length, flexBasis: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6,
              borderLeft: i ? "2px solid #687081" : "none",
              ...(name === "AVG" && { background: "#ffd83b", color: "#12151c" }),
            }}>
              <div style={{ display: "flex", width: "100%", justifyContent: "space-around", fontSize: 32 }}>{[...bits].map((b, n) => <span key={n}>{b}</span>)}</div>
              <div style={{ fontSize: 18 }}>{name}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
