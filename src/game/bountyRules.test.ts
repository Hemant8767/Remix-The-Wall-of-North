import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  acceptBountyContract,
  claimBountyContract,
  createDefaultBountyBoardState,
  generateDailyBounties,
  getActiveBountyCount,
  getReadyBountyCount,
  recordBountyKill,
  syncBountyBoardForDay,
  type BountyBoardState,
} from './bountyRules.ts';

describe('bountyRules', () => {
  it('generates deterministic daily contracts mixing bandit camps, dungeon monsters, and boss', () => {
    const day1A = generateDailyBounties(1, 12345);
    const day1B = generateDailyBounties(1, 12345);
    assert.deepEqual(day1A, day1B);
    assert.equal(day1A.length, 4);
    assert.equal(day1A.filter((c) => c.targetKind === 'bandit_camp').length, 2);
    assert.equal(day1A.filter((c) => c.targetKind === 'dungeon_monster').length, 1);
    assert.equal(day1A.filter((c) => c.targetKind === 'dungeon_boss').length, 1);
    for (const c of day1A) {
      assert.ok(c.goldReward > 0);
      assert.ok(c.xpReward > 0);
      assert.ok(c.requiredCount >= 1);
      assert.equal(c.status, 'available');
    }
  });

  it('refreshes contracts on day rollover while preserving totalClaimed', () => {
    let state = createDefaultBountyBoardState(1, 999);
    const camp = state.contracts.find((c) => c.targetKind === 'bandit_camp')!;
    state = acceptBountyContract(state, camp.id).state;
    for (let i = 0; i < camp.requiredCount; i++) {
      state = recordBountyKill(state, { kind: 'bandit_camp', campId: camp.campId }).state;
    }
    const claim = claimBountyContract(state, camp.id);
    assert.ok(claim.claimed);
    assert.equal(claim.state.totalClaimed, 1);

    const rolled = syncBountyBoardForDay(claim.state, 2, 999);
    assert.equal(rolled.refreshed, true);
    assert.equal(rolled.state.dayNumber, 2);
    assert.equal(rolled.state.totalClaimed, 1);
    assert.ok(rolled.state.contracts.every((c) => c.status === 'available' && c.progress === 0));
  });

  it('only tracks accepted contracts matching the specific bandit camp', () => {
    let state = createDefaultBountyBoardState(1, 42);
    const camps = state.contracts.filter((c) => c.targetKind === 'bandit_camp');
    const target = camps[0];
    const otherCampId = camps[1].campId;

    // Kill before accepting should do nothing
    const beforeAccept = recordBountyKill(state, { kind: 'bandit_camp', campId: target.campId });
    assert.equal(beforeAccept.updatedCount, 0);

    // Accept target only
    state = acceptBountyContract(state, target.id).state;
    assert.equal(getActiveBountyCount(state), 1);

    // Wrong camp kill should not advance
    const wrongCamp = recordBountyKill(state, { kind: 'bandit_camp', campId: otherCampId });
    assert.equal(wrongCamp.updatedCount, 0);

    // Right camp kills advance to ready
    let lastReady = 0;
    for (let i = 0; i < target.requiredCount; i++) {
      const res = recordBountyKill(state, { kind: 'bandit_camp', campId: target.campId });
      assert.equal(res.updatedCount, 1);
      state = res.state;
      lastReady = res.newlyReady.length;
    }
    assert.equal(lastReady, 1);
    assert.equal(getReadyBountyCount(state), 1);
  });

  it('matches dungeon bosses and golems for both boss and dungeon monster bounties', () => {
    let state = createDefaultBountyBoardState(3, 777);
    const monster = state.contracts.find((c) => c.targetKind === 'dungeon_monster')!;
    const boss = state.contracts.find((c) => c.targetKind === 'dungeon_boss')!;
    state = acceptBountyContract(state, monster.id).state;
    state = acceptBountyContract(state, boss.id).state;

    // Regular monster advances monster contract only
    const mRes = recordBountyKill(state, { kind: 'dungeon_monster', enemyName: 'Crystal Crawler' });
    assert.equal(mRes.updatedCount, 1);
    state = mRes.state;

    // Boss/golem advances both remaining contracts
    const bRes = recordBountyKill(state, { kind: 'dungeon_boss', isBoss: true, enemyName: 'Stone Golem' });
    assert.equal(bRes.updatedCount, 2);
    state = bRes.state;
    assert.equal(state.contracts.find((c) => c.id === boss.id)?.status, 'ready');
    assert.equal(state.contracts.find((c) => c.id === monster.id)?.progress, 2);
  });

  it('prevents double claims and safely hydrates corrupt saves', () => {
    let state = createDefaultBountyBoardState(1, 55);
    const boss = state.contracts.find((c) => c.targetKind === 'dungeon_boss')!;
    state = acceptBountyContract(state, boss.id).state;
    state = recordBountyKill(state, { kind: 'dungeon_boss', isBoss: true }).state;

    const first = claimBountyContract(state, boss.id);
    assert.ok(first.claimed);
    assert.equal(first.goldReward, boss.goldReward);
    assert.equal(first.xpReward, boss.xpReward);

    const second = claimBountyContract(first.state, boss.id);
    assert.equal(second.claimed, null);
    assert.equal(second.goldReward, 0);
    assert.equal(second.state.totalClaimed, 1);

    const hydratedNull = syncBountyBoardForDay(null, 1, 55);
    assert.equal(hydratedNull.state.contracts.length, 4);

    const corrupt = { dayNumber: 1, totalClaimed: -5, contracts: [{ id: 'bad' }] } as unknown as BountyBoardState;
    const hydratedCorrupt = syncBountyBoardForDay(corrupt, 1, 55);
    assert.equal(hydratedCorrupt.state.totalClaimed, 0);
    assert.equal(hydratedCorrupt.state.contracts.length, 4);
  });
});
