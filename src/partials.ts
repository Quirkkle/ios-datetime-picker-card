import { LovelaceCard } from 'custom-card-helpers';
import { html, TemplateResult } from 'lit';
import { IOSDateTimePickerCardConfig } from './types';

export class ErrorCard {
  static error(error: string, origConfig: IOSDateTimePickerCardConfig): TemplateResult {
    const errorCard = document.createElement('hui-error-card') as LovelaceCard;
    errorCard.setConfig({
      type: 'error',
      error,
      origConfig,
    });

    return html`${errorCard}`;
  }
}
