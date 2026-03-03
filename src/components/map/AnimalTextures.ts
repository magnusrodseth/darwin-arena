import { Assets, Texture, Rectangle } from 'pixi.js';

// Vite static imports for each animal sprite strip
import sheepUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Pasturing Sheep/PasturingSheep.png';
import pigUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Dainty Pig/DaintyPig.png';
import gooseUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Honking Goose/HonkingGoose.png';
import chickenUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Clucking Chicken/CluckingChicken.png';
import turtleUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Slow Turtle/SlowTurtle.png';
import wolfUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Timber Wolf/TimberWolf.png';
import foxUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Snow Fox/SnowFox.png';
import boarUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Mad Boar/MadBoar.png';
import catUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Meowing Cat/MeowingCat.png';
import crabUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Coral Crab/CoralCrab.png';
import frogUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Leaping Frog/LeapingFrog.png';
import toadUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Croaking Toad/CroakingToad.png';
import skunkUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Stinky Skunk/StinkySkunk.png';
import chickUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Tiny Chick/TinyChick.png';
import porcupineUrl from '@/assets/animal-sprites/Basic Asset Pack/Basic Animal Animations/Spikey Porcupine/SpikeyPorcupine.png';

// RPG character sprite strips (100x100 frames)
import soldierWalkUrl from '@/assets/characters/SoldierWalk.png';
import orcWalkUrl from '@/assets/characters/OrcWalk.png';

const FRAME_SIZE = 16;
const FRAME_COUNT = 4;

const CHARACTER_FRAME_SIZE = 100;
const CHARACTER_WALK_FRAMES = 8;

/** Map of animal name prefix → 4-frame Texture array for AnimatedSprite */
export type AnimalTextureMap = Record<string, Texture[]>;

/** Sprite strip URL keyed by the NPC name prefix (matches NPC_NAME_PREFIXES) */
const ANIMAL_STRIPS: Record<string, string> = {
  Sheep: sheepUrl,
  Pig: pigUrl,
  Goose: gooseUrl,
  Chicken: chickenUrl,
  Turtle: turtleUrl,
  Wolf: wolfUrl,
  Fox: foxUrl,
  Boar: boarUrl,
  Cat: catUrl,
  Crab: crabUrl,
  Frog: frogUrl,
  Toad: toadUrl,
  Skunk: skunkUrl,
  Chick: chickUrl,
  Porcupine: porcupineUrl,
};

/** Load all animal sprite strips and slice into 4-frame texture arrays. */
export async function loadAnimalTextures(): Promise<AnimalTextureMap> {
  const map: AnimalTextureMap = {};

  const entries = Object.entries(ANIMAL_STRIPS);
  const bases = await Promise.all(
    entries.map(([, url]) =>
      Assets.load({ src: url, data: { scaleMode: 'nearest' } }),
    ),
  );

  for (let i = 0; i < entries.length; i++) {
    const [name] = entries[i];
    const base = bases[i];
    const frames: Texture[] = [];
    for (let f = 0; f < FRAME_COUNT; f++) {
      frames.push(
        new Texture({
          source: base.source,
          frame: new Rectangle(f * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE),
        }),
      );
    }
    map[name] = frames;
  }

  return map;
}

/** RPG character textures — array of [name, frames] for random assignment */
export type CharacterTextureList = { name: string; frames: Texture[] }[];

const CHARACTER_STRIPS: Record<string, string> = {
  Soldier: soldierWalkUrl,
  Orc: orcWalkUrl,
};

/** Load RPG character walk strips (100×100 frames, 8 per strip). */
export async function loadCharacterTextures(): Promise<CharacterTextureList> {
  const entries = Object.entries(CHARACTER_STRIPS);
  const bases = await Promise.all(
    entries.map(([, url]) =>
      Assets.load({ src: url, data: { scaleMode: 'nearest' } }),
    ),
  );

  const list: CharacterTextureList = [];
  for (let i = 0; i < entries.length; i++) {
    const [name] = entries[i];
    const base = bases[i];
    const frames: Texture[] = [];
    for (let f = 0; f < CHARACTER_WALK_FRAMES; f++) {
      frames.push(
        new Texture({
          source: base.source,
          frame: new Rectangle(
            f * CHARACTER_FRAME_SIZE,
            0,
            CHARACTER_FRAME_SIZE,
            CHARACTER_FRAME_SIZE,
          ),
        }),
      );
    }
    list.push({ name, frames });
  }

  return list;
}
