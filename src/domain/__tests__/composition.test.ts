import { hasCompositionAnswer, toggleStoneType, toggleUnknownComposition } from '../composition';
import type { StoneComposition } from '@/types/profile';

const empty: StoneComposition = { types: [], unknown: false };

describe('stone composition selection', () => {
  it('supports multiple types', () => {
    let c = toggleStoneType(empty, 'calcium-oxalate');
    c = toggleStoneType(c, 'urate');
    expect(c.types).toEqual(['calcium-oxalate', 'urate']);
    c = toggleStoneType(c, 'calcium-oxalate');
    expect(c.types).toEqual(['urate']);
  });

  it('«Не знаю» clears every chosen type and the confirmation', () => {
    const c = toggleUnknownComposition({ types: ['urate', 'cystine'], unknown: false, confirmation: 'lab' });
    expect(c).toMatchObject({ types: [], unknown: true, confirmation: undefined });
  });

  it('choosing a type clears «Не знаю»', () => {
    const c = toggleStoneType({ types: [], unknown: true }, 'struvite');
    expect(c).toMatchObject({ types: ['struvite'], unknown: false });
  });

  it('pressing «Не знаю» again unselects it', () => {
    expect(toggleUnknownComposition({ types: [], unknown: true }).unknown).toBe(false);
  });

  it('drops the confirmation when the last type is removed', () => {
    const c = toggleStoneType({ types: ['urate'], unknown: false, confirmation: 'lab' }, 'urate');
    expect(c.confirmation).toBeUndefined();
  });

  it('knows when the question is answered', () => {
    expect(hasCompositionAnswer(empty)).toBe(false);
    expect(hasCompositionAnswer({ types: [], unknown: true })).toBe(true);
    expect(hasCompositionAnswer({ types: ['other'], unknown: false })).toBe(true);
  });
});
