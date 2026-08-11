import {
  ActionHandlerEvent,
  computeDomain,
  handleAction,
  hasAction,
  HomeAssistant,
  LovelaceCard,
} from 'custom-card-helpers';
import { HassEntity } from 'home-assistant-js-websocket';
import { css, CSSResult, html, LitElement, PropertyValues, TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ClassInfo, classMap } from 'lit/directives/class-map.js';
import { styleMap } from 'lit/directives/style-map.js';
import { actionHandler } from './action-handler-directive';
import './components/picker-wheel.component';
import {
  CARD_SIZE,
  CARD_SIZE_ROW_PX,
  CARD_VERSION,
  DEFAULT_HOUR_MODE,
  DEFAULT_HOUR_STEP,
  DEFAULT_LAYOUT_ALIGN_CONTROLS,
  DEFAULT_LAYOUT_NAME,
  DEFAULT_LINE_HEIGHT_PX,
  DEFAULT_MINUTE_STEP,
  DEFAULT_MODE,
  DEFAULT_MONTH_POSITION,
  DEFAULT_SECOND_STEP,
  DEFAULT_VISIBLE_ITEMS,
  ENTITY_DOMAIN,
  HEADER_HEIGHT_PX,
  THIN_LINE_HEIGHT_PX,
  THIN_VISIBLE_ITEMS,
} from './const';
import './editor';
import { DateValue, daysInMonth, serializeDate } from './models/date';
import { serializeTime } from './models/time';
import {
  CompactDateSpec,
  compactDateSpec,
  dateColumnOrder,
  daySpec,
  hourSpec,
  isPmHour,
  MERIDIEM_SPEC,
  minuteSpec,
  monthSpec,
  nearestDateIndex,
  nearestIndex,
  secondSpec,
  to24Hour,
  WheelSpec,
  yearSpec,
} from './models/wheel';
import { ErrorCard } from './partials';
import {
  IOSDateTimePickerCardConfig,
  IOSDateTimePickerHideConfig,
  Layout,
  Mode,
  MonthPosition,
} from './types';

console.info(
  `%c  IOS-DATETIME-PICKER-CARD  \n%c  Version ${CARD_VERSION}    `,
  'color: orange; font-weight: bold; background: black',
  'color: white; font-weight: bold; background: dimgray'
);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'ios-datetime-picker-card',
  name: 'iOS DateTime Picker Card',
  description:
    'An iOS-style scroll wheel card for setting the date and/or time value of Input Datetime entities.',
});

interface DateTimeValue extends DateValue {
  hour: number;
  minute: number;
  second: number;
}

/** How long a push still carrying the pre-write value counts as a stale echo. */
const ECHO_WINDOW_MS = 2000;

function readEntityValue(entity: HassEntity): DateTimeValue {
  const { year, month, day, hour, minute, second } = entity.attributes;
  const today = new Date();

  return {
    year: year ?? today.getFullYear(),
    month: month ?? today.getMonth() + 1,
    day: day ?? today.getDate(),
    hour: hour ?? 0,
    minute: minute ?? 0,
    second: second ?? 0,
  };
}

function sameValue(a: DateTimeValue | undefined, b: DateTimeValue | undefined): boolean {
  return (
    a !== undefined &&
    b !== undefined &&
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.second === b.second
  );
}

/** A `ch`-based width that comfortably fits the longest item in a wheel. */
function widthForItems(items: string[]): string {
  const longest = items.reduce((max, item) => Math.max(max, item.length), 0);

  return `${longest + 1}ch`;
}

@customElement('ios-datetime-picker-card')
export class IOSDateTimePickerCard extends LitElement implements LovelaceCard {
  @property({ type: Object }) hass!: HomeAssistant;
  @property() private config!: IOSDateTimePickerCardConfig;

  /**
   * The value the wheels are currently showing. Diverges from the entity while
   * the user is mid-gesture and while our own write is in flight.
   */
  @state() private draft?: DateTimeValue;

  private bounce: number | undefined;
  /** Number of columns being manipulated right now. */
  private interacting = 0;
  private lastSentKey?: string;
  private pendingWrite?: { key: string; previous?: string; until: number };

  private hourWheel!: WheelSpec;
  private minuteWheel!: WheelSpec;
  private secondWheel!: WheelSpec;
  private monthWheel!: WheelSpec;
  private yearWheel!: WheelSpec;
  private compactWheel!: CompactDateSpec;

