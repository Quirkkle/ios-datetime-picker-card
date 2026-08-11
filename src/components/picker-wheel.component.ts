import { css, CSSResult, html, LitElement, PropertyValues, TemplateResult } from 'lit';
import { customElement, property, query, queryAll } from 'lit/decorators.js';
import { LOOP_PAD_ROWS, SETTLE_FRAMES, WHEEL_FACES } from '../const';
import {
  createDragShim,
  createScrollWatcher,
  maintainInfiniteLoop,
  prefersReducedMotion,
  ScrollWatcher,
} from '../scroll';

function mod(value: number, limit: number): number {
  return ((value % limit) + limit) % limit;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * A single iOS-style picker column.
 *
 * The interactive surface is an invisible, scroll-snapping `<ul>` of empty rows;
 * everything visible is derived from its `scrollTop`. Native scrolling gives us
 * momentum, rubber-banding and snapping for free, which is why there is no
 * animation library here.
 *
 * The visible drum is a handful of faces arranged on a cylinder. They are
 * recycled rather than rendered one-per-value: at any moment only the faces
 * around the current row exist, and each frame repositions them and refreshes
 * their text. That keeps a 60-value column down to nine elements, and — because
 * no face is permanently bound to a value — a column of any length can wrap.
 */
@customElement('ios-picker-wheel')
export class PickerWheelComponent extends LitElement {
  static readonly EVENT_INPUT = 'wheel-input';
  static readonly EVENT_CHANGE = 'wheel-change';
  static readonly EVENT_INTERACTION = 'wheel-interaction';

  /** Display strings, already padded. */
  @property({ type: Array }) items: string[] = [];
  @property({ type: Number }) selectedIndex = 0;
  @property({ type: Boolean }) loop = false;

  /**
   * Explicit column width (any CSS length, e.g. `'9ch'`), overriding
   * `--tpc-item-width` for this instance. Columns with long text (month
   * names, compact date labels) need more room than the numeric default.
   */
  @property({ type: String }) width = '';

  /**
   * Faces on a full turn of the cylinder. Only a few of them ever exist; the
   * number sets the angle between rows, and so how sharply the column curves.
   */
  @property({ type: Number }) faces = WHEEL_FACES;

  @property({ type: String }) label = '';

  @query('.controller') private controller!: HTMLUListElement;
  @query('.wheel') private wheelEl!: HTMLElement;
  @queryAll('.face') private faceEls!: NodeListOf<HTMLElement>;

  private watcher?: ScrollWatcher;
  private teardownDrag?: () => void;
  private resizeObserver?: ResizeObserver;

  private step = 0;
  private radius = 0;
  private faceText: string[] = [];
  private pointerActive = false;
  private scrolling = false;
  private lastEmittedIndex = -1;
  private hasPositioned = false;
  /**
   * Scrolls we caused ourselves land here. A timestamp rather than a flag
   * because the browser dispatches `scroll` asynchronously — by the time the
   * event arrives, a flag cleared synchronously would already be down, and the
   * card would treat positioning the wheel as the user setting a value.
   */
  private suppressUntil = 0;

  /** Duplicate rows repeated before the first value and after the last. */
  private get pad(): number {
    return this.loop ? LOOP_PAD_ROWS : 0;
  }

  private get rowCount(): number {
    return this.items.length + this.pad * 2;
  }

  private get suppressed(): boolean {
    return performance.now() < this.suppressUntil;
  }

  /** Scroll offset at which `index` sits in the middle of the viewport. */
  private topFor(index: number): number {
    return (this.pad + index) * this.step;
  }

  private get innerAngle(): number {
    return 360 / Math.max(3, this.faces);
  }

  /** Faces to keep on either side of the selected one. */
  private get halfWindow(): number {
    const visible = Number(
      getComputedStyle(this).getPropertyValue('--tpc-visible-items').trim() || 5
    );

    return Math.max(2, Math.ceil(visible / 2) + 1);
  }

  get isInteracting(): boolean {
    return this.pointerActive || this.scrolling;
  }

  get currentIndex(): number {
    if (!this.controller || this.step <= 0 || this.items.length === 0) {
      return this.selectedIndex;
    }

    const raw = Math.round(this.controller.scrollTop / this.step) - this.pad;

    return this.loop ? mod(raw, this.items.length) : clamp(raw, 0, this.items.length - 1);
  }

  scrollToIndex(index: number, smooth = false): void {
    if (!this.controller || this.step <= 0) {
      return;
    }

    const target = this.topFor(clamp(index, 0, this.items.length - 1));

    if (Math.abs(this.controller.scrollTop - target) < 1) {
      this.renderFrame();
      return;
    }

    this.lastEmittedIndex = index;
    this.updateAria(index);
    // Long enough to cover a smooth scroll and the frames it takes to settle.
    this.suppressUntil = performance.now() + (smooth ? 900 : 300);

    if (smooth && !prefersReducedMotion()) {
      this.controller.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      this.controller.scrollTop = target;
      this.renderFrame();
    }
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.hasPositioned = false;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.teardown();

    if (this.isInteracting) {
      this.pointerActive = false;
      this.scrolling = false;
      this.emitInteraction(false);
    }
  }

  protected firstUpdated(): void {
    this.setup();
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has('items') || changed.has('faces') || changed.has('loop')) {
      this.faceText = [];
      this.measure();
      this.hasPositioned = false;
      this.applySelectedIndex(false);
      return;
    }

    if (changed.has('selectedIndex')) {
      this.applySelectedIndex(true);
    }
  }

  private applySelectedIndex(smooth: boolean): void {
    if (this.isInteracting || this.currentIndex === this.selectedIndex) {
      return;
    }

    this.scrollToIndex(this.selectedIndex, smooth);
  }

  private setup(): void {
    this.measure();
    this.scrollToIndex(this.selectedIndex, false);

    this.watcher = createScrollWatcher(this.controller, {
      frames: SETTLE_FRAMES,
      onStart: () => this.onScrollStart(),
      onFrame: () => this.onScrollFrame(),
      onStop: () => this.onScrollStop(),
    });

    this.teardownDrag = createDragShim(this.controller, {
      onStart: () => {
        // The user takes precedence over anything we were doing.
        this.suppressUntil = 0;
        this.pointerActive = true;
        this.emitInteraction(true);
      },
      onMove: () => {
        this.wrap();
        this.renderFrame();
        this.emitInput();
      },
      resolve: (projected) =>
        clamp(Math.round(projected / this.step), 0, this.rowCount - 1) * this.step,
      onRelease: () => {
        this.pointerActive = false;
      },
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this);
    }
  }

  private teardown(): void {
    this.watcher?.destroy();
    this.watcher = undefined;
    this.teardownDrag?.();
    this.teardownDrag = undefined;
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
  }

  /**
   * Derives geometry from the rendered DOM rather than by parsing CSS
   * variables, so themes are free to express sizes in any unit.
   */
  private measure(): void {
    const row = this.controller?.querySelector<HTMLElement>('li:not(.spacer)');

    this.step = row?.getBoundingClientRect().height ?? 0;
    // Distance from the cylinder's axis to a face: the apothem of a regular
    // polygon with `faces` sides of length `step`.
    this.radius = this.step > 0 ? this.step / (2 * Math.tan(Math.PI / Math.max(3, this.faces))) : 0;

    if (this.wheelEl) {
      this.wheelEl.style.transform = `translate3d(0, 0, ${-this.radius}px)`;
    }
  }

  /**
   * Written straight to the DOM rather than through the template: this runs on
   * every frame of a scroll, and Lit's diffing is not worth paying for that.
   */
  private updateAria(index: number): void {
    if (!this.controller) {
      return;
    }

    this.controller.setAttribute('aria-valuenow', String(index));
    this.controller.setAttribute('aria-valuetext', this.items[index] ?? '');
  }

  /**
   * Home Assistant renders cards inside hidden views and collapsed sections,
   * where the scroller has no height and `scrollTop` silently stays at 0. Redo
   * the initial positioning the first time we actually get a size.
   */
  private onResize(): void {
    const previousStep = this.step;

    this.measure();

    if (this.step <= 0) {
      return;
    }

    if (!this.hasPositioned || previousStep !== this.step) {
      this.hasPositioned = true;
      this.scrollToIndex(this.selectedIndex, false);
    }
  }

  /** Keeps a looping column stitched across its seam. */
  private wrap(): void {
    if (this.loop) {
      maintainInfiniteLoop(this.controller, this.step, this.pad, this.items.length);
    }
  }

  private onScrollStart(): void {
    if (this.suppressed || this.scrolling) {
      return;
    }

    this.scrolling = true;
    this.emitInteraction(true);
  }

  private onScrollFrame(): void {
    if (!this.suppressed) {
      this.wrap();
    }

    this.renderFrame();

    if (!this.suppressed) {
      this.emitInput();
    }
  }

  private onScrollStop(): void {
    this.renderFrame();

    if (this.suppressed) {
      this.suppressUntil = 0;
      return;
    }

    if (this.scrolling) {
      this.scrolling = false;
      this.emitInteraction(false);
    }

    this.emitChange();
  }

  /** Places every face on the cylinder for the current scroll position. */
  private renderFrame(): void {
    const count = this.items.length;

    if (!this.wheelEl || this.step <= 0 || count === 0) {
      return;
    }

    const position = this.controller.scrollTop / this.step - this.pad;
    const centre = Math.round(position);
    const half = this.halfWindow;

    this.faceEls.forEach((face, slot) => {
      const row = centre + slot - half;
      const inRange = this.loop || (row >= 0 && row < count);
      const text = inRange ? this.items[mod(row, count)] : '';

      if (this.faceText[slot] !== text) {
        this.faceText[slot] = text;
        face.textContent = text;
      }

      // How far this row sits from the selected one, in rows.
      const offset = row - position;

      face.style.transform =
        `rotateX(${-offset * this.innerAngle}deg) translate3d(0, 0, ${this.radius}px)`;
      face.classList.toggle('is-selected', Math.abs(offset) < 0.5);
    });
  }

  private emitInput(): void {
    const index = this.currentIndex;

    if (index === this.lastEmittedIndex) {
      return;
    }

    this.lastEmittedIndex = index;
    this.updateAria(index);
    this.dispatchEvent(new CustomEvent(PickerWheelComponent.EVENT_INPUT, { detail: { index } }));
  }

  private emitChange(): void {
    const index = this.currentIndex;

    this.lastEmittedIndex = index;
    this.updateAria(index);
    this.dispatchEvent(new CustomEvent(PickerWheelComponent.EVENT_CHANGE, { detail: { index } }));
  }

  private emitInteraction(active: boolean): void {
    this.dispatchEvent(
      new CustomEvent(PickerWheelComponent.EVENT_INTERACTION, { detail: { active } })
    );
  }

  private onKeyDown(event: KeyboardEvent): void {
    const offsets: Record<string, number> = {
      ArrowUp: -1,
      ArrowDown: 1,
      PageUp: -5,
      PageDown: 5,
    };

    let next: number | undefined;

    if (event.key in offsets) {
      const raw = this.currentIndex + offsets[event.key];
      next = this.loop ? mod(raw, this.items.length) : clamp(raw, 0, this.items.length - 1);
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = this.items.length - 1;
    }

    if (next === undefined) {
      return;
    }

    event.preventDefault();

    if (next === this.currentIndex) {
      return;
    }

    this.scrollToIndex(next, true);
    this.updateAria(next);
    // Discrete input commits straight away, like a button press.
    this.dispatchEvent(
      new CustomEvent(PickerWheelComponent.EVENT_CHANGE, { detail: { index: next } })
    );
  }

  render(): TemplateResult {
    const rows = new Array(this.rowCount).fill(0);
    const slots = new Array(this.halfWindow * 2 + 1).fill(0);

    return html`
      <div class="control" style=${this.width ? `width: ${this.width}` : ''}>
        <ul
          class="controller"
          role="spinbutton"
          tabindex="0"
          aria-label=${this.label}
          aria-valuemin="0"
          aria-valuemax=${Math.max(0, this.items.length - 1)}
          aria-valuenow=${this.selectedIndex}
          aria-valuetext=${this.items[this.selectedIndex] ?? ''}
          @keydown=${this.onKeyDown}
        >
          <li class="spacer" aria-hidden="true"></li>
          ${rows.map(() => html`<li aria-hidden="true"></li>`)}
          <li class="spacer" aria-hidden="true"></li>
        </ul>

        <div class="wheel" aria-hidden="true">
          ${slots.map(() => html`<div class="face"></div>`)}
        </div>
      </div>
    `;
  }

  static get styles(): CSSResult {
    return css`
      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      /*
       * Sizes come down from the card as --tpc-item-height / --tpc-visible-count
       * so a layout default and a theme override can coexist; the literal
       * fallbacks here only apply when the component is used standalone.
       */
      :host {
        --tpc-line-height: var(--tpc-item-height, 34px);
        --tpc-visible-items: var(--tpc-visible-count, 5);
        --tpc-item-width: var(--ios-datetime-picker-wheel-item-width, 3.4ch);
        --tpc-font-size: var(--ios-datetime-picker-wheel-font-size, 1.45rem);
        --tpc-perspective: var(--ios-datetime-picker-wheel-perspective, 120px);

        display: block;
        position: relative;
        z-index: 1;
      }

      .control {
        position: relative;
        font-size: var(--tpc-font-size);
        width: var(--tpc-item-width);
        height: calc(var(--tpc-line-height) * var(--tpc-visible-items));
        overflow: hidden;
        perspective: var(--tpc-perspective);
        -webkit-mask-image: linear-gradient(transparent, #000 28%, #000 72%, transparent);
        mask-image: linear-gradient(transparent, #000 28%, #000 72%, transparent);
      }

      .controller {
        position: absolute;
        inset: 0;
        margin: 0;
        padding: 0;
        list-style: none;
        overflow-x: hidden;
        overflow-y: auto;
        scroll-snap-type: y mandatory;
        overscroll-behavior: contain;
        touch-action: pan-y;
        scrollbar-width: none;
        -ms-overflow-style: none;
        -webkit-overflow-scrolling: touch;
        outline: none;
        /* The rows exist only as snap targets. */
        color: transparent;
        z-index: 2;
      }

      .controller::-webkit-scrollbar {
        display: none;
      }

      .controller > li {
        height: var(--tpc-line-height);
        scroll-snap-align: center;
      }

      /* Brings the first and last rows to the centre of the viewport. */
      .controller > li.spacer {
        height: calc((100% - var(--tpc-line-height)) / 2);
        scroll-snap-align: none;
      }

      .wheel {
        position: absolute;
        top: 50%;
        left: 0;
        width: 100%;
        height: var(--tpc-line-height);
        margin-top: calc(var(--tpc-line-height) / -2);
        transform-style: preserve-3d;
        pointer-events: none;
      }

      .face {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        backface-visibility: hidden;
        font-size: var(--tpc-font-size);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--tpc-wheel-text-color, var(--secondary-text-color, #8e8e93));
      }

      .face.is-selected {
        color: var(--tpc-wheel-selected-text-color, var(--primary-text-color, #000));
      }

      .controller:focus-visible {
        outline: 2px solid var(--tpc-accent-color, var(--primary-color, #03a9f4));
        outline-offset: -2px;
        border-radius: 6px;
      }
    `;
  }
}
