// HVAC Calculator Types
// Based on Hvaccalculator.md analysis

export interface HvacInputData {
  // Basic project information
  projectName: string;
  space_name: string;
  area_width: number;
  area_length: number;
  size_sqrft: number;
  size_cuft: number;
  height: number;
  date: string;
  rev: string;

  // Glass areas (sq ft)
  nGlass: number;
  neGlass: number;
  eGlass: number;
  seGlass: number;
  sGlass: number;
  swGlass: number;
  wGlass: number;
  nwGlass: number;
  skyLight: number;

  // Glass length and width (ft) for auto-calculation
  nGlassLength: number;
  nGlassWidth: number;
  neGlassLength: number;
  neGlassWidth: number;
  eGlassLength: number;
  eGlassWidth: number;
  seGlassLength: number;
  seGlassWidth: number;
  sGlassLength: number;
  sGlassWidth: number;
  swGlassLength: number;
  swGlassWidth: number;
  wGlassLength: number;
  wGlassWidth: number;
  nwGlassLength: number;
  nwGlassWidth: number;
  skyLightLength: number;
  skyLightWidth: number;

  // Solar gain wall glass areas (sq ft)
  nTransGainWallGlass: number;
  neTransGainWallGlass: number;
  eTransGainWallGlass: number;
  seTransGainWallGlass: number;
  sTransGainWallGlass: number;
  swTransGainWallGlass: number;
  wTransGainWallGlass: number;
  nwTransGainWallGlass: number;

  // Solar gain wall glass length and width (ft)
  nTransGainWallGlassLength: number;
  nTransGainWallGlassWidth: number;
  neTransGainWallGlassLength: number;
  neTransGainWallGlassWidth: number;
  eTransGainWallGlassLength: number;
  eTransGainWallGlassWidth: number;
  seTransGainWallGlassLength: number;
  seTransGainWallGlassWidth: number;
  sTransGainWallGlassLength: number;
  sTransGainWallGlassWidth: number;
  swTransGainWallGlassLength: number;
  swTransGainWallGlassWidth: number;
  wTransGainWallGlassLength: number;
  wTransGainWallGlassWidth: number;
  nwTransGainWallGlassLength: number;
  nwTransGainWallGlassWidth: number;

  // Roof areas (sq ft)
  roofSun: number;
  roofShaded: number;

  // Roof length and width (ft)
  roofSunLength: number;
  roofSunWidth: number;
  roofShadedLength: number;
  roofShadedWidth: number;

  // Gain except wall areas (sq ft)
  partition: number;

  // Partition length and width for each direction (ft)
  partitionNorthLength: number;
  partitionNorthWidth: number;
  partitionSouthLength: number;
  partitionSouthWidth: number;
  partitionEastLength: number;
  partitionEastWidth: number;
  partitionWestLength: number;
  partitionWestWidth: number;

  // Glass transmission areas (sq ft)
  transNGlass: number;
  transNeGlass: number;
  transEGlass: number;

  // Conditions - Summer
  outside: number; // Outside temperature
  room: number; // Room temperature
  outsideWb: number; // Outside wet bulb
  roomWb: number; // Room wet bulb
  outsideRh: number; // Outside relative humidity
  roomRh: number; // Room relative humidity
  outsideDp: number; // Outside dew point
  roomDp: number; // Room dew point
  outsideGr: number; // Outside grain temperature
  roomGr: number; // Room grain temperature

  // Summer Differences (calculated, read-only)
  summerDbDiff: number; // Outside DB - Room DB
  summerWbDiff: number; // Outside WB - Room WB
  summerRhDiff: number; // Outside RH - Room RH
  summerDpDiff: number; // Outside DP - Room DP
  summerGrDiff: number; // Outside GR - Room GR

  // Conditions - Winter
  outsideWinterDb: number; // Outside winter dry bulb
  outsideWinterWb: number; // Outside winter wet bulb
  outsideWinterRh: number; // Outside winter relative humidity
  outsideWinterDp: number; // Outside winter dew point
  outsideWinterGr: number; // Outside winter grain
  roomWinterDb: number; // Room winter dry bulb
  roomWinterWb: number; // Room winter wet bulb
  roomWinterRh: number; // Room winter relative humidity
  roomWinterDp: number; // Room winter dew point
  roomWinterGr: number; // Room winter grain