  private get entity(): HassEntity | undefined {
    return this.hass.states[this.config.entity];
  }

  private get isEmbedded(): boolean {
    return this.config.layout?.embedded === true;
  }

  private get isThin(): boolean {
    return this.config.layout?.thin === true;
  }

  private get hasNameInHeader(): boolean {
    return (
      Boolean(this.name) &&
      Boolean(this.config.hide?.name) === false &&
      this.config.layout?.name !== Layout.Name.INSIDE &&
      Boolean(this.config.layout?.embedded) === false // embedded layout disables name in header
    );
  }

  private get hasNameInside(): boolean {
    return (
      Boolean(this.name) &&
      (this.config.layout?.name === Layout.Name.INSIDE || Boolean(this.config.layout?.embedded))
    );
  }

  private get name(): string | undefined {
    return this.config.name || this.entity?.attributes.friendly_name;
  }

  private get mode(): Mode {
    return this.config.mode ?? DEFAULT_MODE;
  }

  private get shouldShowDate(): boolean {
    return this.mode !== Mode.TIME;
  }

  private get shouldShowTime(): boolean {
    return this.mode !== Mode.DATE;
  }

  private get isCompactDate(): boolean {
    return this.config.compact_date === true;
  }

  private get shouldShowPeriod(): boolean {
    return this.config.hour_mode === 12;
  }

  private get shouldShowSeconds(): boolean {
    return this.config.hide?.seconds === false;
  }

  /** The entity attribute (`has_date`/`has_time`) required by the configured mode that the entity is missing, if any. */
  private get missingRequiredAttribute(): 'has_date' | 'has_time' | undefined {
    if (!this.entity) {
      return undefined;
    }

    if (this.shouldShowDate && !this.entity.attributes.has_date) {
      return 'has_date';
    }

    if (this.shouldShowTime && !this.entity.attributes.has_time) {
      return 'has_time';
    }

    return undefined;
  }

  private get layoutAlign(): Layout.AlignControls {
    return this.config.layout?.align_controls ?? DEFAULT_LAYOUT_ALIGN_CONTROLS;
  }

  private get visibleItems(): number {
    return this.isThin || this.isEmbedded ? THIN_VISIBLE_ITEMS : DEFAULT_VISIBLE_ITEMS;
  }

  private get lineHeight(): number {
    return this.isThin ? THIN_LINE_HEIGHT_PX : DEFAULT_LINE_HEIGHT_PX;
  }

  private get haCardClass(): ClassInfo {
    return {
      embedded: this.isEmbedded,
      thin: this.isThin,
    };
  }

  private get rowClass(): ClassInfo {
    return {
      'ios-datetime-picker-row': true,
      'with-header-name': this.hasNameInHeader,
      embedded: this.isEmbedded,
    };
  }

  private get contentClass(): ClassInfo {
    return {
      'ios-datetime-picker-content': true,
      [`layout-${this.layoutAlign}`]: true,
    };
  }

  private get currentValue(): DateTimeValue {
    if (this.draft) {
      return this.draft;
    }

    const today = new Date();

    return {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
      day: today.getDate(),
      hour: 0,
      minute: 0,
      second: 0,
    };
  }

  private buildWheels(): void {
    this.hourWheel = hourSpec(this.config.hour_mode, this.config.hour_step ?? DEFAULT_HOUR_STEP);
    this.minuteWheel = minuteSpec(this.config.minute_step ?? DEFAULT_MINUTE_STEP);
    this.secondWheel = secondSpec(this.config.second_step ?? DEFAULT_SECOND_STEP);

    const language = this.hass?.language ?? 'en';

    this.monthWheel = monthSpec(language, 1);
    this.yearWheel = yearSpec(new Date().getFullYear());
    this.compactWheel = compactDateSpec(language);
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    if (!this.config) {
      return false;
    }

    // `hass` is replaced on every websocket message; only care about ours.
    if (changed.size === 1 && changed.has('hass')) {
      const previous = changed.get('hass') as HomeAssistant | undefined;

      return previous?.states[this.config.entity] !== this.hass?.states[this.config.entity];
    }

    return true;
  }

