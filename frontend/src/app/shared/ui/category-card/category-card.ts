import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '../../../core/api/models/catalog.models';

/**
 * Frame colours, picked by the card's position so neighbours always differ.
 * Every one keeps white text at 4.9:1 or better. The order follows the seeded catalogue:
 * fruit, vegetables, greens, dried fruit, meat, dairy, bread, grains, drinks.
 */
export const CATEGORY_COLORS = [
  '#C2410C', '#15803D', '#0F766E', '#92400E', '#B91C1C',
  '#1D4ED8', '#A16207', '#7C3AED', '#0E7490', '#BE123C',
] as const;

@Component({
  selector: 'tx-category-card',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a class="cat" [routerLink]="['/category', category().id]" [style.--c]="color()">
      <span class="pic">
        @if (category().image) {
          <img [src]="category().image" alt="" loading="lazy" decoding="async" />
        }
      </span>
      <span class="bar">
        <span class="name">{{ category().name }}</span>
        <span class="chev" aria-hidden="true">›</span>
      </span>
    </a>
  `,
  styles: [`
    :host { display: flex; }
    .cat { flex: 1; display: flex; flex-direction: column; border: 3px solid var(--c); border-radius: 18px;
      overflow: hidden; background: #fff; color: #fff; text-decoration: none;
      box-shadow: 0 4px 14px rgba(0,0,0,.08); transition: transform .15s ease, box-shadow .15s ease; }
    .cat:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(0,0,0,.14); }
    .cat:focus-visible { outline: 3px solid var(--c); outline-offset: 3px; }
    /* A square box with object-fit: contain shows the whole picture, whatever its shape. */
    .pic { display: block; aspect-ratio: 1; background: #fff; }
    .pic:empty { background: #f4f4f4; background: color-mix(in srgb, var(--c) 12%, #fff); }
    .pic img { display: block; width: 100%; height: 100%; object-fit: contain; }
    /* flex: 1 lets the band absorb a two-line name, so every card in a row ends level. */
    .bar { flex: 1; display: flex; align-items: center; justify-content: space-between; gap: .5rem;
      padding: .6rem .75rem; background: var(--c); }
    .name { font-weight: 700; font-size: 1rem; line-height: 1.25; }
    .chev { flex: none; width: 1.75rem; height: 1.75rem; border-radius: 50%; background: rgba(255,255,255,.25);
      display: grid; place-items: center; font-weight: 700; }
    @media (min-width: 900px) { .name { font-size: 1.1rem; } }
  `],
})
export class CategoryCard {
  category = input.required<Category>();
  /** Position in the list; picks the frame colour. */
  index = input(0);
  color = computed(() => CATEGORY_COLORS[this.index() % CATEGORY_COLORS.length]);
}
