import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Line, G, Text as SvgText } from 'react-native-svg';

interface Planet {
  planet: string;
  house: number;
  sign: string;
}

interface KundaliChartProps {
  planets: Planet[];
  houses: number[]; // Sign numbers for each house 1-12
  colors: any;
  isDark: boolean;
}

const PLANET_ABBR: Record<string, { en: string; sa: string }> = {
  Sun: { en: 'Su', sa: 'सूर्य' },
  Moon: { en: 'Mo', sa: 'चन्द्र' },
  Mars: { en: 'Ma', sa: 'मंगल' },
  Mercury: { en: 'Me', sa: 'बुध' },
  Jupiter: { en: 'Ju', sa: 'गुरु' },
  Venus: { en: 'Ve', sa: 'शुक्र' },
  Saturn: { en: 'Sa', sa: 'शनि' },
  Rahu: { en: 'Ra', sa: 'राहु' },
  Ketu: { en: 'Ke', sa: 'केतु' },
  Uranus: { en: 'Ur', sa: 'अर' },
  Neptune: { en: 'Ne', sa: 'वर' },
  Pluto: { en: 'Pl', sa: 'यम' },
};

const KundaliChart: React.FC<KundaliChartProps> = ({ planets, houses, colors, isDark }) => {
  const { width } = useWindowDimensions();
  const CHART_SIZE = Math.min(width - 76, 360);
  const strokeColor = isDark ? '#D95D39' : '#C89B3C';
  const textColor = isDark ? colors.text : '#231F1A';
  const subTextColor = isDark ? colors.text + '99' : '#6E6456';
  const signColor = '#D95D39';

  const getPlanetsInHouse = (houseNum: number) => {
    return planets
      .filter((p) => p.house === houseNum)
      .map((p) => PLANET_ABBR[p.planet] || { en: p.planet.substring(0, 2), sa: '' });
  };

  const getHousePos = (houseNum: number) => {
    switch (houseNum) {
      case 1: return { x: 50, y: 24 };
      case 2: return { x: 25, y: 12 };
      case 3: return { x: 12, y: 25 };
      case 4: return { x: 25, y: 50 };
      case 5: return { x: 12, y: 75 };
      case 6: return { x: 25, y: 88 };
      case 7: return { x: 50, y: 76 };
      case 8: return { x: 75, y: 88 };
      case 9: return { x: 88, y: 75 };
      case 10: return { x: 75, y: 50 };
      case 11: return { x: 88, y: 25 };
      case 12: return { x: 75, y: 12 };
      default: return { x: 0, y: 0 };
    }
  };

  return (
    <View style={styles.container}>
      <Svg width={CHART_SIZE} height={CHART_SIZE} viewBox="0 0 100 100">
        {/* Outer Square */}
        <Path d="M 1 1 L 99 1 L 99 99 L 1 99 Z" fill="none" stroke={strokeColor} strokeWidth="1.2" />

        {/* Diagonals */}
        <Line x1="1" y1="1" x2="99" y2="99" stroke={strokeColor} strokeWidth="0.9" />
        <Line x1="99" y1="1" x2="1" y2="99" stroke={strokeColor} strokeWidth="0.9" />

        {/* Inner Diamond */}
        <Path d="M 50 1 L 1 50 L 50 99 L 99 50 Z" fill="none" stroke={strokeColor} strokeWidth="0.9" />

        {/* House Numbers & Bilingual Planet Labels */}
        {Array.from({ length: 12 }).map((_, i) => {
          const houseNum = i + 1;
          const pos = getHousePos(houseNum);
          const signNum = houses[i] || (((houses[0] || 1) + i - 1) % 12) + 1;
          const housePlanets = getPlanetsInHouse(houseNum);

          return (
            <G key={houseNum}>
              <SvgText
                x={pos.x}
                y={pos.y - 5}
                fill={signColor}
                fontSize="4.2"
                fontWeight="bold"
                textAnchor="middle"
              >
                {signNum}
              </SvgText>

              {housePlanets.slice(0, 3).map((p, idx) => (
                <G key={idx}>
                  <SvgText
                    x={pos.x}
                    y={pos.y + 1.5 + idx * 7}
                    fill={textColor}
                    fontSize="4.2"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {p.en}
                  </SvgText>
                  {p.sa ? (
                    <SvgText
                      x={pos.x}
                      y={pos.y + 5.2 + idx * 7}
                      fill={subTextColor}
                      fontSize="3.1"
                      textAnchor="middle"
                    >
                      {p.sa}
                    </SvgText>
                  ) : null}
                </G>
              ))}
            </G>
          );
        })}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
});

export default KundaliChart;
