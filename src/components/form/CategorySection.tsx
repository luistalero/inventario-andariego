import type { ProductSchemaItem } from '../../types/inventory';
import { ProductCard } from './ProductCard';

interface CategorySectionProps {
  title: string;
  subtitle?: string;
  items: ProductSchemaItem[];
  quantities: Record<string, string>;
  onQuantityChange: (productId: string, value: string) => void;
}

export function CategorySection({
  title,
  subtitle,
  items,
  quantities,
  onQuantityChange,
}: CategorySectionProps) {
  const filledCount = items.filter(
    (item) => (quantities[item.id] ?? '').trim().length > 0,
  ).length;

  return (
    <section className="section-block" aria-label={title}>
      <div className="section-banner">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="section-subtitle">{subtitle}</p>}
        </div>
        <span className="section-counter">
          {filledCount}/{items.length}
        </span>
      </div>

      <div className="cards-list">
        {items.map((item) => (
          <ProductCard
            key={item.id}
            item={item}
            value={quantities[item.id] ?? ''}
            onChange={(val) => onQuantityChange(item.id, val)}
          />
        ))}
      </div>
    </section>
  );
}