  protected willUpdate(changed: PropertyValues): void {
    const previousHass = changed.get('hass') as HomeAssistant | undefined;
    const languageChanged = changed.has('hass') && previousHass?.language !== this.hass?.language;

    if (changed.has('config') || languageChanged) {
      this.buildWheels();
    }

    const entity = this.entity;

    if (!entity) {
      return;
    }

    const incoming = readEntityValue(entity);

    if (this.draft === undefined) {
      this.draft = incoming;
      return;
    }

    if (!changed.has('hass')) {
      return;
    }

    // Never yank a column out from under the user's finger.
    if (this.interacting > 0) {
      return;
    }

    if (this.pendingWrite) {
      const arriving = this.serializeKey(incoming);
      const expired = Date.now() >= this.pendingWrite.until;

      if (arriving === this.pendingWrite.key) {
        // Our own write coming back; the wheels already show it.
        this.pendingWrite = undefined;
        return;
      }

      if (!expired && arriving === this.pendingWrite.previous) {
        // A stale push still carrying the pre-write value.
        return;
      }

      // Anything else is a genuine change from elsewhere — take it.
      this.pendingWrite = undefined;
    }

    if (!sameValue(incoming, this.draft)) {
      this.draft = incoming;
    }
  }

  private handleAction(ev: ActionHandlerEvent): void {
    handleAction(this, this.hass, this.config, ev.detail.action!);
  }

  private renderHeaderName(title: string): TemplateResult {
    return html`<div
      class="ios-datetime-picker-header"
      @action=${this.handleAction}
      .actionHandler="${actionHandler({
        hasHold: hasAction(this.config.hold_action),
        hasDoubleClick: hasAction(this.config.double_tap_action),
      })}"
    >
      ${title}
    </div>`;
  }

  private renderNestedName(
    name: string,
    entity: HassEntity,
    hide?: IOSDateTimePickerHideConfig
  ): TemplateResult {
    const icon = html`<state-badge
      class="entity-icon"
      .stateObj=${entity}
      @action=${this.handleAction}
      .actionHandler="${actionHandler({
        hasHold: hasAction(this.config.hold_action),
        hasDoubleClick: hasAction(this.config.double_tap_action),
      })}"
    ></state-badge>`;
    const label = html`<div
      class="entity-name-inside"
      @action=${this.handleAction}
      .actionHandler="${actionHandler({
        hasHold: hasAction(this.config!.hold_action),
        hasDoubleClick: hasAction(this.config.double_tap_action),
      })}"
    >
      ${name}
    </div>`;

    const visibleElements = [
      { element: icon, visible: !hide?.icon },
      { element: label, visible: !hide?.name },
    ]
      .filter(({ visible }) => visible)
      .map(({ element }) => element);

    return html`${visibleElements}`;
  }

  private renderWheel(
    spec: { items: string[]; loop: boolean },
    index: number,
    label: string,
    onChange: (index: number) => void,
    width?: string
  ): TemplateResult {
    return html`<ios-picker-wheel
      .items=${spec.items}
      .selectedIndex=${index}
      .loop=${spec.loop}
      .label=${label}
      .width=${width ?? ''}
      @wheel-input=${(event: CustomEvent) => this.onWheelValue(onChange, event)}
      @wheel-change=${(event: CustomEvent) => this.onWheelValue(onChange, event)}
      @wheel-interaction=${this.onWheelInteraction}
    ></ios-picker-wheel>`;
  }

  /** The Day/Month/Year wheels (or the single merged wheel, with `compact_date: true`). */
  private renderDateWheels(value: DateTimeValue): TemplateResult[] {
    if (this.isCompactDate) {
      const index = nearestDateIndex(this.compactWheel.dates, value);

      return [
        this.renderWheel(
          this.compactWheel,
          index,
          'Date',
          (i) => this.setCompactDate(i),
          widthForItems(this.compactWheel.items)
        ),
      ];
    }

    const hide = this.config.hide;
    const order = dateColumnOrder(this.config.month_position ?? DEFAULT_MONTH_POSITION).filter(
      (column) => !hide?.[column]
    );

    if (order.length === 0) {
      return [];
    }

    const dayWheel = daySpec(1, value.year, value.month);

    const renderColumn: Record<'day' | 'month' | 'year', () => TemplateResult> = {
      day: () =>
        this.renderWheel(dayWheel, nearestIndex(dayWheel.values, value.day), 'Day', (i) =>
          this.setDay(i)
        ),
      month: () =>
        this.renderWheel(
          this.monthWheel,
          nearestIndex(this.monthWheel.values, value.month),
          'Month',
          (i) => this.setMonth(i),
          widthForItems(this.monthWheel.items)
        ),
      year: () =>
        this.renderWheel(
          this.yearWheel,
          nearestIndex(this.yearWheel.values, value.year),
          'Year',
          (i) => this.setYear(i),
          widthForItems(this.yearWheel.items)
        ),
    };

    return order.flatMap((column, i) =>
      i === 0
        ? [renderColumn[column]()]
        : [html`<div class="wheel-gap"></div>`, renderColumn[column]()]
    );
  }

