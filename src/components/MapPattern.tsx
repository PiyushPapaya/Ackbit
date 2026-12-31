import { parseBits } from "@/lib/generate/hex";
import { widthOf } from "@/lib/generate/model";
import type { RegisterMap } from "@/lib/schema/registerMap";

const CELL = 5;

/** A register map at a glance: one column per register, one block per bit field, highest bit at the top. */
export function MapPattern({ map }: { map: RegisterMap }) {
  const height = Math.max(...map.registers.map((r) => widthOf(map, r)));
  return (
    <svg viewBox={`0 0 ${map.registers.length * CELL} ${height * CELL}`} width={map.registers.length * CELL} height={height * CELL} aria-hidden className="max-w-full">
      {map.registers.map((r, x) => {
        const bits = widthOf(map, r);
        const top = height - bits;
        return r.fields.length === 0
          ? <rect key={x} x={x * CELL} y={top * CELL} width={CELL - 1} height={bits * CELL - 1} className="fill-line" />
          : r.fields.map((f, j) => {
            const { hi, lo } = parseBits(f.bits);
            return <rect key={`${x}.${j}`} x={x * CELL} y={(top + bits - 1 - hi) * CELL} width={CELL - 1} height={(hi - lo + 1) * CELL - 1} className="fill-muted" />;
          });
      })}
    </svg>
  );
}
