import type { ChassisMasteryProgress } from "../data/chassisMastery";
import type { SharedAccountBonuses, WeaponMasteryProgress } from "../data/mastery";
import type { OverclockVisualTier } from "../data/overclock";
import type { DynamicEventId } from "../data/events";
import type { LevelUpChoice, ObstacleKind, WeaponKind } from "../data/types";
import type { SfxId } from "../data/sfx";
import type { ChallengeId } from "../data/challengeTerminal";
import type { JackpotSymbolId, JackpotTierId, PerkId } from "../data/perks";
import type { JokerOutcomeId } from "../data/joker";
import type { BossFirstKillCredits } from "../data/credits";
import type { Rng } from "./rng";

export type RunStatus = "playing" | "paused" | "levelup" | "gameover" | "victory";

export interface DashTrailPoint {
  x: number;
  y: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface PlayerState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  pickupRadius: number;
  damageReduction: number;
  hitFlashMs: number;
  facingX: number;
  facingY: number;
  lastMoveX: number;
  lastMoveY: number;
  dashing: boolean;
  dashMs: number;
  dashDirX: number;
  dashDirY: number;
  dashCooldownMs: number;
  dashCooldownMaxMs: number;
  dashTrail: Array<DashTrailPoint>;
}

export interface OrbitHitCooldown {
  droneIndex: number;
  enemyId: number;
  remainingMs: number;
}

export interface WeaponRuntime {
  id: string;
  name: string;
  kind: WeaponKind;
  physical: boolean;
  damage: number;
  fireRate: number;
  cooldownMs: number;
  projectileSpeed: number;
  projectileRadius: number;
  projectileLifetime: number;
  range: number;
  extraProjectiles: number;
  burstIntervalMs: number;
  burstRemaining: number;
  burstDelayMs: number;
  pierce: number;
  bounceCount: number;
  bounceRange: number;
  chainCount: number;
  chainLifeMs: number;
  droneCount: number;
  orbitRadius: number;
  rotationSpeed: number;
  droneRadius: number;
  hitCooldownMs: number;
  knockback: number;
  orbitAngle: number;
  hitCooldowns: Array<OrbitHitCooldown>;
  color: number;
  overclockTier: OverclockVisualTier;
}

export interface EnemyState {
  id: number;
  defId: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  damageScale: number;
  radius: number;
  xp: number;
  contactCooldownMs: number;
  hitFlashMs: number;
  telegraphMs: number;
  fireCooldownMs: number;
  aimX: number;
  aimY: number;
  aimLocked: boolean;
  supportBuffed: boolean;
  isElite: boolean;
  challengeMarked: boolean;
  fleeStuckMs: number;
}

export type ProjectileOwner = "player" | "enemy";

export interface ProjectileState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  lifeMs: number;
  color: number;
  pierceRemaining: number;
  hitIds: Array<number>;
  owner: ProjectileOwner;
  overclockTier?: OverclockVisualTier;
}

export interface GemState {
  id: number;
  x: number;
  y: number;
  value: number;
  radius: number;
  lifeMs?: number;
}

export interface NanorepairState {
  id: number;
  x: number;
  y: number;
  radius: number;
  lifeMs?: number;
}

export interface ScrapState {
  id: number;
  x: number;
  y: number;
  value: number;
  radius: number;
  lifeMs?: number;
}

export interface CreditDrop {
  id: number;
  x: number;
  y: number;
  value: number;
  radius: number;
}

export interface RunBossFirstKillClaimed {
  miniBoss: boolean;
  bigBoss: boolean;
}

export interface PerkDrop {
  id: number;
  perkId: PerkId;
  x: number;
  y: number;
  radius: number;
  lifeMs: number;
}

export interface ActivePerk {
  id: PerkId;
  remainingMs: number;
  durationMs: number;
  shieldHp: number;
  shieldMaxHp: number;
}

export interface JackpotRoll {
  remainingMs: number;
  durationMs: number;
  elapsedMs: number;
  tier: JackpotTierId;
  amount: number;
  reels: [JackpotSymbolId, JackpotSymbolId, JackpotSymbolId];
  payoutDone: boolean;
}

export interface ActiveJoker {
  id: JokerOutcomeId;
  remainingMs: number;
  durationMs: number;
  elapsedMs: number;
  visualFadeMs: number;
  demonEnemyId: number | null;
}

