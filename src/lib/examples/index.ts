import { RegisterMapSchema, type RegisterMap } from "@/lib/schema/registerMap";
import ads1115 from "@/lib/examples/ads1115.json";
import bme280 from "@/lib/examples/bme280.json";
import ina219 from "@/lib/examples/ina219.json";
import lis3dh from "@/lib/examples/lis3dh.json";
import mcp23017 from "@/lib/examples/mcp23017.json";
import mcp9808 from "@/lib/examples/mcp9808.json";
import pca9685 from "@/lib/examples/pca9685.json";
import stts22h from "@/lib/examples/stts22h.json";
import tmp117 from "@/lib/examples/tmp117.json";
import veml7700 from "@/lib/examples/veml7700.json";

/** Register maps transcribed from the datasheet. They open without a key or an upload. */
export const EXAMPLES: RegisterMap[] = [
  tmp117, bme280, lis3dh, ina219, mcp23017, ads1115, mcp9808, stts22h, veml7700, pca9685,
].map((m) => RegisterMapSchema.parse(m));
