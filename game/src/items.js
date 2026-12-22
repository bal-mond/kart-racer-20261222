// items.js — lantern-box loot: boost, shield, oil slick and homing spark.
// Comeback-weighted: racers further back draw stronger items more often.

export const ITEMS = {
  boost:  { label: 'LANTERN BOOST', icon: '»', color: '#ffd166', blurb: 'Flame burst of speed' },
  shield: { label: 'BUBBLE SHIELD', icon: '◎', color: '#2ec4b6', blurb: 'Blocks one hit' },
  oil:    { label: 'OIL SLICK',     icon: '●', color: '#3a3a5e', blurb: 'Drops behind you' },
  spark:  { label: 'HOMING SPARK',  icon: '✦', color: '#ef476f', blurb: 'Slows the kart ahead' },
};

export function drawItem(position, fieldSize, rand = Math.random) {
  const behind = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 leading, 1 last
  const weights = [
    ['boost', 34],
    ['shield', 26 - behind * 8],
    ['oil', 26 - behind * 12],
    ['spark', 14 + behind * 34],
  ];
  const total = weights.reduce((s, [, w]) => s + w, 0);
  let roll = rand() * total;
  for (const [key, w] of weights) {
    roll -= w;
    if (roll <= 0) return key;
  }
  return 'boost';
}

// Apply the player's held item. Returns a popup message for the HUD.
export function useItem(state, kart) {
  const key = kart.item;
  if (!key) return null;
  kart.item = null;
  if (key === 'boost') {
    kart.boost = 2.2;
    return 'LANTERN BOOST!';
  }
  if (key === 'shield') {
    kart.shield = 6;
    return 'BUBBLE SHIELD UP!';
  }
  if (key === 'oil') {
    state.oils.push({ total: kart.total - 500, offset: kart.offset, owner: kart.id, age: 0 });
    return 'OIL SLICK DROPPED!';
  }
  if (key === 'spark') {
    const ahead = state.karts
      .filter((k) => k.id !== kart.id && !k.finished && k.total > kart.total)
      .sort((a, b) => a.total - b.total)[0];
    state.sparks.push({
      total: kart.total + 400,
      offset: kart.offset,
      owner: kart.id,
      targetId: ahead ? ahead.id : -1,
      speed: 16500,
    });
    return ahead ? 'SPARK AWAY — ' + ahead.name + '!' : 'SPARK AWAY!';
  }
  return null;
}
