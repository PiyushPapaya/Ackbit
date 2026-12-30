import { mergeConfig } from "vitest/config";
import base from "../vitest.config";

export default mergeConfig(base, { test: { include: ["bench/benchmark.ts"], testTimeout: 900_000 } });
