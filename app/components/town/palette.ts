// Town colours for the two looks: a bright harbour day and a warm dusk with lit windows.
// Both are built round the site's blue (#2b77e7). The day/dusk choice is shared with the arcade.

import { useTheme } from '../map/theme';

export interface TownPalette {
    backdrop: string;
    sky: string;
    groundLight: string;
    hemiIntensity: number;
    sun: string;
    sunIntensity: number;
    fog: string;
    grass: string;
    grassDark: string;
    grassLight: string;
    paving: string;
    pavingEdge: string;
    sand: string;
    sandDark: string;
    cliff: string;
    water: string;
    waterLight: string;
    foam: string;
    wood: string;
    woodDark: string;
    stone: string;
    trunk: string;
    leaf: string;
    leafDark: string;
    leafLight: string;
    jacaranda: string;
    roofRed: string;
    roofSlate: string;
    roofGreen: string;
    window: string;
    /** Emissive strength of windows and lamps: 0 in the day. */
    glow: number;
    glowColor: string;
    ink: string;
    blue: string;
    white: string;
}

const day: TownPalette = {
    backdrop: 'linear-gradient(180deg, #a9d4ff 0%, #d9ecff 55%, #f3f8ff 100%)',
    sky: '#cfe6ff',
    groundLight: '#9fc58a',
    hemiIntensity: 1.25,
    sun: '#fff3dc',
    sunIntensity: 2.4,
    fog: '#d8ebff',
    grass: '#8fcf6f',
    grassDark: '#74b95a',
    grassLight: '#b3e08f',
    paving: '#efe3c8',
    pavingEdge: '#d8c7a2',
    sand: '#f4e3b2',
    sandDark: '#e3cc8f',
    cliff: '#b99a74',
    water: '#4aa6f2',
    waterLight: '#8ccaff',
    foam: '#eaf6ff',
    wood: '#b9835a',
    woodDark: '#8c5f3f',
    stone: '#d7d5cf',
    trunk: '#8d6446',
    leaf: '#5daf5a',
    leafDark: '#3e8f4e',
    leafLight: '#86c46a',
    jacaranda: '#a585e0',
    roofRed: '#c8634a',
    roofSlate: '#5d6b86',
    roofGreen: '#4e8f74',
    window: '#a9d3ff',
    glow: 0,
    glowColor: '#ffd98a',
    ink: '#1d2235',
    blue: '#2b77e7',
    white: '#ffffff',
};

const dusk: TownPalette = {
    backdrop: 'linear-gradient(180deg, #343c7a 0%, #8a6fa8 50%, #f3a98a 100%)',
    sky: '#9a8fd0',
    groundLight: '#4a5a6a',
    hemiIntensity: 0.95,
    sun: '#ffc9a0',
    sunIntensity: 1.6,
    fog: '#a88fb5',
    grass: '#6aa45e',
    grassDark: '#548c4c',
    grassLight: '#86b86c',
    paving: '#dccbb0',
    pavingEdge: '#bca88a',
    sand: '#e5cfa0',
    sandDark: '#cdb27c',
    cliff: '#97795c',
    water: '#4a7fd4',
    waterLight: '#7aa3ea',
    foam: '#d8e4ff',
    wood: '#a6744f',
    woodDark: '#7a5136',
    stone: '#c3bfc6',
    trunk: '#7a5640',
    leaf: '#4f9452',
    leafDark: '#367a48',
    leafLight: '#73aa60',
    jacaranda: '#9576d6',
    roofRed: '#b4553f',
    roofSlate: '#4e5a76',
    roofGreen: '#437d66',
    window: '#ffd98a',
    glow: 1.6,
    glowColor: '#ffcf70',
    ink: '#1d2235',
    blue: '#2b77e7',
    white: '#ffffff',
};

export function useTownPalette(): TownPalette {
    return useTheme() === 'day' ? day : dusk;
}
