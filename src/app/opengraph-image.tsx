import { ImageResponse } from "next/og";

export const alt = "Ackbit: check a C driver against its datasheet";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FIELDS: [string, number][] = [["HIGH", 1], ["LOW", 1], ["RDY", 1], ["BUSY", 1], ["MOD", 2], ["CONV", 3], ["AVG", 2], ["T/nA", 1], ["POL", 1], ["DR", 1], ["RST", 1], ["", 1]];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f4f5f3", color: "#16201c", padding: 72 }}>
        <div style={{ fontSize: 36, fontWeight: 700 }}>Ackbit</div>
        <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, maxWidth: 900 }}>Check a C driver against its datasheet</div>
        <div style={{ display: "flex", border: "2px solid #16201c", height: 110 }}>
          {FIELDS.map(([name, bits], i) => (
            <div key={i} style={{
              flexGrow: bits, flexBasis: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20,
              borderLeft: i ? "2px solid #16201c" : "none",
              ...(name === "AVG" && { background: "#16201c", color: "#f4f5f3" }),
            }}>{name}</div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
