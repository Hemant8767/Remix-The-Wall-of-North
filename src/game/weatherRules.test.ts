import test from 'node:test';
import assert from 'node:assert/strict';
import { JUNGLE_POS, PASTURE_POS } from './worldData';
import {
  DAYS_PER_SEASON,
  DAYS_PER_WEEK,
  GAME_DAY_SECONDS,
  WEATHER_TRANSITION_RATE,
  computeWeatherEffects,
  computeWeatherParticleProfile,
  getGameCalendar,
  getSeasonVisualTint,
  resolveRegionalWeather,
} from './weatherRules';
import type { BiomeId } from './types';

test('Weather starts pleasant on Day 1 and transitions smoothly with 15-30s lerp constant', () => {
  const clearVillage = resolveRegionalWeather({
    x: 0,
    z: 8,
    biome: 'village',
    elapsedSec: 10,
    locationMode: 'world',
    atmoFogNear: 90,
    atmoFogFar: 295,
    atmoIndex: 0,
  });
  const cherryDay1 = resolveRegionalWeather({
    x: 240,
    z: -140,
    biome: 'cherry_blossom',
    elapsedSec: 10,
    locationMode: 'world',
    atmoFogNear: 90,
    atmoFogFar: 295,
    atmoIndex: 0,
  });

  assert.equal(clearVillage.kind, 'clear');
  assert.equal(clearVillage.season, 'spring');
  assert.equal(clearVillage.seasonLabel, 'Spring');
  assert.equal(clearVillage.dayOfSeason, 1);
  assert.equal(clearVillage.daysPerSeason, DAYS_PER_SEASON);
  assert.equal(clearVillage.speedMultiplier, 1);
  assert.equal(clearVillage.visibilityRange, 20);
  assert.equal(cherryDay1.kind, 'clear');

  // Verify exponential rate achieves ~86-98% progress between 15s and 30s
  const progress15s = 1 - Math.exp(-WEATHER_TRANSITION_RATE * 15);
  const progress25s = 1 - Math.exp(-WEATHER_TRANSITION_RATE * 25);
  assert.ok(progress15s >= 0.84 && progress15s <= 0.94, `Expected smooth 15s settle ~86-94%, got ${progress15s}`);
  assert.ok(progress25s >= 0.95, `Expected ~95%+ settle within 25s, got ${progress25s}`);
});

test('Seasons cycle slowly (8 days per season) and weather remains Clear/Pleasant ~75-80% of the year', () => {
  const springDay1 = getGameCalendar(0);
  const summerDay1 = getGameCalendar(DAYS_PER_SEASON * GAME_DAY_SECONDS + 10);
  const autumnDay1 = getGameCalendar(DAYS_PER_SEASON * 2 * GAME_DAY_SECONDS + 10);
  const winterDay1 = getGameCalendar(DAYS_PER_SEASON * 3 * GAME_DAY_SECONDS + 10);
  const year2Spring = getGameCalendar(DAYS_PER_SEASON * 4 * GAME_DAY_SECONDS + 10);

  assert.equal(springDay1.season, 'spring');
  assert.equal(summerDay1.season, 'summer');
  assert.equal(autumnDay1.season, 'autumn');
  assert.equal(winterDay1.season, 'winter');
  assert.equal(year2Spring.season, 'spring');
  assert.equal(year2Spring.dayOfSeason, 1);

  assert.notEqual(getSeasonVisualTint('spring').foliageHex, getSeasonVisualTint('autumn').foliageHex);
  assert.notEqual(getSeasonVisualTint('summer').groundHex, getSeasonVisualTint('winter').groundHex);

  const weekCheck = getGameCalendar(DAYS_PER_WEEK * GAME_DAY_SECONDS + 42);
  assert.equal(weekCheck.dayNumber, 8);
  assert.equal(weekCheck.weekNumber, 2);

  // Sample a full 4-season year across biomes & afternoon/morning slices
  const temperateBiomes: BiomeId[] = ['meadow', 'forest', 'cherry_blossom', 'savanna', 'jungle'];
  let pleasantSamples = 0;
  let totalSamples = 0;
  let desertPrecipCount = 0;
  let winterTemperateRainCount = 0;
  let winterSnowCount = 0;
  let springSummerThunderCount = 0;

  for (let seedOffset = 0; seedOffset < 4; seedOffset++) {
    const worldSeed = 0x5f3759df + seedOffset * 104729;
    for (let day = 0; day < DAYS_PER_SEASON * 4; day++) {
      for (const frac of [0.2, 0.5]) {
        const elapsedSec = day * GAME_DAY_SECONDS + GAME_DAY_SECONDS * frac;

        for (const biome of temperateBiomes) {
          const w = resolveRegionalWeather({
            x: 200,
            z: 180,
            biome,
            elapsedSec,
            locationMode: 'world',
            atmoFogNear: 90,
            atmoFogFar: 295,
            atmoIndex: 0,
            worldSeed,
          });
          totalSamples++;
          if (w.kind === 'clear' || w.kind === 'breeze') {
            pleasantSamples++;
          }
          if ((w.season === 'spring' || w.season === 'summer') && w.kind === 'thunderstorm') {
            springSummerThunderCount++;
          }
          if (w.season === 'winter' && biome !== 'jungle') {
            if (w.kind === 'rain' || w.kind === 'thunderstorm') {
              winterTemperateRainCount++;
            }
            if (w.kind === 'snowfall' || w.kind === 'snowstorm') {
              winterSnowCount++;
            }
          }
        }

        const desertW = resolveRegionalWeather({
          x: -500,
          z: 500,
          biome: 'desert',
          elapsedSec,
          locationMode: 'world',
          atmoFogNear: 90,
          atmoFogFar: 295,
          atmoIndex: 0,
          worldSeed,
        });
        if (desertW.kind === 'rain' || desertW.kind === 'thunderstorm' || desertW.kind === 'snowfall' || desertW.kind === 'snowstorm') {
          desertPrecipCount++;
        }
      }
    }
  }

  const pleasantRatio = pleasantSamples / totalSamples;
  assert.ok(
    pleasantRatio >= 0.72 && pleasantRatio <= 0.9,
    `Expected mostly clear/pleasant weather (~75-82%), got ${(pleasantRatio * 100).toFixed(1)}%`,
  );
  assert.equal(desertPrecipCount, 0, 'Desert must never receive rain or snow');
  assert.equal(winterTemperateRainCount, 0, 'Winter must replace temperate rain with snow');
  assert.ok(winterSnowCount > 0, 'Winter should bring occasional light snow/flurries or rare blizzards');
  assert.ok(springSummerThunderCount > 0, 'Spring & Summer should allow occasional passing afternoon thunderstorms');
});

