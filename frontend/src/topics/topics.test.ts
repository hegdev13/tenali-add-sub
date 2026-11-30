import { describe, expect, it } from 'vitest';
import { getTopicActivityCount, getTopicById } from './index';

describe('getTopicActivityCount', () => {
  it('derives Level 16 activity count dynamically from its registered tasks', () => {
    const level16 = getTopicById('level-16');
    expect(level16).toBeDefined();
    const expectedTasks = level16!.modules.reduce((sum, m) => sum + (m.tasks?.length ?? 0), 0);
    expect(expectedTasks).toBe(5);
    expect(getTopicActivityCount(level16!)).toBe(expectedTasks);
  });

  it('keeps Level 17 count at its module count (3)', () => {
    const level17 = getTopicById('level-17');
    expect(level17).toBeDefined();
    expect(getTopicActivityCount(level17!)).toBe(3);
  });
});
