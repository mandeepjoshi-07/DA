// HVAC Calculation Service
// Implements all HVAC calculation formulas from Hvaccalculator.md

import {
  HvacInputData,
  HvacCalculationResult,
  SolarGainResult,
  SolarTransGainWallResult,
  InternalHeatGainResult,
  TransGainExceptWallResult,
  OutsideAirResult,
} from '../../types/hvac-calculator';
import { HVAC_CONSTANTS, SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS, BASE_TEMP, TEMP_ADJUSTMENT, PARTITION_TEMP_DIFF, CEILING_FLOOR_TEMP_DIFF } from '../constants/hvac-constants';
import { formatToFourDecimalsNumber, formatCalculationResults } from '../utils/number-formatting';

export class HvacCalculationService {
  /**
   * Calculate solar gain results for glass areas
   */
  private calculateSolarGainResult(input: HvacInputData, solarGainGlass: any): SolarGainResult {
    const { SunGainGlassFactor } = HVAC_CONSTANTS;

    return {
      solarGainNglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.nGlass * input.nGlass * SunGainGlassFactor
      ),
      solarGainNEglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.neGlass * input.neGlass * SunGainGlassFactor
      ),
      solarGainEglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.eGlass * input.eGlass * SunGainGlassFactor
      ),
      solarGainSEglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.seGlass * input.seGlass * SunGainGlassFactor
      ),
      solarGainSglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.sGlass * input.sGlass * SunGainGlassFactor
      ),
      solarGainSWglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.swGlass * input.swGlass * SunGainGlassFactor
      ),
      solarGainWglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.wGlass * input.wGlass * SunGainGlassFactor
      ),
      solarGainNWlassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.nwGlass * input.nwGlass * SunGainGlassFactor
      ),
      solarGainSkyLight: formatToFourDecimalsNumber(
        solarGainGlass.skylight * input.skyLight * SunGainGlassFactor
      ),
    };
  }

  /**
   * Calculate solar trans gain wall results
   */
  private calculateSolarTransGainWallResult(input: HvacInputData, season: 'summer' | 'winter' | 'monsoon' = 'summer'): SolarTransGainWallResult {
    const { solarWallGainBtu, roofSun } = HVAC_CONSTANTS;
    
    // Use seasonal conditions based on the season parameter
    let outsideTemp, roomTemp;
    switch (season) {
      case 'winter':
        outsideTemp = input.outsideWinterDb || input.outside;
        roomTemp = input.roomWinterDb || input.room;
        break;
      case 'monsoon':
        outsideTemp = input.outsideMonsoonDb || input.outside;
        roomTemp = input.roomMonsoonDb || input.room;
        break;
      default: // summer
        outsideTemp = input.outside;
        roomTemp = input.room;
    }
    
    const conditionDifference = outsideTemp - roomTemp;

    // Base temperatures: summer = 35, monsoon = 20, winter = 30
    const baseTemp = season === 'summer' ? 35 : season === 'monsoon' ? 20 : 30;
    
    // Temperature adjustments: summer = 17, monsoon = 12, winter = 44
    const tempAdjustment = season === 'summer' ? 17 : season === 'monsoon' ? 12 : 44;
    
    // For summer and monsoon: subtract from condition difference
    // For winter: add to condition difference
    const adjustedConditionDiff = season === 'winter' 
      ? conditionDifference + baseTemp 
      : conditionDifference - baseTemp;

    // For winter: subtract tempAdjustment from SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS
    // For summer and monsoon: add tempAdjustment to SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS
    const getAdjustedTempDiff = (baseTempDiff: number) => {
      return season === 'winter' 
        ? baseTempDiff - tempAdjustment 
        : baseTempDiff + tempAdjustment;
    };

    return {
      solarTransGainWallNglassHeatResult: Math.round(
        input.nTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.nGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallNEglassHeatResult: Math.round(
        input.neTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.neGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallEglassHeatResult: Math.round(
        input.eTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.eGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallSEglassHeatResult: Math.round(
        input.seTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.seGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallSglassHeatResult: Math.round(
        input.sTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.sGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallSWglassHeatResult: Math.round(
        input.swTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.swGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallWglassHeatResult: Math.round(
        input.wTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.wGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallNWlassHeatResult: Math.round(
        input.nwTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.nwGlass) + adjustedConditionDiff) *
          solarWallGainBtu
      ),
      solarTransGainWallRoofSunResult: Math.round(
        input.roofSun * (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.roofSun) + adjustedConditionDiff) * roofSun
      ),
      solarTransGainWallRoofShadedResult: Math.round(
        input.roofShaded * 31 * solarWallGainBtu
      ),
    };
  }

  /**
   * Calculate internal heat gain results
   */
  private calculateInternalHeatGainResult(input: HvacInputData): InternalHeatGainResult {
    const { peopleSensibleHeat, peopleLatentHeat, internalGainlightMid, lightEquipInternalGainFac } = HVAC_CONSTANTS;

    const internalHeatGainPeopleBtuResult = input.occupancy * peopleSensibleHeat;
    
    // Calculate lighting internal heat value (intermediate calculation)
    const lightInternalHeatValue = input.size_sqrft * input.lighting; // lighting (W/sq ft) × area (sq ft) = total watts
    
    const internalHeatGainLightBtuResult = Math.round(
      lightInternalHeatValue * internalGainlightMid * lightEquipInternalGainFac
    );

    const internalHeatGainEquLoadBtuValue = input.eqLoad * 1000;
    const internalHeatGainEqLoadBtuResult = internalHeatGainEquLoadBtuValue * lightEquipInternalGainFac;

    // Add direct sensible and latent heat inputs
    const directSensibleHeat = input.sensibleHeat || 0;
    const directLatentHeat = input.latentHeat || 0;

    return {
      internalHeatGainPeopleBtuResult,
      lightInternalHeatValue,
      internalHeatGainLightBtuResult,
      internalHeatGainEqLoadBtuResult,
      directSensibleHeat,
      directLatentHeat,
    };
  }

  /**
   * Calculate trans gain except wall results
   */
  private calculateTransGainExceptWallResult(
    input: HvacInputData,
    gainExceptWallallGlassBtu: number,
    partitionConst: number,
    ceilingConst: number,
    floorConst: number,
    season: 'summer' | 'winter' | 'monsoon' = 'summer'
  ): TransGainExceptWallResult {
    // Use seasonal conditions based on the season parameter
    let outsideTemp, roomTemp;
    switch (season) {
      case 'winter':
        outsideTemp = input.outsideWinterDb || input.outside;
        roomTemp = input.roomWinterDb || input.room;
        break;
      case 'monsoon':
        outsideTemp = input.outsideMonsoonDb || input.outside;
        roomTemp = input.roomMonsoonDb || input.room;
        break;
      default: // summer
        outsideTemp = input.outside;
        roomTemp = input.room;
    }
    
    const conditionDifference = outsideTemp - roomTemp;
    
    const totalSolarGain = input.nGlass + input.neGlass + input.eGlass + input.seGlass + 
                          input.sGlass + input.swGlass + input.wGlass + input.nwGlass + input.skyLight;

    const transGainExceptWallAllGlassTempDiff = conditionDifference;
    const transGainExceptWallGlassHeatGainResult = Math.round(
      totalSolarGain * transGainExceptWallAllGlassTempDiff * gainExceptWallallGlassBtu
    );

    const transGainExceptWallPartitionTempDiff = conditionDifference - PARTITION_TEMP_DIFF;
    const transGainExceptPartitonHeatGainResult = Math.round(
      input.partition * transGainExceptWallPartitionTempDiff * partitionConst
    );

    const transGainExceptCeilingHeatGainResult = Math.round(
      input.size_sqrft * (conditionDifference - CEILING_FLOOR_TEMP_DIFF) * ceilingConst
    );

    const transGainExceptFloorHeatGainResult = Math.round(
      input.size_sqrft * (conditionDifference - CEILING_FLOOR_TEMP_DIFF) * floorConst
    );

    return {
      transGainExceptWallGlassHeatGainResult,
      transGainExceptPartitonHeatGainResult,
      transGainExceptCeilingHeatGainResult,
      transGainExceptFloorHeatGainResult,
      transGainExceptWallAllGlassTempDiff,
      transGainExceptWallPartitionTempDiff,
    };
  }

  /**
   * Calculate outside air results
   */
  private calculateOutsideAirResult(input: HvacInputData, season: 'summer' | 'winter' | 'monsoon' = 'summer'): OutsideAirResult {
    const { outSideAirBfRsh, outSideFactorRsh, outSideAirBfErsh, outSideAirFactorErsh, outSideAirHeatLetantFactor } = HVAC_CONSTANTS;
    
    // Use seasonal conditions based on the season parameter
    let outsideTemp, roomTemp, outsideGr, roomGr;
    switch (season) {
      case 'winter':
        outsideTemp = input.outsideWinterDb || input.outside;
        roomTemp = input.roomWinterDb || input.room;
        outsideGr = input.outsideWinterGr || input.outsideGr;
        roomGr = input.roomWinterGr || input.roomGr;
        break;
      case 'monsoon':
        outsideTemp = input.outsideMonsoonDb || input.outside;
        roomTemp = input.roomMonsoonDb || input.room;
        outsideGr = input.outsideMonsoonGr || input.outsideGr;
        roomGr = input.roomMonsoonGr || input.roomGr;
        break;
      default: // summer
        outsideTemp = input.outside;
        roomTemp = input.room;
        outsideGr = input.outsideGr;
        roomGr = input.roomGr;
    }
    
    const conditionDifference = outsideTemp - roomTemp;
    const condtionOutSideRoomDifference = outsideGr - roomGr;

    const outSideAirVentilationPerson = input.occupancy * input.freshAir;
    const outSideAirVentilationAirChange = Math.round((input.size_cuft / 60) * input.AirChange);
    const maxResult = Math.max(outSideAirVentilationPerson, outSideAirVentilationAirChange);

    const outsideAirHeatGainResult = Math.round(
      maxResult * conditionDifference * outSideAirBfRsh * outSideFactorRsh
    );

    const outSideAirHeatSensibleResult = Math.round(
      maxResult * conditionDifference * (1 - outSideAirBfRsh) * outSideFactorRsh
    );

    const outSideAirHeatLatentResult = Math.round(
      maxResult * condtionOutSideRoomDifference * (1 - outSideAirBfRsh) * outSideAirHeatLetantFactor
    );

    return {
      outSideAirVentilationPerson,
      outSideAirVentilationAirChange,
      maxResult,
      outsideAirHeatGainResult,
      outSideAirHeatSensibleResult,
      outSideAirHeatLatentResult,
    };
  }

  /**
   * Main calculation method for summer conditions
   */
  public calculateSummer(input: HvacInputData): HvacCalculationResult {
    const {
      gainExceptWallallGlassBtu,
      partitionConst,
      ceilingConst,
      floorConst,
      peopleLatentHeat,
      heatGainFromFanRsh,
      safetyFactorRsh,
      outSideAirBfRsh,
      outSideAirBfErsh,
      outSideAirFactorErsh,
      outSideAirHeatLetantFactor,
      ductHeatGainLossHpPumpDehum,
      letantHeatductLeakageSafetyFactorErsh,
      selectedAdp,
      BTU_TO_TR,
    } = HVAC_CONSTANTS;

    // Calculate solar gain results
    const solarGainResult = this.calculateSolarGainResult(input, HVAC_CONSTANTS.solarGainGlass);
    const sumOfSolarGainResults = Object.values(solarGainResult).reduce((sum, value) => sum + value, 0);

    // Calculate solar trans gain wall results
    const solarTransGainWallresult = this.calculateSolarTransGainWallResult(input, 'summer');
    const sumOfSolarTransGainWallResults = Object.values(solarTransGainWallresult).reduce((sum, value) => sum + value, 0);

    // Calculate internal heat gain results
    const internalHeatGainResult = this.calculateInternalHeatGainResult(input);

    // Calculate trans gain except wall results
    const transGainExceptWallResult = this.calculateTransGainExceptWallResult(
      input,
      gainExceptWallallGlassBtu,
      partitionConst,
      ceilingConst,
      floorConst,
      'summer'
    );

    // Calculate outside air results
    const outsideAirResult = this.calculateOutsideAirResult(input, 'summer');

    // Calculate room sensible heat (RSH)
    const roomSensibleHeatRSH =
      internalHeatGainResult.internalHeatGainPeopleBtuResult +
      internalHeatGainResult.internalHeatGainLightBtuResult +
      internalHeatGainResult.internalHeatGainEqLoadBtuResult +
      transGainExceptWallResult.transGainExceptFloorHeatGainResult +
      transGainExceptWallResult.transGainExceptCeilingHeatGainResult +
      transGainExceptWallResult.transGainExceptPartitonHeatGainResult +
      transGainExceptWallResult.transGainExceptWallGlassHeatGainResult +
      sumOfSolarTransGainWallResults +
      sumOfSolarGainResults;

    // Calculate supply duct heat gain and fan HP
    const supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP = Math.round(
      heatGainFromFanRsh * (roomSensibleHeatRSH / 100)
    );

    // Calculate safety factor
    const SafetyFactor = Math.round(safetyFactorRsh * (roomSensibleHeatRSH / 100));

    // Calculate ERSH (Effective Room Sensible Heat)
    const ershResult =
      outsideAirResult.outsideAirHeatGainResult +
      SafetyFactor +
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP +
      roomSensibleHeatRSH;

    // Calculate room latent heat (RLH)
    const roomLatentHeatRlh = input.occupancy * peopleLatentHeat;

    // Calculate supply duct leakage factor
    // Note: Context uses hardcoded 5% for summer, not the constant
    const suppluDuctLeakageFactor = Math.round(roomLatentHeatRlh * 0.05);

    // Calculate outside air result for ERSH
    const conditionDifference = input.outside - input.room;
    const condtionOutSideRoomDifference = input.outsideGr - input.roomGr;
    const outSideAirResult = Math.round(
      outsideAirResult.maxResult * condtionOutSideRoomDifference * outSideAirBfErsh * outSideAirFactorErsh
    );

    // Calculate effective room latent heat (ERLH)
    const effectiveRoomLatentHeatErlh = roomLatentHeatRlh + suppluDuctLeakageFactor + outSideAirResult;

    // Calculate effective room total heat (ERTH)
    const effectiveRoomTotalHeatErthSummer = ershResult + effectiveRoomLatentHeatErlh;

    // Calculate outside latent heat subtotal
    const outsideLatentHeatSubTotal =
      outsideAirResult.outSideAirHeatLatentResult +
      outsideAirResult.outSideAirHeatSensibleResult +
      effectiveRoomTotalHeatErthSummer;

    // Calculate duct heat gain and dehumidification
    const ductHeatGainLeakLossDehumPipe = Math.round(
      (ductHeatGainLossHpPumpDehum / 100) * outsideLatentHeatSubTotal
    );

    // Calculate grand total heat
    const grandTotalHeat = Math.round(outsideLatentHeatSubTotal + ductHeatGainLeakLossDehumPipe);

    // Calculate TR (Tons of Refrigeration)
    const TR = grandTotalHeat / BTU_TO_TR;

    // Calculate effective sensible heat factor (ESHF)
    const effSensibleHeatFactorEshf = ershResult / effectiveRoomTotalHeatErthSummer;

    // Calculate dehumidification temperature rise
    const dehumTempRise = (1 - outSideAirBfRsh) * (input.room - (input.selected || selectedAdp));

    // Calculate dehumidification CFM
    const dehumiDifieldCfm = ershResult / (1.08 * dehumTempRise);

    // Calculate CFM per L
    const cfmLResult = dehumiDifieldCfm / 400;

    // Calculate dehumidification SL result
    const dehumSlResult = TR;

    // Calculate monsoon TR
    const monsoonTr = grandTotalHeat / input.size_sqrft;

    // Calculate dehumidification CFM result
    const dehCfmResult = dehumiDifieldCfm / input.size_sqrft;

    // Calculate CFM ACPH
    const cfmAcph = input.size_sqrft / TR;

    // Calculate reheat
    const reHeat = dehumiDifieldCfm / TR;

    return {
      solarGainResult,
      sumOfSolarGainResults,
      solarTransGainWallresult,
      sumOfSolarTransGainWallResults,
      internalHeatGainResult,
      transGainExceptWallResult,
      outsideAirResult,
      lightInternalHeatValue: internalHeatGainResult.lightInternalHeatValue,
      roomSensibleHeatRSH,
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP,
      SafetyFactor,
      ershResult,
      roomLatentHeatRlh,
      suppluDuctLeakageFactor,
      effectiveRoomLatentHeatErlh,
      effectiveRoomTotalHeatErthSummer,
      outsideLatentHeatSubTotal,
      ductHeatGainLeakLossDehumPipe,
      grandTotalHeat,
      TR,
      effSensibleHeatFactorEshf,
      dehumTempRise,
      dehumiDifieldCfm,
      cfmLResult,
      dehumSlResult,
      monsoonTr,
      dehCfmResult,
      cfmAcph,
      reHeat,
    };
  }

  /**
   * Calculate winter conditions
   */
  public calculateWinter(input: HvacInputData): HvacCalculationResult {
    const {
      gainExceptWallallGlassBtuWinter,
      partitionConstWinter,
      ceilingConstWinter,
      floorConstWinter,
      heatGainFromFanRshWinter,
      letantHeatductLeakageSafetyFactorErshWinter,
    } = HVAC_CONSTANTS;

    // Use winter constants for calculations
    const solarGainResult = this.calculateSolarGainResult(input, HVAC_CONSTANTS.solarGainGlassWinter);
    const sumOfSolarGainResults = Object.values(solarGainResult).reduce((sum, value) => sum + value, 0);

    const solarTransGainWallresult = this.calculateSolarTransGainWallResult(input, 'winter');
    const sumOfSolarTransGainWallResults = Object.values(solarTransGainWallresult).reduce((sum, value) => sum + value, 0);

    const internalHeatGainResult = this.calculateInternalHeatGainResult(input);

    const transGainExceptWallResult = this.calculateTransGainExceptWallResult(
      input,
      gainExceptWallallGlassBtuWinter,
      partitionConstWinter,
      ceilingConstWinter,
      floorConstWinter,
      'winter'
    );

    const outsideAirResult = this.calculateOutsideAirResult(input, 'winter');

    // Continue with winter-specific calculations...
    // (Similar to summer but with winter constants)
    const roomSensibleHeatRSH =
      internalHeatGainResult.internalHeatGainPeopleBtuResult +
      internalHeatGainResult.internalHeatGainLightBtuResult +
      internalHeatGainResult.internalHeatGainEqLoadBtuResult +
      transGainExceptWallResult.transGainExceptFloorHeatGainResult +
      transGainExceptWallResult.transGainExceptCeilingHeatGainResult +
      transGainExceptWallResult.transGainExceptPartitonHeatGainResult +
      transGainExceptWallResult.transGainExceptWallGlassHeatGainResult +
      sumOfSolarTransGainWallResults +
      sumOfSolarGainResults;

    const supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP = Math.round(
      heatGainFromFanRshWinter * (roomSensibleHeatRSH / 100)
    );

    const SafetyFactor = Math.round(HVAC_CONSTANTS.safetyFactorRsh * (roomSensibleHeatRSH / 100));

    const ershResult =
      outsideAirResult.outsideAirHeatGainResult +
      SafetyFactor +
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP +
      roomSensibleHeatRSH;

    const roomLatentHeatRlh = input.occupancy * HVAC_CONSTANTS.peopleLatentHeat;
    const suppluDuctLeakageFactor = Math.round(roomLatentHeatRlh * (letantHeatductLeakageSafetyFactorErshWinter / 100));

    const conditionDifference = input.outside - input.room;
    const condtionOutSideRoomDifference = input.outsideGr - input.roomGr;
    const outSideAirResult = Math.round(
      outsideAirResult.maxResult * condtionOutSideRoomDifference * HVAC_CONSTANTS.outSideAirBfErsh * HVAC_CONSTANTS.outSideAirFactorErsh
    );

    const effectiveRoomLatentHeatErlh = roomLatentHeatRlh + suppluDuctLeakageFactor + outSideAirResult;
    const effectiveRoomTotalHeatErthSummer = ershResult + effectiveRoomLatentHeatErlh;

    const outsideLatentHeatSubTotal =
      outsideAirResult.outSideAirHeatLatentResult +
      outsideAirResult.outSideAirHeatSensibleResult +
      effectiveRoomTotalHeatErthSummer;

    const ductHeatGainLeakLossDehumPipe = Math.round(
      (HVAC_CONSTANTS.ductHeatGainLossHpPumpDehum / 100) * outsideLatentHeatSubTotal
    );

    const grandTotalHeat = Math.round(outsideLatentHeatSubTotal + ductHeatGainLeakLossDehumPipe);
    const TR = grandTotalHeat / HVAC_CONSTANTS.BTU_TO_TR;
    const effSensibleHeatFactorEshf = ershResult / effectiveRoomTotalHeatErthSummer;
    const dehumTempRise = (1 - HVAC_CONSTANTS.outSideAirBfRsh) * (input.room - HVAC_CONSTANTS.selectedAdp);
    const dehumiDifieldCfm = ershResult / (1.08 * dehumTempRise);
    const cfmLResult = dehumiDifieldCfm / 400;
    const dehumSlResult = TR;
    const monsoonTr = grandTotalHeat / input.size_sqrft;
    const dehCfmResult = dehumiDifieldCfm / input.size_sqrft;
    const cfmAcph = input.size_sqrft / TR;
    const reHeat = dehumiDifieldCfm / TR;

    return {
      solarGainResult,
      sumOfSolarGainResults,
      solarTransGainWallresult,
      sumOfSolarTransGainWallResults,
      internalHeatGainResult,
      transGainExceptWallResult,
      outsideAirResult,
      lightInternalHeatValue: internalHeatGainResult.lightInternalHeatValue,
      roomSensibleHeatRSH,
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP,
      SafetyFactor,
      ershResult,
      roomLatentHeatRlh,
      suppluDuctLeakageFactor,
      effectiveRoomLatentHeatErlh,
      effectiveRoomTotalHeatErthSummer,
      outsideLatentHeatSubTotal,
      ductHeatGainLeakLossDehumPipe,
      grandTotalHeat,
      TR,
      effSensibleHeatFactorEshf,
      dehumTempRise,
      dehumiDifieldCfm,
      cfmLResult,
      dehumSlResult,
      monsoonTr,
      dehCfmResult,
      cfmAcph,
      reHeat,
    };
  }

  /**
   * Calculate monsoon conditions
   */
  public calculateMonsoon(input: HvacInputData): HvacCalculationResult {
    const {
      gainExceptWallallGlassBtuMonsoon,
      partitionConstMonsoon,
      ceilingConstMonsoon,
      floorConstMonsoon,
      heatGainFromFanRshMonsoon,
      letantHeatductLeakageSafetyFactorErshMonsoon,
    } = HVAC_CONSTANTS;

    // Use monsoon constants for calculations
    const solarGainResult = this.calculateSolarGainResult(input, HVAC_CONSTANTS.solarGainGlassMonsoon);
    const sumOfSolarGainResults = Object.values(solarGainResult).reduce((sum, value) => sum + value, 0);

    const solarTransGainWallresult = this.calculateSolarTransGainWallResult(input, 'monsoon');
    const sumOfSolarTransGainWallResults = Object.values(solarTransGainWallresult).reduce((sum, value) => sum + value, 0);

    const internalHeatGainResult = this.calculateInternalHeatGainResult(input);

    const transGainExceptWallResult = this.calculateTransGainExceptWallResult(
      input,
      gainExceptWallallGlassBtuMonsoon,
      partitionConstMonsoon,
      ceilingConstMonsoon,
      floorConstMonsoon,
      'monsoon'
    );

    const outsideAirResult = this.calculateOutsideAirResult(input, 'monsoon');

    // Continue with monsoon-specific calculations...
    // (Similar to summer but with monsoon constants)
    const roomSensibleHeatRSH =
      internalHeatGainResult.internalHeatGainPeopleBtuResult +
      internalHeatGainResult.internalHeatGainLightBtuResult +
      internalHeatGainResult.internalHeatGainEqLoadBtuResult +
      transGainExceptWallResult.transGainExceptFloorHeatGainResult +
      transGainExceptWallResult.transGainExceptCeilingHeatGainResult +
      transGainExceptWallResult.transGainExceptPartitonHeatGainResult +
      transGainExceptWallResult.transGainExceptWallGlassHeatGainResult +
      sumOfSolarTransGainWallResults +
      sumOfSolarGainResults;

    const supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP = Math.round(
      heatGainFromFanRshMonsoon * (roomSensibleHeatRSH / 100)
    );

    const SafetyFactor = Math.round(HVAC_CONSTANTS.safetyFactorRsh * (roomSensibleHeatRSH / 100));

    const ershResult =
      outsideAirResult.outsideAirHeatGainResult +
      SafetyFactor +
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP +
      roomSensibleHeatRSH;

    const roomLatentHeatRlh = input.occupancy * HVAC_CONSTANTS.peopleLatentHeat;
    const suppluDuctLeakageFactor = Math.round(roomLatentHeatRlh * (letantHeatductLeakageSafetyFactorErshMonsoon / 100));

    const conditionDifference = input.outside - input.room;
    const condtionOutSideRoomDifference = input.outsideGr - input.roomGr;
    const outSideAirResult = Math.round(
      outsideAirResult.maxResult * condtionOutSideRoomDifference * HVAC_CONSTANTS.outSideAirBfErsh * HVAC_CONSTANTS.outSideAirFactorErsh
    );

    const effectiveRoomLatentHeatErlh = roomLatentHeatRlh + suppluDuctLeakageFactor + outSideAirResult;
    const effectiveRoomTotalHeatErthSummer = ershResult + effectiveRoomLatentHeatErlh;

    const outsideLatentHeatSubTotal =
      outsideAirResult.outSideAirHeatLatentResult +
      outsideAirResult.outSideAirHeatSensibleResult +
      effectiveRoomTotalHeatErthSummer;

    const ductHeatGainLeakLossDehumPipe = Math.round(
      (HVAC_CONSTANTS.ductHeatGainLossHpPumpDehum / 100) * outsideLatentHeatSubTotal
    );

    const grandTotalHeat = Math.round(outsideLatentHeatSubTotal + ductHeatGainLeakLossDehumPipe);
    const TR = grandTotalHeat / HVAC_CONSTANTS.BTU_TO_TR;
    const effSensibleHeatFactorEshf = ershResult / effectiveRoomTotalHeatErthSummer;
    const dehumTempRise = (1 - HVAC_CONSTANTS.outSideAirBfRsh) * (input.room - HVAC_CONSTANTS.selectedAdp);
    const dehumiDifieldCfm = ershResult / (1.08 * dehumTempRise);
    const cfmLResult = dehumiDifieldCfm / 400;
    const dehumSlResult = TR;
    const monsoonTr = grandTotalHeat / input.size_sqrft;
    const dehCfmResult = dehumiDifieldCfm / input.size_sqrft;
    const cfmAcph = input.size_sqrft / TR;
    const reHeat = dehumiDifieldCfm / TR;

    return {
      solarGainResult,
      sumOfSolarGainResults,
      solarTransGainWallresult,
      sumOfSolarTransGainWallResults,
      internalHeatGainResult,
      transGainExceptWallResult,
      outsideAirResult,
      lightInternalHeatValue: internalHeatGainResult.lightInternalHeatValue,
      roomSensibleHeatRSH,
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP,
      SafetyFactor,
      ershResult,
      roomLatentHeatRlh,
      suppluDuctLeakageFactor,
      effectiveRoomLatentHeatErlh,
      effectiveRoomTotalHeatErthSummer,
      outsideLatentHeatSubTotal,
      ductHeatGainLeakLossDehumPipe,
      grandTotalHeat,
      TR,
      effSensibleHeatFactorEshf,
      dehumTempRise,
      dehumiDifieldCfm,
      cfmLResult,
      dehumSlResult,
      monsoonTr,
      dehCfmResult,
      cfmAcph,
      reHeat,
    };
  }

  /**
   * Calculate all conditions (summer, winter, monsoon)
   */
  public calculateAll(input: HvacInputData) {
    const results = {
      summer: this.calculateSummer(input),
      winter: this.calculateWinter(input),
      monsoon: this.calculateMonsoon(input),
    };
    
    // Apply 4-decimal precision formatting to all results
    return formatCalculationResults(results);
  }
}
