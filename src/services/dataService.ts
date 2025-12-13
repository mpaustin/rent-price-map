export interface CountyData {
  countyId: string;
  rent: number;
  price: number;
  ratio: number;
}

/**
 * Generates mock rent and property value data for counties
 * @param countyIds Array of county identifiers (FIPS codes or names)
 * @returns Map of county ID to CountyData
 */
export function generateMockData(countyIds: string[]): Map<string, CountyData> {
  const data = new Map<string, CountyData>();
  
  countyIds.forEach((countyId) => {
    // Generate realistic random values
    // Monthly rent: $500 - $3000
    const monthlyRent = 500 + Math.random() * 2500;
    
    // Property value: $100k - $1M
    const propertyValue = 100000 + Math.random() * 900000;
    
    // Calculate rent/price ratio (monthly rent / property value)
    const ratio = monthlyRent / propertyValue;
    
    data.set(countyId, {
      countyId,
      rent: Math.round(monthlyRent),
      price: Math.round(propertyValue),
      ratio: ratio,
    });
  });
  
  return data;
}

/**
 * Gets county data for a specific county ID
 */
export function getCountyData(
  countyId: string,
  dataMap: Map<string, CountyData>
): CountyData | undefined {
  return dataMap.get(countyId);
}

