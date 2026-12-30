"use client";
import { Labeled } from "@/components/fields";
import { REGISTER_WIDTHS, type Device } from "@/lib/schema/registerMap";
import type { Issue } from "@/lib/validate/validateMap";

export function DevicePanel({ device, issues, onChange }: {
  device: Device; issues: Issue[]; onChange: (patch: Partial<Device>, key: string) => void;
}) {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Device</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Name"><input className="input" value={device.name} onChange={(e) => onChange({ name: e.target.value }, "name")} /></Labeled>
        <Labeled label="Manufacturer"><input className="input" value={device.vendor} onChange={(e) => onChange({ vendor: e.target.value }, "vendor")} /></Labeled>
        <Labeled label="Bus">
          <select className="input" value={device.bus} onChange={(e) => onChange({ bus: e.target.value as Device["bus"] }, "bus")}>
            <option value="I2C">I²C</option><option value="SPI">SPI</option>
          </select>
        </Labeled>
        <Labeled label="Usual register width">
          <select className="input" value={device.word_size_bits} onChange={(e) => onChange({ word_size_bits: Number(e.target.value) }, "width")}>
            {[...new Set([...REGISTER_WIDTHS, device.word_size_bits])].map((w) => <option key={w} value={w}>{w} bits</option>)}
          </select>
        </Labeled>
        <Labeled label="Byte order of registers wider than 8 bits">
          <select className="input" value={device.byte_order ?? ""} onChange={(e) => onChange({ byte_order: (e.target.value || null) as Device["byte_order"] }, "order")}>
            <option value="">Not stated in the datasheet</option>
            <option value="big">Most significant byte first</option>
            <option value="little">Least significant byte first</option>
          </select>
        </Labeled>
        {device.bus === "I2C" && (
          <Labeled label="7-bit addresses">
            <input className="input font-mono" value={device.i2c_addresses.join(", ")}
              onChange={(e) => onChange({ i2c_addresses: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }, "addresses")} />
          </Labeled>
        )}
      </div>
      {issues.length > 0 && (
        <ul aria-label="Findings" className="space-y-1">{issues.map((i, n) => <li key={n} className="text-error">Error: {i.message}</li>)}</ul>
      )}
    </div>
  );
}
