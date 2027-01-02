import { loadValleyPeople, valleyPeople } from '../valleyPeople';
import { watchSite } from '../../content/meruCommission';
import { assessment } from '../../content/meruCommission';
import { coastReview } from '../../coastReview';
import regionalUrl from '../../../assets/regional-rims.png';
import scarpUrl from '../../../assets/escarpments.png?no-inline';
const rimMode=coastReview ? new URLSearchParams(location.search).get('rims') : null;
const scarpMaps = new Set(['field_map_lothal','field_map_dwarka','field_map_twins','field_map_narmada','field_map_aravali']);
const RIM_KEY='review:regional-rims';
import { approachFoot, seatedAt, traceContact, trailContact, uprightFoot } from '../groundContact';
import { revealForeground } from '../foreground';
import { COAST_ATLAS, loadDistricts, showDistricts } from '../coastArt';
import { DELTA, BASIN } from '../../world/saltAndSilt';
import { bakeCoast } from '../coastTerrain';
import { replacedLayer } from '../coastPlan';
import { editingField, FieldKeyboard, keyboardFocusInUi, keyboardOwnedByUi } from '../fieldKeyboard';
import { SOMA_ATELIER } from '../../content/somaVigilState';
import type { SomaGathering } from '../systems/SomaGathering';
import { fieldFit, regionalView, revealGround, trailView } from '../fieldView';
import ascentAtlas from '../../../assets/meru/ascent.png?no-inline';
import { ASCENT_ART, ascentTerrain } from '../ascentArt';
import { onSlope } from '../../world/meruAscent';
import { MERU_PASSAGE, MERU_GATE, MERU_BASE_CAMP, ASCENT_MAP, meruField, overnightAllowed, MERU_MAP } from '../../content/meru';
import { meruEdgeAllowed } from '../../world/meruTraversal';
import { createFieldFog, FIELD_FOG_TEXTURE } from '../fieldFog';
import { fieldFrame, westernRunoff, MERU_PROP_FRAMES } from '../meruScenery';
import { bakeMeruTerrain, loadGroundProps, loadFoothillAtlas, loadMeruArt, MERU_SITES, MERU_ATLAS, MERU_SOMA_PLANT } from '../meruTerrain';
import { resolveExpedition } from '../../content/expeditionDefinitions';
import type { ActiveExpedition } from '../../content/expedition';
import { rangeAtGate, rangeGateForMap } from '../../content/archeryGround';
import { campPeople } from '../../content/campLife';
import { loadCaravanArt } from '../systems/CaravanRig';
import { EnkiduView } from '../systems/EnkiduView';
import { caravanCarriesEnkidu, caravanEnkiduPosition, ENKIDU_FOLLOWS, ENKIDU_ID, ENKIDU_JOINED } from '../../content/enkidu';
import { loadJourney } from '../../save';
import { TwinAmbienceView } from '../systems/TwinAmbienceView';
import { bakeTwinTerrain } from '../twinTerrainTextures';
import {TWIN_TURF,type TwinTurf} from '../twinTerrain';
import {railSpanWidth} from '../twinWalkway';
import { addCourtyardShadow, addTwinStaticShadow, COURTYARD_SHADOW } from '../twinCourtyardShadow';
import { bakeTwinScenery, TWIN_SITE_TEXTURE, TWIN_RELIEF_TEXTURE, TWIN_LANDMARK_TEXTURE } from '../twinSceneryTextures';
import { TWIN_SCENERY, twinSceneryReview, type TwinSceneryReview } from '../twinSceneryReview';
import { tramOnRail } from '../twinRail';
import { bakeTwinRailDetails, TWIN_RAIL_DETAILS } from '../twinRailTextures';
import { loadTwinArt, TWIN_KEYS, twinGroundArt } from '../twinArt';
import { TWIN_MAP } from '../../world/twinCities';
// The map: everything the player sees on the canvas.
//
// This is the only file in the project that knows Phaser exists, apart from `PhaserGame.tsx` and
// `tileTextures.ts`. World generation, species lookup and journal prose all live in `world/` and
// `content/`, which run under plain Node — so the tests exercise the real game logic and swapping
// engine versions touches this folder alone.

import Phaser from 'phaser';
import terrainUrl from '../../../assets/terrain.png';
import landmarksUrl from '../../../assets/landmarks.png';
import stationsUrl from '../../../assets/passenger-stations.png?no-inline';
import placesUrl from '../../../assets/places.png';
import monumentsUrl from '../../../assets/monuments.png';
import windmillUrl from '../../../assets/windmill-tower.png';
import bladesUrl from '../../../assets/windmill-blades.png';
import bridgeUrl from '../../../assets/bridge.png';
import riverBridgeUrl from '../../../assets/river-bridge.png';
import dugoutUrl from '../../../assets/dugout.png';
import dugoutNorthUrl from '../../../assets/dugout-north.png';
import dugoutSouthUrl from '../../../assets/dugout-south.png';
import carriageUrl from '../../../assets/carriage-end.png';
import lampUrl from '../../../assets/lamp-post.png';
import hutsUrl from '../../../assets/huts.png';
import overdrawUrl from '../../../assets/overdraw.png';
import featuresUrl from '../../../assets/features.png';
import floraUrl from '../../../assets/flora.png';
import edgesUrl from '../../../assets/edges.png';
import cliffsUrl from '../../../assets/cliffs.png';
import treelineUrl from '../../../assets/treeline.png';
import overhangUrl from '../../../assets/overhang.png';
import treesUrl from '../../../assets/trees.png';
import ropeUrl from '../../../assets/rope.png';
import roadUrl from '../../../assets/road.png';
import decorUrl from '../../../assets/decor.png';
import trackUrl from '../../../assets/track.png';
import type { RegionalCrossing } from '../EventBus';
import { EventBus, type UiToGame } from '../EventBus';
import {
  FEATURE_SHEET,
  FLORA_SHEET,
  HUT_SHEET,
  OVERDRAW_SHEET,
  LANDMARK_SHEET,
  PLACE_SHEET,
  MONUMENT_SHEET,
  WINDMILL_SHEET,
  BLADE_SHEET,
  BRIDGE_SHEET,
  RIVER_BRIDGE_SHEET,
  LAMP_SHEET,
  lampGlowKey,
  TERRAIN_SHEET,
  DECOR_SHEET,
  TRACK_SHEET,
  CARRIAGE_IMAGE,
  SHADOW_TEXTURE,
  cloudTextureKey,
  skyWaterTileKey,
  waterfallTextureKey,
  waterlineKey,
  TILE_SIZE,
  blendTextureKey,
  shoreTextureKey,
  bankTextureKey,
  rippleKey,
  undersideShadeKey,
  CLIFF_SHEET,
  TREELINE_SHEET,
  OVERHANG_SHEET,
  TREE_SHEET,
  ROPE_SHEET,
  ROAD_SHEET,
  createTileTextures,
  loadTileSheets,
  tileFrame,
  hasTileArt,
  placeholderTileKey,
  traceFrameFor,
} from '../tileTextures';
import { SWAY_PERIOD, planScene, somaSceneryFootprint, type Placement, type PlacementSheet } from '../scenePlan';
import { bustSite } from '../twinStoryArt';
import { cavePose, caveSceneryTiles, cavePropFrames, planCaveWalks, type CaveWalk } from '../caveCamp';
import { bustStage } from '../../content/twinStories';
import { planTwinResidents } from '../twinResidents';
import { BeeduView } from '../systems/BeeduView';
import { DUGOUT_VIEWS, ROW_SLOT, depthFor, dugoutFor, rowAtFoot, type DugoutView, type Edge } from '../frames';
import { atCamp, campCanHost, campIsOpen, caravanStageAt, effectiveCampKind, encampmentOn, setCaravanClock, wayIn } from '../../content/encampments';
import { campVisitors, runnerErrand } from '../../content/campLife';
import { campKey, campPieces } from '../campArt';
import { beatFor, beatKey, settleZoom, type ArrivalPlace } from '../arrival';
import { CampView } from '../systems/CampView';
import { TravellerView } from '../systems/TravellerView';
import { VisitorView } from '../systems/VisitorView';
import { PIP_INK, PIP_NEWS, PIP_RING } from '../marks';
import { WandererView } from '../systems/WandererView';
import { StraitView } from '../systems/StraitView';
import { loadStraitArt } from '../straitArt';
import { seaSeenFrom } from '../../content/strait';
import { HomesteadView } from '../systems/HomesteadView';

/**
 * Which loaded texture each kind of placement draws from.
 *
 * `marker` is a glyph and has none; `shadow` is a tinted quad and has none either -- see
 * `planIslandShadow` for why the island's shadow is not four frames of painted dark blue. `shore`
 * is baked per edge and variant rather than loaded, so `shoreTextureKey` names its texture
 * instead, and `contact` is the one shadow texture the traveller already uses.
 */

const SHEET_KEY: Record<
  Exclude<
    PlacementSheet,
    'marker' | 'shadow' | 'shore' | 'contact' | 'underside' | 'cloud' | 'waterfall'
  >,
  string
> = {
  twinHouses: TWIN_KEYS.houses, twinObjects: TWIN_KEYS.objects, twinRoutes: TWIN_KEYS.routes,
  twinRailDetail: TWIN_RAIL_DETAILS,
  twinHousesDetail: TWIN_KEYS.housesDetail, twinDetails: TWIN_KEYS.details, twinRims: TWIN_KEYS.rims,
  twinCourtyard: TWIN_KEYS.courtyard,
  twinNesLandmarks: 'twins-nes-landmarks',
  ...MERU_SITES,
  meruTent: MERU_ATLAS,
  meruCargo: campKey('adventurers', 2),
  meruRack: campKey('adventurers', 3),
  ascentArt: ASCENT_ART, meruArt: MERU_ATLAS,
  meruSoma: MERU_SOMA_PLANT,
  meruKitchen: MERU_ATLAS, meruPlatform: MERU_ATLAS, meruLotus: MERU_ATLAS, meruBrahma: MERU_ATLAS,
  twinSurfaces: 'twins-surfaces',
  twinEnvironment: 'twins-environment',
  twinHomesPainted: 'twins-homes-painted',
  twinStories:'twins-stories',
  twinCaveProps:'twins-cave-props',
  twinDryProps:'twins-dry-props',
  twinShrubs:'twins-shrubs',
  twinHighlandForms:'twins-highland-forms',
  twinRelief:TWIN_RELIEF_TEXTURE,
  twinSite:TWIN_SITE_TEXTURE,
  twinLandmark:TWIN_LANDMARK_TEXTURE,
  twinHighlandLife:'twins-highland-life',
  twinRoads:'twins-roads',
  twinLamp:'twins-covered-lamp',
  twinVergeGrass:OVERDRAW_SHEET,
  twinRailBridge:'twins-rail-jrpg',
  terrain: TERRAIN_SHEET,
  huts: HUT_SHEET,
  overdraw: OVERDRAW_SHEET,
  features: FEATURE_SHEET,
  flora: FLORA_SHEET,
  stations: 'passenger-stations',
  places: PLACE_SHEET,
  monuments: MONUMENT_SHEET,
  windmill: WINDMILL_SHEET,
  blades: BLADE_SHEET,
  bridge: BRIDGE_SHEET,
  riverBridge: RIVER_BRIDGE_SHEET,
  lamp: LAMP_SHEET,
  landmarks: LANDMARK_SHEET,
  decor: DECOR_SHEET,
  // The bank draws terrain through a mask, so it is baked rather than looked up -- this entry
  // exists for completeness and is never reached.
  bank: TERRAIN_SHEET,
  track: TRACK_SHEET,
  cliffs: CLIFF_SHEET,
  treeline: TREELINE_SHEET,
  overhang: OVERHANG_SHEET,
  trees: TREE_SHEET,
  rope: ROPE_SHEET,
  road: ROAD_SHEET
};

/**
 * Where a shore band's own edge sits inside its cell, as a fraction of one.
 *
 * The band is pinned to the side facing land, so its origin and its position are the same pair of
 * numbers: a north band hangs from the top edge at (0.5, 0), a west band from the left at (0, 0.5).
 */
const SHORE_ANCHOR: Record<Edge, { x: number; y: number }> = {
  n: { x: 0.5, y: 0 },
  s: { x: 0.5, y: 1 },
  w: { x: 0, y: 0.5 },
  e: { x: 1, y: 0.5 }
};
import {
  PLAYER_FRAME,
  walkingSize,
  actionFor,
  CHARACTERS,
  animFor,
  characterFor,
  createCharacterAnimations,
  everySheet,
  frameOf,
  type CharacterArt,
  facingFromStep,
  loadCharacterSheet,
  walkTimeScale,
  type Facing
} from '../player';
import { practiceOpen } from '../worldTime';
import { DAY_MS, hoursToPhase, phaseAt, skyAt, startPhaseFor, travelTimeMs } from '../dayNight';
import { RIDE_SHARE, carriagePath, rideFrom } from '../../content/vehicles';
import { trackRoute } from '../../world/crossing';
import { easedMark, fatigueAt, fatigueEnabled, fatigueNote, paceFor, restUntilMorning } from '../fatigue';
import { duskNote, isDark, lightLeft, shelterAt, spendNight, type Shelter } from '../night';
import { momentAt } from '../moment';
import {
  arrivalPage,
  describeSurroundings,
  describeTile,
  landmarkHint,
  whereNextHint
} from '../../content/journal';
import { biomeFor, stepCostOn } from '../../content/species';
import { worldFor } from '../../world/bake';
import { poiAt, startTileFor, type FieldMapWorld } from '../../world/fieldMap';
import { railStationOn } from '../../world/railStation';
import { DEFAULT_FIELD_MAP, fieldMap, roadBetween } from '../../content/places';
import { walkedRoad } from '../../content/travellers';
import { wandererIdsOn } from '../../content/wanderers';
import { loadWandererArt } from '../wandererArt';
import { isCamp, isGrand } from '../../content/camps';
import { findPath, nearestReachable } from '../../world/pathfind';
import { NO_GESTURE, lost, pressed, released, type Gesture } from '../gesture';
import { WADE_ALPHA, wadeFor, type Wade } from '../wading';
import { afloatAfter, canStepOnto, PADDLE_STEP, routeCost, shallowsOf } from '../afloat';
import { glowStrength, roadAhead } from '../roadLight';
import { boatOn, lentFromSearch } from '../../content/firsts';
import { tileHash } from '../../world/rng';
import { isWalkable } from '../../world/generate';
import type { BiomeId, Point, Tile, World } from '../../world/types';

const FOG_REMEMBERED = 0.2;
const FOG_VISIBLE = 0;

/**
 * The fixed layers, below and above the row-sorted band in `frames.ts`.
 *
 * Named rather than written inline because that band is unbounded -- a 48-row map reaches depth
 * 580 -- so anything meant to sit over the whole world needs a number that clears it. Fog and the
 * sky tint were 10 and 30, which the row band silently overtook the moment it existed: grass drew
 * over the fog and escaped the light of the hour.
 */
const DEPTH_TILE = 0;
/** Above every row: a field map is 48 rows, so the band tops out far below this. */
const DEPTH_FOG = 2000;
const DEPTH_SKY = 3000;

/**
 * How long a footprint stays before it is gone.
 *
 * Long enough to look back and see three or four steps of your own trail, short enough that a
 * long walk does not leave the whole map scribbled on.
 */
const TRACE_FADE_MS = 6000;

/**
 * Zoom limits, as multiples of the automatic fit rather than absolute numbers.
 *
 * These used to be absolute — `MAX_ZOOM = 4`, `MIN_ZOOM = 1` — and that was correct while a tile
 * was 32 pixels of art, because the fit landed on 3 and the useful range around it happened to be
 * the integers 1 to 4. Integers also mattered then for their own sake: a fractional zoom on pixel
 * art puts texels between screen pixels and the whole map shimmers.
 *
 * At 128 both reasons are gone. The fit is now 0.625 on a 1280 viewport, so an absolute floor of 1
 * clamps *every* desktop to a zoom that shows a quarter of the tiles it should — which is exactly
 * what happened: the map drew at a quarter scale into the corner. And painted art at a fractional
 * zoom is fine, which is the whole reason the direction changed.
 *
 * So the limits are relative. The player may stand twice as close as the fit, or four times as far
 * back, whatever the fit happens to be — and the fit follows the field profile at any tile size.
 */
const MAX_ZOOM_FACTOR = 2;
const MIN_ZOOM_FACTOR = 0.25;

/** How much one press of `+` or `-` changes the zoom. A ratio, so it reads the same at any fit. */
const ZOOM_STEP_RATIO = 1.35;

/**
 * Milliseconds per step on easy ground. `travelCost` from the biome data scales this.
 *
 * Raised twice, for the same reason both times. At 170 the traveller crossed a tile of grassland
 * faster than the field notes beneath him could be read — and grassland is the common ground, so
 * that was most of the walk. The journal is the game; outrunning it is the one pace that cannot be
 * right. 340 was still brisk enough that a map went by as scenery rather than as country, so this
 * is a further quarter on top.
 *
 * A number to settle by playing rather than by reasoning. It interacts with the map sizes (48x48
 * and 64x64) and, later, with fatigue — which is why fatigue is a separate phase behind a flag
 * rather than something tuned at the same time as this.
 */
const STEP_MS = 425;
/**
 * How long the carriage takes over a tile of line, on the screen.
 *
 * **Not the clock's number.** The ride still charges `RIDE_SHARE` -- a quarter of walking -- against
 * the day. This is only how long it takes to watch, and it was first that same quarter, 106ms a
 * tile: the strait went by in two and a half seconds and read as a blur. Slowed on request to a
 * little over half a walker's step, about six seconds island to island, so the car is seen.
 */
const RIDE_TILE_MS = 240;
// Place the accepted sprite's wheel baseline on the nearer rail at the platform.
const TWIN_TRAM_FOOT_Y = .625;
/** How much of the way to the traveller the camera closes each frame: a soft trail behind a walk. */
const FOLLOW_LERP = 0.09;

/** Keys that change the zoom. `0` gives it back to the automatic fit. */
const ZOOM_KEYS: Record<string, number | 'reset'> = {
  Equal: 1,
  NumpadAdd: 1,
  Minus: -1,
  NumpadSubtract: -1,
  Digit0: 'reset',
  Numpad0: 'reset'
};

/** How far two fingers must move apart or together before it counts as a pinch, in pixels. */
const PINCH_THRESHOLD = 60;

/**
 * How many steps the day is reported in.
 *
 * Forty-eight: half an in-game hour, about seventy-five real seconds at `DAY_MS`. Fine enough that
 * the dial reads as moving, coarse enough that React renders for it about once a minute rather than
 * sixty times a second.
 */
const SKY_STEPS = 48;

/** Keys that move the traveller one tile, by KeyboardEvent.code. */
const STEP_KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0]
};

export interface WorldSceneData {
  arrivalPoi?: string;
  regional?: RegionalCrossing;
  clockOrigin?: number;
  seed: string;
  discovered?: string[];
  /**
   * How much of the journey's time has already been spent, in milliseconds.
   *
   * Restored like `discovered` and for the same reason: a reload used to set the clock back to
   * dawn of day one, which was invisible while nothing depended on elapsed time and is a
   * correctness problem the moment a resource node regrows on a schedule. Absent means a fresh
   * journey, which is what every save written before nodes existed is.
   */
  travelled?: number;
  /**
   * Which canon field map to lay down.
   *
   * The scene used to call `generateWorld` and get an anonymous continent. It now builds a
   * named place: canon gives the biome palette and the points of interest, the generator lays
   * the terrain, and `buildFieldMap` puts the authored places on it. Layout stays the
   * engine's business and the places stay canon's, which is the whole reason for the split.
   */
  fieldMapId?: string;
  /**
   * Who is walking.
   *
   * Unknown or absent falls back to Varuna rather than throwing -- this arrives from a URL or a
   * save, and both can be stale. Same rule `fieldMapFromUrl` follows for `?map=`.
   */
  characterId?: string;
  /**
   * The vehicles the journey has been lent, from the save's flags (`content/firsts.ts`). On Lothal
   * the dugout is Thrali's to lend from the third day, so the boat is no longer read off the map
   * alone. Carried across a restart like the clock, or a crossing would hand it back.
   */
  lent?: string[];
}

export class WorldScene extends Phaser.Scene {
  private world!: World;
  private foreground: Phaser.GameObjects.Image[] = [];
  private precinct: ReturnType<typeof showDistricts> | null = null;
  private coast: ReturnType<typeof bakeCoast> | null = null;
  /** The field map and its placed points of interest. `world` is this one's ground. */
  private built!: FieldMapWorld;
  /** Which map this scene was started for. Known from `init`, before `built` exists. */
  private fieldMapId = DEFAULT_FIELD_MAP;
  private get connected() {
    return scarpMaps.has(this.fieldMapId) && (rimMode === null || rimMode === 'scarp');
  }
  private twinAmbience: TwinAmbienceView | null = null;
  private twinShrubs: Phaser.GameObjects.Image[] = [];
  private twinTerrainInfo: {palette:string;frames:number;bytes:number}|null=null;

  /** People who walk up to the traveller. See `systems/VisitorView.ts`. */
  private visitors!: VisitorView;
  /** The people on the road and at the camp. See `systems/TravellerView.ts`. */
  private travellers!: TravellerView;
  /**
   * A pip per person at each place's door, and which tile each set belongs to. See `drawPips`.
   * React's last answer is kept so a map change or a new discovery can redraw without asking again.
   */
  private stationSign?: { key: string; text: Phaser.GameObjects.Text };
  private pips: { poiId: string; key: string; count: number; g: Phaser.GameObjects.Graphics; cue?: Phaser.GameObjects.Graphics }[] = [];
  private pipsWanted: UiToGame['people-at-places']['places'] = [];

