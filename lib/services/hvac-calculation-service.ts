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
        solarGainGlass.nGlass * input.nGlass * (input.nGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainNEglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.neGlass * input.neGlass * (input.neGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainEglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.eGlass * input.eGlass * (input.eGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainSEglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.seGlass * input.seGlass * (input.seGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainSglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.sGlass * input.sGlass * (input.sGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainSWglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.swGlass * input.swGlass * (input.swGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainWglassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.wGlass * input.wGlass * (input.wGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainNWlassHeatResult: formatToFourDecimalsNumber(
        solarGainGlass.nwGlass * input.nwGlass * (input.nwGlassFactor ?? SunGainGlassFactor)
      ),
      solarGainSkyLight: formatToFourDecimalsNumber(
        solarGainGlass.skylight * input.skyLight * (input.skyLightFactor ?? SunGainGlassFactor)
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
      solarTransGainWallNglassHeatResult: formatToFourDecimalsNumber(
        input.nTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.nGlass) + adjustedConditionDiff) *
          (input.nWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallNEglassHeatResult: formatToFourDecimalsNumber(
        input.neTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.neGlass) + adjustedConditionDiff) *
          (input.neWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallEglassHeatResult: formatToFourDecimalsNumber(
        input.eTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.eGlass) + adjustedConditionDiff) *
          (input.eWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallSEglassHeatResult: formatToFourDecimalsNumber(
        input.seTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.seGlass) + adjustedConditionDiff) *
          (input.seWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallSglassHeatResult: formatToFourDecimalsNumber(
        input.sTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.sGlass) + adjustedConditionDiff) *
          (input.sWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallSWglassHeatResult: formatToFourDecimalsNumber(
        input.swTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.swGlass) + adjustedConditionDiff) *
          (input.swWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallWglassHeatResult: formatToFourDecimalsNumber(
        input.wTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.wGlass) + adjustedConditionDiff) *
          (input.wWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallNWlassHeatResult: formatToFourDecimalsNumber(
        input.nwTransGainWallGlass *
          (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.nwGlass) + adjustedConditionDiff) *
          (input.nwWallFactor ?? solarWallGainBtu)
      ),
      solarTransGainWallRoofSunResult: formatToFourDecimalsNumber(
        input.roofSun * (getAdjustedTempDiff(SOLAR_TRANS_GAIN_WALL_TEMP_DIFFS.roofSun) + adjustedConditionDiff) * (input.roofSunFactor ?? roofSun)
      ),
      solarTransGainWallRoofShadedResult: formatToFourDecimalsNumber(
        input.roofShaded * 31 * (input.roofShadedFactor ?? solarWallGainBtu)
      ),
    };
  }

  /**
   * Calculate internal heat gain results
   */
  private calculateInternalHeatGainResult(input: HvacInputData): InternalHeatGainResult {
    const { peopleSensibleHeat, peopleLatentHeat, internalGainlightMid, lightEquipInternalGainFac } = HVAC_CONSTANTS;

    const internalHeatGainPeopleBtuResult = formatToFourDecimalsNumber(input.occupancy * peopleSensibleHeat);
    
    // Calculate lighting internal heat value (intermediate calculation)
    const lightInternalHeatValue = formatToFourDecimalsNumber(input.size_sqrft * input.lighting); // lighting (W/sq ft) × area (sq ft) = total watts
    
    const internalHeatGainLightBtuResult = formatToFourDecimalsNumber(
      lightInternalHeatValue * internalGainlightMid * lightEquipInternalGainFac
    );

    const internalHeatGainEquLoadBtuValue = formatToFourDecimalsNumber(input.eqLoad * 1000);
    const internalHeatGainEqLoadBtuResult = formatToFourDecimalsNumber(internalHeatGainEquLoadBtuValue * lightEquipInternalGainFac);

    // Add direct sensible and latent heat inputs
    const directSensibleHeat = formatToFourDecimalsNumber(input.sensibleHeat || 0);
    const directLatentHeat = formatToFourDecimalsNumber(input.latentHeat || 0);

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

    const transGainExceptWallAllGlassTempDiff = formatToFourDecimalsNumber(conditionDifference);
    const transGainExceptWallGlassHeatGainResult = formatToFourDecimalsNumber(
      totalSolarGain * transGainExceptWallAllGlassTempDiff * (input.allGlassFactor ?? gainExceptWallallGlassBtu)
    );

    const transGainExceptWallPartitionTempDiff = formatToFourDecimalsNumber(conditionDifference - PARTITION_TEMP_DIFF);
    const transGainExceptPartitonHeatGainResult = formatToFourDecimalsNumber(
      input.partition * transGainExceptWallPartitionTempDiff * (input.partitionFactor ?? partitionConst)
    );

    const transGainExceptCeilingHeatGainResult = formatToFourDecimalsNumber(
      input.size_sqrft * (conditionDifference - CEILING_FLOOR_TEMP_DIFF) * (input.ceilingFactor ?? ceilingConst)
    );

    const transGainExceptFloorHeatGainResult = formatToFourDecimalsNumber(
      input.size_sqrft * (conditionDifference - CEILING_FLOOR_TEMP_DIFF) * (input.floorFactor ?? floorConst)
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

    const outSideAirVentilationPerson = formatToFourDecimalsNumber(input.occupancy * input.freshAir);
    const outSideAirVentilationAirChange = formatToFourDecimalsNumber((input.size_cuft / 60) * input.AirChange);
    const maxResult = formatToFourDecimalsNumber(Math.max(outSideAirVentilationPerson, outSideAirVentilationAirChange));

    const outsideAirHeatGainResult = formatToFourDecimalsNumber(
      maxResult * conditionDifference * outSideAirBfRsh * outSideFactorRsh
    );

    const outSideAirHeatSensibleResult = formatToFourDecimalsNumber(
      maxResult * conditionDifference * (1 - outSideAirBfRsh) * outSideFactorRsh
    );

    const outSideAirHeatLatentResult = formatToFourDecimalsNumber(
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
    const sumOfSolarGainResults = formatToFourDecimalsNumber(Object.values(solarGainResult).reduce((sum, value) => sum + value, 0));

    // Calculate solar trans gain wall results
    const solarTransGainWallresult = this.calculateSolarTransGainWallResult(input, 'summer');
    const sumOfSolarTransGainWallResults = formatToFourDecimalsNumber(Object.values(solarTransGainWallresult).reduce((sum, value) => sum + value, 0));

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
    const roomSensibleHeatRSH = formatToFourDecimalsNumber(
      internalHeatGainResult.internalHeatGainPeopleBtuResult +
      internalHeatGainResult.internalHeatGainLightBtuResult +
      internalHeatGainResult.internalHeatGainEqLoadBtuResult +
      transGainExceptWallResult.transGainExceptFloorHeatGainResult +
      transGainExceptWallResult.transGainExceptCeilingHeatGainResult +
      transGainExceptWallResult.transGainExceptPartitonHeatGainResult +
      transGainExceptWallResult.transGainExceptWallGlassHeatGainResult +
      sumOfSolarTransGainWallResults +
      sumOfSolarGainResults
    );

    // Calculate supply duct heat gain and fan HP
    const supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP = formatToFourDecimalsNumber(
      heatGainFromFanRsh * (roomSensibleHeatRSH / 100)
    );

    // Calculate safety factor
    const SafetyFactor = formatToFourDecimalsNumber(safetyFactorRsh * (roomSensibleHeatRSH / 100));

    // Calculate ERSH (Effective Room Sensible Heat)
    const ershResult = formatToFourDecimalsNumber(
      outsideAirResult.outsideAirHeatGainResult +
      SafetyFactor +
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP +
      roomSensibleHeatRSH
    );

    // Calculate room latent heat (RLH)
    const roomLatentHeatRlh = formatToFourDecimalsNumber(input.occupancy * peopleLatentHeat);

    // Calculate supply duct leakage factor
    // Note: Context uses hardcoded 5% for summer, not the constant
    const suppluDuctLeakageFactor = formatToFourDecimalsNumber(roomLatentHeatRlh * 0.05);

    const condtionOutSideRoomDifference = input.outsideGr - input.roomGr;
    const outSideAirResult = formatToFourDecimalsNumber(
      outsideAirResult.maxResult * condtionOutSideRoomDifference * outSideAirBfErsh * outSideAirFactorErsh
    );
    const effectiveRoomLatentHeatErlh = formatToFourDecimalsNumber(roomLatentHeatRlh + suppluDuctLeakageFactor + outSideAirResult);

    // Calculate effective room total heat (ERTH)
    const effectiveRoomTotalHeatErthSummer = formatToFourDecimalsNumber(ershResult + effectiveRoomLatentHeatErlh);

    // Calculate outside latent heat subtotal
    const outsideLatentHeatSubTotal = formatToFourDecimalsNumber(
      outsideAirResult.outSideAirHeatLatentResult +
      outsideAirResult.outSideAirHeatSensibleResult +
      effectiveRoomTotalHeatErthSummer
    );

    // Calculate duct heat gain and dehumidification
    const ductHeatGainLeakLossDehumPipe = formatToFourDecimalsNumber(
      (ductHeatGainLossHpPumpDehum / 100) * outsideLatentHeatSubTotal
    );

    // Calculate grand total heat
    const grandTotalHeat = formatToFourDecimalsNumber(outsideLatentHeatSubTotal + ductHeatGainLeakLossDehumPipe);

    // Calculate TR (Tons of Refrigeration)
    const TR = formatToFourDecimalsNumber(grandTotalHeat / BTU_TO_TR);

    // Calculate effective sensible heat factor (ESHF)
    const effSensibleHeatFactorEshf = formatToFourDecimalsNumber(ershResult / effectiveRoomTotalHeatErthSummer);

    // Calculate dehumidification temperature rise
    const dehumTempRise = formatToFourDecimalsNumber((1 - outSideAirBfRsh) * (input.room - (input.selected || selectedAdp)));

    // Calculate dehumidification CFM
    const dehumiDifieldCfm = formatToFourDecimalsNumber(ershResult / (1.08 * dehumTempRise));

    // Calculate CFM per L
    const cfmLResult = formatToFourDecimalsNumber(dehumiDifieldCfm / 400);

    // Calculate dehumidification SL result
    const dehumSlResult = formatToFourDecimalsNumber(TR);

    // Calculate monsoon TR
    const monsoonTr = formatToFourDecimalsNumber(grandTotalHeat / input.size_sqrft);

    // Calculate dehumidification CFM result
    const dehCfmResult = formatToFourDecimalsNumber(dehumiDifieldCfm / input.size_sqrft);

    // Calculate CFM ACPH
    const cfmAcph = formatToFourDecimalsNumber(input.size_sqrft / TR);

    // Calculate reheat
    const reHeat = formatToFourDecimalsNumber(dehumiDifieldCfm / TR);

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
    const sumOfSolarGainResults = formatToFourDecimalsNumber(Object.values(solarGainResult).reduce((sum, value) => sum + value, 0));

    const solarTransGainWallresult = this.calculateSolarTransGainWallResult(input, 'winter');
    const sumOfSolarTransGainWallResults = formatToFourDecimalsNumber(Object.values(solarTransGainWallresult).reduce((sum, value) => sum + value, 0));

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
    const roomSensibleHeatRSH = formatToFourDecimalsNumber(
      internalHeatGainResult.internalHeatGainPeopleBtuResult +
      internalHeatGainResult.internalHeatGainLightBtuResult +
      internalHeatGainResult.internalHeatGainEqLoadBtuResult +
      transGainExceptWallResult.transGainExceptFloorHeatGainResult +
      transGainExceptWallResult.transGainExceptCeilingHeatGainResult +
      transGainExceptWallResult.transGainExceptPartitonHeatGainResult +
      transGainExceptWallResult.transGainExceptWallGlassHeatGainResult +
      sumOfSolarTransGainWallResults +
      sumOfSolarGainResults
    );

    const supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP = formatToFourDecimalsNumber(
      heatGainFromFanRshWinter * (roomSensibleHeatRSH / 100)
    );

    const SafetyFactor = formatToFourDecimalsNumber(HVAC_CONSTANTS.safetyFactorRsh * (roomSensibleHeatRSH / 100));

    const ershResult = formatToFourDecimalsNumber(
      outsideAirResult.outsideAirHeatGainResult +
      SafetyFactor +
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP +
      roomSensibleHeatRSH
    );

    const roomLatentHeatRlh = formatToFourDecimalsNumber(input.occupancy * HVAC_CONSTANTS.peopleLatentHeat);
    const suppluDuctLeakageFactor = formatToFourDecimalsNumber(roomLatentHeatRlh * (letantHeatductLeakageSafetyFactorErshWinter / 100));

    const condtionOutSideRoomDifference = input.roomWinterGr && input.outsideWinterGr ? input.outsideWinterGr - input.roomWinterGr : 0;
    const outSideAirResult = formatToFourDecimalsNumber(
      outsideAirResult.maxResult * condtionOutSideRoomDifference * HVAC_CONSTANTS.outSideAirBfErsh * HVAC_CONSTANTS.outSideAirFactorErsh
    );

    const effectiveRoomLatentHeatErlh = formatToFourDecimalsNumber(roomLatentHeatRlh + suppluDuctLeakageFactor + outSideAirResult);
    const effectiveRoomTotalHeatErthSummer = formatToFourDecimalsNumber(ershResult + effectiveRoomLatentHeatErlh);

    const outsideLatentHeatSubTotal = formatToFourDecimalsNumber(
      outsideAirResult.outSideAirHeatSensibleResult +
      effectiveRoomTotalHeatErthSummer
    );

    const ductHeatGainLeakLossDehumPipe = formatToFourDecimalsNumber(
      (HVAC_CONSTANTS.ductHeatGainLossHpPumpDehum / 100) * outsideLatentHeatSubTotal
    );

    const grandTotalHeat = formatToFourDecimalsNumber(outsideLatentHeatSubTotal + ductHeatGainLeakLossDehumPipe);
    const TR = formatToFourDecimalsNumber(grandTotalHeat / HVAC_CONSTANTS.BTU_TO_TR * 3.51);
    const effSensibleHeatFactorEshf = formatToFourDecimalsNumber(ershResult / effectiveRoomTotalHeatErthSummer);
    const dehumTempRise = formatToFourDecimalsNumber((1 - HVAC_CONSTANTS.outSideAirBfRsh) * (input.room - HVAC_CONSTANTS.selectedAdp));
    const dehumiDifieldCfm = formatToFourDecimalsNumber(ershResult / (1.08 * dehumTempRise));
    const cfmLResult = formatToFourDecimalsNumber(dehumiDifieldCfm / 400);
    const dehumSlResult = formatToFourDecimalsNumber(TR);
    const monsoonTr = formatToFourDecimalsNumber(grandTotalHeat / input.size_sqrft);
    const dehCfmResult = formatToFourDecimalsNumber(dehumiDifieldCfm / input.size_sqrft);
    const cfmAcph = formatToFourDecimalsNumber(input.size_sqrft / TR);
    const reHeat = formatToFourDecimalsNumber(dehumiDifieldCfm / TR);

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
    const sumOfSolarGainResults = formatToFourDecimalsNumber(Object.values(solarGainResult).reduce((sum, value) => sum + value, 0));

    const solarTransGainWallresult = this.calculateSolarTransGainWallResult(input, 'monsoon');
    const sumOfSolarTransGainWallResults = formatToFourDecimalsNumber(Object.values(solarTransGainWallresult).reduce((sum, value) => sum + value, 0));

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
    const roomSensibleHeatRSH = formatToFourDecimalsNumber(
      internalHeatGainResult.internalHeatGainPeopleBtuResult +
      internalHeatGainResult.internalHeatGainLightBtuResult +
      internalHeatGainResult.internalHeatGainEqLoadBtuResult +
      transGainExceptWallResult.transGainExceptFloorHeatGainResult +
      transGainExceptWallResult.transGainExceptCeilingHeatGainResult +
      transGainExceptWallResult.transGainExceptPartitonHeatGainResult +
      transGainExceptWallResult.transGainExceptWallGlassHeatGainResult +
      sumOfSolarTransGainWallResults +
      sumOfSolarGainResults
    );

    const supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP = formatToFourDecimalsNumber(
      heatGainFromFanRshMonsoon * (roomSensibleHeatRSH / 100)
    );

    const SafetyFactor = formatToFourDecimalsNumber(HVAC_CONSTANTS.safetyFactorRsh * (roomSensibleHeatRSH / 100));

    const ershResult = formatToFourDecimalsNumber(
      outsideAirResult.outsideAirHeatGainResult +
      SafetyFactor +
      supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP +
      roomSensibleHeatRSH
    );

    const roomLatentHeatRlh = formatToFourDecimalsNumber(input.occupancy * HVAC_CONSTANTS.peopleLatentHeat);
    const suppluDuctLeakageFactor = formatToFourDecimalsNumber(roomLatentHeatRlh * (letantHeatductLeakageSafetyFactorErshMonsoon / 100));
    const condtionOutSideRoomDifference = input.outsideMonsoonGr - input.roomMonsoonGr;
    const outSideAirResult = formatToFourDecimalsNumber(
      outsideAirResult.maxResult * condtionOutSideRoomDifference * HVAC_CONSTANTS.outSideAirBfErsh * HVAC_CONSTANTS.outSideAirFactorErsh
    );

    const effectiveRoomLatentHeatErlh = formatToFourDecimalsNumber(roomLatentHeatRlh + suppluDuctLeakageFactor + outSideAirResult);
    const effectiveRoomTotalHeatErthSummer = formatToFourDecimalsNumber(ershResult + effectiveRoomLatentHeatErlh);

    const outsideLatentHeatSubTotal = formatToFourDecimalsNumber(
      outsideAirResult.outSideAirHeatSensibleResult +
      effectiveRoomTotalHeatErthSummer
    );

    const ductHeatGainLeakLossDehumPipe = formatToFourDecimalsNumber(
      (HVAC_CONSTANTS.ductHeatGainLossHpPumpDehum / 100) * outsideLatentHeatSubTotal
    );

    const grandTotalHeat = formatToFourDecimalsNumber(outsideLatentHeatSubTotal + ductHeatGainLeakLossDehumPipe);

    const TR = formatToFourDecimalsNumber(grandTotalHeat / HVAC_CONSTANTS.BTU_TO_TR + 1);
    const effSensibleHeatFactorEshf = formatToFourDecimalsNumber(ershResult / effectiveRoomTotalHeatErthSummer);
    const dehumTempRise = formatToFourDecimalsNumber((1 - HVAC_CONSTANTS.outSideAirBfRsh) * (input.room - HVAC_CONSTANTS.selectedAdp));
    const dehumiDifieldCfm = formatToFourDecimalsNumber(ershResult / (1.08 * dehumTempRise));
    const cfmLResult = formatToFourDecimalsNumber(dehumiDifieldCfm / 400);
    const dehumSlResult = formatToFourDecimalsNumber(TR);
    const monsoonTr = formatToFourDecimalsNumber(grandTotalHeat / input.size_sqrft);
    const dehCfmResult = formatToFourDecimalsNumber(dehumiDifieldCfm / input.size_sqrft);
    const cfmAcph = formatToFourDecimalsNumber(input.size_sqrft / TR);
    const reHeat = formatToFourDecimalsNumber(dehumiDifieldCfm / TR);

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