export interface JackpotCoin {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  groundY: number;
  bounces: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface ChestState {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface ObstacleState {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}

export interface RunToast {
  id: number;
  x: number;
  y: number;
  text: string;
  lifeMs: number;
  maxLifeMs: number;
}

export type FxKind = "hit" | "death" | "pickup" | "nanorepair" | "dash" | "levelup" | "exoMastery";

export interface FxBurst {
  id: number;
  x: number;
  y: number;
  lifeMs: number;
  maxLifeMs: number;
  kind: FxKind;
  radius: number;
  color: number;
  dirX: number;
  dirY: number;
}

export type CombatPopupKind = "damage" | "heal" | "exo" | "hurt";

export interface CombatPopup {
  id: number;
  x: number;
  y: number;
  value: number;
  lifeMs: number;
  maxLifeMs: number;
  kind: CombatPopupKind;
}

export interface DeathShard {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
  color: number;
  size: number;
}

export interface CameraShakeState {
  remainingMs: number;
  durationMs: number;
  amplitude: number;
}

export interface SfxCue {
  id: SfxId;
  pitch: number;
}

export interface ChainPoint {
  x: number;
  y: number;
}

export interface ChainBolt {
  id: number;
  points: Array<ChainPoint>;
  lifeMs: number;
  maxLifeMs: number;
  color: number;
  overclockTier?: OverclockVisualTier;
}

export interface LaserBeam {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  lifeMs: number;
  maxLifeMs: number;
  color: number;
}

export type MiniBossPhase = "chase" | "chargeAim" | "chargeLock" | "charge" | "recover" | "volley";

export type BigBossPhase = "chase" | "laserTelegraph" | "laserSpin" | "spiral" | "orbital" | "recover";

export type BigBossAttack = "laser" | "spiral" | "orbital";

export interface BigBossRuntime {
  enemyId: number;
  phase: BigBossPhase;
  phaseMs: number;
  nextAttack: BigBossAttack;
  laserAngle: number;
  laserHitCooldownMs: number;
  spiralAngle: number;
  spiralShotMs: number;
  phase2: boolean;
}

export type OrbitalStrikePhase = "telegraph" | "blast";

export interface OrbitalStrike {
  id: number;
  x: number;
  y: number;
  radius: number;
  phase: OrbitalStrikePhase;
  remainingMs: number;
  telegraphMaxMs: number;
  damage: number;
}

export interface MiniBossRuntime {
  enemyId: number;
  phase: MiniBossPhase;
  phaseMs: number;
  chargeDirX: number;
  chargeDirY: number;
  chargeOriginX: number;
  chargeOriginY: number;
  chargeLength: number;
  chargeTraveled: number;
  volleysFired: number;
}

export type JammerZonePhase = "telegraph" | "active";

export interface JammerZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  phase: JammerZonePhase;
  remainingMs: number;
  telegraphMaxMs: number;
  durationMs: number;
  tickDamage: number;
  tickIntervalMs: number;
  slowFactor: number;
  color: number;
}

export interface DynamicEventRuntime {
  id: DynamicEventId;
  remainingMs: number;
  durationMs: number;
}

export type LightningStrikePhase = "telegraph" | "blast";

export interface LightningStrike {
  id: number;
  x: number;
  y: number;
  radius: number;
  phase: LightningStrikePhase;
  remainingMs: number;
  telegraphMaxMs: number;
  playerDamage: number;
}

export interface GravityWell {
  id: number;
  x: number;
  y: number;
  radius: number;
  coreRadius: number;
}

export interface RadioTower {
  id: number;
  x: number;
  y: number;
  bodyRadius: number;
  chargeRadius: number;
  chargeMs: number;
  displayChargeMs: number;
  ageMs: number;
  fadeOutMs: number;
  charging: boolean;
}

export interface ChallengeTerminal {
  id: number;
  x: number;
  y: number;
  bodyRadius: number;
  zoneRadius: number;
  ageMs: number;
  fadeOutMs: number;
  activated: boolean;
}

export interface EphemeralChest {
  id: number;
  x: number;
  y: number;
  radius: number;
  remainingMs: number;
  fadeOutMs: number;
}

export interface ActiveChallenge {
  id: ChallengeId;
  remainingMs: number;
  durationMs: number;
  lastHp: number;
  markedTotal: number;
  goldenEnemyId: number;
}

export type ChallengeBannerKind = "success" | "fail";

export interface GameState {
  status: RunStatus;
  timeMs: number;
  kills: number;
  scraps: number;
  credits: number;
  chestsOpened: number;
  runObjects: Record<string, number>;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  pendingUpgrades: Array<LevelUpChoice>;
  upgradeSeq: number;
  chassisId: string;
  maxEquippedWeapons: number;
  player: PlayerState;
  weapons: Array<WeaponRuntime>;
  enemies: Array<EnemyState>;
  projectiles: Array<ProjectileState>;
  gems: Array<GemState>;
  nanorepairs: Array<NanorepairState>;
  scrapDrops: Array<ScrapState>;
  creditDrops: Array<CreditDrop>;
  perks: Array<PerkDrop>;
  activePerks: Array<ActivePerk>;
  chests: Array<ChestState>;
  obstacles: Array<ObstacleState>;
  fx: Array<FxBurst>;
  toasts: Array<RunToast>;
  popups: Array<CombatPopup>;
  shards: Array<DeathShard>;
  cameraShake: CameraShakeState;
  playerKnock: CameraShakeState;
  sfxCues: Array<SfxCue>;
  chains: Array<ChainBolt>;
  lasers: Array<LaserBeam>;
  jammerZones: Array<JammerZone>;
  jammerTickMs: number;
  activeEvent: DynamicEventRuntime | null;
  nextEventMs: number;
  lastEventId: DynamicEventId | null;
  lightningStrikes: Array<LightningStrike>;
  nextLightningStrikeMs: number;
  gravityWells: Array<GravityWell>;
  radioTowers: Array<RadioTower>;
  nextRadioTowerMs: number;
  radioTowerHudMs: number;
  challengeTerminals: Array<ChallengeTerminal>;
  nextChallengeTerminalMs: number;
  activeChallenge: ActiveChallenge | null;
  lastChallengeId: ChallengeId | null;
  forcedChallengeId: ChallengeId | null;
  ephemeralChest: EphemeralChest | null;
  challengeBanner: ChallengeBannerKind | null;
  challengeBannerMs: number;
  jackpotRoll: JackpotRoll | null;
  jackpotCoins: Array<JackpotCoin>;
  jackpotBanner: string | null;
  jackpotBannerMs: number;
  forcedJackpotTier: JackpotTierId | null;
  activeJokers: Array<ActiveJoker>;
  jokerBanner: string | null;
  jokerBannerDetail: string | null;
  jokerBannerMs: number;
  jokerBannerQueue: Array<{ title: string; detail: string }>;
  forcedJokerOutcome: JokerOutcomeId | null;
  devJokerOutcome: JokerOutcomeId | null;
  spawnBudget: number;
  specialistBudget: number;
  pendingSpawnId: string | null;
  massWaitSpawned: boolean;
  nextFormationMs: number;
  formationCount: number;
  nextEliteMs: number;
  eliteCount: number;
  miniBossSpawned: boolean;
  miniBoss: MiniBossRuntime | null;
  bigBossSpawned: boolean;
  bigBoss: BigBossRuntime | null;
  orbitalStrikes: Array<OrbitalStrike>;
  nanorepairDropCooldownMs: number;
  perkDropCooldownMs: number;
  playerStruckThisTick: boolean;
  devPerkCycleId: PerkId | null;
  nextId: number;
  autoSpawn: boolean;
  invincible: boolean;
  rng: Rng;
  weaponMastery: Record<string, WeaponMasteryProgress>;
  masteryAtRunStart: Record<string, WeaponMasteryProgress>;
  masteryXpGained: Record<string, number>;
  overclockXpGained: Record<string, number>;
  chassisMastery: Record<string, ChassisMasteryProgress>;
  chassisMasteryAtRunStart: Record<string, ChassisMasteryProgress>;
  chassisMasteryXpGained: number;
  sharedBonuses: SharedAccountBonuses;
  runXpFactor: number;
  tier: number;
  highestUnlockedTier: number;
  bossFirstKillCredits: BossFirstKillCredits;
  runBossFirstKillClaimed: RunBossFirstKillClaimed;
}

export interface CreateGameOptions {
  seed?: number;
  chassisId?: string;
  weaponId?: string;
  autoSpawn?: boolean;
  weaponMastery?: Record<string, WeaponMasteryProgress>;
  chassisMastery?: Record<string, ChassisMasteryProgress>;
  tier?: number;
  highestUnlockedTier?: number;
  bossFirstKillCredits?: BossFirstKillCredits;
}
