import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import type { FeatureCollection } from 'geojson';
import { generateMockData, getCountyData, type CountyData } from '../services/dataService';
import { getColorForRatio } from '../utils/colorMapper';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in react-leaflet (if needed)
// This is only needed if using markers, which we're not currently using

export default function CountyMap(): JSX.Element {
  const [geoJsonData, setGeoJsonData] = useState<FeatureCollection | null>(null);
  const [countyData, setCountyData] = useState<Map<string, CountyData>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch US counties GeoJSON from a public CDN
    // Using a reliable source for US county boundaries
    fetch('https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then((data: FeatureCollection) => {
        if (data.type !== 'FeatureCollection' || !data.features) {
          throw new Error('Invalid GeoJSON format');
        }
        
        setGeoJsonData(data);
        
        // Extract county IDs from GeoJSON
        // The plotly dataset uses FIPS codes in the id field
        const countyIds: string[] = [];
        data.features.forEach((feature) => {
          if (feature.properties) {
            // Try different possible ID fields (FIPS code is most common)
            const id = 
              String(feature.properties.id || '') ||
              (feature.properties.GEO_ID as string) ||
              ((feature.properties.STATE as string) || '') + ((feature.properties.COUNTY as string) || '') ||
              (feature.properties.NAME as string) ||
              '';
            if (id) {
              countyIds.push(id);
            }
          }
        });
        
        // Generate mock data for all counties
        const mockData = generateMockData(countyIds);
        setCountyData(mockData);
        
        setLoading(false);
      })
      .catch((error) => {
        console.error('Error loading GeoJSON:', error);
        setError(error instanceof Error ? error.message : 'Failed to load map data');
        setLoading(false);
      });
  }, []);

  const getCountyStyle = (feature?: { properties?: { [key: string]: unknown } }) => {
    if (!feature || !feature.properties) {
      return {
        fillColor: '#ccc',
        weight: 1,
        opacity: 1,
        color: 'white',
        fillOpacity: 0.7,
      };
    }

    // Get county ID (prioritize FIPS code from id field)
    const countyId =
      String(feature.properties.id || '') ||
      (feature.properties.GEO_ID as string) ||
      ((feature.properties.STATE as string) || '') + ((feature.properties.COUNTY as string) || '') ||
      (feature.properties.NAME as string) ||
      '';

    const data = getCountyData(countyId, countyData);
    
    if (!data) {
      return {
        fillColor: '#ccc',
        weight: 1,
        opacity: 1,
        color: 'white',
        fillOpacity: 0.3,
      };
    }

    // Recalculate ratio from monthly rent and price to ensure accuracy
    const calculatedRatio = data.rent / data.price;
    const color = getColorForRatio(calculatedRatio);

    return {
      fillColor: color,
      weight: 1,
      opacity: 1,
      color: 'white',
      fillOpacity: 0.7,
    };
  };

  const onEachCounty = (feature: { properties?: { [key: string]: unknown } }, layer: L.Layer) => {
    if (!feature.properties) return;

    const countyId =
      String(feature.properties.id || '') ||
      (feature.properties.GEO_ID as string) ||
      ((feature.properties.STATE as string) || '') + ((feature.properties.COUNTY as string) || '') ||
      (feature.properties.NAME as string) ||
      '';

    const data = getCountyData(countyId, countyData);
    const countyName = (feature.properties.NAME as string) || 'Unknown County';

    if (data) {
      // Recalculate ratio from monthly rent and price to ensure accuracy
      const calculatedRatio = data.rent / data.price;
      
      // Tooltip content for hover
      const tooltipContent = `
        <div style="font-family: Arial, sans-serif; font-size: 12px; line-height: 1.4;">
          <div style="font-weight: bold; margin-bottom: 6px; font-size: 13px;">${countyName}</div>
          <div style="margin: 3px 0;"><strong>Average Rent:</strong> $${data.rent.toLocaleString()}</div>
          <div style="margin: 3px 0;"><strong>Average Sale Price:</strong> $${data.price.toLocaleString()}</div>
          <div style="margin: 3px 0;"><strong>Rent/Price Ratio:</strong> ${(calculatedRatio * 100).toFixed(2)}%</div>
        </div>
      `;

      // Popup content for click
      const popupContent = `
        <div style="font-family: Arial, sans-serif;">
          <h3 style="margin: 0 0 10px 0;">${countyName}</h3>
          <p style="margin: 5px 0;"><strong>Average Rent:</strong> $${data.rent.toLocaleString()}/month</p>
          <p style="margin: 5px 0;"><strong>Average Sale Price:</strong> $${data.price.toLocaleString()}</p>
          <p style="margin: 5px 0;"><strong>Rent/Price Ratio:</strong> ${(calculatedRatio * 100).toFixed(2)}%</p>
        </div>
      `;

      // Bind tooltip for hover (permanent, follows mouse)
      layer.bindTooltip(tooltipContent, {
        permanent: false,
        direction: 'auto',
        className: 'county-tooltip',
        offset: [0, -5],
      });

      // Bind popup for click
      layer.bindPopup(popupContent);
    } else {
      const noDataTooltip = `<div style="font-family: Arial, sans-serif;"><strong>${countyName}</strong><br/>No data available</div>`;
      layer.bindTooltip(noDataTooltip, {
        permanent: false,
        direction: 'auto',
        className: 'county-tooltip',
      });
      layer.bindPopup(`<div><strong>${countyName}</strong><br/>No data available</div>`);
    }
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '18px',
      }}>
        Loading map data...
      </div>
    );
  }

  if (error || !geoJsonData) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '18px',
        color: 'red',
        padding: '20px',
      }}>
        <p>Error loading map data: {error || 'Unknown error'}</p>
        <button 
          onClick={() => window.location.reload()}
          style={{
            marginTop: '20px',
            padding: '10px 20px',
            fontSize: '16px',
            cursor: 'pointer',
          }}
        >
          Refresh Page
        </button>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', width: '100%', position: 'relative' }}>
      <MapContainer
        center={[39.8283, -98.5795]} // Center of US
        zoom={4}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          data={geoJsonData}
          style={getCountyStyle}
          onEachFeature={onEachCounty}
        />
      </MapContainer>
    </div>
  );
}

