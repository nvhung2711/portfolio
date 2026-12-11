// Town colours for the two looks: a soft harbour day and a night with lit windows.
// Both are built round the site's blue (#2b77e7). The day/night choice is shared with the arcade.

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
    backdrop: 'linear-gradient(180deg, #9cc4ec 0%, #c6dcf2 55%, #e4edf7 100%)',
    sky: '#c2d9f2',
    groundLight: '#9fc58a',
    hemiIntensity: 1.0,
    sun: '#fff0d6',
    sunIntensity: 1.9,
    fog: '#cadcf0',
    grass: '#84c068',
    grassDark: '#6cab55',
    grassLight: '#a2d082',
    paving: '#e2d5b8',
    pavingEdge: '#cbb994',
    sand: '#e9d6a3',
    sandDark: '#d6bd82',
    cliff: '#b99a74',
    water: '#3f97e0',
    waterLight: '#7bb9ee',
    foam: '#dceaf7',
    wood: '#b9835a',
    woodDark: '#8c5f3f',
    stone: '#cac7c0',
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

const night: TownPalette = {
    backdrop: 'linear-gradient(180deg, #1f2757 0%, #3d4a86 55%, #6c74b0 100%)',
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
    return useTheme() === 'day' ? day : night;
}