  // Winter Differences (calculated, read-only)
  winterDbDiff: number; // Outside Winter DB - Room Winter DB
  winterWbDiff: number; // Outside Winter WB - Room Winter WB
  winterRhDiff: number; // Outside Winter RH - Room Winter RH
  winterDpDiff: number; // Outside Winter DP - Room Winter DP
  winterGrDiff: number; // Outside Winter GR - Room Winter GR

  // Conditions - Monsoon
  outsideMonsoonDb: number; // Outside monsoon dry bulb
  outsideMonsoonWb: number; // Outside monsoon wet bulb
  outsideMonsoonRh: number; // Outside monsoon relative humidity
  outsideMonsoonDp: number; // Outside monsoon dew point
  outsideMonsoonGr: number; // Outside monsoon grain
  roomMonsoonDb: number; // Room monsoon dry bulb
  roomMonsoonWb: number; // Room monsoon wet bulb
  roomMonsoonRh: number; // Room monsoon relative humidity
  roomMonsoonDp: number; // Room monsoon dew point
  roomMonsoonGr: number; // Room monsoon grain

  // Monsoon Differences (calculated, read-only)
  monsoonDbDiff: number; // Outside Monsoon DB - Room Monsoon DB
  monsoonWbDiff: number; // Outside Monsoon WB - Room Monsoon WB
  monsoonRhDiff: number; // Outside Monsoon RH - Room Monsoon RH
  monsoonDpDiff: number; // Outside Monsoon DP - Room Monsoon DP
  monsoonGrDiff: number; // Outside Monsoon GR - Room Monsoon GR

  // Internal heat sources
  occupancy: number; // Number of people
  lighting: number; // Lighting load (W/sq ft)
  eqLoad: number; // Equipment load (kW)
  utility: string; // Utility type for heat calculations
  sensibleHeat: number; // Sensible heat
  latentHeat: number; // Latent heat

  // Fresh air and ventilation
  freshAir: number; // CFM per person
  AirChange: number; // Air changes per hour

  // ADP (Apparatus Dew Point)
  selected: number; // Selected ADP
  indicated: number; // Indicated ADP

  // --- Per-row factor inputs (optional) ---
  // Default values come from company hvacGlassFactor setting
  nGlassFactor?: number;
  neGlassFactor?: number;
  eGlassFactor?: number;
  seGlassFactor?: number;
  sGlassFactor?: number;
  swGlassFactor?: number;
  wGlassFactor?: number;
  nwGlassFactor?: number;
  skyLightFactor?: number;

  // Default values come from company hvacWallFactor setting
  nWallFactor?: number;
  neWallFactor?: number;
  eWallFactor?: number;
  seWallFactor?: number;
  sWallFactor?: number;
  swWallFactor?: number;
  wWallFactor?: number;
  nwWallFactor?: number;

  // Default values come from company hvacRoofFactor setting
  roofSunFactor?: number;
  roofShadedFactor?: number;

  // Default values come from company hvacGlassPartitionFactor / hvacPartitionFactor settings
  allGlassFactor?: number;
  partitionFactor?: number;
  ceilingFactor?: number;
  floorFactor?: number;

  // Floor & Unit Selection
  floorName?: string;
  proposedUnit?: string;
  glassType?: string;
  selectedTR?: number;
  selectedCFM?: number;
  selectedHP?: number;
  totalTR?: number;
  totalCFM?: number;
  totalHP?: number;
  iduHP?: number;
  oduHP?: number;
}

export interface SolarGainResult {
  solarGainNglassHeatResult: number;
  solarGainNEglassHeatResult: number;
  solarGainEglassHeatResult: number;
  solarGainSEglassHeatResult: number;
  solarGainSglassHeatResult: number;
  solarGainSWglassHeatResult: number;
  solarGainWglassHeatResult: number;
  solarGainNWlassHeatResult: number;
  solarGainSkyLight: number;
}

export interface SolarTransGainWallResult {
  solarTransGainWallNglassHeatResult: number;
  solarTransGainWallNEglassHeatResult: number;
  solarTransGainWallEglassHeatResult: number;
  solarTransGainWallSEglassHeatResult: number;
  solarTransGainWallSglassHeatResult: number;
  solarTransGainWallSWglassHeatResult: number;
  solarTransGainWallWglassHeatResult: number;
  solarTransGainWallNWlassHeatResult: number;
  solarTransGainWallRoofSunResult: number;
  solarTransGainWallRoofShadedResult: number;
}

