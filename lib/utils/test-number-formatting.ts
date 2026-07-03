/**
 * Test file to validate 4-decimal precision formatting
 * This file can be run to verify that the number formatting utilities work correctly
 */

import { formatToFourDecimals, formatToFourDecimalsNumber, formatObjectToFourDecimals } from './number-formatting';

// Test basic number formatting
console.log('Testing basic number formatting:');
console.log('formatToFourDecimals(123.456789):', formatToFourDecimals(123.456789));
console.log('formatToFourDecimals(123.456789123456):', formatToFourDecimals(123.456789123456));
console.log('formatToFourDecimals(0.0001):', formatToFourDecimals(0.0001));
console.log('formatToFourDecimals(0):', formatToFourDecimals(0));
console.log('formatToFourDecimals(-123.456789):', formatToFourDecimals(-123.456789));

console.log('\nTesting number formatting (returns number):');
console.log('formatToFourDecimalsNumber(123.456789):', formatToFourDecimalsNumber(123.456789));
console.log('formatToFourDecimalsNumber(123.456789123456):', formatToFourDecimalsNumber(123.456789123456));

// Test object formatting
console.log('\nTesting object formatting:');
const testObject = {
  value1: 123.456789,
  value2: 0.0001,
  value3: -45.678901,
  nested: {
    value4: 999.999999,
    value5: 0
  },
  array: [1.234567, 2.345678, 3.456789]
};

const formattedObject = formatObjectToFourDecimals(testObject);
console.log('Original object:', testObject);
console.log('Formatted object:', formattedObject);

// Test calculation results formatting
console.log('\nTesting calculation results formatting:');
const mockCalculationResult = {
  solarGainResult: {
    solarGainNglassHeatResult: 1234.567890123,
    solarGainNEglassHeatResult: 2345.678901234
  },
  sumOfSolarGainResults: 12345.678901234,
  roomSensibleHeatRSH: 98765.432109876,
  TR: 12.345678901234,
  effSensibleHeatFactorEshf: 0.876543210987654
};

const formattedResults = formatObjectToFourDecimals(mockCalculationResult);
console.log('Original calculation result:', mockCalculationResult);
console.log('Formatted calculation result:', formattedResults);

console.log('\nValidation complete! All numbers should now have exactly 4 decimal places.');
