import * as pkg from '../package.json';
import { Layout, Mode, MonthPosition } from './types';

export const CARD_VERSION = pkg.version;
export const CARD_SIZE = 3;

export const ENTITY_DOMAIN = 'input_datetime';

// Config defaults
export const DEFAULT_MODE = Mode.DATETIME;
export const DEFAULT_HOUR_STEP = 1;
export const DEFAULT_MINUTE_STEP = 5;
export const DEFAULT_SECOND_STEP = 5;
export const DEFAULT_HOUR_MODE = 24;
export const DEFAULT_MONTH_POSITION = MonthPosition.MIDDLE;
export const DEFAULT_COMPACT_DATE = false;
export const DEFAULT_LAYOUT_ALIGN_CONTROLS = Layout.AlignControls.CENTER;
export const DEFAULT_LAYOUT_NAME = Layout.Name.HEADER;

// Date wheel geometry
/** Years shown before/after the current real year in the Year wheel. */
export const DEFAULT_YEAR_RANGE = 100;
/** Days shown before/after today in the merged compact-date wheel. */
export const COMPACT_DATE_RANGE_DAYS = 365;

// Wheel geometry
/**
 * Faces on a full turn of the cylinder. Sets the angle between rows — a lower
 * number curves the column more sharply. Only the faces near the selected row
 * are ever rendered, so this is purely a look, not a cost.
 */
export const WHEEL_FACES = 24;
/** Rows visible in a column, including the selected one. Must be odd. */
export const DEFAULT_VISIBLE_ITEMS = 5;
export const THIN_VISIBLE_ITEMS = 3;
export const DEFAULT_LINE_HEIGHT_PX = 34;
export const THIN_LINE_HEIGHT_PX = 28;
/**
 * Duplicate rows repeated at both ends of a looping column. They give a fling
 * somewhere to overshoot into, so the wrap-around teleport can happen while the
 * column is still moving instead of dead-stopping at the first or last row.
 */
export const LOOP_PAD_ROWS = 3;
/** Frames of stillness before a scroll counts as settled. */
export const SETTLE_FRAMES = 8;

// Card sizing
/** Height in px the header name row adds, for `getCardSize`. */
export const HEADER_HEIGHT_PX = 56;
/** The row unit, in px, that `getCardSize`'s return value is measured in. */
export const CARD_SIZE_ROW_PX = 50;
