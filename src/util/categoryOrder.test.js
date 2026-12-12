import { sortByCategoryOrder, categoryIdFromHref, categoryIdFromName } from './categoryOrder';

describe('categoryOrder', () => {
  it('puts Home Repairs first and Furniture Assembly third, unknown ids last', () => {
    const ids = ['furniture', 'moving', 'mounting', 'yard', 'Trades', 'new-one', 'repair', 'other'];
    const sorted = sortByCategoryOrder(ids.map(id => ({ id }))).map(c => c.id);
    expect(sorted).toEqual([
      'repair',
      'mounting',
      'furniture',
      'yard',
      'moving',
      'Trades',
      'other',
      'new-one',
    ]);
  });

  it('reads ids from links and names', () => {
    expect(categoryIdFromHref('/s?pub_categoryLevel1=pet-care')).toEqual('pet-care');
    expect(categoryIdFromHref('/s')).toEqual(null);
    expect(categoryIdFromName('Home Repairs & Handyman')).toEqual('repair');
  });
});
