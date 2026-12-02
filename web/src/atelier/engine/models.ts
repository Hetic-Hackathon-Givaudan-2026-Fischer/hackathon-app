// Emballages de supermarché en cotes réelles (mètres) : sol du produit en
// y = 0, face imprimée vers l'allée (+z). Géométries partagées, mises en cache.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CategoryId } from '../../engine/experience';
import { cached } from '../../engine/scene/shared/cache';
import { seedOf } from '../../engine/scene/shared/random';
import { assemble, part } from '../../engine/scene/products/models/parts';
import { doypackGeometry } from '../../engine/scene/products/models/pouch';
import { AISLE_FAMILIES, familiesOf } from '../../immersive/aisleFamilies';
import {
  aluminium,
  brass,
  carton,
  content,
  enamel,
  glass,
  plastic,
} from './finish';
import { contentTone, packTone } from './palette';
import { printFor, type PrintSpec } from './prints';
import type { ShelfTrend } from './trends';

export const KINDS = [
  'bouteille',
  'canette',
  'brique',
  'bocal',
  'boite',
  'sachet',
  'boiteMetal',
] as const;
export type Kind = (typeof KINDS)[number];

export interface Pack {
  /** Encombrement : largeur (x), profondeur (z), hauteur. */
  width: number;
  depth: number;
  height: number;
  print: PrintSpec;
  /** `print` : impression de la saveur ; `tone` et `fill` : emballage, contenu. */
  build(print: THREE.Material, tone: string, fill: string): THREE.Group;
}

type Profile = readonly (readonly [number, number])[];

/** Arc des étiquettes collées sur un corps rond ; ±54° restent lisibles. */
const LABEL_ARC = 3.2;
const LABEL_FACE = 1.9 / LABEL_ARC;
/** Impression tout autour : seule la face vue de l'allée porte le nom. */
const WRAP_FACE = 0.3;
const SEGMENTS = 48;

const geometries = new Map<string, THREE.BufferGeometry>();

function geo(
  key: string,
  create: () => THREE.BufferGeometry,
): THREE.BufferGeometry {
  return cached(geometries, key, create);
}

function lathe(key: string, profile: Profile): THREE.BufferGeometry {
  return geo(
    key,
    () =>
      new THREE.LatheGeometry(
        profile.map(([radius, y]) => new THREE.Vector2(radius, y)),
        SEGMENTS,
      ),
  );
}

/** Bande cylindrique ouverte, centrée sur l'allée (`arc` en radians). */
function band(radius: number, height: number, arc: number) {
  return geo(
    `band:${radius}:${height}:${arc}`,
    () =>
      new THREE.CylinderGeometry(
        radius,
        radius,
        height,
        SEGMENTS,
        1,
        true,
        -arc / 2,
        arc,
      ),
  );
}

function roundedBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
) {
  return geo(
    `box:${width}:${height}:${depth}:${radius}`,
    () => new RoundedBoxGeometry(width, height, depth, 2, radius),
  );
}

function plane(width: number, height: number) {
  return geo(
    `plane:${width}:${height}`,
    () => new THREE.PlaneGeometry(width, height),
  );
}

/** Toit à deux pentes d'une brique (faîte le long de x), indexé avec ses uv. */
function gableGeometry(width: number, depth: number, rise: number) {
  const x = width / 2;
  const z = depth / 2;
  const positions = [
    [-x, 0, z, x, 0, z, x, rise, 0, -x, rise, 0],
    [x, 0, -z, -x, 0, -z, -x, rise, 0, x, rise, 0],
    [x, 0, z, x, 0, -z, x, rise, 0],
    [-x, 0, -z, -x, 0, z, -x, rise, 0],
  ].flat();
  const uvs = [
    0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0.5, 1, 0, 0, 1,
    0, 0.5, 1,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13]);
  geometry.computeVertexNormals();
  return geometry;
}

const BOTTLE_GLASS: Profile = [
  [0, 0.003],
  [0.03, 0],
  [0.037, 0.003],
  [0.04, 0.012],
  [0.04, 0.19],
  [0.0385, 0.205],
  [0.033, 0.224],
  [0.024, 0.242],
  [0.0165, 0.258],
  [0.014, 0.27],
  [0.014, 0.286],
  [0, 0.286],
];
const BOTTLE_FILL: Profile = [
  [0, 0.006],
  [0.0355, 0.006],
  [0.0375, 0.014],
  [0.0375, 0.19],
  [0.036, 0.204],
  [0.031, 0.221],
  [0, 0.221],
];
const BOTTLE_CAP: Profile = [
  [0, 0.284],
  [0.0162, 0.284],
  [0.0162, 0.309],
  [0.0148, 0.312],
  [0, 0.312],
];

