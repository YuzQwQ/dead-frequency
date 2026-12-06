/* 钥匙耐久：按「开几次」计，不用护甲那套浮点磨损。
   存在 Stack.integrity / maxDurability 里，好处是背包格的耐久条、物品详情的
   「耐久 x / y」、悬浮提示三处都能直接复用，不必为钥匙再造一套 UI。

   `integrity` 在钥匙身上是「剩余次数」，护甲那套 armorDefinition 只认护甲 id，
   两边不会互相干扰。 */
import type { ItemId } from './data.ts';
import type { Stack } from './inventory.ts';

export const keyMaxUses: Partial<Record<ItemId, number>> = {
  marketStockKey: 10,
  managerCollectionKey: 10,
};

export const isKeyItem = (id: ItemId): boolean => Object.hasOwn(keyMaxUses, id);

/* 老存档里没有这两个字段的钥匙，一律按满耐久处理。 */
export const keyUsesMax = (entry: Stack) => entry.maxDurability ?? keyMaxUses[entry.id] ?? 0;
export const keyUsesLeft = (entry: Stack) => entry.integrity ?? keyUsesMax(entry);
export const keyRatio = (entry: Stack) => {
  const maximum = keyUsesMax(entry);
  return maximum > 0 ? Math.max(0, Math.min(1, keyUsesLeft(entry) / maximum)) : 0;
};
