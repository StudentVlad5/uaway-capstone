import { formatInTimeZone } from "date-fns-tz";
import { IActiveEvent } from "./types/activeEvent";

export function getEventDateKey(event: IActiveEvent): string {
  if (event.startsAtUtc && Number.isFinite(Date.parse(event.startsAtUtc))) {
    return formatInTimeZone(
      event.startsAtUtc,
      event.timezone ?? "Europe/Amsterdam",
      "yyyy-MM-dd",
    );
  }

  return event.date.slice(0, 10);
}