  /** The Hour/Minute/(Second)/(AM-PM) wheels. */
  private renderTimeWheels(value: DateTimeValue): TemplateResult[] {
    const isPm = isPmHour(value.hour);
    const hourValue = this.shouldShowPeriod ? value.hour % 12 : value.hour;

    const parts: TemplateResult[] = [
      this.renderWheel(
        this.hourWheel,
        nearestIndex(this.hourWheel.values, hourValue),
        'Hours',
        (index) => this.setHour(index)
      ),
      html`<div class="time-separator">:</div>`,
      this.renderWheel(
        this.minuteWheel,
        nearestIndex(this.minuteWheel.values, value.minute),
        'Minutes',
        (index) => this.setMinute(index)
      ),
    ];

    if (this.shouldShowSeconds) {
      parts.push(
        html`<div class="time-separator">:</div>`,
        this.renderWheel(
          this.secondWheel,
          nearestIndex(this.secondWheel.values, value.second),
          'Seconds',
          (index) => this.setSecond(index)
        )
      );
    }

    if (this.shouldShowPeriod) {
      parts.push(
        html`<div class="wheel-gap"></div>`,
        this.renderWheel(MERIDIEM_SPEC, isPm ? 1 : 0, 'AM/PM', (index) => this.setPeriod(index === 1))
      );
    }

    return parts;
  }

  render(): TemplateResult | null {
    if (!this.entity) {
      return ErrorCard.error('Entity not found', this.config);
    }

    if (computeDomain(this.entity.entity_id) !== ENTITY_DOMAIN) {
      return ErrorCard.error(`You must set an ${ENTITY_DOMAIN} entity`, this.config);
    }

    const missingAttribute = this.missingRequiredAttribute;

    if (missingAttribute) {
      return ErrorCard.error(
        `You must set an ${ENTITY_DOMAIN} entity that sets ${missingAttribute}: true`,
        this.config
      );
    }

    const value = this.draft ?? readEntityValue(this.entity);

    // The layout only supplies a *default*; a theme setting the public variable
    // still wins, which it would not if we wrote the resolved value inline.
    const wheelStyle = styleMap({
      '--tpc-item-height': `var(--ios-datetime-picker-wheel-item-height, ${this.lineHeight}px)`,
      '--tpc-visible-count': `var(--ios-datetime-picker-wheel-visible-items, ${this.visibleItems})`,
    });

    return html`
      <ha-card class=${classMap(this.haCardClass)}>
        ${this.hasNameInHeader ? this.renderHeaderName(this.name!) : ''}
        <div class=${classMap(this.rowClass)}>
          ${this.hasNameInside
            ? this.renderNestedName(this.name!, this.entity, this.config.hide)
            : ''}

          <div class=${classMap(this.contentClass)}>
            <div class="wheels" style=${wheelStyle}>
              ${this.shouldShowDate ? this.renderDateWheels(value) : ''}
              ${this.shouldShowDate && this.shouldShowTime
                ? html`<div class="wheel-gap"></div>`
                : ''}
              ${this.shouldShowTime ? this.renderTimeWheels(value) : ''}
            </div>
          </div>
        </div>
      </ha-card>
    `;
  }

  setConfig(config: IOSDateTimePickerCardConfig): void {
    if (!config) {
      throw new Error('Invalid configuration');
    }

    if (!config.entity) {
      throw new Error('You must set an entity');
    }

    if (config.hour_mode && config.hour_mode !== 12 && config.hour_mode !== 24) {
      throw new Error('Invalid hour_mode: select either 12 or 24');
    }

    if (config.mode && !Object.values(Mode).includes(config.mode)) {
      throw new Error('Invalid mode: select datetime, date or time');
    }

    if (config.month_position && !Object.values(MonthPosition).includes(config.month_position)) {
      throw new Error('Invalid month_position: select left, middle or right');
    }

    this.config = config;
    this.buildWheels();
  }

  getCardSize(): number {
    if (!this.config) {
      return CARD_SIZE;
    }

    const height = this.visibleItems * this.lineHeight + (this.hasNameInHeader ? HEADER_HEIGHT_PX : 0);

    return Math.max(1, Math.ceil(height / CARD_SIZE_ROW_PX));
  }