/** Bouteille en verre, jus de la famille, capsule laquée, étiquette papier. */
const bouteille: Pack = {
  width: 0.08,
  depth: 0.08,
  height: 0.312,
  print: {
    style: 'etiquette',
    width: 0.0405 * LABEL_ARC,
    height: 0.1,
    face: LABEL_FACE,
  },
  build: (print, tone, fill) =>
    assemble(
      part(lathe('bouteille-verre', BOTTLE_GLASS), glass(), [0, 0, 0]),
      part(lathe('bouteille-jus', BOTTLE_FILL), content(fill), [0, 0, 0]),
      part(lathe('bouteille-capsule', BOTTLE_CAP), enamel(tone), [0, 0, 0]),
      part(band(0.0405, 0.1, LABEL_ARC), print, [0, 0.112, 0]),
    ),
};

const CAN_BODY: Profile = [
  [0, 0.01],
  [0.022, 0.006],
  [0.031, 0],
  [0.034, 0.002],
  [0.036, 0.012],
  [0.036, 0.15],
  [0.033, 0.158],
  [0.0285, 0.165],
  [0.029, 0.168],
  [0.0275, 0.169],
  [0.0265, 0.166],
  [0, 0.166],
];

/** Canette 50 cl : aluminium, corps imprimé tout autour. */
const canette: Pack = {
  width: 0.072,
  depth: 0.072,
  height: 0.169,
  print: {
    style: 'canette',
    width: 2 * Math.PI * 0.0362,
    height: 0.136,
    face: WRAP_FACE,
  },
  build: (print) =>
    assemble(
      part(lathe('canette-corps', CAN_BODY), aluminium(), [0, 0, 0]),
      part(band(0.0362, 0.136, Math.PI * 2), print, [0, 0.081, 0]),
      part(
        roundedBox(0.018, 0.0016, 0.011, 0.0007),
        aluminium(),
        [0, 0.1668, 0.006],
      ),
    ),
};

const BRICK = { width: 0.095, depth: 0.064, body: 0.2, rise: 0.032 } as const;

/** Bouchon vissé au milieu de la pente avant du toit. */
function brickCap(): THREE.Mesh {
  const tilt = Math.atan2(BRICK.rise, BRICK.depth / 2);
  const lift = 0.006;
  const cap = part(
    geo(
      'brique-bouchon',
      () => new THREE.CylinderGeometry(0.011, 0.012, 2 * lift, 24),
    ),
    plastic(),
    [
      0,
      BRICK.body + BRICK.rise / 2 + lift * Math.cos(tilt),
      BRICK.depth / 4 + lift * Math.sin(tilt),
    ],
  );
  cap.rotation.x = tilt;
  return cap;
}

/** Brique carton à toit (lait, boisson végétale) : faîte soudé, bouchon. */
const brique: Pack = {
  width: BRICK.width,
  depth: BRICK.depth,
  height: BRICK.body + BRICK.rise + 0.012,
  print: {
    style: 'brique',
    width: BRICK.width - 0.004,
    height: BRICK.body - 0.004,
    face: 1,
  },
  build: (print, tone) => {
    const { width, depth, body, rise } = BRICK;
    const side = carton(tone);
    return assemble(
      part(roundedBox(width, body, depth, 0.002), side, [0, body / 2, 0]),
      part(plane(width - 0.004, body - 0.004), print, [
        0,
        body / 2,
        depth / 2 + 0.0004,
      ]),
      part(
        geo('brique-toit', () => gableGeometry(width, depth, rise)),
        side,
        [0, body, 0],
      ),
      part(roundedBox(width, 0.013, 0.004, 0.0015), side, [
        0,
        body + rise + 0.005,
        0,
      ]),
      brickCap(),
    );
  },
};

const JAR_GLASS: Profile = [
  [0, 0.002],
  [0.042, 0],
  [0.047, 0.004],
  [0.048, 0.012],
  [0.048, 0.098],
  [0.0465, 0.104],
  [0.0425, 0.108],
  [0.0425, 0.114],
  [0, 0.114],
];
const JAR_FILL: Profile = [
  [0, 0.005],
  [0.044, 0.005],
  [0.0455, 0.012],
  [0.0455, 0.094],
  [0, 0.094],
];
const JAR_LID: Profile = [
  [0, 0.1068],
  [0.0446, 0.1068],
  [0.0458, 0.108],
  [0.0458, 0.1272],
  [0.043, 0.13],
  [0, 0.13],
];

/** Bocal en verre, confiture ou pâte, couvercle laqué. */
const bocal: Pack = {
  width: 0.096,
  depth: 0.096,
  height: 0.13,
  print: {
    style: 'etiquette',
    width: 0.0484 * LABEL_ARC,
    height: 0.058,
    face: LABEL_FACE,
  },
  build: (print, tone, fill) =>
    assemble(
      part(lathe('bocal-verre', JAR_GLASS), glass(), [0, 0, 0]),
      part(lathe('bocal-contenu', JAR_FILL), content(fill), [0, 0, 0]),
      part(lathe('bocal-couvercle', JAR_LID), enamel(tone), [0, 0, 0]),
      part(band(0.0484, 0.058, LABEL_ARC), print, [0, 0.055, 0]),
    ),
};

