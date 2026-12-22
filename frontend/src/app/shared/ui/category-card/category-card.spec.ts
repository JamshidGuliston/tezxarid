import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Category } from '../../../core/api/models/catalog.models';
import { CATEGORY_COLORS, CategoryCard } from './category-card';

const MEVALAR: Category = { id: 3, name: 'Mevalar', image: 'https://x.test/media/categories/mevalar.jpg', sort_order: 1 };

describe('CategoryCard', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [CategoryCard], providers: [provideRouter([])],
  }));

  async function render(category: Category, index?: number) {
    const fixture = TestBed.createComponent(CategoryCard);
    fixture.componentRef.setInput('category', category);
    if (index !== undefined) fixture.componentRef.setInput('index', index);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the category name and links to its route', async () => {
    const el = await render({ ...MEVALAR, image: '' });
    expect(el.textContent).toContain('Mevalar');
    expect(el.querySelector('a')!.getAttribute('href')).toContain('/category/3');
  });

  it('shows the whole picture as an <img>, not a cropped background', async () => {
    const el = await render(MEVALAR);
    const img = el.querySelector('img')!;
    expect(img.getAttribute('src')).toBe(MEVALAR.image);
    expect(img.getAttribute('alt')).toBe('');   // the name is already text next to it
    expect(el.querySelector('a')!.style.backgroundImage).toBe('');
  });

  it('renders no <img> when the category has no picture', async () => {
    const el = await render({ ...MEVALAR, image: '' });
    expect(el.querySelector('img')).toBeNull();
  });

  it('gives each position its own frame colour and wraps around the palette', async () => {
    const color = async (index: number) =>
      (await render(MEVALAR, index)).querySelector('a')!.style.getPropertyValue('--c');
    const first = await color(0);
    expect(first).toBe(CATEGORY_COLORS[0]);
    expect(await color(1)).toBe(CATEGORY_COLORS[1]);
    expect(await color(1)).not.toBe(first);
    expect(await color(CATEGORY_COLORS.length)).toBe(first);
  });

  it('has as many distinct colours as the seeded catalogue has categories', () => {
    expect(new Set(CATEGORY_COLORS).size).toBe(CATEGORY_COLORS.length);
    expect(CATEGORY_COLORS.length).toBeGreaterThanOrEqual(9);
  });
});
