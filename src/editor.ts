import { HomeAssistant, LovelaceCardEditor } from 'custom-card-helpers';
import { html, LitElement, TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { IOSDateTimePickerCardConfig } from './types';

const NAME_TO_LABEL_MAP = {
  entity: 'input_datetime entity id',
  name: 'Name',
  mode: 'Mode',
  hour_step: 'Hour step',
  minute_step: 'Minute step',
  second_step: 'Second step',
  hour_mode: 'Hour mode',
  month_position: 'Month position',
  compact_date: 'Compact date column?',
  delay: 'Delay before saving (ms)',
  align_controls: 'Align controls',
  embedded: 'Embedded?',
  thin: 'Thin layout?',
  icon: 'Icon',
  seconds: 'Seconds',
  day: 'Day',
  month: 'Month',
  year: 'Year',
};

const SCHEMA = [
  { name: 'entity', selector: { entity: { domain: 'input_datetime' } } },
  {
    name: 'name',
    selector: { text: {} },
  },
  {
    type: 'grid',
    schema: [
      {
        name: 'mode',
        type: 'select',
        options: [
          ['datetime', 'datetime'],
          ['date', 'date'],
          ['time', 'time'],
        ],
      },
      {
        name: 'hour_step',
        type: 'integer',
        required: true,
        default: 1,
        valueMin: 1,
        valueMax: 24,
      },
      {
        name: 'minute_step',
        type: 'integer',
        required: true,
        default: 5,
        valueMin: 1,
        valueMax: 60,
      },
      {
        name: 'second_step',
        type: 'integer',
        default: 5,
        valueMin: 1,
        valueMax: 60,
      },
      {
        name: 'hour_mode',
        type: 'select',
        options: [
          [12, '12'],
          [24, '24'],
        ],
      },
      {
        name: 'month_position',
        type: 'select',
        options: [
          ['left', 'left'],
          ['middle', 'middle'],
          ['right', 'right'],
        ],
      },
      { name: 'compact_date', type: 'boolean' },
      {
        name: 'delay',
        type: 'integer',
        default: 0,
        valueMin: 0,
        valueMax: 5000,
      },
    ],
  },
  {
    type: 'expandable',
    name: 'layout',
    title: 'Layout controls',
    schema: [
      {
        name: 'align_controls',
        type: 'select',
        options: [
          ['left', 'left'],
          ['center', 'center'],
          ['right', 'right'],
        ],
      },
      {
        name: 'name',
        type: 'select',
        options: [
          ['header', 'header'],
          ['inside', 'inside'],
        ],
      },
      { name: 'embedded', type: 'boolean' },
      { name: 'thin', type: 'boolean' },
    ],
  },
  {
    type: 'expandable',
    name: 'hide',
    title: 'Hide controls',
    schema: [
      {
        type: 'grid',
        name: '',
        schema: [
          { name: 'name', type: 'boolean' },
          { name: 'icon', type: 'boolean' },
          { name: 'seconds', type: 'boolean' },
          { name: 'day', type: 'boolean' },
          { name: 'month', type: 'boolean' },
          { name: 'year', type: 'boolean' },
        ],
      },
    ],
  },
  {
    type: 'expandable',
    title: 'Actions',
    schema: [
      { name: 'tap_action', selector: { action: {} } },
      { name: 'double_tap_action', selector: { action: {} } },
      { name: 'hold_action', selector: { action: {} } },
    ],
  },
];

@customElement('ios-datetime-picker-card-editor')
export class IOSDateTimePickerCardEditor extends LitElement implements LovelaceCardEditor {
  private static readonly CONFIG_CHANGED_EVENT = 'config-changed';

  @property({ type: Object }) hass!: HomeAssistant;
  @property() private config!: IOSDateTimePickerCardConfig;

  private computeLabel({ name }: { name: string }): string {
    return NAME_TO_LABEL_MAP[name] || name;
  }

  private valueChanged(ev: CustomEvent): void {
    const newConfig = { ...this.config, ...ev.detail.value };
    this.dispatch(newConfig);
  }

  render(): TemplateResult {
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${this.config}
        .schema=${SCHEMA}
        .computeLabel=${this.computeLabel}
        @value-changed=${this.valueChanged}
      ></ha-form>
    `;
  }

  setConfig(config: IOSDateTimePickerCardConfig): void {
    this.config = config;
  }

  private dispatch(config: IOSDateTimePickerCardConfig): void {
    const event = new CustomEvent(IOSDateTimePickerCardEditor.CONFIG_CHANGED_EVENT, {
      bubbles: true,
      composed: true,
      detail: { config },
    });

    this.dispatchEvent(event);
  }
}
