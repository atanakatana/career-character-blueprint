import { cn } from '@/lib/utils'

/**
 * Equipped pets, by item id. Same paths the server sends as each pet's `icon` (content.py SHOP_ITEMS,
 * GET /shop); GameContent carries no item list, so the art is mapped here the way Mk42 does (SPRITES[pet]).
 * _reports/tools/tests/companion.test.cjs checks this table against the server's icons.
 */
const PET_ART: Record<string, string> = {
  'pet-slime': '/game/pets/pet-slime.png',
  'pet-bat': '/game/pets/pet-bat.png',
  'pet-sprite': '/game/pets/pet-sprite.png',
  'pet-fox': '/game/pets/pet-fox.png',
  'pet-owl': '/game/pets/pet-owl.png',
  'pet-dragon': '/game/pets/pet-dragon.png',
}

/**
 * The hero with their companion at their side, as in Mk42 (legacy-base.html paintSprites: the pet at the
 * sprite's lower right, 42 % of its size, bobbing with lq-petbob). Sized in percent of the sprite, so it follows
 * however the sprite is sized (prop or class). Unlike Mk42's camp, whose CSS also enlarged the pet to the hero's
 * size and hid the hero, the pet stays at 42 % everywhere. Decorative: the pet itself is named on the Karakter
 * page. Still under reduced motion.
 */
export function WithCompanion({ pet, children, className }: { pet?: string | null; children: React.ReactNode; className?: string }) {
  const art = pet ? PET_ART[pet] : undefined
  return (
    <span className={cn('relative inline-block align-top leading-[0]', className)}>
      {children}
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art} alt="" aria-hidden="true" draggable={false} data-companion={pet}
          className="pointer-events-none absolute bottom-[2%] right-[-2%] h-[42%] w-[42%] object-contain [filter:drop-shadow(0_3px_3px_rgba(0,0,0,.5))] motion-safe:animate-lq-petbob"
          style={{ imageRendering: 'pixelated' }} />
      )}
    </span>
  )
}
