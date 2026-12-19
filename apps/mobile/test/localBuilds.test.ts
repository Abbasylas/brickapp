import { beforeEach, describe, expect, it } from 'vitest';
import { useLocalBuilds } from '../src/state/localBuilds';

beforeEach(() => useLocalBuilds.getState().clear());
describe('guest collection', () => {
  it('adds once per set, clamps bag progress, removes', () => {
    const s = useLocalBuilds.getState();
    expect(s.add({ set: '42227', name: 'Jeep', imageKey: 'jeep', totalBags: 3 })).toBe('ok');
    expect(useLocalBuilds.getState().add({ set: '42227', name: 'Jeep', imageKey: 'jeep', totalBags: 3 })).toBe('duplicate');
    const id = useLocalBuilds.getState().items[0]!.id;
    useLocalBuilds.getState().patch(id, { currentBag: 9 });
    expect(useLocalBuilds.getState().items[0]!.currentBag).toBe(3);
    useLocalBuilds.getState().patch(id, { currentBag: -2 });
    expect(useLocalBuilds.getState().items[0]!.currentBag).toBe(0);
    useLocalBuilds.getState().remove(id);
    expect(useLocalBuilds.getState().items).toHaveLength(0);
  });
});
