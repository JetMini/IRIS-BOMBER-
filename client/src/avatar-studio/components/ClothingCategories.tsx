import React from 'react';
import { CLOTHING_CATEGORIES_META } from '../data/clothingItems';
import type { ClothingCategory } from '../types/clothing';

interface ClothingCategoriesProps {
  activeCategory: ClothingCategory;
  onSelectCategory: (category: ClothingCategory) => void;
}

export const ClothingCategories: React.FC<ClothingCategoriesProps> = ({
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <div className="as-category-list" role="tablist" aria-label="หมวดหมู่เสื้อผ้า">
      {CLOTHING_CATEGORIES_META.map((cat) => {
        const active = cat.id === activeCategory;
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`as-category-btn ${active ? 'active' : ''}`}
            onClick={() => onSelectCategory(cat.id)}
          >
            <span className="as-cat-icon">{cat.icon}</span>
            <span className="as-cat-label">{cat.labelTh}</span>
          </button>
        );
      })}
    </div>
  );
};
