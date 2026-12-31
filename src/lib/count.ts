import { track } from "@vercel/analytics";
import { EXAMPLES } from "@/lib/examples";
import type { RegisterMap } from "@/lib/schema/registerMap";

type CountedEvent = "datasheet_extracted" | "review_finished" | "code_downloaded" | "second_chip";

/** Counts an event. Says whether it was one of the prepared examples, never which chip it was. */
export function count(event: CountedEvent, map: RegisterMap) {
  track(event, { example: EXAMPLES.some((e) => e.device.name === map.device.name) });
}
