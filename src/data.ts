import cavaJson from '../data/cava.json';
import chipotleJson from '../data/chipotle.json';
import choptJson from '../data/chopt.json';
import digJson from '../data/dig.json';
import justsaladJson from '../data/justsalad.json';
import subwayJson from '../data/subway.json';
import sweetgreenJson from '../data/sweetgreen.json';
import type { BrandData, BrandId, ItemMap } from './types';
import { buildItemMap } from './utils';

export const BRAND_ORDER: readonly BrandId[] = [
  'chipotle',
  'sweetgreen',
  'justsalad',
  'cava',
  'chopt',
  'subway',
  'dig',
];

export const BRANDS: Readonly<Record<BrandId, BrandData>> = {
  chipotle: chipotleJson as unknown as BrandData,
  sweetgreen: sweetgreenJson as unknown as BrandData,
  justsalad: justsaladJson as unknown as BrandData,
  cava: cavaJson as unknown as BrandData,
  chopt: choptJson as unknown as BrandData,
  subway: subwayJson as unknown as BrandData,
  dig: digJson as unknown as BrandData,
};

export const ITEM_MAPS: Readonly<Record<BrandId, ItemMap>> = {
  chipotle: buildItemMap(BRANDS.chipotle),
  sweetgreen: buildItemMap(BRANDS.sweetgreen),
  justsalad: buildItemMap(BRANDS.justsalad),
  cava: buildItemMap(BRANDS.cava),
  chopt: buildItemMap(BRANDS.chopt),
  subway: buildItemMap(BRANDS.subway),
  dig: buildItemMap(BRANDS.dig),
};

export function isBrandId(value: unknown): value is BrandId {
  return typeof value === 'string' && (BRAND_ORDER as readonly string[]).includes(value);
}
