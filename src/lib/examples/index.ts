import { RegisterMapSchema, type RegisterMap } from "@/lib/schema/registerMap";
import bme280 from "@/lib/examples/bme280.json";
import ina219 from "@/lib/examples/ina219.json";
import lis3dh from "@/lib/examples/lis3dh.json";
import mcp23017 from "@/lib/examples/mcp23017.json";
import tmp117 from "@/lib/examples/tmp117.json";

/** Register maps transcribed from the datasheet. They open without a key or an upload. */
export const EXAMPLES: RegisterMap[] = [tmp117, bme280, lis3dh, ina219, mcp23017].map((m) => RegisterMapSchema.parse(m));
