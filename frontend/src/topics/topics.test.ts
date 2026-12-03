import { describe, expect, it } from 'vitest';
import { getTopicActivityCount, getTopicById, type Topic } from './index';
import type { TaskProps } from './types';

const DummyTask = (_props: TaskProps) => null;
const DummyComponent = () => null;

describe('getTopicActivityCount', () => {
  it('counts all registered activities in Level 16 (5 tasks in 16.0 + 2 component sub-levels = 7)', () => {
    const level16 = getTopicById('level-16');
    expect(level16).toBeDefined();
    const expected = level16!.modules.reduce(
      (sum, m) => sum + (m.tasks ? m.tasks.length : m.component ? 1 : 0),
      0,
    );
    expect(expected).toBe(7);
    expect(getTopicActivityCount(level16!)).toBe(expected);
  });

  it('keeps Level 17 count at its 3 component-based modules (3)', () => {
    const level17 = getTopicById('level-17');
    expect(level17).toBeDefined();
    expect(getTopicActivityCount(level17!)).toBe(3);
  });

  it('handles mixed task-based and component-based modules without double-counting or undercounting', () => {
    const mixedTopic: Topic = {
      id: 'mixed',
      title: 'Mixed',
      slug: 'mixed',
      description: 'Mixed',
      badge: 'Class 1',
      iconName: 'PlusCircle',
      accentColor: '#333333',
      modules: [
        {
          id: 'm1',
          title: 'Tasks module',
          description: 'Has 2 tasks',
          tasks: [
            { title: 'T1', component: DummyTask },
            { title: 'T2', component: DummyTask },
          ],
          component: DummyComponent, // should not double-count when tasks is present
        },
        {
          id: 'm2',
          title: 'Component module',
          description: 'Single screen',
          component: DummyComponent,
        },
        {
          id: 'm3',
          title: 'Empty tasks module',
          description: 'Zero tasks',
          tasks: [],
        },
      ],
    };

    expect(getTopicActivityCount(mixedTopic)).toBe(3);
  });
});