  private setHour(index: number): void {
    const value = this.hourWheel.values[index] ?? 0;

    this.updateDraft({
      hour: this.shouldShowPeriod ? to24Hour(value, isPmHour(this.currentValue.hour)) : value,
    });
  }

  private setMinute(index: number): void {
    this.updateDraft({ minute: this.minuteWheel.values[index] ?? 0 });
  }

  private setSecond(index: number): void {
    this.updateDraft({ second: this.secondWheel.values[index] ?? 0 });
  }

  private setPeriod(isPm: boolean): void {
    this.updateDraft({ hour: to24Hour(this.currentValue.hour, isPm) });
  }

  private setDay(index: number): void {
    const { year, month } = this.currentValue;
    const spec = daySpec(1, year, month);

    this.updateDraft({ day: spec.values[index] ?? 1 });
  }

  private setMonth(index: number): void {
    const { year, day } = this.currentValue;
    const month = this.monthWheel.values[index] ?? 1;

    this.updateDraft({ month, day: Math.min(day, daysInMonth(year, month)) });
  }

  private setYear(index: number): void {
    const { month, day } = this.currentValue;
    const year = this.yearWheel.values[index] ?? new Date().getFullYear();

    this.updateDraft({ year, day: Math.min(day, daysInMonth(year, month)) });
  }

  private setCompactDate(index: number): void {
    const date = this.compactWheel.dates[index];

    if (date) {
      this.updateDraft(date);
    }
  }

  private updateDraft(patch: Partial<DateTimeValue>): void {
    this.draft = { ...this.currentValue, ...patch };
  }

  /**
   * Wheels report a live value while scrolling and a final one once settled.
   * Both go through the same debounce, so `delay` behaves exactly as it did with
   * the old stepper buttons.
   */
  private onWheelValue(apply: (index: number) => void, event: CustomEvent): void {
    apply(event.detail.index);
    this.debouncedCallHassService();
  }

  private onWheelInteraction(event: CustomEvent): void {
    this.interacting = Math.max(0, this.interacting + (event.detail.active ? 1 : -1));
  }

  /**
   * The `input_datetime.set_datetime` payload. Gated on what the *entity*
   * supports, not the configured `mode` — e.g. editing only the date on a full
   * datetime entity must still resend its current time, or the write would
   * clobber it.
   */
  private servicePayload(value: DateTimeValue): { date?: string; time?: string } {
    const payload: { date?: string; time?: string } = {};

    if (this.entity?.attributes.has_date) {
      payload.date = serializeDate(value);
    }

    if (this.entity?.attributes.has_time) {
      payload.time = serializeTime(value);
    }

    return payload;
  }

  private serializeKey(value: DateTimeValue): string {
    const { date, time } = this.servicePayload(value);

    return `${date ?? ''}T${time ?? ''}`;
  }

  private debouncedCallHassService(): void {
    if (this.config.delay) {
      clearTimeout(this.bounce);
      this.bounce = setTimeout(() => this.callHassService(), this.config.delay, this);
    } else {
      this.callHassService();
    }
  }

  private callHassService(): Promise<void> | undefined {
    if (!this.hass) {
      throw new Error('Unable to update datetime');
    }

    const payload = this.servicePayload(this.currentValue);
    const key = this.serializeKey(this.currentValue);

    if (key === this.lastSentKey) {
      return undefined;
    }

    this.pendingWrite = {
      key,
      previous: this.lastSentKey ?? this.serializeKey(readEntityValue(this.entity!)),
      until: Date.now() + ECHO_WINDOW_MS,
    };
    this.lastSentKey = key;

    return this.hass.callService(ENTITY_DOMAIN, 'set_datetime', {
      entity_id: this.entity!.entity_id,
      ...payload,
    });
  }

