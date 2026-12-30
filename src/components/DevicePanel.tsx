"use client";
import { Choice, Findings, Value } from "@/components/fields";
import { REGISTER_WIDTHS, type Device } from "@/lib/schema/registerMap";
import type { Issue } from "@/lib/validate/validateMap";

export function DevicePanel({ device, issues, onChange }: {
  device: Device; issues: Issue[]; onChange: (patch: Partial<Device>) => void;
}) {
  const widths = [...new Set([...REGISTER_WIDTHS, device.word_size_bits])];
  const rows: [string, React.ReactNode][] = [
    ["Name", <Value key="n" label="Name" value={device.name} onChange={(name) => onChange({ name })} />],
    ["Manufacturer", <Value key="v" label="Manufacturer" value={device.vendor} onChange={(vendor) => onChange({ vendor })} />],
    ["Bus", <Choice key="b" label="Bus" value={device.bus} options={[["I2C", "I²C"], ["SPI", "SPI"]]} onChange={(bus) => onChange({ bus })} />],
    ["Usual register width", <Choice key="w" label="Usual register width" value={String(device.word_size_bits)}
      options={widths.map((w) => [String(w), `${w} bits`])} onChange={(w) => onChange({ word_size_bits: Number(w) })} />],
    ["Byte order of wider registers", <Choice key="o" label="Byte order of registers wider than 8 bits" value={device.byte_order ?? ""}
      options={[["", "not stated in the datasheet"], ["big", "most significant byte first"], ["little", "least significant byte first"]]}
      onChange={(o) => onChange({ byte_order: o || null })} />],
  ];
  if (device.bus === "I2C") {
    rows.push(["7-bit addresses", <Value key="a" label="7-bit addresses" className="font-mono text-sm" value={device.i2c_addresses.join(", ")}
      onChange={(v) => onChange({ i2c_addresses: v.split(",").map((s) => s.trim()).filter(Boolean) })} />]);
  }
  return (
    <div className="max-w-2xl space-y-5">
      <h2 className="text-2xl font-semibold tracking-tight">Device</h2>
      <Findings issues={issues} />
      <dl className="border-t border-line">
        {rows.map(([label, value]) => (
          <div key={label} className="grid items-baseline gap-x-6 border-b border-line py-2 sm:grid-cols-[14rem_1fr]">
            <dt className="text-muted">{label}</dt><dd className="min-w-0 pl-1.5">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
