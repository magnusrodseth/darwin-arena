import { describe, it, expect } from 'vitest';
import { parseAction, groupActionsByType } from '../tick';

describe('parseAction', () => {
  it('parses valid move action', () => {
    const result = parseAction('{"action":"move","direction":"N"}');
    expect(result).toEqual({ action: 'move', direction: 'N' });
  });

  it('parses valid forage action', () => {
    const result = parseAction('{"action":"forage"}');
    expect(result).toEqual({ action: 'forage' });
  });

  it('parses valid rest action', () => {
    const result = parseAction('{"action":"rest"}');
    expect(result).toEqual({ action: 'rest' });
  });

  it('parses valid attack action', () => {
    const result = parseAction('{"action":"attack","targetId":42}');
    expect(result).toEqual({ action: 'attack', targetId: 42n });
  });

  it('parses valid signal action', () => {
    const result = parseAction('{"action":"signal","message":"hello","radius":3}');
    expect(result).toEqual({ action: 'signal', message: 'hello', radius: 3 });
  });

  it('parses valid breed action', () => {
    const result = parseAction('{"action":"breed","partnerId":7}');
    expect(result).toEqual({ action: 'breed', partnerId: 7n });
  });

  it('parses valid gift action', () => {
    const result = parseAction('{"action":"gift","targetId":5,"amount":10}');
    expect(result).toEqual({ action: 'gift', targetId: 5n, amount: 10 });
  });

  it('returns null for invalid JSON', () => {
    expect(parseAction('not json')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseAction('')).toBeNull();
  });

  it('returns null for missing action field', () => {
    expect(parseAction('{"direction":"N"}')).toBeNull();
  });

  it('returns null for unknown action type', () => {
    expect(parseAction('{"action":"fly"}')).toBeNull();
  });

  it('returns null for move with invalid direction', () => {
    expect(parseAction('{"action":"move","direction":"UP"}')).toBeNull();
  });

  it('returns null for move without direction', () => {
    expect(parseAction('{"action":"move"}')).toBeNull();
  });

  it('returns null for attack without targetId', () => {
    expect(parseAction('{"action":"attack"}')).toBeNull();
  });

  it('returns null for signal without message', () => {
    expect(parseAction('{"action":"signal","radius":3}')).toBeNull();
  });

  it('returns null for signal without radius', () => {
    expect(parseAction('{"action":"signal","message":"hi"}')).toBeNull();
  });

  it('returns null for gift without amount', () => {
    expect(parseAction('{"action":"gift","targetId":5}')).toBeNull();
  });

  it('returns null for non-object JSON', () => {
    expect(parseAction('"just a string"')).toBeNull();
  });

  it('returns null for null JSON', () => {
    expect(parseAction('null')).toBeNull();
  });

  it('returns null for array JSON', () => {
    expect(parseAction('[]')).toBeNull();
  });

  it('parses all 8 directions for move', () => {
    const directions = ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'];
    for (const dir of directions) {
      const result = parseAction(`{"action":"move","direction":"${dir}"}`);
      expect(result).toEqual({ action: 'move', direction: dir });
    }
  });
});

describe('groupActionsByType', () => {
  it('groups actions by type', () => {
    const actions = [
      { agentId: 1, action: { action: 'move' as const, direction: 'N' as const } },
      { agentId: 2, action: { action: 'forage' as const } },
      { agentId: 3, action: { action: 'move' as const, direction: 'S' as const } },
      { agentId: 4, action: { action: 'rest' as const } },
    ];

    const groups = groupActionsByType(actions);

    expect(groups['move']).toHaveLength(2);
    expect(groups['move'][0].agentId).toBe(1);
    expect(groups['move'][1].agentId).toBe(3);
    expect(groups['forage']).toHaveLength(1);
    expect(groups['forage'][0].agentId).toBe(2);
    expect(groups['rest']).toHaveLength(1);
    expect(groups['rest'][0].agentId).toBe(4);
  });

  it('empty actions returns empty object', () => {
    const groups = groupActionsByType([]);
    expect(groups).toEqual({});
  });

  it('single action type', () => {
    const actions = [
      { agentId: 1, action: { action: 'rest' as const } },
      { agentId: 2, action: { action: 'rest' as const } },
    ];

    const groups = groupActionsByType(actions);
    expect(Object.keys(groups)).toEqual(['rest']);
    expect(groups['rest']).toHaveLength(2);
  });

  it('all different action types', () => {
    const actions = [
      { agentId: 1, action: { action: 'move' as const, direction: 'N' as const } },
      { agentId: 2, action: { action: 'forage' as const } },
      { agentId: 3, action: { action: 'rest' as const } },
      {
        agentId: 4,
        action: { action: 'signal' as const, message: 'hi', radius: 2 },
      },
    ];

    const groups = groupActionsByType(actions);
    expect(Object.keys(groups).sort()).toEqual(['forage', 'move', 'rest', 'signal']);
  });
});