  /** The animals walking their own ground. See `systems/WandererView.ts`. */
  private wanderers!: WandererView;
  /** The strait's ships, kites and whale, and Dwarka's kites. See `systems/StraitView.ts`. */
  private strait!: StraitView;
  /** The place under foot, so the UI is told when it changes rather than on every step. */
  private standingOn: string | null = null;
  private tileSprites: Phaser.GameObjects.Image[][] = [];
  /** Everything swaying at depth 21, with the two frames it alternates and its own phase. */
  private overdraw: { sprite: Phaser.GameObjects.Image; rest: number; lean: number; phase: number }[] = [];
  /** The homestead's mill and buildings. See `systems/HomesteadView.ts`. */
  private homestead!: HomesteadView;
  /** Today's camp and the ashes of the last few, as drawn. See `systems/CampView.ts`. */
  private campView!: CampView;
  /** The mill's wheel, and anything else that turns on an index rather than a toggle. */
  private spinning: {
    sprite: Phaser.GameObjects.Image;
    frames: number;
    period: number;
    phase: number;
  }[] = [];
  /**
   * Falling water, kept apart from `overdraw` for one mechanical reason.
   *
   * Both alternate two frames on the same beat. But a reed's two frames are frames of one loaded
   * sheet, so `updateSway` swaps them with `setFrame`; a fall's two frames are separately *baked
   * textures*, and swapping those needs `setTexture`. One list calling the wrong method on half its
   * members would draw nothing and say nothing, so they are two lists.
   */
  private falls: { sprite: Phaser.GameObjects.Image; rest: number; lean: number; phase: number }[] = [];
  /**
   * The water drawn over the traveller's legs while he is wading. Hidden everywhere else.
   *
   * One sprite for the whole journey rather than one per water tile: it follows him, and only one
   * of him exists.
   */
  private waterline!: Phaser.GameObjects.Image;
  /** The ring where a wader in the river or the swamp breaks the surface. */
  private ripple!: Phaser.GameObjects.Image;
  /** What the traveller is standing in, as `moveWaterline` last drew it. See `game/wading.ts`. */
  private wade: Wade = { kind: 'dry' };
  /** The depth the crop was last set to, so a step's sixty updates set it once. */
  private cutDepth = 0;
  private limits = { north: 2, south: 67 };
  private setLimits = (limits: UiToGame['ascent-bounds']) => { this.limits = limits; };
  private somaGathering?: SomaGathering;
  private somaGatheringRequest = 0;
  private somaCamp?: UiToGame['soma-foot-camp'];
  private somaSeed = '';
  private somaVigilHour?: number;
  private somaPlants: { key: string; sprite: Phaser.GameObjects.Image }[] = [];
  private solidSomaScenery = new Set<string>();
  private softFog: ReturnType<typeof createFieldFog> | null = null;
  /**
   * Every static thing that belongs to a tile, so it can be hidden when the camera cannot see it.
   *
   * Phaser submits the whole display list every frame whether or not the camera is looking at it,
   * and a 64x64 map carries around nineteen thousand objects: a tile, a fog quad, up to four edge
   * blends and up to three props per cell. Measured before this existed, the frame cost tracked the
   * *map size* rather than the window -- 83ms on a 48x48 map against 133ms on a 64x64 one, which is
   * the signature of nothing being culled.
   */
  private tileOwned: { sprite: Phaser.GameObjects.GameObject & { visible: boolean }; x: number; y: number }[] = [];
  private residentSprites: { npcId: string; sprite: Phaser.GameObjects.Image; owned: {sprite:Phaser.GameObjects.Image;x:number;y:number}; walk?:CaveWalk }[] = [];
  private residentScenery: readonly Placement[] = [];
  private residentDay = -1;
  private beedu:BeeduView|null=null;
  /** The tile window last culled to, so the sweep only runs when it actually changes. */
  private culled: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private valley?: ReturnType<typeof valleyPeople>;
  private challenge = false;
  private player!: Phaser.GameObjects.Sprite;
  /** The soft ellipse under the traveller, moved with him so he never floats. */
  private shadow!: Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse;
  private at: Point = { x: 0, y: 0 };
  private discovered = new Set<string>();
  private visible = new Set<string>();
  /**
   * Places whose arrival beat has already played, keyed by `beatKey`.
   *
   * Was a single `arrived` boolean when only the landmark had a beat. Now that every place gets
   * one, "has this fired" is a question per place rather than per journey.
   */
  private beaten = new Set<string>();
  private moving = false;
  /** The row the traveller was last sorted into, so an unchanged row costs no display-list sort. */
  private sortedRow = -1;
  private queuedPath: Point[] = [];

  /**
   * How fast the walk cycle runs for the step in flight, so the feet match the ground.
   *
   * Held on the scene rather than passed around because `updateAnimation` is the one place that
   * touches the sprite's animation, and it has to reapply this every time it starts the walk --
   * Phaser's `timeScale` lives on the sprite and would otherwise leak into the idle.
   */
  private walkScale = 1;
  private facing: Facing = 'down';
  /**
   * The lamps' pools of light, by the tile each lamp stands on. Hidden until that tile is found, so
   * a lamp never gives away a road the traveller has not seen; brightened by `updateSky` with the dark.
   */
  private glows: { key: string; sprite: Phaser.GameObjects.Image }[] = [];
  /** The strength the glows were last set to, so an unchanged sky costs nothing. */
  private glowAt = -1;
  /** Whether the traveller has a boat on this map: canon's `vehicles`, and on Lothal only once lent (`boatOn`). */
  private boat = false;
  /** Whether he is in the dugout. See `game/afloat.ts` for when that changes. */
  private afloat = false;
  /** The vehicles lent to this journey; see `WorldSceneData.lent`. */
  private lent: string[] = [];
  /**
   * The sea he may paddle on: within two tiles of land, and only on a map with the dugout. Empty
   * everywhere else, so the sea stays out of reach exactly as it was.
   */
  private shallows = new Set<Tile>();
  /** Whether he may step onto a tile, by `canStepOnto`. The step and every route he walks ask this. */
  private passable = (tile: Tile): boolean => canStepOnto(tile, this.boat, this.shallows.has(tile)) &&
    (this.fieldMapId !== ASCENT_MAP || (onSlope(tile) && tile.y >= this.limits.north && tile.y <= this.limits.south)) &&
    (this.somaGathering?.passable(tile) ?? true);
  /** What a route prices a tile at, by `routeCost`, knowing where the shallows are. */
  private get walkEdge() {
    return this.fieldMapId === MERU_MAP ? meruEdgeAllowed : undefined;
  }

  private routePrice = (tile: Tile): number => routeCost(tile, this.boat, this.afloat, this.shallows.has(tile));
  /** The dugout, as two layers: the hollow behind him, and the hull's side in front of him. */
  private hullBack!: Phaser.GameObjects.Image;
  private hullFront!: Phaser.GameObjects.Image;
  /** Which of the three hulls is on them now, so a step that keeps the heading does not re-crop. */
  private hullView: DugoutView | null = null;
  /** The lodestone carriage, shown only while it is carrying him. See `onRide`. */
  private carriage!: Phaser.GameObjects.Image;
  private terminalTurn: { start: number; heading: number } | null = null;
  private enkidu: EnkiduView | null = null;
  private enkiduFollows = false;
  private enkiduJoined = false;
  private twinEffects: Phaser.GameObjects.Image[] = [];
  private onTwinKnowledge = ({completed,flags=[]}: UiToGame['twin-knowledge']): void => {
    if (!this.world?.twinRegion) return;
    this.enkiduFollows = flags.includes(ENKIDU_FOLLOWS);
    this.enkiduJoined = flags.includes(ENKIDU_JOINED);
    this.tileOwned = this.tileOwned.filter(item => !this.twinEffects.includes(item.sprite as Phaser.GameObjects.Image));
    for (const image of this.twinEffects) image.destroy();
    this.twinEffects=[];
    for (const [id,frame,x,y] of [['shade',21,19,17],['drains',19,48,37],['banks',22,33,28]] as const) {
      if(!completed.includes('discovery_twin_'+id))continue;
      const sprite=this.add.image((x+.5)*TILE_SIZE,(y+1)*TILE_SIZE,TWIN_KEYS.objects,frame).setOrigin(.5,1).setDepth(depthFor(y,ROW_SLOT.undergrowth));
      this.twinEffects.push(sprite);
      sprite.setVisible(this.discovered.has(`${x},${y}`));
      this.tileOwned.push({sprite,x,y});
    }
    const stage=bustStage(flags),site=bustSite(this.built);
    if(stage!==null&&site){
      const sprite=this.add.image((site.x+.5)*TILE_SIZE,(site.y+1)*TILE_SIZE,'twins-stories',stage)
        .setOrigin(.5,1).setScale(trailView.figureScale/4)
        .setDepth(depthFor(site.y,ROW_SLOT.undergrowth)).setName('priest-kang-bust');
      this.twinEffects.push(sprite);this.tileOwned.push({sprite,...site});this.culled=null;
    }
  };
  /** Whether he is aboard it, which is also why he cannot be seen. */
  private riding = false;
  /**
   * The nearest seen tile holding something the pin wants, and the diamond drawn on it. React asks
   * `content/finding.ts` and pushes `source-mark`; the scene only draws it.
   */
  private sourceAt: Point | null = null;
  private sourceMark: Phaser.GameObjects.Graphics | null = null;
  private guidanceEdge: Phaser.GameObjects.Text | null = null;
  private sourceLabel = '';
  private sourceId = '';
  /** The ride in flight: where from and to in pixels, and when it set out on the loop's clock. */
  private ride: { from: { x: number; y: number }; to: { x: number; y: number }; at: Point; start: number; ms: number; line: Point[] } | null =
    null;
  /**
   * Whose sheet the sprite draws from.
   *
   * Set in `init` so it is decided before `create` builds the sprite, and defaulted rather than
   * required: the scene has always been able to run without being told who is walking.
   */
  private character: CharacterArt = CHARACTERS.varuna;
  /** A key press caught between frames, waiting for the next one to act on it. */
  private pendingStep: [number, number] | null = null;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;
  /** The day/night wash, drawn over the whole map. */
  private sky!: Phaser.GameObjects.Rectangle;
  /** Where in the day this journey opened — the player's own hour. */
  private startPhase = 0;
  /**
   * How much of the day the walking itself has spent, on top of the time that simply passes.
   *
   * Without this the sun answers only to the wall clock, and a traveller could cross the whole
   * country twice between breakfast and lunch. See `travelTimeMs`: thirty kilometres to the day.
   */
  private travelled = 0;
  /**
   * Where `travelled` stood at the last night's sleep. Fatigue is the gap between the two.
   *
   * **Deliberately not saved.** Loading into an exhausted state with no memory of the walk that
   * caused it is worse than starting rested, so a reload is a fresh morning. Do not "fix" this
   * by persisting it.
   */
  private restedAt = 0;
  /** Off unless `?fatigue=1`. One release behind a flag -- see `fatigue.ts`. */
  private fatigueOn = false;
  /** How much of the canvas the DOM overlays cover. React measures it and tells us; see EventBus. */
  private insets = { right: 0, bottom: 0 };
  /** The zoom the player asked for, or null to keep fitting the screen automatically. */
  private zoomChoice: number | null = null;
  /** Distance between two fingers on the previous frame, for pinch. Zero when not pinching. */
  private pinchFrom = 0;
  /**
   * How many fingers are down, and whether this gesture was ever two.
   *
   * Read by the tap-to-walk handler, which used to have no idea a pinch was happening -- so every
   * two-finger zoom ended by sending the traveller wherever a finger happened to lift. The rule is
   * in `game/gesture.ts`, outside the scene, so `test/` can exercise it.
   */
  private gesture: Gesture = NO_GESTURE;
  /** The last moment announced, so the UI is told when it changes rather than every frame. */
  private lastMoment = '';
  /** The last sky step announced, in forty-eighths of a day. See `sky-changed` in `EventBus.ts`. */
  private lastSkyStep = NaN;
  /** The zoom last announced, so the DOM mirror is written only when it moves. */
  private lastZoom = 0;
  /** When the moment was last worked out. It turns a few times an hour; sixty times a second
   * is sixty times too often, and `momentAt` redoes the sky calculation `updateSky` just did. */
  private momentCheckedAt = -Infinity;

  constructor() {
    super('WorldScene');
  }

  private twinScenery: TwinSceneryReview = {};

  private reviewStart = 0;
  private reviewEntryMs = 0;

  init(data: WorldSceneData): void {
    this.reviewStart = performance.now();
    this.somaSeed = data.seed;
    this.twinScenery = import.meta.env.DEV ? twinSceneryReview(window.location.search) : TWIN_SCENERY;
    this.character = characterFor(data.characterId);
    this.fieldMapId = data.fieldMapId ?? DEFAULT_FIELD_MAP;
    // A restart re-enters init, so every piece of per-journey state is reset here rather than in
    // a field initialiser — otherwise "generate a new map" would inherit the old fog.
    this.discovered = new Set(data.discovered ?? []);
    this.visible = new Set();
    this.beaten = new Set();
    this.tileSprites = [];
    this.somaPlants = [];
    this.somaVigilHour = undefined;
    this.softFog = null;
    this.twinAmbience?.destroy();this.twinAmbience=null;this.twinShrubs=[];this.twinTerrainInfo=null;
    this.tileOwned = [];
    this.residentSprites = [];
    this.residentScenery = [];this.residentDay=-1;
    this.culled = null;
    this.overdraw = [];
    this.spinning = [];
    // The last map's ashes and camp went with its display list. The host reads the scene live, so
    // it answers for whichever map is drawn.
    const scene = this;
    this.campView = new CampView(this, {
      get world() {
        return scene.world;
      },
      get fieldMapId() {
        return scene.built?.fieldMap.id ?? scene.fieldMapId;
      },
      get discovered() {
        return scene.discovered;
      },
      get tileOwned() {
        return scene.tileOwned;
      },
      get tileSprites() {
        return scene.tileSprites;
      },
      lightDepth: DEPTH_SKY + 1,
      smokeDepth: DEPTH_FOG + 1,
      glow: () => scene.glowAt
    });
    this.falls = [];
    this.queuedPath = [];
    this.moving = false;
    this.facing = 'down';
    this.afloat = false;
    // The hulls and the carriage are rebuilt by `create`, so which hull they wear and any ride in
    // flight belong to the old scene: a stale `hullView` would skip re-texturing the new hull.
    this.hullView = null;
    this.ride = null;
    this.riding = false;
    // Destroyed with the old scene; a new map asks again.
    this.sourceMark = null;
    this.guidanceEdge = null;
    this.sourceLabel = '';
    this.sourceId = '';
    this.sourceAt = null;
    this.glows = [];
    this.glowAt = -1;
    // The people on the road belong to the map they walk. Never reset before, so every map change
    // kept the last map's travellers and wanderers in these lists with their sprites destroyed:
    // moved every tick, reported to React, and counted by `__travellers`.
    this.travellers = new TravellerView(this, {
      get world() {
        return scene.world;
      },
      get built() {
        return scene.built;
      },
      get fieldMapId() {
        return scene.built?.fieldMap.id ?? scene.fieldMapId;
      },
      get at() {
        return scene.at;
      },
      clock: () => scene.time.now + scene.travelled,
      standingClock: () => scene.time.now,
      get startPhase() {
        return scene.startPhase;
      },
      day: () => scene.dayOfJourney(),
      caveOccupied: () => [
        ...caveSceneryTiles(scene.residentScenery),
        ...scene.residentSprites.map(({ owned }) => `${owned.x},${owned.y}`)
      ],
      camp: () => scene.campView.current,
      playerHeight: () => scene.player.displayHeight,
      companion: () => scene.enkidu?.selection() ?? null
    });
    this.stationSign = undefined;
    // The last map's pips went with its display list; the next map's arrive from React.
    this.pips = [];
    this.pipsWanted = [];
    this.homestead = new HomesteadView(this, {
      get world() {
        return scene.world;
      },
      get built() {
        return scene.built ?? null;
      },
      turn: (item) => {
        scene.spinning.push(item);
      },
      stopTurning: (sprites) => {
        scene.spinning = scene.spinning.filter((s) => !sprites.includes(s.sprite));
      }
    });
    this.wanderers = new WandererView(this, {
      seen:(x,y)=>scene.discovered.has(`${x},${y}`),
      get world() {
        return scene.world;
      },
      get fieldMapId() {
        return scene.built?.fieldMap.id ?? scene.fieldMapId;
      },
      get placed() {
        return (scene.built?.placed ?? []).map((p) => ({ poiId: p.poi.id, at: p.at }));
      },
      get at() {
        return scene.at;
      }
    });
    this.strait = new StraitView(this, {
      get world() {
        return scene.world;
      },
      get fieldMapId() {
        return scene.built?.fieldMap.id ?? scene.fieldMapId;
      },
      get placed() {
        return (scene.built?.placed ?? []).map((p) => ({ poiId: p.poi.id, at: p.at }));
      }
    });
    this.visitors = new VisitorView(this, {
      get world() {
        return scene.world;
      },
      get at() {
        return scene.at;
      },
      loopNow: () => scene.game.loop.now
    });
    this.travelled = data.travelled ?? 0;
    this.lent = [...(data.lent ?? []), ...lentFromSearch(window.location.search)];
    this.restedAt = this.travelled;
    this.standingOn = null;
    this.lastMoment = '';
    this.lastSkyStep = NaN;
    this.momentCheckedAt = -Infinity;
    this.gesture = NO_GESTURE;
    this.lastZoom = 0;
    // The map opens on the light of the hour the player is actually in, then drifts from there.
    // `?hour=21` overrides it, so the evening can be checked without waiting for the evening.
    this.startPhase = startPhaseFor(new URLSearchParams(window.location.search).get('hour')) - this.game.loop.now / DAY_MS;
    this.fatigueOn = fatigueEnabled(window.location.search);
  }

  preload(): void {
    if((this.connected || rimMode === 'regional') && !this.textures.exists(RIM_KEY))
      this.load.spritesheet(RIM_KEY,this.connected?scarpUrl:regionalUrl,{frameWidth:32,frameHeight:this.connected?64:32});
    if (!this.textures.exists('passenger-stations'))
      this.load.spritesheet('passenger-stations', stationsUrl, { frameWidth: 164, frameHeight: 90 });
    if (this.fieldMapId === TWIN_MAP) loadTwinArt(this);
    if (this.fieldMapId === MERU_MAP) loadMeruArt(this);
    if (this.fieldMapId === 'field_map_narmada' || this.fieldMapId === 'field_map_aravali') loadGroundProps(this);
    if (this.fieldMapId === ASCENT_MAP) {
      loadFoothillAtlas(this);
      loadValleyPeople(this);
      if (!this.textures.exists(ASCENT_ART)) this.load.image(ASCENT_ART, ascentAtlas);
    }
    if ([DELTA, BASIN].includes(this.fieldMapId)) {
      loadFoothillAtlas(this);
      loadDistricts(this);
    }
    // Every sheet, not just the one being walked. They are 9-12 KB each and 55 KB for the set, so
    // loading them all costs less than the machinery to load one lazily and swap textures later --
    // and it means a character can be changed without a scene restart.
    for (const art of everySheet()) {
      if (this.fieldMapId !== TWIN_MAP && (art.key === 'enkidu' || art.key.startsWith('elamite-'))) continue;
      loadCharacterSheet(this, art.key, art.url, frameOf(art.key));
    }
    // Each kind of camp's own props, cut from the owner's sheets. Twelve small images.
    if (this.fieldMapId === TWIN_MAP) loadCaravanArt(this);
    for (const piece of campPieces()) this.load.image(piece.key, piece.url);
    // This map's painted animals and no other's. It used to be every map's, on the reasoning that
    // `built` is not assigned until `create` and the files would be a few KB each. They are not:
    // twelve paintings came to 4.05 MB, which was 47% of everything downloaded before the first
    // frame, on a first map -- Lothal -- that has no wanderer at all. `init` is handed the map's
    // id even though it has not built the world, and the id is all this needs. A change of map
    // restarts the scene, so the next map's animals are loaded when it is.
    loadWandererArt(this, wandererIdsOn(this.fieldMapId));
    // The strait's ships, kites and whale on the Aravali, the kites alone at Dwarka, nothing elsewhere.
    loadStraitArt(this, this.fieldMapId);
    loadTileSheets(this, {
      terrain: terrainUrl,
      landmarks: landmarksUrl,
      places: placesUrl,
      monuments: monumentsUrl,
      windmill: windmillUrl,
      blades: bladesUrl,
      bridge: bridgeUrl,
      riverBridge: riverBridgeUrl,
      dugout: dugoutUrl,
      dugoutNorth: dugoutNorthUrl,
      dugoutSouth: dugoutSouthUrl,
      carriage: carriageUrl,
      lamp: lampUrl,
      huts: hutsUrl,
      overdraw: overdrawUrl,
      features: featuresUrl,
      flora: floraUrl,
      edges: edgesUrl,
      cliffs: cliffsUrl,
      treeline: treelineUrl,
      overhang: overhangUrl,
      trees: treesUrl,
      rope: ropeUrl,
      road: roadUrl,
      decor: decorUrl,
      track: trackUrl
    });
  }

  /**
   * The texture and frame for a patch of ground.
   *
   * Returned as arguments for `this.add.image` because the two cases differ in arity: real art is
   * a sheet plus a frame index, a placeholder is a whole texture of its own. Anything the terrain
   * sheet has no drawing for gets one built from the biome's colour and symbol, rather than being
   * drawn as plains -- see `placeholderTileKey`.
   */
  private groundArt(biome: BiomeId, variant: number): { key: string; frame?: number } {
    // Water on a floating island: the river tile under a pale wash, baked rather than painted.
    // It has no slot in `terrain.png` on purpose -- see `skyWaterTileKey`.
    if (biome === 'sky_water') return { key: skyWaterTileKey(this, variant) };
    if (hasTileArt(biome)) return { key: TERRAIN_SHEET, frame: tileFrame(biome, variant) };
    const known = biomeFor(biome);
    return {
      key: placeholderTileKey(
        this,
        biome,
        known?.color ?? '#8d8796',
        known?.symbol ?? '?',
        variant % 4
      )
    };
  }

  create(data: WorldSceneData): void {
    try {
      this.openField(data);
      this.reviewEntryMs = performance.now() - this.reviewStart;
    } catch (error) {
      console.error('[world] could not open the map', error);
      // A commission crossing already owns a durable destination. Retrying
      // the saved scene must not revive the spent ration or withdraw a report.
      if (data.regional && data.regional.revision !== -1) {
        EventBus.emitEvent('regional-arrival', { revision: data.regional.revision, failed: true });
        this.scene.restart({ seed: data.seed, lent: data.lent, ...data.regional.from, clockOrigin: data.clockOrigin });
        return;
      }
      this.scene.pause();
      EventBus.emitEvent('world-load-failed', undefined);
    }
  }