const BOX = { width: 0.17, height: 0.24, depth: 0.058 } as const;

/** Boîte carton (biscuits, céréales) : flancs de la famille, face imprimée. */
const boite: Pack = {
  ...BOX,
  print: {
    style: 'boite',
    width: BOX.width - 0.003,
    height: BOX.height - 0.003,
    face: 1,
  },
  build: (print, tone) =>
    assemble(
      part(roundedBox(BOX.width, BOX.height, BOX.depth, 0.0018), carton(tone), [
        0,
        BOX.height / 2,
        0,
      ]),
      part(plane(BOX.width - 0.003, BOX.height - 0.003), print, [
        0,
        BOX.height / 2,
        BOX.depth / 2 + 0.0004,
      ]),
    ),
};

/** Le doypack du magasin, agrandi au format d'un sachet de 250 g. */
const POUCH_SCALE = [1.55, 1.72, 1.35] as const;

/** Sachet doypack en film imprimé, fond plat pour tenir debout. */
const sachet: Pack = {
  width: 0.155,
  depth: 0.062,
  height: 0.22,
  print: { style: 'sachet', width: 0.155, height: 0.22, face: 1 },
  build: (print) => {
    const pouch = part(doypackGeometry(), print, [0, 0, 0]);
    pouch.scale.set(...POUCH_SCALE);
    return assemble(pouch);
  },
};

const TIN_BODY: Profile = [
  [0, 0],
  [0.041, 0],
  [0.0438, 0.003],
  [0.044, 0.008],
  [0.044, 0.138],
  [0, 0.138],
];
const TIN_LID: Profile = [
  [0, 0.131],
  [0.0447, 0.131],
  [0.0458, 0.132],
  [0.0458, 0.162],
  [0.0432, 0.165],
  [0, 0.165],
];

/** Boîte métal (thé, épices) : corps laqué, couvercle laiton, bande papier. */
const boiteMetal: Pack = {
  width: 0.092,
  depth: 0.092,
  height: 0.165,
  print: {
    style: 'bande',
    width: 2 * Math.PI * 0.0444,
    height: 0.07,
    face: WRAP_FACE,
  },
  build: (print, tone) =>
    assemble(
      part(lathe('boite-metal-corps', TIN_BODY), enamel(tone), [0, 0, 0]),
      part(lathe('boite-metal-couvercle', TIN_LID), brass(), [0, 0, 0]),
      part(band(0.0444, 0.07, Math.PI * 2), print, [0, 0.068, 0]),
    ),
};

export const PACKS: Readonly<Record<Kind, Pack>> = {
  bouteille,
  canette,
  brique,
  bocal,
  boite,
  sachet,
  boiteMetal,
};

/** Formats plausibles de chaque rayon (type de produit de Data/IA). */
const BY_AISLE: Readonly<Record<CategoryId, readonly Kind[]>> = {
  boissons: ['bouteille', 'canette', 'brique'],
  'produits-laitiers': ['brique', 'bocal'],
  'desserts-lactes': ['bocal'],
  glaces: ['bocal', 'boiteMetal'],
  chocolats: ['boite', 'boiteMetal'],
  confiseries: ['sachet', 'boiteMetal'],
  biscuits: ['boite', 'sachet'],
  viennoiseries: ['sachet'],
  cereales: ['boite', 'sachet'],
  snacks: ['sachet'],
  sauces: ['bouteille', 'bocal'],
  plats: ['bocal', 'boiteMetal', 'sachet'],
  vegetal: ['brique'],
  nutrition: ['boiteMetal', 'sachet'],
};

function kindsOf(aisle: string): readonly Kind[] {
  return (BY_AISLE as Record<string, readonly Kind[]>)[aisle] ?? [];
}

/** Rayons de l'arôme : son type principal (Data/IA), sinon ceux de sa famille. */
function aislesOf(trend: ShelfTrend): readonly string[] {
  if (trend.productType) return [trend.productType];
  return Object.keys(AISLE_FAMILIES).filter((aisle) =>
    familiesOf(aisle).includes(trend.family),
  );
}

/** Format de l'arôme : stable d'une page à l'autre, cohérent avec ses rayons. */
export function kindOf(trend: ShelfTrend): Kind {
  const kinds = [...new Set(aislesOf(trend).flatMap(kindsOf))];
  const options = kinds.length > 0 ? kinds : KINDS;
  return options[seedOf(String(trend.id)) % options.length] ?? 'bouteille';
}

/** Emballage d'un arôme : format, impression (saveur seule) et teintes. */
export function createProduct(trend: ShelfTrend): THREE.Group {
  const kind = kindOf(trend);
  const pack = PACKS[kind];
  const print = printFor(pack.print, trend.name, trend.family);
  return pack.build(print, packTone(trend.family), contentTone(trend.family));
}

/** Gabarit du format choisi pour un arôme (pose en rayon). */
export function packOf(trend: ShelfTrend): Pack {
  return PACKS[kindOf(trend)];
}
