import { Component, inject, signal } from '@angular/core';
import { CatalogApi } from '../../core/api/catalog-api';
import { Category } from '../../core/api/models/catalog.models';
import { CategoryCard } from '../../shared/ui/category-card/category-card';

@Component({
  selector: 'tx-home',
  standalone: true,
  imports: [CategoryCard],
  template: `
    <div class="cats">
      @for (c of categories(); track c.id; let i = $index) {
        <tx-category-card [category]="c" [index]="i" />
      }
    </div>
  `,
  styles: [`
    /* Square pictures: two per row on a phone, three on a desktop. */
    .cats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; padding: 1rem; }
    @media (min-width: 900px) { .cats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; } }
  `],
})
export class Home {
  private api = inject(CatalogApi);
  categories = signal<Category[]>([]);
  constructor() {
    this.api.getCategories().subscribe((list) => this.categories.set(list));
  }
}