export interface InternalHeatGainResult {
  internalHeatGainPeopleBtuResult: number;
  lightInternalHeatValue: number;
  internalHeatGainLightBtuResult: number;
  internalHeatGainEqLoadBtuResult: number;
  directSensibleHeat: number;
  directLatentHeat: number;
}

export interface TransGainExceptWallResult {
  transGainExceptWallGlassHeatGainResult: number;
  transGainExceptPartitonHeatGainResult: number;
  transGainExceptCeilingHeatGainResult: number;
  transGainExceptFloorHeatGainResult: number;
  transGainExceptWallAllGlassTempDiff: number;
  transGainExceptWallPartitionTempDiff: number;
}

export interface OutsideAirResult {
  outSideAirVentilationPerson: number;
  outSideAirVentilationAirChange: number;
  maxResult: number;
  outsideAirHeatGainResult: number;
  outSideAirHeatSensibleResult: number;
  outSideAirHeatLatentResult: number;
}

export interface HvacCalculationResult {
  // Solar gain results
  solarGainResult: SolarGainResult;
  sumOfSolarGainResults: number;

  // Solar trans gain wall results
  solarTransGainWallresult: SolarTransGainWallResult;
  sumOfSolarTransGainWallResults: number;

  // Internal heat gain results
  internalHeatGainResult: InternalHeatGainResult;

  // Trans gain except wall results
  transGainExceptWallResult: TransGainExceptWallResult;

  // Outside air results
  outsideAirResult: OutsideAirResult;

  // Intermediate calculation results
  lightInternalHeatValue: number;

  // Main calculation results
  roomSensibleHeatRSH: number;
  supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP: number;
  SafetyFactor: number;
  ershResult: number;
  roomLatentHeatRlh: number;
  suppluDuctLeakageFactor: number;
  effectiveRoomLatentHeatErlh: number;
  effectiveRoomTotalHeatErthSummer: number;
  outsideLatentHeatSubTotal: number;
  ductHeatGainLeakLossDehumPipe: number;
  grandTotalHeat: number;
  TR: number;
  effSensibleHeatFactorEshf: number;
  dehumTempRise: number;
  dehumiDifieldCfm: number;
  cfmLResult: number;
  dehumSlResult: number;
  monsoonTr: number;
  dehCfmResult: number;
  cfmAcph: number;
  reHeat: number;
}

export interface HvacSpaceOutput {
  space_output: {
    solarGainResult: SolarGainResult;
    solarTransGainWallresult: SolarTransGainWallResult;
    internalHeatGainResult: InternalHeatGainResult;
    transGainExceptWallResult: TransGainExceptWallResult;
    outsideAirResult: OutsideAirResult;
    mainCalculationResult: HvacCalculationResult;
    winterCal: HvacCalculationResult;
    monsoonCal: HvacCalculationResult;
  };
}

export interface HvacConstants {
  // Solar gain glass factors
  solarGainGlass: {
    nGlass: number;
    neGlass: number;
    eGlass: number;
    seGlass: number;
    sGlass: number;
    swGlass: number;
    wGlass: number;
    nwGlass: number;
    skylight: number;
  };

  // Solar gain glass factors for different seasons
  solarGainGlassMonsoon: {
    nGlass: number;
    neGlass: number;
    eGlass: number;
    seGlass: number;
    sGlass: number;
    swGlass: number;
    wGlass: number;
    nwGlass: number;
    skylight: number;
  };

  solarGainGlassWinter: {
    nGlass: number;
    neGlass: number;
    eGlass: number;
    seGlass: number;
    sGlass: number;
    swGlass: number;
    wGlass: number;
    nwGlass: number;
    skylight: number;
  };

  // Other constants
  SunGainGlassFactor: number;
  solarWallGainBtu: number;
  roofSun: number;
  gainExceptWallallGlassBtu: number;
  partitionConst: number;
  ceilingConst: number;
  floorConst: number;
  peopleSensibleHeat: number;
  peopleLatentHeat: number;
  lightEquipInternalGainFac: number;
  heatGainFromFanRsh: number;
  safetyFactorRsh: number;
  outSideAirBfRsh: number;
  outSideFactorRsh: number;
  outSideAirBfErsh: number;
  outSideAirFactorErsh: number;
  outSideAirHeatLetantFactor: number;
  ductHeatGainLossHpPumpDehum: number;
  selectedAdp: number;
  letantHeatductLeakageSafetyFactorErsh: number;