  static get styles(): CSSResult {
    return css`
      :host {
        --tpc-elements-background-color: var(
          --ios-datetime-picker-elements-background-color,
          var(--primary-color)
        );

        --tpc-control-padding: var(--ios-datetime-picker-control-padding, 8px);

        --tpc-icon-color: var(--ios-datetime-picker-icon-color, var(--primary-text-color));
        --tpc-text-color: var(--ios-datetime-picker-text-color, #fff);
        --tpc-accent-color: var(--ios-datetime-picker-accent-color, var(--primary-color));
        --tpc-off-color: var(--ios-datetime-picker-off-color, var(--disabled-text-color));

        --tpc-border-radius: var(
          --ios-datetime-picker-border-radius,
          var(--ha-card-border-radius, 4px)
        );

        /* Wheel */
        --tpc-wheel-selection-color: var(
          --ios-datetime-picker-wheel-selection-color,
          var(--secondary-background-color)
        );
        --tpc-wheel-selection-radius: var(--ios-datetime-picker-wheel-selection-radius, 8px);
        --tpc-wheel-selected-text-color: var(
          --ios-datetime-picker-wheel-selected-text-color,
          var(--primary-text-color)
        );
        --tpc-wheel-text-color: var(
          --ios-datetime-picker-wheel-text-color,
          var(--secondary-text-color, var(--primary-text-color))
        );
        --tpc-wheel-backdrop-color: var(
          --ios-datetime-picker-wheel-backdrop-color,
          var(--ha-card-background, var(--card-background-color, var(--primary-background-color)))
        );
      }

      /* The wheels are their own scroll containers; the card must not be one. */
      ha-card {
        overflow: hidden;
      }

      ha-card.embedded {
        box-shadow: none;
        border: none;
        background: transparent;
      }

      .ios-datetime-picker-header {
        padding: 16px;
        color: var(--tpc-text-color);
        background-color: var(--tpc-elements-background-color);
        border-top-left-radius: var(--tpc-border-radius);
        border-top-right-radius: var(--tpc-border-radius);
        font-size: 1em;
        text-align: center;
      }

      .thin > .ios-datetime-picker-header {
        padding: 4px;
      }

      .ios-datetime-picker-row {
        display: flex;
        flex-direction: row;
        align-items: center;
        padding: 16px;
      }

      .thin .ios-datetime-picker-row {
        padding: 0 !important ;
      }

      .ios-datetime-picker-row.embedded {
        padding: 0;
      }

      .ios-datetime-picker-row.with-header-name {
        padding: 8px 16px 16px;
      }

      .ios-datetime-picker-content {
        display: flex;
        flex-direction: row;
        align-items: center;
        flex: 1 0 auto;
      }

      .ios-datetime-picker-content.layout-left {
        justify-content: flex-start;
      }

      .ios-datetime-picker-content.layout-center {
        justify-content: center;
      }

      .ios-datetime-picker-content.layout-right {
        justify-content: flex-end;
      }

      .wheels {
        position: relative;
        display: flex;
        flex-direction: row;
        align-items: center;
        /* Room for the selection pill to extend past the digits. */
        padding: 0 10px;
      }

      /*
       * The selection pill. It lives on the row rather than inside a column so
       * it spans every wheel and the separators between them, whatever the
       * column count.
       */
      .wheels::before {
        content: '';
        position: absolute;
        top: 50%;
        left: 0;
        right: 0;
        height: var(--tpc-item-height, 34px);
        transform: translateY(-50%);
        border-radius: var(--tpc-wheel-selection-radius);
        background-color: var(--tpc-wheel-selection-color);
        pointer-events: none;
        z-index: 0;
      }

      .time-separator,
      .wheel-gap {
        position: relative;
        z-index: 1;
        pointer-events: none;
        color: var(--tpc-wheel-selected-text-color);
        font-size: var(--ios-datetime-picker-wheel-font-size, 1.45rem);
        line-height: 1;
      }

      .time-separator {
        padding: 0 1px;
      }

      .wheel-gap {
        width: 6px;
      }

      .entity-icon {
        cursor: pointer;
      }

      .entity-name-inside {
        margin-left: 16px;
        cursor: pointer;
      }
    `;
  }

  static getStubConfig(
    _: HomeAssistant,
    entities: Array<string>
  ): Omit<IOSDateTimePickerCardConfig, 'type'> {
    const datetimeEntity = entities.find((entityId) => computeDomain(entityId) === ENTITY_DOMAIN);

    return {
      entity: datetimeEntity || '',
      mode: DEFAULT_MODE,
      hour_mode: DEFAULT_HOUR_MODE,
      hour_step: DEFAULT_HOUR_STEP,
      minute_step: DEFAULT_MINUTE_STEP,
      layout: {
        align_controls: DEFAULT_LAYOUT_ALIGN_CONTROLS,
        name: DEFAULT_LAYOUT_NAME,
      },
      hide: {
        seconds: true,
      },
    };
  }

  static getConfigElement(): LovelaceCard {
    return document.createElement('ios-datetime-picker-card-editor') as LovelaceCard;
  }
}
