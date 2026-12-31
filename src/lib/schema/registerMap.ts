import { z } from "zod";

const hex = z.string().regex(/^0x[0-9a-fA-F]+$/, "must be a 0x-prefixed hex string");
const bits = z.string().regex(/^(\d+|\d+:\d+)$/, "must be 'N' or 'HI:LO'");

/** W1C: write 1 to clear. RC: reading clears the bit. */
export const ACCESS_TYPES = ["RW", "RO", "WO", "W1C", "RC"] as const;
const access = z.enum(ACCESS_TYPES);

export const REGISTER_WIDTHS = [8, 16, 24, 32];

export const SourceSchema = z.object({
  page: z.number().int().positive(),
  section: z.string().optional(),
  /** Exact words from that page. Checked against the PDF text. */
  quote: z.string().optional(),
});

export const FieldSchema = z.object({
  name: z.string().min(1),
  bits,
  access,
  reset: z.string(),
  description: z.string().default(""),
  enums: z.array(z.object({ value: hex, name: z.string().min(1) })).optional(),
  source: SourceSchema.optional(),
  edited: z.boolean().default(false),
});

export const RegisterSchema = z.object({
  name: z.string().min(1),
  address: hex,
  access,
  /** null = undefined after reset, e.g. "xxxxh" for factory-programmed cells. */
  reset_value: hex.nullable(),
  /** Only when this register differs from device.word_size_bits. */
  width_bits: z.number().int().positive().optional(),
  description: z.string().default(""),
  source: SourceSchema,
  reset_source: SourceSchema.optional(),
  fields: z.array(FieldSchema).default([]),
  /** Review state. Set by the user only, never by the model. "edited" is about the address. */
  edited: z.boolean().default(false),
  reset_edited: z.boolean().default(false),
  approved: z.boolean().default(false),
});

export const DeviceSchema = z.object({
  name: z.string().min(1),
  vendor: z.string().default(""),
  bus: z.enum(["I2C", "SPI"]),
  i2c_addresses: z.array(hex).default([]),
  word_size_bits: z.number().int().positive().default(8),
  /** Which byte of a multi-byte register comes first on the bus. null = datasheet does not say. */
  byte_order: z.enum(["big", "little"]).nullable().default(null),
});

const stepBase = {
  note: z.string().default(""),
  source: SourceSchema.optional(),
  approved: z.boolean().default(false),
};

export const InitStepSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("write"), register: z.string().min(1), value: hex, ...stepBase }),
  z.object({ op: z.literal("update"), register: z.string().min(1), field: z.string().min(1), value: hex, ...stepBase }),
  z.object({ op: z.literal("delay"), ms: z.number().int(), ...stepBase }),
  z.object({
    op: z.literal("poll"), register: z.string().min(1), field: z.string().min(1).optional(),
    value: hex, timeout_ms: z.number().int(), ...stepBase,
  }),
]);

export const RegisterMapSchema = z.object({
  device: DeviceSchema,
  registers: z.array(RegisterSchema).min(1),
  init_hints: z.array(z.string()).default([]),
  init_steps: z.array(InitStepSchema).default([]),
  device_detected: z.boolean().default(true),
});

export type Source = z.infer<typeof SourceSchema>;
export type Field = z.infer<typeof FieldSchema>;
export type Register = z.infer<typeof RegisterSchema>;
export type Device = z.infer<typeof DeviceSchema>;
export type InitStep = z.infer<typeof InitStepSchema>;
export type RegisterMap = z.infer<typeof RegisterMapSchema>;