  canEnterArchery() {
    return this.built && !this.moving && !this.ride
      ? rangeAtGate(this.built.fieldMap.id, poiAt(this.built, this.at)?.poi.id) : undefined;
  }

  canEnterExpedition(trip: ActiveExpedition) {
    const definition = resolveExpedition(trip)?.definition;
    return !!definition && this.built?.fieldMap.id === definition.origin.map && !this.moving && !this.ride &&
      poiAt(this.built, this.at)?.poi.id === definition.origin.poi;
  }

  expeditionWorld(): World {
    return this.world;
  }

  clockMinute() {
    return (phaseAt(this.travelled, this.expeditionPhaseOrigin()) * 1440 + 360) % 1440;
  }

  expeditionPhaseOrigin(): number {
    return phaseAt(this.game.loop.now, this.startPhase);
  }

  finishExpedition(travelled: number) {
    this.lastSkyStep = NaN;
    this.momentCheckedAt = -Infinity;
    this.travelled = travelled;
    this.clearArcheryInput();
    this.arriveAt(this.at);
  }

  clearArcheryInput(): void {
    this.queuedPath = [];
    this.pendingStep = null;
    this.input.keyboard?.resetKeys();
    this.forgetPointers?.();
  }

  private openField(data: WorldSceneData): void {
    createTileTextures(this);
    if (this.fieldMapId === TWIN_MAP) for (const key of Object.values(TWIN_KEYS)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (this.fieldMapId === MERU_MAP) {
      this.textures.get(MERU_ATLAS).setFilter(Phaser.Textures.FilterMode.NEAREST);
      for (const key of Object.values(MERU_SITES)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    // Canon names the ground. A seed still varies it, so a journey stays shareable in a link;
    // leave the seed alone and every player walks the same documented Lothal.
    const map = fieldMap(data.fieldMapId ?? DEFAULT_FIELD_MAP);
    if (!map) throw new Error(`no such field map: ${data.fieldMapId}`);
    this.built = worldFor(map, data.seed);
    this.world = this.built.world;
    this.foreground = [];
    if (this.fieldMapId === MERU_MAP) for (const tile of westernRunoff(this.world)) {
      tile.biome = 'river';
      tile.ford = true;
    }
    this.enkidu = null;
    this.enkiduFollows = false;
    this.enkiduJoined = false;
    const landing = this.built.placed.find(({ poi }) => poi.id === 'poi_twin_landing');
    if (this.world.twinRegion && landing) {
      const journey = loadJourney(data.seed);
      this.enkiduFollows = journey.flags?.includes(ENKIDU_FOLLOWS) ?? false;
      this.enkiduJoined = journey.flags?.includes(ENKIDU_JOINED) ?? false;
      {
        const hour = new URLSearchParams(window.location.search).get('hour');
        const start = hour === null ? 0 : startPhaseFor(hour);
        setCaravanClock(this.world, () => phaseAt(this.travelled, start));
      }
      this.enkidu = new EnkiduView(this, this.world, landing.at, this.built.placed.map(({ at }) => at));
    }
    if (this.fieldMapId === ASCENT_MAP) {
      this.textures.get(ASCENT_ART).setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.textures.get(MERU_ATLAS).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    const gate = rangeGateForMap(this.built.fieldMap.id);
    const arrival = data.regional?.revision === -1 && data.arrivalPoi === MERU_PASSAGE && this.fieldMapId === MERU_MAP
      ? { at: MERU_GATE, poi: { id: MERU_PASSAGE } } : data.arrivalPoi ? this.built.placed.find(place => place.poi.id === data.arrivalPoi) : undefined;
    if (data.arrivalPoi && !arrival) throw new Error('The expedition arrival point is missing from the map');
    const railStation = railStationOn(this.built);
    const { commission, expeditionParty, railArrival: savedStation, railWalkAt, railClockOrigin, worldClockOrigin } = loadJourney(data.seed);
    if (data.clockOrigin !== undefined) {
      this.startPhase = data.clockOrigin - this.game.loop.now / DAY_MS;
    } else if (railStation && railClockOrigin !== undefined && !data.regional &&
      (savedStation === railStation.id || !new URLSearchParams(window.location.search).has('hour'))) {
      this.startPhase = railClockOrigin - this.game.loop.now / DAY_MS;
    } else if (worldClockOrigin !== undefined && !data.regional &&
      (!new URLSearchParams(window.location.search).has('hour') ||
       (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload')) {
      this.startPhase = worldClockOrigin - this.game.loop.now / DAY_MS;
    }
    if (railStation) {
      const text = this.add.text((railStation.at.x + .5) * TILE_SIZE, railStation.at.y * TILE_SIZE, 'Station', {
        fontSize: '9px', color: '#fff4d1', backgroundColor: '#493923'
      }).setOrigin(.5, 0).setDepth(DEPTH_FOG - 1).setVisible(false);
      this.stationSign = { key: `${railStation.at.x},${railStation.at.y}`, text };
    }
    const railAt = railStation && railStation.id === savedStation ? railStation.at : undefined;
    const walkedTile = railAt && railWalkAt && this.world.tiles[railWalkAt.y]?.[railWalkAt.x];
    const resumedAt = walkedTile && isWalkable(walkedTile) ? railWalkAt : railAt;
    this.limits = commission ? assessment(commission.log) : { north: 2, south: 67 };
    this.at = arrival?.at ??
      (commission?.foothills ? undefined : commission?.at) ?? resumedAt ?? startTileFor(this.built, gate && loadJourney(data.seed).returnToArcheryEntrance ? `?at=${gate}` : window.location.search);
    if (data.regional?.revision === -1) this.facing = this.fieldMapId === ASCENT_MAP ? 'up' : 'down';
    this.boat = !meruField(this.fieldMapId) && boatOn(this.built.fieldMap.id, this.lent) !== null;
    this.shallows = this.boat ? shallowsOf(this.world) : new Set();
    // Starting on the river with a boat in the kit is starting in it.
    const standing = this.world.tiles[this.at.y]?.[this.at.x];
    this.afloat = standing ? afloatAfter(false, standing, this.boat, this.shallows.has(standing)) : false;

    const { width, height } = this.world;
    const pixelWidth = width * TILE_SIZE;
    const pixelHeight = height * TILE_SIZE;

    const requestedTurf=import.meta.env.DEV?new URLSearchParams(window.location.search).get('turf'):null;
    const turf:TwinTurf=requestedTurf&&Object.hasOwn(TWIN_TURF,requestedTurf)?requestedTurf as TwinTurf:'sage';
    const twinTerrain=this.world.twinRegion?bakeTwinTerrain(this,this.world,turf,this.twinScenery.relief):null;
    const meruTerrain = this.fieldMapId === MERU_MAP ? bakeMeruTerrain(this, this.world) :
      this.fieldMapId === ASCENT_MAP ? ascentTerrain(this, this.world) : null;
    if ([DELTA, BASIN].includes(this.fieldMapId)) {
      const coast = this.coast = bakeCoast(this, this.built);
      const plant = () => {
        coast.restore();
        this.precinct?.plant();
      };
      if (this.fieldMapId === DELTA) EventBus.onEvent('field-sown', plant);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        EventBus.offEvent('field-sown', plant);
        coast.dispose();
        this.precinct = null;
        this.coast = null;
      });
    }
    const terrain = twinTerrain ?? meruTerrain ?? this.coast;
    if (terrain) this.textures.get(terrain.key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (meruTerrain) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.textures.remove(meruTerrain.key));
    this.twinTerrainInfo=twinTerrain?{palette:turf,frames:twinTerrain.count,bytes:twinTerrain.bytes}:null;
    this.softFog = createFieldFog(this, this.world, TILE_SIZE, DEPTH_FOG);

    for (let y = 0; y < height; y += 1) {
      const tileRow: Phaser.GameObjects.Image[] = [];
      for (let x = 0; x < width; x += 1) {
        const tile = this.world.tiles[y]![x]!;
        const cx = x * TILE_SIZE + TILE_SIZE / 2;
        const cy = y * TILE_SIZE + TILE_SIZE / 2;
        // Which crop of this biome's art. Deterministic from the seed, so the same journey draws
        // the same ground -- `tileHash` is the generator's, not a fresh random.
        const variant = tileHash(this.world.seed, x, y, 'tile-variant');
        // Ground the sheet has art for is drawn from the sheet; ground it does not is drawn from
        // the biome's own colour and symbol. Falling back to the plains frame would draw a lie
        // about what the traveller is standing on -- see `placeholderTileKey`.
        const art = this.world.twinRegion ? twinGroundArt(this.world,tile,variant) : this.groundArt(tile.biome, variant);
        const tileSprite = this.add
          .image(cx, cy, terrain?.key??art.key, terrain?.frames[y]![x]??art.frame)
          .setDisplaySize(TILE_SIZE,TILE_SIZE)
          .setDepth(DEPTH_TILE);
        tileRow.push(tileSprite);
        this.tileOwned.push({ sprite: tileSprite, x, y });
        tileSprite.setVertexRoundMode('full');
      }
      this.tileSprites.push(tileRow);
    }

    if (import.meta.env.DEV && this.world.twinRegion && new URLSearchParams(window.location.search).get('survey')==='on') {
      for (const row of this.world.tiles) for (const t of row) { this.discovered.add(`${t.x},${t.y}`); this.softFog.set(t.x, t.y, 0); }
    }
    this.createGround();

    this.createPlayer();
    this.travellers.create();
    this.exposeForTests();
    this.wanderers.create();
    this.strait.create();
    // The initial answer, so the UI never has to assume one.
    this.reportCharacter();

    // Above the fog and the player, so the light of the hour falls on everything. Origin at the
    // top-left corner rather than the centre so it lines up with the world without arithmetic.
    this.sky = this.add
      .rectangle(0, 0, pixelWidth, pixelHeight, 0xffffff, 0)
      .setOrigin(0, 0)
      .setDepth(DEPTH_SKY);
    this.updateSky();

    // Bounds are not set here: they depend on the zoom and on what the panels are covering, so
    // `applyCamera` owns them and recomputes them on every resize and every zoom step.
    this.cameras.main.setBackgroundColor('#1b1420');
    this.cameras.main.startFollow(this.player, true, FOLLOW_LERP, FOLLOW_LERP);
    this.applyCamera();
    this.cameras.main.fadeIn(600, 27, 20, 32);

    this.bindInput();

    // Fog for tiles restored from a save, then the tile the player is standing on.
    for (const key of this.discovered) {
      const [x, y] = key.split(',').map(Number);
      this.softFog?.set(x!, y!, FOG_REMEMBERED);
    }
    // Isolated visual comparisons lift the fog without recording discoveries.
    if(coastReview && new URLSearchParams(location.search).get('rimSurvey')==='on'){
      for(const row of this.world.tiles)for(const tile of row)this.softFog?.set(tile.x,tile.y,0);
    }
    EventBus.emitEvent('world-ready', {
      seed: data.seed, fieldMapId: this.built.fieldMap.id,
      world: this.world,
      ...(meruField(this.fieldMapId) ? { footPassable: this.passable } : {}),
      places: this.built.placed.map((p) => ({ poiId: p.poi.id, at: p.at })),
      // Only vehicles actually based at an accessible site on this bake can board.
      transport: this.built.placed.flatMap(({ poi, at }) => {
        const tile = this.world.tiles[at.y]?.[at.x];
        return tile && !tile.track && isWalkable(tile)
          ? (poi.stationedVehicles ?? []).map(vehicle => ({ vehicle, site: poi.id, at })) : [];
      }),
      railStation
    });
    if (this.fieldMapId === ASCENT_MAP) {
      const valley = this.valley = valleyPeople(this, this.discovered, () => this.at);
      EventBus.onEvent('valley-dialogue', valley.talking);
      this.events.once('shutdown', () => {
        EventBus.offEvent('valley-dialogue', valley.talking);
        this.valley = undefined;
      });
      if (commission && expeditionParty) this.onSomaGathering({ poi: 'poi_meru_woodland', party: expeditionParty });
    }
    this.arriveAt(this.at);
    if (data.regional && arrival) EventBus.emitEvent('regional-arrival', {
      revision: data.regional.revision, map: this.fieldMapId, poi: arrival.poi.id,
      discovered: [...this.discovered], travelled: this.travelled
    });
  }

  /**
   * Everything that stands on the ground: huts, undergrowth, features, markers.
   *
   * The decisions live in `scenePlan.ts`, which is free of Phaser so they can be asserted under
   * Node. This is the half that needs an engine, and it is deliberately dull -- if placing a sprite
   * ever needs a decision, that decision belongs in the plan rather than here.
   */
  private createGround(): void {
    if (this.world.twinRegion) bakeTwinRailDetails(this);
    if(this.world.twinRegion&&(this.twinScenery.relief||this.twinScenery.civic||this.twinScenery.outlying)){
      bakeTwinScenery(this,Boolean(this.twinScenery.relief));
    }
    const connected = this.connected;
    const regionalRocks = connected || rimMode === 'regional';
    if(regionalRocks){
      this.textures.get(RIM_KEY).setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.textures.remove(RIM_KEY));
    }
    const scenery = planScene(this.built, this.twinScenery,regionalRocks,connected);
    this.solidSomaScenery = somaSceneryFootprint(scenery);
    this.precinct = this.coast ? showDistricts(this, this.coast.plan,
      (sprite, x, y) => this.tileOwned.push({ sprite, x, y })) : null;
    if (this.precinct) this.foreground.push(...this.precinct.foreground);
    if (this.coast?.sown) this.precinct?.plant();
    for (const item of scenery) {
      if (item.name && this.precinct?.replaced.has(item.name)) continue;
      if (this.coast && replacedLayer(this.coast.plan[item.y]![item.x]!, item.sheet,
        this.fieldMapId === DELTA)) continue;
      // The offset is a fraction of a cell and only decor carries one -- see `Placement.offset`.
      // Converting it here rather than in the plan is the same split as everything else: the plan
      // says "four tenths of a tile to the left", the scene knows what a tile is in pixels.
      if(regionalRocks && item.sheet==='cliffs'){
        const cell=this.coast?.plan[item.y]?.[item.x];
        if(cell?.district)continue;
        const sprite=this.add.image((item.x+.5+(item.offset?.x??0))*TILE_SIZE,
          (item.y+.5+(item.offset?.y??0)-(connected?12/32:0))*TILE_SIZE,RIM_KEY,item.frame)
          .setDepth(item.depth).setDisplaySize(TILE_SIZE,connected?TILE_SIZE*2:TILE_SIZE).setVertexRoundMode('full');
        this.tileOwned.push({sprite,x:item.x,y:item.y});
        continue;
      }
      const jx = (item.offset?.x ?? 0) * TILE_SIZE;
      const jy = (item.offset?.y ?? 0) * TILE_SIZE;
      const cx = item.x * TILE_SIZE + TILE_SIZE / 2 + jx;
      const cy = item.y * TILE_SIZE + TILE_SIZE / 2 + jy;

      // The shadow an island casts on the water: a flat quad, darkest under the lip and fading
      // out across `SHADOW_REACH` rows. It is what makes a floating shelf read as floating rather
      // than as a sea stack, and it needs no art to say so.
      if (item.sheet === 'shadow') {
        const shade = this.add
          .rectangle(cx, cy, TILE_SIZE, TILE_SIZE, 0x0b1c30, item.alpha ?? 0.3)
          .setDepth(item.depth);
        this.tileOwned.push({ sprite: shade as unknown as Phaser.GameObjects.Image, x: item.x, y: item.y });
        continue;
      }

      // The two band layers: the bank lip inside the land cell, the bank's shadow inside the
      // water one. They are the only placements here that do not sit at `cx, cy`, because a band
      // is pinned to one side of its cell rather than centred in it. Which side is the
      // plan's answer -- `item.edge` -- and where that side falls in pixels is this file's, the
      // same division the sub-tile decor offset above is drawn on.
      if (item.sheet === 'shore' || item.sheet === 'bank') {
        const edge = item.edge ?? 'n';
        const anchor = SHORE_ANCHOR[edge];
        const band = this.add
          .image(
            item.x * TILE_SIZE + anchor.x * TILE_SIZE,
            item.y * TILE_SIZE + anchor.y * TILE_SIZE,
            item.sheet === 'bank'
              ? bankTextureKey(this, item.frame, edge, item.maskFrame ?? 0)
              : shoreTextureKey(this, edge, item.frame)
          )
          .setOrigin(anchor.x, anchor.y)
          .setAlpha(item.alpha ?? 1)
          .setDepth(item.depth);
        this.tileOwned.push({ sprite: band, x: item.x, y: item.y });
        continue;
      }

      // The contact shadow under anything that stands up. One texture, sized here rather than in
      // the plan for the same reason a pixel position is: the plan says "there is a shadow at the
      // foot of this", and how wide a shadow is in pixels is this file's business.
      // The shade on a shelf's underside: one baked gradient, a whole cell, dense at the top.
      if (item.sheet === 'underside') {
        const shade = this.add
          .image(cx, cy, undersideShadeKey(this))
          .setAlpha(item.alpha ?? 1)
          .setDepth(item.depth);
        this.tileOwned.push({ sprite: shade, x: item.x, y: item.y });
        continue;
      }

      // A bank of voxel cloud over the open water. One baked texture per pattern, faded by the
      // plan's alpha -- the shape of a cloud lives across tiles, so the tile carries how solid it
      // is and the texture carries only what it is made of. See `cloudTextureKey`.
      if (item.sheet === 'cloud') {
        const puff = this.add
          .image(cx, cy, cloudTextureKey(this, item.frame))
          .setAlpha(item.alpha ?? 1)
          .setDepth(item.depth);
        this.tileOwned.push({ sprite: puff, x: item.x, y: item.y });
        continue;
      }

      // Falling water. Two baked frames offset by half a voxel, joined to the same sway array the
      // reeds use -- so the fall animates for the cost of the comparison `updateSway` already does.
      if (item.sheet === 'waterfall') {
        const fall = this.add
          .image(cx, cy, waterfallTextureKey(this, item.frame))
          .setAlpha(item.alpha ?? 1)
          .setDepth(item.depth);
        if (item.sway) {
          // The frames are separate textures rather than frames of one sheet, so this cannot go
          // in `this.overdraw` with the rest -- that list calls `setFrame`. See `updateFalls`.
          this.falls.push({ sprite: fall, ...item.sway });
        }
        this.tileOwned.push({ sprite: fall, x: item.x, y: item.y });
        continue;
      }

      if (item.sheet === 'contact') {
        const shade = this.add
          .image(cx, cy, SHADOW_TEXTURE)
          .setDisplaySize(TILE_SIZE * 0.5, TILE_SIZE * 0.17)
          .setDepth(item.depth);
        this.tileOwned.push({ sprite: shade, x: item.x, y: item.y });
        continue;
      }

      if (item.sheet === 'marker') {
        this.add
          .text(cx, cy, '◇', {
            fontFamily: 'Georgia, serif',
            fontSize: `${Math.round(TILE_SIZE * 0.7)}px`,
            color: '#fff6df'
          })
          .setOrigin(0.5)
          .setDepth(item.depth)
          .setAlpha(0.9)
          .setName(item.name ?? '');
        continue;
      }

      // The edge blend is the one placement carrying two frames: a terrain frame and the torn mask
      // it shows through. The pair is baked into a texture once and drawn as an ordinary image --
      // see `blendTextureKey` for why a per-sprite Phaser mask is not an option at this count.
      if (item.maskFrame !== undefined) {
        const blend = this.add
          .image(cx, cy, blendTextureKey(this, item.frame, item.maskFrame))
          .setDepth(item.depth);
        this.tileOwned.push({ sprite: blend, x: item.x, y: item.y });
        continue;
      }

      // The new baked bank/slope bands replace these flat outlines; keep the animated water frames.
      if(this.twinTerrainInfo&&((item.sheet==='twinRims'&&item.frame<32)
        ||(item.sheet==='twinEnvironment'&&item.frame>=9&&item.frame<=23)))continue;

      // The mill's wheel: centred on the boss the builder measured rather than on the tile, and
      // advanced by the clock. It is the one sprite here that is neither anchored to its tile's
      // bottom edge nor centred in its cell.
      if (item.spin) {
        const wheel = this.add
          .image(cx + (item.offset?.x ?? 0) * TILE_SIZE, cy + (item.offset?.y ?? 0) * TILE_SIZE, SHEET_KEY[item.sheet], 0)
          .setDepth(item.depth);
        if (item.name) wheel.setName(item.name);
        this.spinning.push({
          sprite: wheel,
          frames: item.spin.frames,
          period: item.spin.period,
          // Two mills on one map must not turn in lockstep. Nothing here has two, so this is the
          // same insurance `sway` carries for a field of reeds.
          phase: tileHash(this.world.seed, item.x, item.y, "blade-phase") % item.spin.period
        });
        continue;
      }

      // Huts, places and landmarks are bottom-anchored so a tower stands on its tile and rises
      // into the one above; ground cover fills its cell.
      // Bottom-anchored: a tower, a hut, a landmark and now a tree all stand *on* their tile and
      // rise into the one above, rather than filling a cell the way ground cover does.
      const field = meruField(this.fieldMapId) ? fieldFrame(item) : undefined;
      const landscape = item.sheet === 'meruLotus' || item.sheet === 'meruBrahma';
      const foothill = field !== undefined || item.sheet === 'ascentArt' || item.sheet === 'meruArt' ||
        item.sheet in MERU_SITES || item.sheet === 'meruCargo' || item.sheet === 'meruRack' || item.sheet === 'meruSoma';
      const anchored =
        foothill || item.sheet === 'twinNesLandmarks' || item.sheet === 'twinHomesPainted' ||
        item.sheet === 'twinStories' ||
        item.sheet === 'twinCaveProps' ||
        item.sheet === 'twinDryProps' ||
        item.sheet === 'twinShrubs' ||
        item.sheet === 'twinHighlandForms' ||
        item.sheet === 'twinRelief' ||
        item.sheet === 'twinSite' ||
        item.sheet === 'twinLandmark' ||
        item.sheet === 'twinHighlandLife' ||
        item.sheet === 'twinLamp' ||
        item.sheet === 'twinVergeGrass' ||
        item.sheet === 'twinCourtyard' ||
        item.sheet === 'twinHousesDetail' ||
        item.sheet === 'twinDetails' ||
        item.sheet === 'twinHouses' ||
        item.sheet === 'twinObjects' ||
        item.sheet === 'huts' ||
        item.sheet === 'stations' || item.sheet === 'places' ||
        item.sheet === 'monuments' ||
        item.sheet === 'windmill' ||
        item.sheet === 'landmarks' ||
        item.sheet === 'trees' ||
        item.sheet === 'lamp';
      const sprite = this.add
        .image(cx, anchored ? (item.y + 1) * TILE_SIZE + (item.sheet === 'places' ? jy : 0) : cy, field ? MERU_ATLAS : SHEET_KEY[item.sheet],
          field ?? (item.sheet === 'meruArt' ? MERU_PROP_FRAMES[item.frame] : foothill && item.sheet !== 'ascentArt' ? undefined : item.frame))
        .setDepth(item.depth);
      // The silhouette follows the same seeded band or corner. Keep it below
      // the entire face layer so joins never darken neighbouring stone.
      if (item.sheet === 'cliffs' && !this.world.twinRegion) {
        const shade = this.add.image(cx, cy + 6, CLIFF_SHEET, item.frame)
          .setTint(0x211e32).setAlpha(.23).setDepth(item.depth - .05);
        this.tileOwned.push({ sprite: shade, x:item.x, y:item.y });
        sprite.setVertexRoundMode('full');
      }
      if (anchored) sprite.setOrigin(0.5, 1);
      if (item.sheet === 'stations' || foothill) {
        // Keep the native frame through camera zoom. Only the projected
        // shadow needs a terrain-resolution mask.
        if (foothill && (field || item.sheet !== 'ascentArt')) sprite.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        const width = (item.spanTiles ?? 1) * TILE_SIZE;
        sprite.setPosition(Math.round(cx),
          Math.round((item.y + 1 + (item.offset?.y ?? 0)) * TILE_SIZE));
        sprite.setDisplaySize(width, item.heightTiles === undefined ? width * sprite.frame.height / sprite.frame.width
          : item.heightTiles * TILE_SIZE).setVertexRoundMode('full');
        if (item.sheet === 'meruSoma') {
          // Sanctuary beds are scenery under fog. Never register them as
          // specimen targets in the first fieldwork transaction.
          if (this.fieldMapId === MERU_MAP) sprite.setVisible(false);
          if (this.fieldMapId === MERU_MAP) this.somaPlants.push({ key: `${item.x},${item.y}`, sprite });
        }
      }
      if (item.sheet === 'twinRelief' || item.sheet === 'twinSite') {
        sprite.setDisplaySize(TILE_SIZE, TILE_SIZE * sprite.frame.height / 32).setVertexRoundMode('full');
      }
      if(item.name==='highland:meadow')sprite.y+=jy;
      if(item.sheet==='twinLandmark'){
        sprite.setDisplaySize(TILE_SIZE,TILE_SIZE).setVertexRoundMode('full');
        sprite.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
      if (item.sheet === 'twinRailDetail') sprite.setDisplaySize(TILE_SIZE, TILE_SIZE).setVertexRoundMode('full');
      if(item.crop)sprite.setCrop(item.crop.x,item.crop.y,item.crop.width,item.crop.height);
      if(item.sheet==='twinRailBridge'){
        // Source iron is on native rows 16/20. At 6px/row it matches the existing 24px rail gauge.
        sprite.setOrigin(.5,0).setDisplaySize(railSpanWidth(item.spanTiles??3),240)
          .setPosition(cx+(item.offset?.x??0)*TILE_SIZE,item.y*TILE_SIZE-44);
      }
      if(item.scale!==undefined)sprite.setScale(item.scale);
      if(item.sheet==='twinShrubs'||item.sheet==='twinVergeGrass'){
        sprite.setScale(item.scale??1).setPosition(cx+(item.offset?.x??0)*TILE_SIZE,(item.y+1+(item.offset?.y??0))*TILE_SIZE);
        this.twinShrubs.push(sprite);
      }
      if (item.name) sprite.setName(item.name);
      if (item.sheet === 'twinCourtyard') {
        const shadow = addCourtyardShadow(this, sprite);
        if (shadow) this.tileOwned.push({ sprite: shadow, x: item.x, y: item.y });
      }
      if (item.twinShadow) {
        const shadow = addTwinStaticShadow(this, sprite, item.twinShadow, meruField(this.fieldMapId) || item.sheet === 'meruArt' || item.sheet === 'stations' || item.sheet === 'places');
        if (shadow) this.tileOwned.push({sprite:shadow,x:item.x,y:item.y});
      }
      if (item.sway) this.overdraw.push({ sprite, ...item.sway });
      if (item.sheet === 'lamp'||item.sheet==='twinLamp') {
        const lampX=cx+(item.sheet==='twinLamp'?(item.offset?.x??0)*TILE_SIZE:0);
        sprite.setX(lampX);
        this.addGlow(item.x, item.y, lampX, item.y * TILE_SIZE + TILE_SIZE * 0.55);
      }
      // Markers are found by name for the fog reveal and must stay in the list; everything else
      // that belongs to one tile can be hidden with it.
      if (field && sprite.texture.has(field + '-top')) {
        // Project the complete silhouette above, then separate the roof from
        // the doorway. Snap the shared seam once to avoid daylight between cuts.
        const width = sprite.displayWidth, height = Math.round(sprite.displayHeight);
        const top = this.add.image(sprite.x, sprite.y - height, MERU_ATLAS, field + '-top')
          .setOrigin(.5, 0).setDepth(item.depth + .01).setVertexRoundMode('full');
        const cut = Math.round(height * top.frame.height / sprite.frame.height);
        top.setDisplaySize(width, cut);
        sprite.setFrame(field + '-base').setDisplaySize(width, height - cut);
        this.tileOwned.push({ sprite: top, x: item.x, y: item.y });
        this.foreground.push(top);
      } else if (meruField(this.fieldMapId) && foothill && !landscape &&
          sprite.displayHeight >= TILE_SIZE * .6 && item.sheet !== 'meruSoma' && field !== 'tread') {
        this.foreground.push(sprite);
      }
      const fieldPiece = this.fieldMapId === ASCENT_MAP || (this.fieldMapId === MERU_MAP && item.sheet !== 'meruSoma');
      if (fieldPiece || !item.name || /^(cave|highland|road|rail|twin-site|meru|approach):/.test(item.name)) {
        this.tileOwned.push({ sprite, x: item.x, y: item.y });
      }
    }
    // Quiet workplace figures use the same loaded character sheets and scale as walkers.
    // No additional animation loop, hit targets, conversation logic or shadow layers.
    this.residentScenery=scenery;
    this.refreshResidents(this.dayOfJourney());
    if(this.world.twinRegion){
      const scene=this;
      const motion=!(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false);
      const enabled=motion&&!(import.meta.env.DEV&&new URLSearchParams(window.location.search).get('twin-atmos')==='off');
      this.twinAmbience=new TwinAmbienceView(this,this.built,p=>this.discovered.has(`${p.x},${p.y}`),enabled);
      this.beedu=new BeeduView(this,{get world(){return scene.world;},get at(){return scene.at;},seen:(x,y)=>scene.discovered.has(`${x},${y}`),busy:()=>scene.moving||scene.riding});
      this.events.once('shutdown',()=>{this.beedu?.destroy();this.beedu=null;});
    }
  }

  private refreshResidents(day:number):void{
    this.tileOwned=this.tileOwned.filter(item=>!this.residentSprites.some(r=>r.sprite===item.sprite));
    for(const r of this.residentSprites)r.sprite.destroy();
    this.residentDay=day;this.culled=null;
    const residents=planTwinResidents(this.built, this.residentScenery,day);
    const walks=planCaveWalks(this.built,this.residentScenery,residents);
    const frames=cavePropFrames(day);
    for(const item of this.tileOwned){
      const image=item.sprite as Phaser.GameObjects.Image;
      if(image.texture?.key==='twins-cave-props')image.setFrame(frames[Number(image.frame.name)%3]!);
    }
    this.residentSprites = residents.map(resident => {
      const size = walkingSize(resident.art, frameOf(resident.art), trailView.figureScale);
      const sprite = this.add.image((resident.x + .5) * TILE_SIZE,
        (resident.y + 1) * TILE_SIZE - 2, resident.art, resident.frame)
        .setOrigin(.5, size.foot).setDisplaySize(size.width, size.height)
        .setDepth(depthFor(resident.y, ROW_SLOT.walker)).setName(`resident:${resident.npcId}`);
      sprite.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      const owned={ sprite, x: resident.x, y: resident.y };
      this.tileOwned.push(owned);
      return { npcId: resident.npcId, sprite, owned, walk:walks.find(w=>w.npcId===resident.npcId) };
    });
  }

  private updateCaveResidents():void{
    const view=this.cameras.main.worldView, margin=2*TILE_SIZE;
    for(const resident of this.residentSprites){
      if(!resident.walk)continue;
      const pose=cavePose(resident.walk,this.time.now);
      const {sprite,owned}=resident;
      sprite.setPosition((pose.x+.5)*TILE_SIZE,(pose.y+1)*TILE_SIZE-2)
        .setFrame(pose.frame).setDepth(depthFor(pose.y,ROW_SLOT.walker));
      owned.x=pose.x;owned.y=pose.y;
      // Moving actors must recull even when the camera's cached tile bounds do not change.
      sprite.visible=sprite.x>=view.x-margin&&sprite.x<=view.right+margin
        &&sprite.y>=view.y-margin&&sprite.y<=view.bottom+margin;
    }
  }

  /**
   * Alternate every swaying sprite between its two frames.
   *
   * One pass over a flat array each frame, setting an index that is usually the one already set --
   * Phaser skips the work when it has not changed, so this costs a comparison per tile rather than
   * a redraw. The phase offset is what stops a field looking like one blinking object.
   */
  /**
   * Turn every wheel, one index per frame.
   *
   * **`updateSway`'s beat, one step further.** That reduces the clock to a boolean -- two frames,
   * a halfway test -- which reads as motion on a reed and as a *strobe* on anything that rotates.
   * This reduces it to an index instead, and costs the same: one pass, one `setFrame` that Phaser
   * skips when the index has not changed.
   */
  private updateSpin(now: number): void {
    for (const item of this.spinning) {
      const through = ((now + item.phase) % item.period) / item.period;
      item.sprite.setFrame(Math.floor(through * item.frames) % item.frames);
    }
  }

  private updateSway(): void {
    const now = this.time.now;
    for (const item of this.overdraw) {
      const leaning = ((now + item.phase) % SWAY_PERIOD) * 2 > SWAY_PERIOD;
      item.sprite.setFrame(leaning ? item.lean : item.rest);
    }
    this.updateFalls(now);
    this.updateSpin(now);
  }

  /**
   * The same beat, applied to falling water.
   *
   * Separate from `updateSway` only because the two frames of a fall are baked textures rather than
   * frames of a sheet -- see `falls`. Phaser skips the work when the texture has not changed, so
   * this costs a comparison per tile of water exactly as the sway does.
   */
  private updateFalls(now: number): void {
    for (const item of this.falls) {
      const dropped = ((now + item.phase) % SWAY_PERIOD) * 2 > SWAY_PERIOD;
      item.sprite.setTexture(waterfallTextureKey(this, dropped ? item.lean : item.rest));
    }
  }

  private createPlayer(): void {
    for (const art of everySheet()) if (this.textures.exists(art.key)) createCharacterAnimations(this, art.key);
    // Varuna stands taller than a tile, so he is anchored by the feet and allowed to overhang.
    //
    // The frame is 26x40 pixels of art and stays that way — the figures are deliberately still
    // pixel art (`docs/art-brief.md`). What changed is the ground beneath him: at TILE_SIZE 32 the
    // frame was drawn at its native size and that was right, but on a 128 grid it made him a fifth
    // of his intended height and he disappeared into the tile he was standing on.
    //
    // So he is scaled by the same whole number the grid grew by. Whole, not fitted: a fractional
    // scale is what makes pixel art shimmer as it moves, and that reason survives the direction
    // change even though the ground's version of it did not.
    // At walking fit the 40px figure occupies five eighths of a cell. Keep both
    // ranks at the same scale, with air between heads and the next row of feet.
    const scale = trailView.figureScale;

    // Created before the player so it is beneath him in the display list as well as in depth --
    // equal depths resolve by insertion order, and his own shadow drawn over his boots is worse
    // than no shadow at all.
    //
    // Wider than it is tall, and wider than the figure: a shadow the width of the sprite reads as
    // a dark stripe under a plank. Two thirds of a tile across and a fifth of one deep is what
    // makes it read as ground rather than as an object.
    this.shadow = trailContact(this);

    this.player = this.add
      .sprite(0, 0, this.character.key, 0)
      .setOrigin(uprightFoot.x, uprightFoot.y)
      .setDisplaySize(PLAYER_FRAME.width * scale, PLAYER_FRAME.height * scale);
    this.player.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

    // After the player, so it is over him in the display list as well as in depth -- the same
    // argument the shadow makes in reverse, and equal depths resolve by insertion order.
    //
    // Two thirds of a tile tall: the traveller stands 40 art pixels in a 32 cell and is anchored by
    // his feet, so this covers him from about the knee down and leaves the diary and the staff
    // clear of it.
    this.waterline = this.add
      .image(0, 0, waterlineKey(this))
      .setOrigin(0.5, 1)
      .setDisplaySize(TILE_SIZE * 0.86, TILE_SIZE * 0.62)
      .setVisible(false);
    this.ripple = this.add
      .image(0, 0, rippleKey(this))
      .setDisplaySize(TILE_SIZE * 0.62, TILE_SIZE * 0.19)
      .setVisible(false);
    // The dugout, cut at its gunwale into the part behind him and the part in front, so he sits in
    // it rather than on it or behind it. Native size; which of the three it is follows his heading,
    // and `moveWaterline` swaps the texture and the cut together.
    this.hullBack = this.add.image(0, 0, DUGOUT_VIEWS.side.image).setOrigin(0.5, 0).setVisible(false);
    this.hullFront = this.add.image(0, 0, DUGOUT_VIEWS.side.image).setOrigin(0.5, 0).setVisible(false);
    // Anchored at the foot of its shadow, like everything else that stands on the map.
    this.terminalTurn = null;
    this.carriage = this.add.image(0, 0, this.world.twinRegion ? TWIN_KEYS.tram : CARRIAGE_IMAGE).setOrigin(0.5, 1).setVisible(false);
    if (this.world.twinRegion) {
      const p = this.world.twinRegion.stations[0]!;
      const foot = TWIN_TRAM_FOOT_Y;
      this.carriage.setPosition((p.x + .5) * TILE_SIZE, (p.y + foot) * TILE_SIZE)
        .setDepth(depthFor(p.y, ROW_SLOT.walker)).setVisible(true);
    }

    this.updateAnimation();
    this.placePlayer(this.at);
  }

  /**
   * Play whatever the traveller should be doing: walking, standing, or sitting at the landmark.
   * Re-playing the animation already running would restart it every frame, so it is checked first.
   */
  private updateAnimation(): void {
    const atRest = seatedAt(poiAt(this.built,this.at)?.poi.id);
    // In the dugout he sits, facing the way he is paddling, moving or not.
    const action = this.afloat ? 'sit' : actionFor(this.moving, atRest);
    const { key, flipX } = animFor(this.character.key, this.facing, action);
    // Reapplied on every call rather than only on a change: `timeScale` lives on the sprite, so a
    // walk left at 1.34 would otherwise run the idle a third fast for the rest of the journey.
    this.player.anims.timeScale = action === 'walk' ? this.walkScale : 1;
    if (this.player.anims.currentAnim?.key !== key) this.player.play(key);
    this.player.setFlipX(flipX);
  }

  /** Point the sprite the way it is walking, mirroring the side view for leftward steps. */
  private faceTowards(dx: number, dy: number): void {
    this.facing = facingFromStep(dx, dy, this.facing);
  }

  private placePlayer(at: Point): void {
    this.player.setPosition(at.x * TILE_SIZE + TILE_SIZE / 2, approachFoot(at.y, TILE_SIZE, poiAt(this.built,at)?.poi.id));
    this.moveShadow();
    this.sortPlayer(at.y);
  }

  /**
   * Keep the shadow under the feet.
   *
   * Read off the player rather than off the tile, because during a step he is between two tiles on
   * a tween and a shadow placed by tile coordinates would jump ahead of him and then wait.
   */
  private moveShadow(): void {
    this.shadow.setPosition(this.player.x, this.player.y);
    this.moveWaterline();
  }

  /**
   * Keep the water on the traveller's legs, and only while he is in it.
   *
   * Read off the *tile he is heading to* rather than off his tween position, so he enters the water
   * as he arrives rather than halfway across the boundary -- the same reason `moveShadow` reads the
   * sprite and this reads the tile: one is about where he looks, the other about what he is in.
   */
  /**
   * A small cross where a click could not be reached, fading as the walker sets off.
   *
   * Drawn in code: it is a signal, not a thing in the world, and it sits above the fog because
   * the tiles it most often lands on -- open sea, the far shore -- are the ones still fogged.
   */
  private markNoWayThrough(at: Point): void {
    const cx = at.x * TILE_SIZE + TILE_SIZE / 2;
    const cy = at.y * TILE_SIZE + TILE_SIZE / 2;
    const arm = TILE_SIZE * 0.18;
    const mark = this.add.graphics().setDepth(DEPTH_FOG + 1);
    mark.lineStyle(Math.max(4, TILE_SIZE / 24), 0xf3e6cc, 0.95);
    mark.strokeCircle(cx, cy, TILE_SIZE * 0.3);
    mark.lineBetween(cx - arm, cy - arm, cx + arm, cy + arm);
    mark.lineBetween(cx - arm, cy + arm, cx + arm, cy - arm);
    this.tweens.add({
      targets: mark,
      alpha: 0,
      delay: 350,
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => mark.destroy()
    });
  }

  private moveWaterline(): void {
    // Aboard the carriage he is out of sight, and so is everything drawn around his feet. This runs
    // every frame from `update`, so it is here rather than once in `onRide`, or the shadow comes back.
    if (this.riding) {
      this.shadow.setVisible(false);
      this.waterline.setVisible(false);
      this.ripple.setVisible(false);
      return;
    }
    // **In the dugout, the hull is the water line.** He is drawn a little higher so the hull stays in
    // his own row, seated, with the hollow behind him and the side of the hull in front; a wide ring
    // under the hull is the wake. None of the wading applies: he is on the water, not in it.
    const { view, flipX } = dugoutFor(this.facing);
    const hull = DUGOUT_VIEWS[view];
    this.player.setOrigin(0.5, this.afloat ? 1 + hull.lift / this.player.displayHeight : 1);
    this.hullBack.setVisible(this.afloat);
    this.hullFront.setVisible(this.afloat);
    if (this.afloat) {
      if (this.hullView !== view) {
        this.hullView = view;
        this.hullBack.setTexture(hull.image);
        this.hullFront.setTexture(hull.image);
        const { width, height } = this.hullBack;
        this.hullBack.setCrop(0, 0, width, hull.rim + 4);
        this.hullFront.setCrop(0, hull.rim - 2, width, height - hull.rim + 2);
      }
      const top = this.player.y - hull.lift - hull.seat - hull.rim;
      this.hullBack.setPosition(this.player.x, top).setFlipX(flipX);
      this.hullFront.setPosition(this.player.x, top).setFlipX(flipX);
      this.wade = { kind: 'dry' };
      this.player.setAlpha(1);
      if (this.cutDepth !== 0) {
        this.cutDepth = 0;
        this.player.setCrop();
      }
      this.waterline.setVisible(false);
      this.shadow.setVisible(false);
      this.ripple
        .setVisible(true)
        .setDisplaySize(hull.wake.width, TILE_SIZE * 0.3)
        .setPosition(this.player.x, top + hull.wake.y);
      return;
    }
    this.ripple.setDisplaySize(TILE_SIZE * 0.62, TILE_SIZE * 0.19);

    const wade = wadeFor(this.world.tiles[this.at.y]?.[this.at.x]);
    this.wade = wade;

    // **The sky pools keep their own look.** The island art and its treatment are kept separate from
    // the ground's, so this branch is exactly what it was.
    //
    // The figure itself goes translucent downward, and it costs one sprite. Phaser carries a
    // per-corner alpha on every game object, so one sprite ramps from opaque at the head to
    // `WADE_ALPHA` at the feet with no crop, no second animation and no art; the quad over it is
    // brightest at the surface, so the eye reads a waterline there and takes the fade below as
    // water rather than as a figure dissolving.
    const sky = wade.kind === 'sky';
    this.player.setAlpha(1, 1, sky ? WADE_ALPHA : 1, sky ? WADE_ALPHA : 1);

    // **River and swamp are cut at a depth instead** -- waist, shins at a ford, feet in a swamp --
    // which is how Pokemon and Stardew draw shallow water. The figure below the surface is cropped
    // away and the water's gradient laid across the cut, so he stands *in* the river rather than
    // fading into it, and the frames, the flip and the walk cycle know nothing about it: a crop is a
    // rectangle on whichever frame is showing.
    const depth = wade.kind === 'cut' ? wade.depth : 0;
    if (depth !== this.cutDepth) {
      this.cutDepth = depth;
      const frame = this.player.frame;
      if (depth > 0) this.player.setCrop(0, 0, frame.width, Math.round(frame.height * (1 - depth)));
      else this.player.setCrop();
    }

    this.waterline.setVisible(sky);
    if (sky) this.waterline.setPosition(this.player.x, this.player.y);
    // A ring on the surface at the cut, so the edge of the figure sits in the water.
    this.ripple.setVisible(depth > 0);
    if (depth > 0) {
      this.ripple.setPosition(this.player.x, this.player.y - this.player.displayHeight * depth);
    }
    // A wader casts no shadow on ground he is not standing on.
    this.shadow.setVisible(wade.kind === 'dry');
  }

  /**
   * Put the traveller in his row's depth slot.
   *
   * Called on every step rather than set once, because his depth is a function of where he is
   * standing. Without this he keeps one depth for the whole journey and grass a dozen tiles south
   * of him -- which should be nearer the camera than he is -- draws across his face.
   */
  private sortPlayer(row: number): void {
    // **Guarded, because a depth change is not free.** Phaser flags the whole display list for a
    // re-sort when any member's depth moves, and this is now called from a tween's `onUpdate` --
    // sixty times a step. The row is an integer and changes once per step, so comparing it here
    // turns sixty re-sorts of ~17,650 objects back into one.
    if (row === this.sortedRow) return;
    this.sortedRow = row;
    this.player.setDepth(depthFor(row, ROW_SLOT.walker));
    // Over him, under anything standing in the same row: water is in front of a wader and behind
    // the reeds on the bank.
    this.waterline.setDepth(depthFor(row, ROW_SLOT.walker) + 1);
    this.ripple.setDepth(depthFor(row, ROW_SLOT.walker) + 1);
    // The hollow behind him; the side of the hull in front of him and of the wake.
    this.hullBack.setDepth(depthFor(row, ROW_SLOT.walker) - 0.5);
    this.hullFront.setDepth(depthFor(row, ROW_SLOT.walker) + 1.5);
    // One slot below him, in the same row band. `underfoot` is where decor lives, which is right:
    // a shadow is a mark on the ground, and it should pass under a stone the way the ground does.
    this.shadow.setDepth(depthFor(row, ROW_SLOT.underfoot));
  }

  /**
   * Whether a form control or modal owns the keyboard instead of the world.
   *
   * **Reported from play: searching the album for a plant with an "a" or a "w" in it walked the
   * traveller across the map instead of typing.** The scene binds WASD on the document, so every
   * keystroke reached both the input and the world -- and `addCapture` calls `preventDefault` on
   * those keys, so the letters never even arrived in the box.
   *
   * There are three text fields, not one: the album's search, the field kit and the seed bar. So
   * this is checked here, once, rather than each panel remembering to stop events -- a rule that
   * has to be re-remembered in every new panel is a rule that will be forgotten in one.
   *
   * `isContentEditable` is included because a future panel may use one, and the cost of asking is
   * a property read.
   */
  /** Removed on shutdown; see `bindInput`. */
  private captureFieldKey: ((event: KeyboardEvent) => void) | null = null;
  /** Forget every pointer when the window loses focus mid-press. See `bindInput`. */
  private forgetPointers: (() => void) | null = null;
  /** Switch the game's keyboard off while a text field has focus. See `bindInput`. */
  private watchFocus: (() => void) | null = null;

  private readonly fieldKeys = new FieldKeyboard();

  private bindInput(): void {
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    this.wasd = keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D
    }) as typeof this.wasd;
    // Without this the arrow keys scroll the page behind the canvas.
    //
    // **The letters are deliberately not captured.** `addCapture` calls `preventDefault`, so
    // capturing W, A, S and D stopped them reaching a focused text field at all -- typing
    // "saltweed" into the seed box produced "ltee". The arrows are captured because their default
    // *is* scrolling the page, which is never wanted here; a letter's default is typing it.
    keyboard.addCapture('UP,DOWN,LEFT,RIGHT');

    // **Stopped before Phaser sees them, not after.**
    //
    // Dropping the letters from `addCapture` was necessary and not sufficient: a `Key` created by
    // `addKeys` registers its own capture, so W, A, S and D were still having `preventDefault`
    // called on them and still never reached a focused field. Rather than reach into Phaser's
    // internals to undo that, this listens on the *capture* phase of the document -- ahead of
    // Phaser's own handler, which is bound on the bubble phase of the window -- and stops the
    // event there whenever a text field has focus.
    //
    // `stopImmediatePropagation` rather than `stopPropagation`, because Phaser's listener is on
    // an ancestor *and* other handlers may sit on the same node.
    this.captureFieldKey = (event: KeyboardEvent) => {
      this.fieldKeys.capture(event);
      // Protect form keys from Phaser's global capture, including inside a modal. Interactive
      // scenes inside a modal still get their own key events.
      if (!editingField()) return;
      if (!STEP_KEYS[event.code] && ZOOM_KEYS[event.code] === undefined) return;
      event.stopImmediatePropagation();
    };
    document.addEventListener('keydown', this.captureFieldKey, true);

    // **The keyboard is off while a text field has focus, and every key is let go on the way in and
    // out.** Reported from play: on a phone, typing a seed with a W in it walked the traveller.
    // Everything above keys off `event.code`, and a phone's soft keyboard often sends a letter with
    // no code at all -- so nothing swallowed it, Phaser marked W as held, and the key-up that should
    // have released it never came the same way. The moment the field lost focus, `update` saw a held
    // key and walked. Turning Phaser's keyboard off while editing means it records nothing to be stuck,
    // and `resetKeys` on each change drops anything recorded before. This is the usual rule for a game
    // canvas beside a form: the form owns the keys while it has focus, whatever the keys report.
    this.watchFocus = () => {
      // Focusout can precede removal of inert. Only latch focus state here.
      // The key and frame handlers check inert at the time of the input.
      keyboard.enabled = !keyboardFocusInUi();
      if (!keyboard.enabled) {
        this.fieldKeys.reset();
        this.pendingStep = null;
      }
      keyboard.resetKeys();
    };
    document.addEventListener('focusin', this.watchFocus);
    document.addEventListener('focusout', this.watchFocus);

    // **Counted here rather than polled in `update`.** Two fingers that arrive and leave inside one
    // frame would never be seen by `updatePinch`, and the release still has to be refused -- so the
    // count is kept from the events themselves and the pinch reads it, not the other way round.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.gesture = pressed(this.gesture);
    });

    // **A release the map cannot see still ends the press.** Phaser reports a button let go off the
    // canvas as `POINTER_UP_OUTSIDE`, never as `POINTER_UP`, and without this the count below never
    // came back to zero: one drag off the map and every later click read as a second finger and
    // was refused, for the rest of the session. See `lost` in `game/gesture.ts`.
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, () => {
      this.gesture = lost(this.gesture);
    });
    // Alt-tab with a button held, a system dialog, a phone call over the game: the release goes to
    // somebody else entirely and neither event arrives. Nothing is pressed once focus has gone.
    this.forgetPointers = () => {
      this.gesture = NO_GESTURE;
    };
    window.addEventListener('blur', this.forgetPointers);