  // Monsoon constants
  gainExceptWallallGlassBtuMonsoon: number;
  partitionConstMonsoon: number;
  ceilingConstMonsoon: number;
  floorConstMonsoon: number;
  heatGainFromFanRshMonsoon: number;
  letantHeatductLeakageSafetyFactorErshMonsoon: number;

  // Winter constants
  gainExceptWallallGlassBtuWinter: number;
  partitionConstWinter: number;
  ceilingConstWinter: number;
  floorConstWinter: number;
  heatGainFromFanRshWinter: number;
  letantHeatductLeakageSafetyFactorErshWinter: number;
}

export interface HvacFormData extends HvacInputData {
  project_id?: string;
  space_id?: string;
}

export interface HvacApiResponse {
  success: boolean;
  data?: HvacSpaceOutput;
  error?: string;
  message?: string;
  details?: Array<{
    field: string;
    message: string;
    code: string;
  }>;
}

export interface HvacValidationErrors {
  [key: string]: string | undefined;
}

// Form section types for better organization
export interface BasicInfoSection {
  projectName: string;
  space_name: string;
  size_sqrft: number;
  height: number;
  date: string;
  rev: string;
}

export interface GlassAreasSection {
  nGlass: number;
  neGlass: number;
  eGlass: number;
  seGlass: number;
  sGlass: number;
  swGlass: number;
  wGlass: number;
  nwGlass: number;
  skyLight: number;
}

export interface SolarGainWallSection {
  nTransGainWallGlass: number;
  neTransGainWallGlass: number;
  eTransGainWallGlass: number;
  seTransGainWallGlass: number;
  sTransGainWallGlass: number;
  swTransGainWallGlass: number;
  wTransGainWallGlass: number;
  nwTransGainWallGlass: number;
  nTransGainWallGlassLength: number;
  nTransGainWallGlassWidth: number;
  neTransGainWallGlassLength: number;
  neTransGainWallGlassWidth: number;
  eTransGainWallGlassLength: number;
  eTransGainWallGlassWidth: number;
  seTransGainWallGlassLength: number;
  seTransGainWallGlassWidth: number;
  sTransGainWallGlassLength: number;
  sTransGainWallGlassWidth: number;
  swTransGainWallGlassLength: number;
  swTransGainWallGlassWidth: number;
  wTransGainWallGlassLength: number;
  wTransGainWallGlassWidth: number;
  nwTransGainWallGlassLength: number;
  nwTransGainWallGlassWidth: number;
  roofSun: number;
  roofShaded: number;
  roofSunLength: number;
  roofSunWidth: number;
  roofShadedLength: number;
  roofShadedWidth: number;
}

export interface GainExceptWallSection {
  partition: number;
  partitionNorthLength: number;
  partitionNorthWidth: number;
  partitionSouthLength: number;
  partitionSouthWidth: number;
  partitionEastLength: number;
  partitionEastWidth: number;
  partitionWestLength: number;
  partitionWestWidth: number;
}

export interface GlassTransmissionSection {
  transNGlass: number;
  transNeGlass: number;
  transEGlass: number;
}

export interface ConditionsSection {
  // Summer conditions
  outside: number;
  room: number;
  outsideWb: number;
  roomWb: number;
  outsideRh: number;
  roomRh: number;
  outsideDp: number;
  roomDp: number;
  outsideGr: number;
  roomGr: number;
  
  // Winter conditions
  outsideWinterDb: number;
  outsideWinterWb: number;
  outsideWinterRh: number;
  outsideWinterDp: number;
  outsideWinterGr: number;
  roomWinterDb: number;
  roomWinterWb: number;
  roomWinterRh: number;
  roomWinterDp: number;
  roomWinterGr: number;
  
  // Monsoon conditions
  outsideMonsoonDb: number;
  outsideMonsoonWb: number;
  outsideMonsoonRh: number;
  outsideMonsoonDp: number;
  outsideMonsoonGr: number;
  roomMonsoonDb: number;
  roomMonsoonWb: number;
  roomMonsoonRh: number;
  roomMonsoonDp: number;
  roomMonsoonGr: number;
}

export interface InternalHeatSection {
  occupancy: number;
  lighting: number;
  eqLoad: number;
  sensibleHeat: number;
  latentHeat: number;
}

export interface FreshAirSection {
  freshAir: number;
  AirChange: number;
}

export interface ADPSection {
  selected: number;
  indicated: number;
}
