import { describe, it, expect } from 'vitest';
import { companyDrivers, DRIVER_PROFILES } from './companyDrivers';

const of = (industry: string, sector = '', debtToEquity: number | null = null) => companyDrivers({ industry, sector, debtToEquity });

describe('companyDrivers', () => {
  it('finds the profile by Yahoo industry first', () => {
    expect(of('Auto Manufacturers', 'Consumer Cyclical').profile).toBe('autos');
    expect(of('Banks - Regional', 'Financial Services').profile).toBe('banks');
    expect(of('Residential Construction', 'Consumer Cyclical').profile).toBe('construction'); // Haseko
    expect(of('Railroads', 'Industrials').profile).toBe('railways');
    expect(of('Conglomerates', 'Industrials').profile).toBe('traders');
  });

  it('falls back to the sector, else no profile', () => {
    expect(of('Something New', 'Utilities').profile).toBe('utilities');
    expect(of('Something New', 'Nothing').profile).toBeNull();
    expect(of('Something New', 'Nothing').drivers).toEqual([]);
  });

  it('weak yen helps exporters and hurts builders and airlines', () => {
    const effect = (industry: string) => of(industry).drivers.find((d) => d.factor === 'weakYen')?.effect;
    expect(effect('Auto Manufacturers')).toBe('helps');
    expect(effect('Residential Construction')).toBe('hurts');
    expect(effect('Airlines')).toBe('hurts');
  });

  it('high debt adds rising rates as a cost, except for financials and where the row has it', () => {
    expect(of('Auto Manufacturers', '', 1.5).drivers.at(-1)).toEqual({ factor: 'jpRatesUp', effect: 'hurts', why: 'drvWhyHighDebt' });
    expect(of('Auto Manufacturers', '', 0.5).drivers.some((d) => d.why === 'drvWhyHighDebt')).toBe(false);
    expect(of('Banks - Diversified', '', 5).drivers.some((d) => d.why === 'drvWhyHighDebt')).toBe(false);
    expect(of('Railroads', '', 2).drivers.filter((d) => d.factor === 'jpRatesUp')).toHaveLength(1);
  });

  it('every profile has at least two drivers and no factor twice', () => {
    for (const p of DRIVER_PROFILES) {
      expect(p.drivers.length).toBeGreaterThanOrEqual(2);
      expect(new Set(p.drivers.map((d) => d[0])).size).toBe(p.drivers.length);
    }
  });
});

describe('driver strings', () => {
  it('every factor and reason has a string in en, ja and pt', async () => {
    const { readFileSync } = await import('node:fs');
    for (const lang of ['en', 'ja', 'pt']) {
      const messages = JSON.parse(readFileSync(`src/messages/${lang}/common.json`, 'utf8')) as Record<string, string>;
      for (const p of DRIVER_PROFILES) {
        for (const [factor, , why] of p.drivers) {
          expect(messages[`drvFactor_${factor}`], `${lang} drvFactor_${factor}`).toBeTruthy();
          expect(messages[why], `${lang} ${why}`).toBeTruthy();
        }
      }
      expect(messages.drvWhyHighDebt).toBeTruthy();
    }
  });
});