    // Tap or click to walk: the only way to play on a phone.
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      // Not if a second finger was involved. Lifting either finger at the end of a pinch fires this
      // too, and for months that walked the traveller off to wherever the zoom happened to end.
      const { gesture, walk } = released(this.gesture);
      this.gesture = gesture;
      if (!walk || this.challenge) return;

      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const target = {
        x: Math.floor(world.x / TILE_SIZE),
        y: Math.floor(world.y / TILE_SIZE)
      };
      // **A tap on somebody walking near is choosing them, not walking onto their tile.** React
      // decides what choosing means -- the same as pressing their row -- and sends `hail` back if
      // there is a walk to make.
      const tapped = this.travellers.under(target);
      if (tapped) {
        EventBus.emitEvent('traveller-tapped', { travellerId: tapped });
        return;
      }
      // Weighted, so a tap across a range walks round it rather than over it. The scene has
      // always paid `travelCost` per step; until now only the *duration* knew about it and the
      // route did not, so tap-to-walk reliably chose the slowest line available to it.
      // By the road as well as the ground, so a click across country walks the path where one runs.
      const { tiles, width, height } = this.world;
      this.queuedPath = findPath(tiles, width, height, this.at, target, this.passable, this.routePrice, this.walkEdge);

      // **A click is never ignored.** An empty path used to mean "stand still", with nothing to
      // say the click was heard -- so a tile across the water or over the edge of an island read
      // as a frozen game. Walk as near as the ground allows, and mark where the click landed so
      // it is plain there was no way through rather than no response.
      const inside = target.x >= 0 && target.y >= 0 && target.x < width && target.y < height;
      const already = target.x === this.at.x && target.y === this.at.y;
      if (this.queuedPath.length === 0 && inside && !already) {
        const near = nearestReachable(tiles, width, height, this.at, target, this.passable, this.walkEdge);
        if (near) this.queuedPath = findPath(tiles, width, height, this.at, near, this.passable, this.routePrice, this.walkEdge);
        this.markNoWayThrough(target);
      }
    });

    // A tap of a key must never be swallowed.
    //
    // `update` polls `isDown`, which only sees a key that happens to still be held when the frame
    // runs. A press shorter than a frame — about sixteen milliseconds, well within a brisk tap —
    // falls between two ticks and the traveller simply does not move. Listening for the event as
    // well means every press is remembered until the next frame can act on it.
    keyboard.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (this.challenge || !this.fieldKeys.take(event)) return;
      const zoom = ZOOM_KEYS[event.code];
      if (zoom !== undefined) {
        this.onZoom({ step: zoom });
        return;
      }
      const delta = STEP_KEYS[event.code];
      if (!delta) return;
      this.pendingStep = delta;
    });

    // A second pointer, so two fingers can be tracked for pinch. Phaser allocates one by default.
    this.input.addPointer(1);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      this.onZoom({ step: dy > 0 ? -1 : 1 });
    });

    const challenge = (kind?:'territory'|'watch') => {
      if (!this.sys.isActive() || this.challenge || this.moving || this.afloat || this.riding) return;
      const watch = kind === 'watch' ? this.valley?.people.slice(4).map(p=>p.sprite) : undefined;
      const friends = watch ? this.somaGathering?.archers() ?? [] : [];
      if (kind === 'watch' && (!watch || !friends.length || this.at.x!==watchSite.x ||
          this.at.y!==watchSite.y || this.limits.north>2)) return;
      this.challenge = true;
      this.pendingStep=null;
      this.queuedPath=[];
      this.fieldKeys.reset();
      const start=this.at;
      const clear=(x:number,y:number)=>{
        const tile=this.world.tiles[Math.floor(y/TILE_SIZE)]?.[Math.floor(x/TILE_SIZE)];
        return !!tile && isWalkable(tile) && this.passable(tile) && !tile.track &&
          !this.somaGathering?.blocks(tile) && !poiAt(this.built,tile) &&
          !this.travellers.under(tile) && !this.wanderers.occupies(tile) &&
          (!this.walkEdge || this.walkEdge(this.world.tiles[this.at.y]![this.at.x]!,tile));
      };
      EventBus.emitEvent('local-challenge',{territorial:kind==='territory',scene:this,actor:this.player,friends,watch,
        watchShadows:watch ? [this.shadow,...(this.somaGathering?.shadows() ?? []),
          ...this.valley!.people.slice(4).map(p=>p.shadow)] : undefined,scale:TILE_SIZE/32,
        clear,moving:()=>this.moving,
        move:(dx,dy)=>{
          const x=this.at.x+dx,y=this.at.y+dy;
          if(this.challenge&&!this.moving&&Math.hypot(x-start.x,y-start.y)<=2 &&
            clear((x+.5)*TILE_SIZE,(y+.5)*TILE_SIZE))this.step({x,y});
        },
        close:()=>{this.challenge=false;this.fieldKeys.reset();this.input.keyboard?.resetKeys();}
      });
    };
    EventBus.onEvent('field-challenge',challenge);
    this.events.once('shutdown',()=>{
      EventBus.offEvent('field-challenge',challenge);
      if(this.challenge) EventBus.emitEvent('local-challenge',undefined);
      this.challenge=false;
    });
    EventBus.onEvent('new-journey', this.onNewJourney);
    EventBus.onEvent('resume-journey', this.onNewJourney);
    EventBus.onEvent('ascent-bounds', this.setLimits);
    EventBus.onEvent('travel-to', this.onTravelTo);
    EventBus.onEvent('soma-gathering', this.onSomaGathering);
    EventBus.onEvent('soma-foot-command', this.onSomaFootCommand);
    EventBus.onEvent('soma-foot-camp', this.onSomaCamp);
    EventBus.onEvent('wait-at-place', this.waitAtPlace);
    EventBus.onEvent('hold-organizer', this.holdOrganizer);
    EventBus.onEvent('soma-foot-time', this.onSomaTime);
    EventBus.onEvent('soma-vigil-dawn', this.onVigilDawn);
    EventBus.onEvent('soma-vigil-clock', this.onVigilClock);
    EventBus.onEvent('viewport-insets', this.onInsets);
    EventBus.onEvent('zoom', this.onZoom);
    EventBus.onEvent('camp', this.onCamp);
    EventBus.onEvent('ride', this.onRide);
    EventBus.onEvent('twin-knowledge', this.onTwinKnowledge);
    EventBus.onEvent('shelter-built', this.onShelterBuilt);
    EventBus.onEvent('boat-lent', this.onBoatLent);
    EventBus.onEvent('people-at-places', this.onPeopleAtPlaces);
    EventBus.onEvent('homestead-changed', this.onHomestead);
    EventBus.onEvent('ease', this.onEase);
    EventBus.onEvent('approach', this.onApproach);
    EventBus.onEvent('hail', this.onHail);
    EventBus.onEvent('talk-target', this.onTalkTarget);
    EventBus.onEvent('source-mark', this.onSourceMark);
    EventBus.onEvent('set-character', this.onSetCharacter);

    // Fires on rotation as well as on a window resize, which is exactly when the zoom and the
    // follow offset both stop being right.
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.fieldKeys.reset();
      if (this.captureFieldKey) {
        document.removeEventListener('keydown', this.captureFieldKey, true);
        this.captureFieldKey = null;
      }
      if (this.forgetPointers) {
        window.removeEventListener('blur', this.forgetPointers);
        this.forgetPointers = null;
      }
      if (this.watchFocus) {
        document.removeEventListener('focusin', this.watchFocus);
        document.removeEventListener('focusout', this.watchFocus);
        this.watchFocus = null;
      }
      EventBus.offEvent('new-journey', this.onNewJourney);
      EventBus.offEvent('resume-journey', this.onNewJourney);
      EventBus.offEvent('ascent-bounds', this.setLimits);
      EventBus.offEvent('travel-to', this.onTravelTo);
      EventBus.offEvent('soma-gathering', this.onSomaGathering);
      EventBus.offEvent('soma-foot-command', this.onSomaFootCommand);
      EventBus.offEvent('soma-foot-camp', this.onSomaCamp);
      EventBus.offEvent('wait-at-place', this.waitAtPlace);
      EventBus.offEvent('hold-organizer', this.holdOrganizer);
      EventBus.offEvent('soma-foot-time', this.onSomaTime);
      EventBus.offEvent('soma-vigil-dawn', this.onVigilDawn);
      EventBus.offEvent('soma-vigil-clock', this.onVigilClock);
      this.somaCamp = undefined;
      this.somaGatheringRequest++;
      this.somaGathering?.destroy();
      this.somaGathering = undefined;
      EventBus.offEvent('set-character', this.onSetCharacter);
      EventBus.offEvent('viewport-insets', this.onInsets);
      EventBus.offEvent('zoom', this.onZoom);
      EventBus.offEvent('camp', this.onCamp);
      EventBus.offEvent('ride', this.onRide);
      EventBus.offEvent('twin-knowledge', this.onTwinKnowledge);
      EventBus.offEvent('shelter-built', this.onShelterBuilt);
      EventBus.offEvent('boat-lent', this.onBoatLent);
      EventBus.offEvent('people-at-places', this.onPeopleAtPlaces);
      EventBus.offEvent('homestead-changed', this.onHomestead);
      EventBus.offEvent('ease', this.onEase);
      EventBus.offEvent('approach', this.onApproach);
      EventBus.offEvent('hail', this.onHail);
      EventBus.offEvent('talk-target', this.onTalkTarget);
      EventBus.offEvent('source-mark', this.onSourceMark);
      this.input.off(Phaser.Input.Events.POINTER_WHEEL);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize);
      this.input.off(Phaser.Input.Events.POINTER_UP);
      this.input.off(Phaser.Input.Events.POINTER_DOWN);
      keyboard.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN);
    });
  }

  private onInsets = (insets: { right: number; bottom: number }): void => {
    this.insets = insets;
    this.applyCamera();
  };

  /**
   * Step the zoom, or hand it back to the automatic fit.
   *
   * Steps *multiply* rather than add. Adding one worked while the fit was the integer 3 and the
   * range was 1 to 4; at 128px art the fit is around 0.6, where adding one is a doubling and
   * `Math.round` collapses every step onto the same value — the control stops responding.
   *
   * A ratio behaves the same at any tile size, and each press is a fixed proportion of what you
   * are already looking at, which is what a zoom control should feel like. Still stepped rather
   * than continuous: the discrete jump is easier to undo than a drifting pinch.
   */
  private onZoom = ({ step }: { step: number | 'reset' }): void => {
    if (step === 'reset') {
      this.zoomChoice = null;
      this.applyCamera();
      return;
    }
    const ratio = step > 0 ? ZOOM_STEP_RATIO : 1 / ZOOM_STEP_RATIO;
    this.zoomChoice = this.cameras.main.zoom * ratio;
    this.applyCamera();
  };

  private onResize = (): void => {
    this.applyCamera();
  };

  /**
   * Swap who is walking, in place.
   *
   * No scene restart: the sheets are all loaded and the animations all exist, so this is a texture
   * change and a replay. The sprite keeps its position, the fog keeps what it has uncovered, and
   * the journey carries on -- changing your mind about who is carrying the satchel should not cost
   * you the walk.
   */
  private onSetCharacter = ({ characterId }: { characterId: string }): void => {
    this.character = characterFor(characterId);
    if (!this.player) return;
    this.player.setTexture(this.character.key, 0);
    // `updateAnimation` works out the right animation from where the traveller is and what they
    // are doing, so the new sheet picks up mid-walk or mid-sit rather than snapping to a stand.
    this.updateAnimation();
    this.reportCharacter();
  };

  /** Say who is being drawn, from the scene that is drawing them. */
  private reportCharacter(): void {
    EventBus.emitEvent('character-changed', { characterId: this.character.key });
  }

  private onNewJourney = (payload: UiToGame['new-journey'] & { discovered?: string[] }): void => {
    this.scene.restart({
      seed: payload.seed,
      discovered: payload.discovered,
      // A new seed re-rolls the ground under the same place, rather than moving you.
      fieldMapId: this.built?.fieldMap.id,
      lent: this.lent
    });
  };

  /**
   * Travel to another field map.
   *
   * The fog does not carry over: it is knowledge of *this* ground, and arriving on the plateau
   * knowing where the Lothal mangroves are would be a lie. What does carry over is the diary,
   * which lives in React and never passes through here.
   */
  private onSomaCamp = (camp: UiToGame['soma-foot-camp']): void => {
    if (this.fieldMapId !== MERU_MAP) return;
    this.somaCamp = camp;
    this.somaGathering?.campChanged(camp);
  };

  private atSomaAtelier(): boolean {
    return this.fieldMapId === SOMA_ATELIER.map && !!this.built && !this.moving && !this.ride &&
      poiAt(this.built, this.at)?.poi.id === SOMA_ATELIER.poi;
  }

  private onVigilDawn = ({ receive }: UiToGame['soma-vigil-dawn']): void => {
    if (!this.atSomaAtelier() || this.somaVigilHour !== undefined) return;
    receive(Math.ceil(restUntilMorning(this.travelled, this.startPhase, this.time.now).travelledMs), this.travelled);
  };

  private onVigilClock = ({ travelled, hour, active }: UiToGame['soma-vigil-clock']): void => {
    if (!this.atSomaAtelier() || travelled < this.travelled) return;
    this.clearArcheryInput();
    this.travelled = travelled;
    this.somaVigilHour = active ? hour : undefined;
    this.startPhase = hoursToPhase(hour) - (this.time.now + travelled) / DAY_MS;
    this.arriveAt(this.at);
  };

  private holdOrganizer = (request: UiToGame['hold-organizer']) => {
    this.travellers.hold(request && poiAt(this.built, this.at)?.poi.id === request.poi ? request : undefined);
  };

  private waitAtPlace = ({ poi, organizer, commit, result }: UiToGame['wait-at-place']) => {
    if (!this.sys.isActive() || this.moving || this.ride || this.somaVigilHour !== undefined ||
        poiAt(this.built, this.at)?.poi.id !== poi) return result(false);
    const elapsed = organizer ? this.travellers.waitDuration(organizer, poi, this.travelled, this.expeditionPhaseOrigin())
      : !practiceOpen(this.clockMinute()) ? restUntilMorning(this.travelled, this.startPhase, this.time.now).travelledMs - this.travelled : undefined;
    if (elapsed === undefined || elapsed < 0 || !commit(this.travelled + elapsed)) return result(false);
    this.travelled += elapsed;
    this.momentCheckedAt = -Infinity;
    this.drawCamp();
    this.updateSky();
    this.arriveAt(this.at);
    result(!organizer || this.travellers.present(organizer, poi));
  };

  private onSomaTime = ({ elapsed }: UiToGame['soma-foot-time']): void => {
    if (this.fieldMapId !== MERU_MAP) return;
    this.travelled += elapsed;
    if (!this.moving) this.arriveAt(this.at);
  };

  private onSomaFootCommand = (command: UiToGame['soma-foot-command']): void => {
    this.somaGathering?.command(command);
  };

  private onSomaGathering = (gathering: UiToGame['soma-gathering']): void => {
    // A late cleanup from the foothill session must not dismiss the ascent party.
    if (!gathering && this.fieldMapId === ASCENT_MAP) return;
    const request = ++this.somaGatheringRequest;
    this.somaGathering?.destroy();
    this.somaGathering = undefined;
    if (!gathering) return;
    const walking = meruField(this.fieldMapId);
    const site = this.built.placed.find(({ poi }) => poi.id === gathering.poi);
    if (!site) return;
    void import('../systems/SomaGathering').then(({ SomaGathering }) => {
      if (request !== this.somaGatheringRequest) return;
      this.somaGathering = new SomaGathering(this, this.built, this.solidSomaScenery, gathering.poi,
        this.character.key, this.somaSeed, gathering.party, {
          leader: () => this.at, moving: () => this.moving,
          seen: () => this.discovered,
          place: (controller, at) => {
            this.clearArcheryInput();
            this.at = at;
            this.onSetCharacter({ characterId: controller });
            this.arriveAt(at);
          },
          report: view => EventBus.emitEvent('soma-foot-status', view),
          completeCamp: (revision, time) => {
            const elapsed = time === 'overnight'
              ? restUntilMorning(this.travelled, this.startPhase, this.time.now).travelledMs - this.travelled || DAY_MS
              : time * DAY_MS / 1440;
            EventBus.emitEvent('soma-camp-complete', { revision, elapsed });
          }
        }, walking, gathering.foot, gathering.footNeedsRecovery);
      this.somaGathering.start();
      this.somaGathering.campChanged(this.somaCamp);
    }).catch(error => console.error('[soma] could not load the party', error));
  };

  private onTravelTo = (payload: UiToGame['travel-to']): void => {
    if (this.somaVigilHour !== undefined) return;
    const regional = payload.regional;
    if (regional) {
      const atPassage = regional.revision === -1 && regional.from.arrivalPoi === MERU_PASSAGE &&
        this.fieldMapId === MERU_MAP && regional.fieldMapId === ASCENT_MAP &&
        this.at.x === MERU_GATE.x && this.at.y === MERU_GATE.y;
      if (this.moving || this.ride || this.fieldMapId !== regional.from.fieldMapId ||
          (!atPassage && poiAt(this.built, this.at)?.poi.id !== regional.from.arrivalPoi)) {
        EventBus.emitEvent('regional-arrival', { revision: regional.revision, failed: true });
        return;
      }
      if (payload.beforeCrossing && !payload.beforeCrossing()) return;
      this.scene.restart({ seed: payload.seed, lent: this.lent, ...regional, regional, clockOrigin: this.expeditionPhaseOrigin() });
      return;
    }
    if (payload.from !== this.fieldMapId || payload.seed !== this.somaSeed || this.ride ||
        !roadBetween(this.fieldMapId, payload.fieldMapId)) return;
    payload.onDeparture();
    // **The clock crosses with you.** It was left out, so `init` read `travelled ?? 0` and every
    // crossing woke the traveller at dawn of day one: the sky, the camps, the strangers' circuits
    // and every node's regrowth all went back to the first morning, and the save wrote that down.
    this.scene.restart({
      seed: payload.seed,
      discovered: [],
      fieldMapId: payload.fieldMapId,
      // And the ride itself takes time: a day's travel between two countries (`CROSSING_MS`).
      travelled: this.travelled + payload.ride,
      clockOrigin: this.expeditionPhaseOrigin(),
      // A boat lent on Lothal is still lent when you come back to it.
      lent: this.lent
    });
  };

  private fieldZoom(): number {
    const { width, height } = this.scale.gameSize;
    return fieldFit(width, height, TILE_SIZE, meruField(this.fieldMapId) ? trailView : regionalView);
  }

  /**
   * Fit the camera to whatever the viewport and the overlays currently leave visible.
   *
   * **Zoom.** At `TILE_SIZE` 32 and zoom 1 a desktop shows about forty tiles across — a postage
   * stamp of a traveller in a sea of map — while a narrow phone shows twelve. Zoom is therefore
   * fitted to the field profile, retaining fractional zoom for high-resolution tiles.
   *
   * **Offset.** The camera centres on the player, so anything covering the right of the screen
   * covers the traveller. Working the follow maths through: with `followOffset.x = ox`, the player
   * lands at `width / 2 + ox * zoom` on screen. To sit them in the middle of the *visible* part
   * instead — `(width - right) / 2` — that solves to `ox = -right / (2 * zoom)`, and the same for
   * the bottom.
   */
  private applyCamera(): void {
    const camera = this.cameras.main;
    const { width, height } = this.scale.gameSize;

    // Zoom follows the whole viewport, not the part the panels leave uncovered. Sizing it to the
    // uncovered part meant opening the journal rescaled the entire world — the map jumped from
    // three times to twice as large because a panel appeared, which is a lot of movement to ask of
    // someone who only wanted to read something. The panels now cover the map rather than resize it.
    // The fit, unrounded: at 128px art this is fractional on almost every viewport, and rounding it
    // to an integer is what clamped the whole map to a quarter scale when the tiles grew.
    const fit = this.fieldZoom();
    const minZoom = fit * MIN_ZOOM_FACTOR;
    const maxZoom = fit * MAX_ZOOM_FACTOR;
    const zoom =
      this.zoomChoice === null ? fit : Phaser.Math.Clamp(this.zoomChoice, minZoom, maxZoom);
    camera.setZoom(zoom);
    if (zoom !== this.lastZoom) {
      this.lastZoom = zoom;
      EventBus.emitEvent('zoom-changed', { zoom });
    }

    // Never push the traveller so far up that the notes crowd them off the top of a short screen.
    const bottom = Math.min(this.insets.bottom, height * 0.45);
    camera.setFollowOffset(-this.insets.right / (2 * zoom), -bottom / (2 * zoom));

    // Bounds, which are the part of this with any subtlety in it.
    //
    // The camera should come to rest with the map's edge against the *edge of what you can see* —
    // the inside edge of the journal panel, not the edge of the screen, or the last column of the
    // country ends up underneath the panel with no way to look at it. So the bounds are the world
    // plus the strip the panels cover: a scroll far enough right to bring that phantom strip into
    // view puts the true right edge exactly where the panel begins.
    //
    // And when the player zooms out past the map filling the visible area, there is nothing left to
    // scroll. Phaser then pins the camera to the near edge of the bounds, which would shove the map
    // into the top-left corner. Splitting the leftover space evenly parks it in the middle instead,
    // which is what a map smaller than its frame should do.
    const covered = { x: this.insets.right / zoom, y: bottom / zoom };
    const spare = {
      x: Math.max(0, (width - this.insets.right) / zoom - this.world.width * TILE_SIZE) / 2,
      y: Math.max(0, (height - bottom) / zoom - this.world.height * TILE_SIZE) / 2
    };
    camera.setBounds(
      -spare.x,
      -spare.y,
      this.world.width * TILE_SIZE + covered.x + spare.x * 2,
      this.world.height * TILE_SIZE + covered.y + spare.y * 2
    );
  }

  /**
   * The hour and the sky, as one value.
   *
   * Built from the scene's own clock -- wall time plus whatever the walking has spent -- so
   * the creature asleep in the journal and the light on the map are the same moment.
   */
  private onCamp = ({ hospitality }: UiToGame['camp']): void => {
    this.tryStop(hospitality);
  };

  /** The homestead, from React. Drawn at once and kept for a redraw. */
  private onHomestead = (wanted: UiToGame['homestead-changed']): void => {
    this.homestead.set(wanted);
  };

  /** The placed points of interest, in the shape the camp rules take. */
  private placesHere(): { poiId: string; at: Point }[] {
    return this.built ? this.built.placed.map((p) => ({ poiId: p.poi.id, at: p.at })) : [];
  }

  /**
   * Today's camp, if one stands: its things round the fire, its people, and the trodden way in from
   * the road, each shown once its own tile is known.
   *
   * Asked of `encampments.ts` with the scene's own day, so nothing crosses the seam: where a camp is
   * belongs to the world, like a traveller's position. Who keeps it and where they stand is
   * `campLife.ts`, asked again each time the travellers move.
   */
  private drawCamp(): void {
    if (!this.built) return;
    const places = this.placesHere();
    const day = this.dayOfJourney();
    const today = encampmentOn(this.world, this.built.fieldMap.id, places, day);
    const { struck, pitched } = this.campView.draw(today, places, day, phaseAt(this.time.now + this.travelled, this.startPhase));
    if (struck) this.travellers.dropCampFolk();
    if (pitched) this.travellers.addCampFolk(pitched);
    if (this.campView.current) this.travellers.refreshCampDay(day);
  }

  /** Who is at each place, from React. Drawn at once and kept for the next redraw. */
  private onPeopleAtPlaces = ({ places, talkAt }: UiToGame['people-at-places']): void => {
    this.pipsWanted = places;
    this.drawPips(talkAt);
  };

  /**
   * A small round pip for each person at a place, at its door, and a warm one for anybody with
   * something new to say.
   *
   * **So a player can see from the road who is where.** Reported from play: walking into a place
   * was the only way to learn who was in it, because the map rightly draws nobody standing on a
   * roof. Pips rather than faces: a painted portrait at the size of a tile's doorstep is a smudge,
   * and a count with one bright dot answers the two questions that matter from a distance -- is
   * anybody there, and does anybody have news.
   *
   * At most five, drawn in front of the building on its own row, and hidden until the place has
   * been seen, so the map never tells a player about a place before the fog does.
   */
  private drawPips(talkAt?: string | null): void {
    for (const pip of this.pips) {
      pip.g.destroy();
      pip.cue?.destroy();
    }
    this.pips = [];
    if (!this.built) return;
    const r = Math.max(4, Math.round(TILE_SIZE * 0.07));
    const gap = r * 2.8;
    for (const { poiId, people } of this.pipsWanted) {
      const at = this.built.placed.find((p) => p.poi.id === poiId)?.at;
      if (!at || people.length === 0) continue;
      const shown = people.slice(0, 5);
      const left = at.x * TILE_SIZE + TILE_SIZE / 2 - (gap * (shown.length - 1)) / 2;
      const y = at.y * TILE_SIZE + TILE_SIZE - r - 3;
      const g = this.add.graphics();
      shown.forEach(({ fresh }, i) => {
        g.fillStyle(PIP_RING, 1).fillCircle(left + i * gap, y, r + 2);
        g.fillStyle(fresh ? PIP_NEWS : PIP_INK, 1).fillCircle(left + i * gap, y, r);
      });
      g.setDepth(depthFor(at.y, ROW_SLOT.canopy + 1));
      g.setName(`pips:${poiId}`);
      const cue = talkAt === poiId ? this.drawTalkCue(at) : undefined;
      this.pips.push({ poiId, key: `${at.x},${at.y}`, count: people.length, g, cue });
    }
    this.showPips();
  }

  private drawTalkCue(at: Point): Phaser.GameObjects.Graphics {
    const x = (at.x + .83) * TILE_SIZE, y = at.y * TILE_SIZE - 5;
    const cue = this.add.graphics().setDepth(depthFor(at.y, ROW_SLOT.canopy + 1)).setName('place-talk-cue');
    cue.fillStyle(PIP_INK, 1).fillRoundedRect(x - 13, y - 10, 26, 17, 5);
    cue.fillTriangle(x - 6, y + 4, x + 2, y + 4, x - 6, y + 11);
    cue.fillStyle(0xffeed4, 1).fillRoundedRect(x - 11, y - 8, 22, 13, 4);
    cue.fillStyle(PIP_INK, 1);
    for (const offset of [-5, 0, 5]) cue.fillCircle(x + offset, y - 1, 1.2);
    return cue;
  }

  /** Pips show once their place is discovered, and not while the player stands on it. */
  private showPips(): void {
    const here = `${this.at.x},${this.at.y}`;
    if (this.stationSign) this.stationSign.text.setVisible(this.discovered.has(this.stationSign.key));
    for (const pip of this.pips) {
      const seen = this.discovered.has(pip.key);
      pip.g.setVisible(seen && pip.key !== here);
      pip.cue?.setVisible(seen && pip.key === here);
    }
  }

  private onShelterBuilt = ({ built }: UiToGame['shelter-built']): void => {
    this.builtShelter = built;
    // The rest row shows which night is on offer, so the panels have to hear about it before the
    // player next looks at them. Without this the tent would only take effect on the next step.
    // `arriveAt` on the tile already stood on is the scene's own way of saying "describe here
    // again" -- `tryStop` ends with exactly this call for the same reason.
    this.arriveAt(this.at);
  };

  /**
   * Thrali has lent the boat. From this step on the river and the shallows can be paddled; nothing
   * moves under him now, because he is standing on the ground he asked from.
   */
  private onBoatLent = ({ vehicle }: UiToGame['boat-lent']): void => {
    if (!this.lent.includes(vehicle)) this.lent = [...this.lent, vehicle];
    if (!this.built) return;
    this.boat = !meruField(this.fieldMapId) && boatOn(this.built.fieldMap.id, this.lent) !== null;
    this.shallows = this.boat ? shallowsOf(this.world) : new Set();
    EventBus.emitEvent('navigation-changed', { boat: this.boat, afloat: this.afloat });
  };

  /** Somebody comes over, from React. See `VisitorView.approach`. */
  private onApproach = ({ npcId, sheet }: UiToGame['approach']): void => {
    this.visitors.approach(npcId, sheet);
  };

  /**
   * Take a fraction of the accumulated walking back out of the traveller's legs.
   *
   * `restedAt` is a mark on the same accumulator `travelled` counts up, so easing is moving the
   * mark forward rather than winding the clock back -- the day does not un-happen, only the
   * tiredness does. Clamped to `travelled` so a remedy can never put the mark into the future,
   * which would read as negative fatigue and is the one way this could produce a number
   * `fatigueAt` does not expect.
   */
  private onEase = ({ by }: UiToGame['ease']): void => {
    this.restedAt = easedMark(this.travelled, this.restedAt, by);
    // Same reason as `onShelterBuilt`: the fatigue line is on screen and has just stopped being
    // true.
    this.arriveAt(this.at);
  };

  /**
   * Board the line and be carried to the far station.
   *
   * **The scene re-asks the rule rather than trusting the event.** React sends where it thinks the
   * ride ends, and this checks that against `rideFrom` from where the traveller actually is. An
   * event is a request; a stale panel or a key pressed mid-step must not teleport anybody.
   *
   * **The carriage is on the screen for the ride, and he is in it.** This was an instant jump, on
   * the reasoning that a ride is the part you skip. It still costs the day a quarter of the
   * walking; on the screen the car eases out of one station, runs the line and eases into the
   * other, with the camera on it -- `RIDE_TILE_MS` says how long that takes and why it is not the
   * clock's number. The Lodestone carriage exists for a player now rather than only in canon.
   *
   * He is hidden while aboard rather than drawn on the roof. The car is drawn end-on because the
   * line runs north to south (see `tools/draw-carriage.py`), so it is the same picture both ways.
   */
  private onRide = ({ to }: UiToGame['ride']): void => {
    if (this.somaVigilHour !== undefined) return;
    // Mid-step or already aboard: the rule below would be asked of a tile he is leaving.
    if (this.moving) return;
    const ride = rideFrom(this.world, this.at);
    if (!ride) return;
    if (this.world.twinRegion && this.momentNow().timeOfDay === 'night') return;
    if (ride.to.x !== to.x || ride.to.y !== to.y) return;

    // You saw the line go by. Revealing the route is what makes the ride feel like travel rather
    // than a jump, and it is also true: the fog is what has been looked at.
    for (const p of trackRoute(this.world)) this.revealAround(p);

    this.travelled += travelTimeMs(ride.tiles) * RIDE_SHARE;
    this.faceTowards(0, Math.sign(ride.to.y - ride.from.y));
    this.queuedPath = [];
    this.moving = true;
    this.riding = true;
    EventBus.emitEvent('ride-active', true);
    this.terminalTurn = null;
    this.at = ride.to;
    this.player.setVisible(false);
    this.carriage.setVisible(true).setPosition(this.player.x, this.player.y).setDepth(this.player.depth);
    if (this.world.twinRegion) {
      this.carriage.setTexture(TWIN_KEYS.tramWalk, 0);
      this.carriage.y = (ride.from.y + TWIN_TRAM_FOOT_Y) * TILE_SIZE;
    }
    // **Held on the car, not eased after it.** The walk's 9% a frame is a gentle trail at walking
    // pace; at four times that pace, on a slow frame rate, it fell so far behind that the carriage
    // ran the whole strait under the dock and was never seen. The car eases in and out of the
    // stations itself, so a locked camera still starts and stops softly.
    this.cameras.main.setLerp(1, 1);

    this.ride = {
      from: { x: this.player.x, y: this.player.y },
      to: { x: ride.to.x * TILE_SIZE + TILE_SIZE / 2, y: approachFoot(ride.to.y, TILE_SIZE, poiAt(this.built,ride.to)?.poi.id) },
      at: ride.to,
      start: this.game.loop.now,
      ms: RIDE_TILE_MS * ride.tiles,
      line: carriagePath(this.world, ride)
    };
    // Anybody walking the line steps off at the pier to let it by -- the owner's ruling. Placed now,
    // with the clock already charged, so they are off the rail before the car moves.
    this.travellers.closeLine(this.ride.line, phaseAt(this.time.now + this.travelled, this.startPhase));
  };

  /**
   * Carry the ride one frame further, and land it when its time is up.
   *
   * **On the loop's clock, not a tween's.** This was a tween, and a tween advances by Phaser's
   * *smoothed* delta, which credits a stalled frame with no more than the last sane one. A ride is
   * six seconds of tween, about 360 frames, so on a starved renderer it took as long as those frames
   * took: `e2e/riding.spec.ts` waited fifteen seconds for him to arrive, twice, on a CI runner, and he
   * had not. A player on a slow phone would have watched the same crawl for a minute.
   *
   * `game.loop.now` is the raw time the frame began, unclamped, so the car arrives after its six
   * seconds however few frames are drawn on the way -- a slow machine sees it jump further between
   * frames rather than take longer. A ride is presentation, not play: nothing about it depends on
   * the frames in between, which is why this is safe here and would not be for a step, whose walk
   * cycle and sorting are drawn across it. The ease is the tween's own, `Sine.easeInOut`.
   */
  private updateRide(): void {
    const ride = this.ride;
    if (!ride) return;
    const t = Math.min(1, (this.game.loop.now - ride.start) / ride.ms);
    const eased = Phaser.Math.Easing.Sine.InOut(t);
    let heading = 0;
    this.player.setPosition(
      ride.from.x + (ride.to.x - ride.from.x) * eased,
      ride.from.y + (ride.to.y - ride.from.y) * eased
    );
    if (this.world.twinRegion && ride.line.length>1) {
      const pose = tramOnRail(ride.line, eased);
      this.player.setPosition((pose.at.x + .5) * TILE_SIZE, (pose.at.y + TWIN_TRAM_FOOT_Y) * TILE_SIZE);
      heading = pose.heading;
      this.carriage.setFrame(heading*4+Math.floor((this.game.loop.now-ride.start)/140)%4);
    }
    this.sortPlayer(rowAtFoot(this.player.y));
    this.carriage.setPosition(this.player.x, this.player.y).setDepth(this.player.depth);
    if (t < 1) return;

    this.ride = null;
    this.carriage.setVisible(Boolean(this.world.twinRegion));
    if(this.world.twinRegion){
      this.carriage.setFrame(heading * 4);
      this.terminalTurn = { start: this.game.loop.now, heading };
    }
    this.cameras.main.setLerp(FOLLOW_LERP, FOLLOW_LERP);
    this.player.setVisible(true);
    this.riding = false;
    this.moveShadow();
    this.moving = false;
    // And back to the rail, wherever their own hours have them now.
    this.travellers.closeLine([], phaseAt(this.time.now + this.travelled, this.startPhase));
    this.updateAnimation();
    this.arriveAt(ride.at);
    EventBus.emitEvent('ride-active', false);
  }

  /** A short halt and two planted steps, using the accepted four-direction NES sheet.
   * No position/rotation tween: the carriage stays aligned with the platform. Raw loop time
   * lets a slow renderer skip poses and still finish on time. A new ride cancels the turn.
   */
  private updateTerminalTurn(): void {
    const turn = this.terminalTurn;
    if (!turn || this.riding) return;
    const elapsed = this.game.loop.now - turn.start;
    const quarter = [3, 2, 0, 1][turn.heading]!;
    const reverse = [1, 0, 3, 2][turn.heading]!;
    // Neutral arrival, one step into each heading, then a neutral departure-ready rest.
    const frame = elapsed < 200 ? turn.heading * 4
      : elapsed < 320 ? quarter * 4 + 1
      : elapsed < 440 ? quarter * 4
      : elapsed < 600 ? reverse * 4 + 1
      : reverse * 4;
    this.carriage.setFrame(frame);
    if (elapsed >= 600) this.terminalTurn = null;
  }

  /**
   * The best shelter where the traveller is standing.
   *
   * A roof beats a camp beats the bedroll, and the bedroll is always there — which is the whole
   * reason he carries one. A roofed place is one canon gave sub-locations to: the tower's stair
   * shaft, the gate court's threshold, the archive's stacks. That is not a new content type, it is
   * reading what "you can go inside this" already meant.
   */
  private shelterHere(): Shelter {
    const here = poiAt(this.built, this.at);
    if (this.fieldMapId === ASCENT_MAP) {
      return shelterAt({ underRoof: here?.poi.id === 'poi_meru_high_cave',
        atCamp: here?.poi.id === 'poi_meru_halt' || here?.poi.id === 'poi_meru_alpine' });
    }
    return shelterAt({
      // A settlement has people in it and one of them will share a roof. A travel node has a fire
      // ring and nobody, which is why `isCamp` is not enough on its own any more: it covers both
      // and they are now two different nights.
      inPalace: here !== null && isGrand(here.poi),
      inSettlement: here?.poi.kind === 'settlement' && here.poi.id !== MERU_BASE_CAMP,
      underRoof: (here?.poi.subLocations ?? []).length > 0,
      // Or beside a camp that is standing today: somebody else's fire, shared. Better than the
      // bedroll and below a roof -- the plan's Q11, and the camp rung `night.ts` already has.
      atCamp: (here !== null && isCamp(here.poi)) || this.besideCamp(),
      // In the dugout the hull is the bed, and no tent goes up on water.
      afloat: this.afloat,
      built: this.builtShelter
    });
  }

  /** Whether a camp stands within a tile of the traveller today. */
  private besideCamp(): boolean {
    if (!this.built) return false;
    const places = this.built.placed.map((p) => ({ poiId: p.poi.id, at: p.at }));
    const camp = encampmentOn(this.world, this.built.fieldMap.id, places, this.dayOfJourney());
    return camp !== null && campIsOpen(this.world, camp, this.dayOfJourney()) && atCamp(camp, this.at);
  }

  /**
   * What the traveller has pitched, from the last `shelter-built` React sent.
   *
   * Held rather than asked, because the satchel is React's and this is the wrong side of the
   * seam to reach across. Null until something is made, which is every journey's first night.
   */
  private builtShelter: 'tent' | null = null;

  /** Whether stopping for the night would do anything. Only after dark; before it, keep walking. */
  private canStopHere(): boolean {
    if (meruField(this.fieldMapId) && !overnightAllowed(this.fieldMapId, poiAt(this.built, this.at)?.poi.id)) return false;
    if (this.somaVigilHour !== undefined) return false;
    return isDark(this.travelled, this.startPhase, this.time.now);
  }

  /** How tired the traveller is, or 0 when the flag is off. */
  /**
   * Which day of the journey this is, counting from nought.
   *
   * Whole days only: a node regrows on the day boundary, not by fractions of one, and rounding
   * here keeps every caller from having to agree about that separately. `travelled` is the only
   * clock -- the scene spends it when the traveller walks -- so this is derived rather than kept.
   */
  private dayOfJourney(): number {
    return Math.floor(this.travelled / DAY_MS);
  }

  private fatigue(): number {
    return this.fatigueOn ? fatigueAt(this.travelled, this.restedAt) : 0;
  }

  /**
   * Stop for the night, wherever that is.
   *
   * Advances the clock to first light and, under a roof or at a camp, clears the tiredness. On the
   * bedroll it does not: an open-ground night counts as a night and no more, which is what keeps
   * shelter worth walking to.
   *
   * **He wakes where he stopped.** `this.at` is not touched here and `spendNight` returns no
   * position, so there is nowhere for a new location to come from. An earlier design had him
   * waking somewhere he had not walked to, which is the game moving the player's character while
   * they were not looking.
   */
  private tryStop(hospitality?: string): boolean {
    if (!this.canStopHere()) return false;

    // Beside one of the camps that come and go, the night is told as theirs.
    const shelter = this.shelterHere();
    const candidate = shelter === 'camp' ? this.campView.current?.camp : undefined;
    const camp = candidate && atCamp(candidate, this.at) && campIsOpen(this.world, candidate, this.dayOfJourney())
      ? candidate : undefined;
    if (hospitality && (!camp || camp.id !== hospitality || !campCanHost(this.world, camp, this.dayOfJourney()))) return false;
    const outcome = spendNight(shelter, camp ? effectiveCampKind(camp) : null);
    const startDay = this.dayOfJourney();
    const campResidents = camp ? campPeople(camp, this.built.fieldMap.id, this.world.seed)
      .map(({ id }) => `${this.built.fieldMap.id}:${id}`) : undefined;
    const morning = restUntilMorning(this.travelled, this.startPhase, this.time.now);
    this.travelled = morning.travelledMs;
    // Only a real night's sleep resets the tiredness. The bedroll buys the hours, not the rest.
    // **A fraction now, not a switch.** Five rungs of shelter cannot be said with `rested: true`,
    // so the night eases tiredness the same way a physic does -- one mechanism, not two. A `hall`
    // restores the lot and lands exactly where the old boolean did; a bedroll clears a third,
    // where it used to clear nothing.
    // How much of the night the shelter was worth. `easedMark` owns the direction, out in
    // `fatigue.ts` where a test can reach it -- see its note for what happened when this
    // arithmetic lived here.
    this.restedAt = easedMark(morning.travelledMs, this.restedAt, outcome.restores);

    this.updateSky();
    EventBus.emitEvent('night-passed', {
      world: this.world,
      at: this.at,
      shelter: outcome.shelter,
      hostedBy: camp,
      campResidents,
      startDay,
      hospitality,
      rested: outcome.rested,
      entry: outcome.entry
    });
    this.arriveAt(this.at);
    return true;
  }

  private momentNow() {
    return momentAt(
      this.world.seed,
      this.time.now + this.travelled,
      this.startPhase,
      this.built.fieldMap.climate
    );
  }

  /** Repaint the wash for the current hour. Cheap enough to run every frame. */
  private updateSky(): void {
    // Time passes while you stand still, and walking spends it faster. Sitting on a riverbank for
    // ten real minutes is four hours of the day; so is walking twenty tiles of open grassland.
    const phase = phaseAt(this.time.now + this.travelled, this.startPhase);
    const sky = skyAt(this.somaVigilHour === undefined ? phase : hoursToPhase(this.somaVigilHour));
    this.sky.setFillStyle(sky.colour, sky.alpha);
    // The lamps come on with the dark: see `glowStrength`.
    const glow = Math.round(glowStrength(sky.alpha) * 100) / 100;
    if (glow !== this.glowAt) {
      this.glowAt = glow;
      for (const g of this.glows) g.sprite.setAlpha(this.fieldMapId === MERU_MAP ? glow * .54 : glow);
      if (this.fieldMapId === MERU_MAP) {
        for (const { sprite } of this.tileOwned) {
          if (sprite.name === 'terrain-shadow' && sprite instanceof Phaser.GameObjects.Image) sprite.setAlpha(.34 - glow * .13);
        }
      }
    }

    // Announce the moment only when it actually turns, and only bother asking twice a second.
    // A weather spell is three in-game hours; checking every frame is work for nothing and
    // showed up as slower frames under load rather than as anything visible.
    if (this.time.now - this.momentCheckedAt >= 500) {
      this.momentCheckedAt = this.time.now;
      if(this.world.twinRegion&&this.residentDay!==this.dayOfJourney())this.refreshResidents(this.dayOfJourney());
      const moment = this.momentNow();
      const key = `${moment.timeOfDay}/${moment.weather}`;
      if (key !== this.lastMoment) {
        this.lastMoment = key;
        EventBus.emitEvent('moment-changed', moment);
      }

      // The other people on the road, on the same half-second gate and for the same reason. A
      // traveller crosses a tile every few in-game minutes, so asking twice a second is already far
      // more often than the answer changes -- and `whereabouts` walks a cached path, so the cost is
      // an array index rather than a search.
      this.travellers.updateWaiting();
      this.travellers.update(phase);
      // The camp's shelter, smoke and firelight follow its day, on the same gate.
      this.campView.stage(phase, this.dayOfJourney());
      const visit = this.campView.current?.camp;
      if (visit?.caravan) {
        const pose = caravanStageAt(this.world, visit, this.dayOfJourney(), phase);
        const moment = pose?.stage === 'arrival' || pose?.stage === 'travelling' ? 'arrival'
          : pose?.stage === 'packing' || pose?.stage === 'departure' ? 'departure' : null;
        const route = visit.caravan.route;
        const wagon = pose ? route[Math.round(pose.routeProgress * (route.length - 1))] : null;
        if (moment && wagon && Math.max(Math.abs(wagon.x - this.at.x), Math.abs(wagon.y - this.at.y)) <= 2) {
          EventBus.emitEvent('caravan-witnessed', { world: this.world, id: visit.id, moment });
        }
      }
      // The animals that are somewhere rather than everywhere, on the same gate and for the same
      // reason -- a wanderer moves no faster than a drover does.
      this.wanderers.update(phase, this.dayOfJourney());

      // The sky's own announcement, in steps rather than continuously -- see `sky-changed`. It
      // shares the half-second check because it is the same question asked of the same clock, and
      // it is sent from the phase already computed above rather than recomputed.
      const step = Math.floor(phase * SKY_STEPS);
      if (step !== this.lastSkyStep) {
        this.lastSkyStep = step;
        EventBus.emitEvent('sky-changed', { phase: step / SKY_STEPS, label: sky.label });
      }
    }
  }

  /**
   * What the browser suite reads off the scene: the walker, the visitors, today's camp, the ground,
   * the homestead and the pips. Each says which spec it serves. The road's own hook is
   * `TravellerView`'s, the animals' is `WandererView`'s.
   */
  private exposeForTests(): void {
    // **Exposed for the browser suite for the same reason `__travellers` is**: a Node test cannot
    // see a Phaser sprite, and the things that go wrong with the walker are all on this side of the
    // line -- which row he is sorted into, whether a step is still in flight, what ground he is
    // standing on. A freeze reported from play as "the whole game is stuck when I move to a
    // different tile" could not be reproduced at all until a spec could ask where he actually was.
    // What the strait has on the map, for `e2e/strait.spec.ts`.
    (window as unknown as { __strait?: () => unknown }).__strait = () => this.strait.report();
    (window as unknown as { __walker?: () => unknown }).__walker = () => ({
      x: this.at.x,
      y: this.at.y,
      biome: this.world.tiles[this.at.y]?.[this.at.x]?.biome ?? null,
      enkidu: this.enkidu?.report() ?? null,
      // How he is drawn in water, so a spec can hold the wading table to the screen.
      wade: this.wade,
      // Whether he is in the dugout, for `e2e/dugout.spec.ts`.
      afloat: this.afloat,
      // Whether he has one at all -- on Lothal, only once Thrali lends it (`e2e/firsts.spec.ts`).
      boat: this.boat,
      // Whether the carriage is carrying him, and whether it is on the screen while it does --
      // for `e2e/riding.spec.ts`, which is the only thing that can tell the two apart.
      riding: this.riding,
      carriage: this.carriage.visible,
      carriageTexture: this.carriage.texture.key,
      carriageFrame: this.carriage.frame.name,
      twinAmbience: this.twinAmbience?.report()??null,
      // Source surfaces only. GPU copies and driver memory are not observable here.
      rimReady: coastReview && !this.cameras.main.fadeEffect.isRunning,
      rimEntry: coastReview ? Math.round(this.reviewEntryMs) : undefined,
      rims: coastReview ? this.children.list.filter(s=>'texture' in s &&
        [RIM_KEY,CLIFF_SHEET].includes((s as Phaser.GameObjects.Image).texture.key)).length : undefined,
      coastMetrics: this.coast ? {
        districts: this.children.list.filter(s => (s as Phaser.GameObjects.Image).texture?.key === COAST_ATLAS).length,
        sites: this.precinct?.replaced.size,
        sluice: (this.children.getByName('poi:poi_eastern_field') as Phaser.GameObjects.Image | null)?.frame.name,
        seed: this.world.seed, entryMs: Math.round(this.reviewEntryMs), discovered: this.discovered.size,
        textures: [this.coast.key, FIELD_FOG_TEXTURE, COAST_ATLAS].map(key => {
          const { width, height } = this.textures.get(key).source[0]!;
          return { key, width, height, bytes: width * height * 4 };
        })
      } : null,
      coast: this.coast ? {
        fog: this.children.list.filter(s => (s as Phaser.GameObjects.Image).texture?.key === FIELD_FOG_TEXTURE).length,
        atlas: this.children.list.some(s => s.name.startsWith('coast:') &&
          (s as Phaser.GameObjects.Image).texture?.key === COAST_ATLAS),
        sown: this.coast.sown, key: this.tileSprites[this.at.y]?.[this.at.x]?.texture.key,
        settled: !this.cameras.main.fadeEffect.isRunning, width: this.world.width, height: this.world.height } : null,
      twinGeneration: this.world.twinRegion?.generation ?? null,
      twinRailDetails: this.children.list.filter(sprite => (sprite as Phaser.GameObjects.Image).texture?.key === TWIN_RAIL_DETAILS).length,
      twinScenery: this.world.twinRegion ? {
        preview:this.twinScenery,
        relief:this.children.list.filter(sprite => (sprite as Phaser.GameObjects.Image).texture?.key===TWIN_RELIEF_TEXTURE).length,
        sites:this.children.list.filter(sprite => (sprite as Phaser.GameObjects.Image).texture?.key===TWIN_SITE_TEXTURE)
          .map(sprite=>sprite.name),
        landmarks:this.children.list.filter(sprite=>(sprite as Phaser.GameObjects.Image).texture?.key===TWIN_LANDMARK_TEXTURE)
          .map(sprite=>sprite.name),
        shadows:this.children.list.filter(sprite=>sprite.name==='twin-static-shadow').length,
        visible:this.tileOwned.filter(item=>item.sprite.visible).length
      } : null,
      twinTerrain:this.twinTerrainInfo?{...this.twinTerrainInfo,
        texture:this.tileSprites[this.at.y]?.[this.at.x]?.texture.key,
        width:this.tileSprites[this.at.y]?.[this.at.x]?.displayWidth,
        terrainRounding:this.tileSprites[this.at.y]?.[this.at.x]?.vertexRoundMode,
        fogRounding:this.softFog?.sprite.vertexRoundMode,
        filter:this.tileSprites[this.at.y]?.[this.at.x]?.texture.source[0]?.scaleMode}:null,
      meruFrames: meruField(this.fieldMapId) ? [...new Set(this.children.list.flatMap(child => {
        const image = child as Phaser.GameObjects.Image;
        return image.texture?.key === MERU_ATLAS ? [image.frame.name] : [];
      }))] : undefined,
      gandharvas: this.valley?.people.map(({ sprite }) => ({
        key: sprite.texture.key, height: sprite.displayHeight, frame: Number(sprite.frame.name)
      })),
      meru: this.fieldMapId === MERU_MAP && this.softFog ? {
        terrain: this.tileSprites[this.at.y]?.[this.at.x]?.texture.key,
        cameraSettled: !this.cameras.main.fadeEffect.isRunning,
        fogImages: this.children.list.filter(sprite => (sprite as Phaser.GameObjects.Image).texture?.key === FIELD_FOG_TEXTURE).length,
        headquarters: this.children.list.find(sprite => sprite.name === 'meru:headquarters')?.name ?? null,
        art: this.children.list.some(sprite => sprite.name === 'meru:headquarters' &&
          (sprite as Phaser.GameObjects.Image).texture?.key === MERU_ATLAS) ? MERU_ATLAS : null,
        somaPlants: this.somaPlants.filter(({ sprite }) => sprite.visible && sprite.texture.key === MERU_SOMA_PLANT)
          .map(({ sprite }) => sprite.name)
      } : null,
      twinShrubs: {count:this.twinShrubs.length,scales:[...new Set(this.twinShrubs.map(s=>s.scaleX))],widths:[...new Set(this.twinShrubs.map(s=>s.displayWidth))],textures:[...new Set(this.twinShrubs.map(s=>s.texture.key))]},
      roadLights:{posts:this.tileOwned.filter(p=>(p.sprite as Phaser.GameObjects.Image).texture?.key==='twins-covered-lamp').length,
        visiblePosts:this.tileOwned.filter(p=>(p.sprite as Phaser.GameObjects.Image).texture?.key==='twins-covered-lamp'&&p.sprite.visible).length,
        lit:this.glows.filter(g=>g.sprite.visible&&g.sprite.alpha>.05).length},
      railBridge:this.children.list.filter(p=>p.name==='rail:jrpg-span').map(p=>({width:(p as Phaser.GameObjects.Image).displayWidth,height:(p as Phaser.GameObjects.Image).displayHeight})),
      courtyardShadows: this.children.list.filter(sprite => sprite.name === COURTYARD_SHADOW)
        .map(sprite => {
          const shadow = sprite as Phaser.GameObjects.Image;
          return { texture: shadow.texture.key, visible: shadow.visible };
        }),
      caveScenery:this.children.list.filter(sprite=>sprite.name.startsWith('cave:')||sprite.name==='poi:poi_northwest_cave_camp')
        .map(sprite=>({name:sprite.name,width:(sprite as Phaser.GameObjects.Image).displayWidth,height:(sprite as Phaser.GameObjects.Image).displayHeight})),
      playerHeight: this.player.displayHeight,
      residents: this.residentSprites.map(({npcId,sprite}) => ({npcId,sheet:sprite.texture.key,x:sprite.x,y:sprite.y,
        width:sprite.displayWidth,height:sprite.displayHeight,frame:Number(sprite.frame.name),
        foot:sprite.originY,nearest:sprite.texture.source[0]?.scaleMode===Phaser.Textures.FilterMode.NEAREST})),
      // The rail the carriage is crossing on this ride, for the spec that nobody is drawn on it.
      rideLine: this.ride?.line ?? [],
      rideDurationMs: this.ride?.ms ?? null,
      // The diamond on the nearest seen source of what the pin wants, for \`e2e/finding.spec.ts\`.
      sourceMark: this.sourceMark?.visible ? this.sourceAt : null,
      guidanceId: this.sourceId,
      discovered: this.discovered.size,
      guidanceEdge: this.guidanceEdge?.visible ?? false,
      somaCampEquipment: this.children.list.filter(sprite => sprite.name.startsWith('soma-camp:') &&
        (sprite as Phaser.GameObjects.Image).visible).map(sprite => sprite.name.slice('soma-camp:'.length)),
      somaMembers: this.children.list.filter(sprite => sprite.name.startsWith('soma-member:') && (sprite as Phaser.GameObjects.Image).visible)
        .map(sprite => sprite.name.slice('soma-member:'.length)),
      moving: this.moving,
      depth: this.player.depth,
      sortedRow: this.sortedRow,
      queued: this.queuedPath.length,
      pending: this.pendingStep !== null,
      // The journey's clock, for `e2e/fielddiary.spec.ts`: a crossing once set it back to nought.
      travelled: this.travelled,
      // Where he is on the canvas, and how big a tile is there, so a spec can click a *particular*
      // tile rather than a guessed pixel. A guess is a searched seed by another name: the first
      // version of `e2e/release-off-map.spec.ts` clicked "far left", landed on walkable ground,
      // and passed with the behaviour it was testing removed.
      screen: {
        x: (this.player.x - this.cameras.main.worldView.x) * this.cameras.main.zoom,
        y: (this.player.y - this.cameras.main.worldView.y) * this.cameras.main.zoom
      },
      cell: TILE_SIZE * this.cameras.main.zoom
    });

    // Who has walked up, and where they stopped, for `e2e/happenings.spec.ts`.
    (window as unknown as { __visitors?: () => unknown[] }).__visitors = () =>
      this.visitors.list.map(({ npcId, sheet, sprite }) => ({
        npcId,
        sheet,
        visible: sprite.visible,
        x: Math.floor(sprite.x / TILE_SIZE),
        y: Math.floor((sprite.y - 1) / TILE_SIZE),
        player: { x: this.at.x, y: this.at.y },
        h: Math.round(sprite.displayHeight)
      }));

    // Today's camp, for `e2e/camps.spec.ts`: its kind and tile, whether it shows, and -- for a spec
    // that has to find a day with one -- the camp any day would have.
    (window as unknown as { __camp?: (day?: number) => unknown }).__camp = (day?: number) => {
      const places = this.built.placed.map((p) => ({ poiId: p.poi.id, at: p.at }));
      const c = encampmentOn(this.world, this.built.fieldMap.id, places, day ?? this.dayOfJourney());
      if (!c) return null;
      // The way in, and that day's runner and visitor, worked out the way the scene does -- so
      // `e2e/camp-life.spec.ts` can find a day with each and set the clock to it.
      const d = day ?? this.dayOfJourney();
      const way = wayIn(this.world, c, walkedRoad(this.world, this.built.fieldMap.id, places), places.map((p) => p.at));
      const roster = this.travellers.roadRoster();
      const errand = runnerErrand(this.world, c, way, roster, d);
      const visits = campVisitors(this.world, c, way, roster, d, errand);
      const now = day === undefined ? this.campView.current : null;
      return {
        ...c,
        caravanStage: c.caravan ? caravanStageAt(this.world, c, d)?.stage : null,
        enkiduGuest: c.caravan ? caravanCarriesEnkidu(this.world.seed, c.caravan.id) : false,
        wagon: day === undefined && c.caravan ? {
          count: this.children.list.filter((piece) => piece.name === 'caravan-wagon').length,
          x: (this.children.getByName('caravan-wagon') as Phaser.GameObjects.Image | null)?.x
        } : null,
        visible: day === undefined ? (now?.sprites[0]?.visible ?? false) : null,
        // What it is drawn from, and whether its smoke is rising: `e2e/camps.spec.ts`.
        pieces: now?.sprites.map((s) => s.texture.key) ?? [],
        smoke: now?.smoke?.getAliveParticleCount() ?? 0,
        way: way ? { turnOff: way.turnOff, tiles: way.tiles.length, path: way.tiles } : null,
        errand: errand
          ? { travellerId: errand.travellerId, turnOff: errand.turnOff, beside: errand.way[errand.way.length - 1], arrive: errand.arrive, part: errand.part }
          : null,
        visits: visits.map((v) => ({ travellerId: v.travellerId, arrive: v.arrive, leave: v.leave })),
        // What is drawn of it now: the shelter, the trodden way, the turn-off marker, the firelight.
        shelterUp: now ? now.shelter.some((s) => s.visible) : null,
        trodden: now ? now.trodden.filter((t) => t.sprite.name === 'camp-trodden').length : 0,
        troddenShown: now ? now.trodden.filter((t) => t.sprite.visible).length : 0,
        turnOffMarker: now ? now.trodden.some((t) => t.sprite.name === 'camp-turnoff') : false
      };
    };

    // The ground under a tile, for `e2e/camp-life.spec.ts`: whether somebody standing there is in water.
    (window as unknown as { __tile?: (x: number, y: number) => string | null }).__tile = (x: number, y: number) =>
      this.world.tiles[y]?.[x]?.biome ?? null;

    // What the homestead is drawing, for `e2e/homestead.spec.ts`: the sprites by name.
    (window as unknown as { __homestead?: () => string[] }).__homestead = () =>
      this.homestead.sprites.map((s) => s.name);

    // The pips at each place's door, for `e2e/who-is-here.spec.ts`: which places, how many people,
    // and whether they are showing. Read off the scene because only the scene draws them.
    (window as unknown as { __pips?: () => unknown[] }).__pips = () =>
      this.pips.map(({ poiId, count, g }) => ({ poiId, count, visible: g.visible }));
  }

  /**
   * Somebody near was called to: stop them where they are drawn and walk the player up beside them.
   *
   * **The walk is the tap-to-walk path, stopped one short**, so it goes round water and along the
   * road exactly as a tap would. Already beside them, there is no walk; React opens the conversation
   * off `travellers-nearby` the same way in both cases. Out of sight, it is ignored -- React only
   * sends people the scene reported as near, but a step can land between the two.
   */
  private onHail = ({ travellerId }: UiToGame['hail']): void => {
    const guest = travellerId === ENKIDU_ID ? this.enkidu?.waitForPlayer() : null;
    const called = guest ? { at: guest, steps: Math.max(Math.abs(guest.x - this.at.x), Math.abs(guest.y - this.at.y)) }
      : this.travellers.hail(travellerId);
    if (!called || called.steps <= 1) return;
    const { at } = called;
    const { tiles, width, height } = this.world;
    const walked = findPath(tiles, width, height, this.at, at, this.passable, this.routePrice, this.walkEdge);
    // `findPath` ends on the goal; stop beside it rather than on them. No path at all -- they are
    // across water -- walks as near as the ground allows, as a tap would.
    if (walked.length > 0) this.queuedPath = walked.slice(0, -1);
    else {
      const near = nearestReachable(tiles, width, height, this.at, at, this.passable, this.walkEdge);
      if (near) this.queuedPath = findPath(tiles, width, height, this.at, near, this.passable, this.routePrice, this.walkEdge);
    }
  };

  private onTalkTarget = ({ travellerId }: UiToGame['talk-target']): void => {
    this.travellers.setTalkTarget(travellerId);
  };

  /**
   * Mark where the nearest of what the pin wants lies: a small turmeric diamond, the talk marker's
   * colours, set into the tile rather than floating above it, so it reads as a place on the ground.
   */
  private onSourceMark = ({ at, id, label }: UiToGame['source-mark']): void => {
    if (at && !this.discovered.has(`${at.x},${at.y}`)) at = null;
    this.sourceAt = at;
    this.sourceLabel = label ?? '';
    this.sourceId = id ?? '';
    if (!at) {
      this.sourceMark?.setVisible(false);
      this.guidanceEdge?.setVisible(false);
      return;
    }
    if (!this.sourceMark) {
      const r = Math.max(5, Math.round(TILE_SIZE * 0.14));
      const g = this.add.graphics();
      // A diamond is two triangles, ring first and the turmeric inside it.
      const diamond = (size: number) => {
        g.fillTriangle(-size, 0, size, 0, 0, -size);
        g.fillTriangle(-size, 0, size, 0, 0, size);
      };
      g.fillStyle(PIP_RING, 1);
      diamond(r + 2);
      g.fillStyle(PIP_NEWS, 1);
      diamond(r);
      g.setName('source-mark');
      this.sourceMark = g;
    }
    this.sourceMark
      .setVisible(true)
      .setPosition(at.x * TILE_SIZE + TILE_SIZE / 2, at.y * TILE_SIZE + TILE_SIZE / 2)
      .setDepth(depthFor(at.y, ROW_SLOT.canopy + 1));
  };

  /** Keep the optional destination visible inside the map area without moving the camera. */
  private updateGuidanceEdge(): void {
    if (!this.sourceAt || !this.sourceMark?.visible) {
      this.guidanceEdge?.setVisible(false);
      return;
    }
    const camera = this.cameras.main;
    const view = camera.worldView;
    const x = (this.sourceMark.x - view.x) * camera.zoom;
    const y = (this.sourceMark.y - view.y) * camera.zoom;
    const left = 20, top = 110;
    const right = Math.max(left, camera.width - this.insets.right - 20);
    const bottom = Math.max(top, camera.height - this.insets.bottom - 20);
    const off = x < left || x > right || y < top || y > bottom;
    if (!off) { this.guidanceEdge?.setVisible(false); return; }
    if (!this.guidanceEdge) this.guidanceEdge = this.add.text(0, 0, '◆', {
      fontSize: '20px', color: '#ffd166', stroke: '#352b20', strokeThickness: 3
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10000).setName('guidance-edge');
    // Screen-space offsets converted to this camera's zoom; never pan or reveal fog.
    const dx = x - (left + right) / 2, dy = y - (top + bottom) / 2;
    const arrow = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→' : '←') : (dy > 0 ? '↓' : '↑');
    this.guidanceEdge.setText(arrow).setScale(1 / camera.zoom)
      .setPosition((Math.max(left, Math.min(right, x)) - camera.width / 2) / camera.zoom + camera.width / 2,
        (Math.max(top, Math.min(bottom, y)) - camera.height / 2) / camera.zoom + camera.height / 2)
      .setVisible(true);
    this.guidanceEdge.setData('label', this.sourceLabel);
  }

  /**
   * Two fingers moving apart or together change the zoom a step at a time.
   *
   * Stepped rather than continuous, and the reference distance resets after every step, so a long
   * slow pinch keeps zooming instead of stopping once it has spent its threshold.
   */
  private updatePinch(): void {
    const [first, second] = [this.input.pointer1, this.input.pointer2];
    if (!first.isDown || !second.isDown) {
      this.pinchFrom = 0;
      return;
    }

    const spread = Phaser.Math.Distance.Between(first.x, first.y, second.x, second.y);
    if (this.pinchFrom === 0) {
      this.pinchFrom = spread;
      return;
    }

    const change = spread - this.pinchFrom;
    if (Math.abs(change) < PINCH_THRESHOLD) return;
    this.onZoom({ step: change > 0 ? 1 : -1 });
    this.pinchFrom = spread;
  }

  /**
   * Hide everything the camera cannot see.
   *
   * Run from `update`, but the sweep itself only happens when the window of visible tiles actually
   * changes -- which is once a step, not once a frame. Comparing four integers is what keeps this
   * from costing more than it saves.
   *
   * A generous margin: the camera pans smoothly between tiles and a tile revealed a frame late
   * would pop at the edge of the screen. Two tiles is more than a step can uncover.
   */
  private cullToCamera(): void {
    const view = this.cameras.main.worldView;
    if (view.width === 0) return;
    const margin = 2;
    const x0 = Math.floor(view.x / TILE_SIZE) - margin;
    const y0 = Math.floor(view.y / TILE_SIZE) - margin;
    const x1 = Math.ceil(view.right / TILE_SIZE) + margin;
    const y1 = Math.ceil(view.bottom / TILE_SIZE) + margin;

    const last = this.culled;
    if (last && last.x0 === x0 && last.y0 === y0 && last.x1 === x1 && last.y1 === y1) return;
    this.culled = { x0, y0, x1, y1 };

    for (const owned of this.tileOwned) {
      owned.sprite.visible =
        owned.x >= x0 && owned.x <= x1 && owned.y >= y0 && owned.y <= y1 &&
        this.discovered.has(`${owned.x},${owned.y}`);
    }
  }

  update(): void {
    this.cullToCamera();
    this.moveShadow();
    if (this.foreground.length) {
      const walkers = this.somaGathering?.visibleWalkers() ?? [];
      if (this.player.visible) walkers.push(this.player);
      revealForeground(this.foreground, walkers);
    }
    if(this.challenge){if(!this.moving)this.updateAnimation();return;}
    // Before the movement guard: the light keeps changing while the player stands still, and it
    // keeps changing mid-step too.
    this.valley?.update(this.game.loop.delta);
    this.updateSky();
    if (this.world.twinRegion) this.campView.animateCaravan(this.dayOfJourney());
    this.updatePinch();
    this.updateGuidanceEdge();
    this.updateSway();
    this.updateRide();
    this.updateTerminalTurn();
    this.beedu?.update(this.time.now);
    this.updateCaveResidents();
    if (this.enkidu) {
      const camp = this.campView.current?.camp;
      const guest = !this.enkiduJoined && camp ? caravanEnkiduPosition(this.world, camp, this.dayOfJourney()) : null;
      this.enkidu.update(this.at, this.discovered, this.enkiduFollows, !this.riding && !this.afloat,
        this.player.anims.currentAnim?.key.includes('-sit-') ?? false, this.enkiduJoined, guest);
    }
    this.twinAmbience?.update(this.time.now);
    this.visitors.update();
    // A painted walk steps every frame; where the wanderers are is still the half-second gate's.
    this.wanderers.animate(this.time.now);
    this.travellers.placeTargetMark();
    // Every frame, not on the half-second gate: a boat that moved twice a second would be seen to
    // jump. The timetable reads the journey's clock in days, the swell and the wind the loop's own.
    this.strait.update(this.time.now);

    if (this.moving) return;

    // A key still held moves continuously; a key already released is honoured once, from the press
    // the listener caught. Held wins, so holding a direction does not queue up a backlog of steps.
    // A held key must be ignored while typing too, or holding "a" to repeat a letter walks west
    // for as long as the key is down. Checked separately from the listener above because the two
    // paths are independent: one catches a tap too short for a frame, the other a key still held.
    if (keyboardOwnedByUi()) {
      // Settle first. Focusing the album's search field mid-step would otherwise leave the walk
      // cycle running: the step completes, `moving` goes false, and this guard returns before
      // anything decides what the traveller should be doing instead -- so he jogs on the spot for
      // as long as the player is typing.
      this.updateAnimation();
      return;
    }

    const held =
      (this.fieldKeys.held(this.cursors.up) || this.fieldKeys.held(this.wasd.up) ? [0, -1] : null) ??
      (this.fieldKeys.held(this.cursors.down) || this.fieldKeys.held(this.wasd.down) ? [0, 1] : null) ??
      (this.fieldKeys.held(this.cursors.left) || this.fieldKeys.held(this.wasd.left) ? [-1, 0] : null) ??
      (this.fieldKeys.held(this.cursors.right) || this.fieldKeys.held(this.wasd.right) ? [1, 0] : null);
    const delta = held ?? this.pendingStep;
    this.pendingStep = null;

    if (delta) {
      // Walking on purpose cancels a tap-walk, so the player is never fighting their own path.
      this.queuedPath = [];
      this.step({ x: this.at.x + delta[0]!, y: this.at.y + delta[1]! });
      return;
    }

    const next = this.queuedPath.shift();
    if (next) {
      this.step(next);
      return;
    }

    // Nothing held and nothing queued: the walk is actually over, so let it settle. This is the
    // only point in the loop that knows that -- a step finishing does not mean walking has
    // stopped, it means one tile has been crossed.
    this.updateAnimation();
  }

  private step(target: Point): void {
    if (this.somaVigilHour !== undefined) return;
    const { width, height } = this.world;
    if (target.x < 0 || target.y < 0 || target.x >= width || target.y >= height) return;
    const tile = this.world.tiles[target.y]![target.x]!;
    if (!this.passable(tile) || this.somaGathering?.blocks(target) ||
        this.walkEdge && !this.walkEdge(this.world.tiles[this.at.y]![this.at.x]!, tile)) return;

    this.faceTowards(target.x - this.at.x, target.y - this.at.y);
    const departure = this.world.tiles[this.at.y]![this.at.x]!;
    if (!this.afloat && !this.riding && !departure.bridge) this.leaveTrace(departure.biome);

    // Wetland and hills take longer to cross than open plains. `travelCost` sat unread in
    // data/biomes.json until now; this is the friction the design asks for — slower, never unsafe.
    //
    // `stepCost` rather than `travelCost(...) ?? 1`, because that fallback was never "a missing
    // number, call it easy": it fires only where a walker is standing on the crossing over open
    // water or open air, and that is the slowest going on the map rather than the fastest.
    //
    // `stepCostOn` rather than `stepCost`, because a worn road is quicker than the ground it runs
    // over -- `ROAD_STEP` says why it is flat.
    //
    // And in the dugout the water is the quick going: `afloatAfter` decides whether this step is
    // paddled, which is also the moment he climbs in or steps ashore.
    this.afloat = afloatAfter(this.afloat, tile, this.boat, this.shallows.has(tile));
    const cost = this.afloat ? PADDLE_STEP : stepCostOn(tile);
    // The same cost buys the step twice: how long the tween takes on the screen, and how much of
    // the day the walking spends. The second is what keeps the sun honest.
    this.travelled += travelTimeMs(cost);
    // Tiredness slows the walk and nothing else. It never blocks a step, never makes ground
    // unwalkable and never reaches `canAdvance` -- see the invariants at the top of fatigue.ts.
    const pace = this.fatigueOn ? paceFor(this.fatigue()) : 1;
    const duration = STEP_MS * cost * pace;
    this.moving = true;
    this.at = target;
    // One stride per tile, however long this tile takes to cross.
    this.walkScale = walkTimeScale(duration);
    this.updateAnimation();

    this.tweens.add({
      targets: this.player,
      x: target.x * TILE_SIZE + TILE_SIZE / 2,
      y: approachFoot(target.y, TILE_SIZE, poiAt(this.built,target)?.poi.id),
      duration,
      ease: 'Sine.easeInOut',
      // **Sorted by where his feet are, every frame, rather than by which tile he is headed for.**
      // This was `onStart: () => this.sortPlayer(target.y)`, on the reasoning that he should go
      // behind the grass of the tile he is entering from the moment he begins to enter it. That is
      // half a row early, and half a row is exactly the slack `walker` has -- so stepping north off
      // a road tile sorted him to 195 while the road he was still standing on sat at 200, and the
      // road drew over him for the whole step. Reported from play, and it was every northward step
      // on every road on every map.
      //
      // `rowAtFoot` has no such argument to get wrong: he is in the row his feet are in. It also
      // serves the original intent better -- he passes behind the new row's grass when he reaches
      // it rather than when he sets off. `sortPlayer` early-outs on an unchanged row, so this costs
      // one display-list sort per step and not one per frame.
      onUpdate: () => this.sortPlayer(rowAtFoot(this.player.y)),
      onComplete: () => {
        this.moving = false;
        this.arriveAt(target, true);
        // **Deliberately does not touch the animation.** Dropping to idle here is what made the
        // walk stutter: the next step is decided a frame later in `update`, so a held direction
        // went walk, idle, walk, idle -- and because the key changed each time, every tile
        // restarted the cycle from its first frame. A 425ms step against a 571ms cycle meant the
        // last frames were never drawn at all. `update` settles to idle when there is genuinely
        // nothing left to do, which is the only place that can tell the difference.
      }
    });
  }

  /**
   * The mark a step leaves behind: prints on sand, a splash on water.
   *
   * Left on the tile being *departed* rather than the one being entered, so the trail reads as
   * where the traveller has been rather than where he is standing.
   *
   * Sorted into the `underfoot` slot of the row it is left on, like moss and lily pads: a print is
   * the ground, not something on it. It was a fixed depth of 1 until now, which put every print
   * *below the terrain* of any row past the first -- a whole feature drawing under the map,
   * invisible except on the top row.
   *
   * It fades and destroys itself. Keeping a handle on every mark a long walk leaves would be a
   * slow leak of sprites nothing ever reads again.
   */
  private leaveTrace(biome: Tile['biome']): void {
    const frame = traceFrameFor(biome);
    if (frame === null) return;
    const contact = traceContact(biome, this.facing);
    const mark = this.add
      .image(this.player.x, this.player.y, OVERDRAW_SHEET, frame)
      .setOrigin(contact.x, contact.y).setAngle(contact.angle)
      .setDepth(depthFor(rowAtFoot(this.player.y), ROW_SLOT.underfoot))
      .setAlpha(0.7);
    this.tweens.add({
      targets: mark,
      alpha: 0,
      duration: TRACE_FADE_MS,
      ease: 'Quad.easeIn',
      onComplete: () => mark.destroy()
    });
  }

  /** A lamp's light, over the night's tint, shown once its tile has been found. */
  private addGlow(x: number, y: number, px: number, py: number): void {
    const key = `${x},${y}`;
    const sprite = this.add
      .image(px, py, lampGlowKey(this))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH_SKY + 1)
      .setAlpha(Math.max(0, this.glowAt))
      .setVisible(this.discovered.has(key));
    this.glows.push({ key, sprite });
  }

  private revealAround(at: Point): void {
    const sight = trailView.sight;
    const nowVisible = new Set<string>();
    revealGround(this.world, at, sight, (x, y, visible) => {
      if (this.fieldMapId === ASCENT_MAP && y < this.limits.north) return;
      const key = `${x},${y}`;
      this.discovered.add(key);
      if (visible) nowVisible.add(key);
      this.softFog?.set(x, y, visible ? FOG_VISIBLE : FOG_REMEMBERED);
    });

    // **The road ahead is seen from the road.** Standing on or beside it clears the fog along it for
    // `ROAD_SIGHT` tiles each way, to the remembered shade -- the owner's ruling: revealed as you walk
    // it, never the whole network at once. See `game/roadLight.ts`.
    for (const key of this.fieldMapId === ASCENT_MAP ? [] : roadAhead(this.world, at)) {
      this.discovered.add(key);
      if (nowVisible.has(key)) continue;
      const [x, y] = key.split(',').map(Number);
      this.softFog?.set(x!, y!, FOG_REMEMBERED);
    }
    // **And the sea is seen from above**: from an island or the line on the Aravali, the open water
    // round about, to the same remembered shade -- or the strait's boats would sail under the dark.
    // See `seaSeenFrom` in `content/strait.ts`.
    for (const key of seaSeenFrom(this.world, this.built?.fieldMap.id ?? this.fieldMapId, at)) {
      this.discovered.add(key);
      if (nowVisible.has(key)) continue;
      const [x, y] = key.split(',').map(Number);
      this.softFog?.set(x!, y!, FOG_REMEMBERED);
    }

    for (const key of this.visible) {
      if (nowVisible.has(key)) continue;
      const [x, y] = key.split(',').map(Number);
      this.softFog?.set(x!, y!, FOG_REMEMBERED);
    }
    this.visible = nowVisible;
    this.culled = null;
    this.softFog?.flush(at);
    for (const { key, sprite } of this.somaPlants) sprite.setVisible(this.discovered.has(key));

    // A camp is drawn for the day it is, and shown once its tile is known.
    this.drawCamp();

    // A lamp is lit once its tile is known.
    for (const g of this.glows) if (!g.sprite.visible && this.discovered.has(g.key)) g.sprite.setVisible(true);
    this.showPips();
  }

  private arriveAt(at: Point, walked = false): void {
    this.placePlayer(at);
    this.revealAround(at);
    this.somaGathering?.arrive();

    const tile: Tile = this.world.tiles[at.y]![at.x]!;
    const atLandmark = this.fieldMapId !== ASCENT_MAP && at.x === this.world.landmark.x && at.y === this.world.landmark.y;

    EventBus.emitEvent('navigation-changed', { boat: this.boat, afloat: this.afloat });
    EventBus.emitEvent('tile-entered', {
      world: this.world,
      fieldMapId: this.built.fieldMap.id, walked, at,
      entry: describeTile(tile, this.world, this.momentNow()),
      surroundings: describeSurroundings(this.world, at),
      hint: landmarkHint(this.world, at),
      whereNext: meruField(this.fieldMapId) ? '' : whereNextHint(this.built.placed, at, this.discovered),
      fatigue: this.fatigueOn ? fatigueNote(this.fatigue()) : null,
      dusk: duskNote(lightLeft(this.travelled, this.startPhase, this.time.now)),
      shelter: this.shelterHere(),
      canCamp: this.canStopHere(),
      discovered: this.discovered.size,
      day: this.dayOfJourney(),
      travelled: this.travelled,
      atLandmark
    });
    EventBus.emitEvent('journey-changed', { world: this.world, discovered: [...this.discovered] });
    this.travellers.reportNearby();
    this.wanderers.reportBeside();

    // What is under foot, every time it changes. The UI decides whether that opens anything;
    // the scene only reports the ground, which is the division everywhere else in this file.
    const placed = poiAt(this.built, at);
    const here = placed?.poi.id ?? null;
    if (here !== this.standingOn) {
      this.standingOn = here;
      EventBus.emitEvent('standing-on', { world: this.world, poiId: here, fieldMapId: this.built.fieldMap.id });
      if (here && this.world.twinRegion && this.beaten.has(`poi:${here}`)) {
        EventBus.emitEvent('poi-returned', { world: this.world, poiId: here, fieldMapId: this.built.fieldMap.id });
      }
    }

    // Arriving somewhere gets a beat: the camera settles and the traveller sits down. The landmark
    // is the end of the session and keeps the louder one; a place along the way gets the same
    // gesture, quieter. `arrival.ts` decides which; this only plays it.
    //
    // One code path for both, deliberately. The landmark had this inline and a place had nothing,
    // which is how the two drifted — and only one of them was reachable by a test.
    const place: ArrivalPlace | null = atLandmark
      ? { kind: 'landmark' }
      : placed
        ? { kind: 'poi', poiKind: placed.poi.kind }
        : null;

    if (place) this.playArrival(place, here);
  }

  /** Settle the camera and mark the place beaten. Nothing here decides — see `arrival.ts`. */
  private playArrival(place: ArrivalPlace, poiId: string | null): void {
    const key = beatKey(place, poiId);
    const beat = beatFor(place, !this.beaten.has(key));
    if (!beat) return;
    this.beaten.add(key);

    // Through `zoomChoice`, not `zoomTo` behind the camera's back.
    //
    // `applyCamera` recomputes the zoom from `zoomChoice ?? automatic` and calls `setZoom` on every
    // resize and every change of panel insets — so opening the journal mid-settle snapped the zoom
    // straight back. That was true of the landmark already; six places a map would have made it six
    // times as visible. Recording the choice means a resize during the beat re-applies the settled
    // zoom rather than undoing it.
    // The ceiling is relative to the fit now, so it has to be computed rather than read from a
    // constant — see MAX_ZOOM_FACTOR. `settleZoom` still clamps against it exactly as before.
    const fit = this.fieldZoom();
    this.zoomChoice = settleZoom(this.cameras.main.zoom, beat, fit * MAX_ZOOM_FACTOR);
    this.cameras.main.zoomTo(this.zoomChoice, beat.settleMs, 'Sine.easeInOut');
    this.lastZoom = this.zoomChoice;
    EventBus.emitEvent('zoom-changed', { zoom: this.zoomChoice });

    if (beat.flash) {
      const [r, g, b] = beat.flash.rgb;
      this.cameras.main.flash(beat.flash.durationMs, r, g, b, false);
    }

    if (place.kind === 'landmark') {
      EventBus.emitEvent('landmark-reached', arrivalPage(this.world));
    } else if (poiId) {
      EventBus.emitEvent('poi-reached', { world: this.world, poiId, fieldMapId: this.built.fieldMap.id });
    }
  }
}
