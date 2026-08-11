import { pad2 } from './date';

/** A clock time. `hour` is 24h (0-23). */
export interface TimeValue {
  hour: number;
  minute: number;
  second: number;
}

/** The `input_datetime.set_datetime` `time` payload, always zero-padded 24h `HH:MM:SS`. */
export function serializeTime({ hour, minute, second }: TimeValue): string {
  return [hour, minute, second].map(pad2).join(':');
}
