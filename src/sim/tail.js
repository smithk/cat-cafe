// What a cat says with its tail. It always shows what the cat really feels, and it means the
// same for every cat, so a player who watches closely can learn to read it.
// Based on how real cats use their tails (PetMD, RSPCA and Cats.com guides).

export const TAIL_MEANS = {
  up: 'friendly and sure of itself',
  hook: 'happy, coming as a friend',
  quiver: 'so pleased to see you',
  loose: 'relaxed',
  twitch: 'curious, or hunting',
  swish: 'concentrating, or starting to have enough',
  lash: 'annoyed: leave me alone',
  low: 'uneasy',
  tucked: 'scared',
  puffed: 'badly frightened',
};

export function tailSignal(cafe, cat) {
  const { tick } = cafe.state;
  const { act, thought } = cat;
  const going = act.phase === 'go';
  if (act.type === 'flee' || (act.type === 'hide' && going)) return 'puffed';
  if (act.type === 'hide' || thought?.icon === 'scared') return 'tucked';

  const pet = cat.petted && cat.petted.until > tick ? cat.petted : null;
  if (pet?.how === 'no' || thought?.icon === 'annoyed') return 'lash';
  if (pet?.how === 'fine' && pet.again >= 4) return 'swish'; // a warning, before it has had enough
  if (act.type === 'nap' && !going) return 'loose';
  if (pet?.how === 'love') return pet.rolled ? 'loose' : 'quiver';

  if (thought?.icon === 'yuck' || cat.calmUntil > tick) return 'low'; // it had a fright a moment ago
  switch (act.type) {
    case 'ask': return going ? 'up' : 'quiver';
    case 'visit': return !going ? 'quiver' : (cat.memory.friends[act.target] ?? 0) >= 0.35 ? 'hook' : 'up';
    case 'play with': return going || tick - act.started > 13 ? 'twitch' : 'swish'; // it swishes just before it pounces
    case 'chase': case 'sniff': case 'explore': case 'knock over': return 'twitch';
  }
  if (cat.carrying) return 'up'; // proud of its loot
  if (thought?.icon === 'smug' || (going && cat.needs.company < 0.2)) return 'hook';
  return 'loose';
}