test('Underground caves and interiors shelter the hero from outdoor weather and sky lighting', () => {
  const caveSheltered = resolveRegionalWeather({
    x: PASTURE_POS.x,
    z: PASTURE_POS.z,
    biome: 'tundra',
    elapsedSec: DAYS_PER_SEASON * 3 * GAME_DAY_SECONDS + 200,
    locationMode: 'cave',
    atmoFogNear: 90,
    atmoFogFar: 295,
    atmoIndex: 0,
  });
  const interiorSheltered = resolveRegionalWeather({
    x: JUNGLE_POS.x,
    z: JUNGLE_POS.z,
    biome: 'jungle',
    elapsedSec: 5 * GAME_DAY_SECONDS + 500,
    locationMode: 'interior',
    atmoFogNear: 90,
    atmoFogFar: 295,
    atmoIndex: 0,
  });

  assert.equal(caveSheltered.kind, 'clear');
  assert.equal(caveSheltered.label, 'Underground');
  assert.equal(caveSheltered.speedMultiplier, 1);
  assert.equal(caveSheltered.visibilityPct, 100);

  assert.equal(interiorSheltered.kind, 'clear');
  assert.equal(interiorSheltered.label, 'Sheltered Indoors');
  assert.equal(interiorSheltered.speedMultiplier, 1);
  assert.equal(interiorSheltered.visibilityPct, 100);
});

test('computeWeatherEffects and particle profiles scale thunderstorm, breeze, sandstorm, rain, and snow across day/night', () => {
  const sand = computeWeatherEffects('sandstorm', 0.9, 90, 295, 0);
  const rainDay = computeWeatherEffects('rain', 0.78, 95, 315, 0);
  const rainDusk = computeWeatherEffects('rain', 0.78, 82, 280, 1);
  const rainNight = computeWeatherEffects('rain', 0.78, 68, 245, 2);
  const thunderDay = computeWeatherEffects('thunderstorm', 0.8, 95, 315, 0);
  const breezeDay = computeWeatherEffects('breeze', 0.32, 95, 315, 0);

  assert.ok(sand.visibilityRange < rainDay.visibilityRange);
  assert.ok(thunderDay.visibilityRange < rainDay.visibilityRange);
  assert.ok(breezeDay.visibilityRange === 20 && breezeDay.speedMultiplier === 1);
  assert.ok(rainDusk.visibilityRange < rainDay.visibilityRange, 'Dusk rain should tighten visibility relative to Day');
  assert.ok(rainNight.visibilityRange < rainDusk.visibilityRange, 'Night rain should tighten visibility further');

  const snowWideDay = computeWeatherParticleProfile({
    kind: 'snowfall',
    intensity: 0.65,
    atmoIndex: 0,
    visibilityRange: 16,
  });
  const snowTightNight = computeWeatherParticleProfile({
    kind: 'snowstorm',
    intensity: 0.85,
    atmoIndex: 2,
    visibilityRange: 5.5,
  });
  const thunderProfile = computeWeatherParticleProfile({
    kind: 'thunderstorm',
    intensity: 0.8,
    atmoIndex: 0,
    visibilityRange: 9.6,
  });

  assert.ok(snowTightNight.horizontalSpan < snowWideDay.horizontalSpan);
  assert.ok(snowTightNight.densityScale > snowWideDay.densityScale);
  assert.ok(thunderProfile.splashRateScale > 0.6);
  assert.ok(thunderProfile.streakLengthScale > 1.4);
});
