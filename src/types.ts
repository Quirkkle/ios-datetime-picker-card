import { ActionConfig, LovelaceCardConfig } from 'custom-card-helpers';

export interface IOSDateTimePickerCardConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  /**
   * @deprecated Ignored since the wheel redesign. Each column scrolls
   * independently, as it does in the iOS picker.
   */
  link_values?: boolean;
  mode?: Mode;
  hour_mode?: HourMode;
  hour_step?: number;
  minute_step?: number;
  second_step?: number;
  month_position?: MonthPosition;
  compact_date?: boolean;
  delay?: number;
  layout?: IOSDateTimePickerLayoutConfig;
  hide?: IOSDateTimePickerHideConfig;
  tap_action?: ActionConfig;
  double_tap_action?: ActionConfig;
  hold_action?: ActionConfig;
}

export type HourMode = 12 | 24 | undefined;

export enum Mode {
  DATETIME = 'datetime',
  DATE = 'date',
  TIME = 'time',
}

export enum MonthPosition {
  LEFT = 'left',
  MIDDLE = 'middle',
  RIGHT = 'right',
}

export interface IOSDateTimePickerLayoutConfig {
  align_controls?: Layout.AlignControls;
  name?: Layout.Name;
  /**
   * @deprecated Ignored since the wheel redesign. AM/PM is its own column, so
   * there is no single/double toggle to configure.
   */
  hour_mode?: Layout.HourMode;
  embedded?: boolean;
  thin?: boolean;
}

export namespace Layout {
  export type HourMode = 'single' | 'double';

  export enum AlignControls {
    LEFT = 'left',
    CENTER = 'center',
    RIGHT = 'right',
  }

  export enum Name {
    HEADER = 'header',
    INSIDE = 'inside',
  }
}

export interface IOSDateTimePickerHideConfig {
  name?: boolean;
  icon?: boolean;
  seconds?: boolean;
  day?: boolean;
  month?: boolean;
  year?: boolean;
}
