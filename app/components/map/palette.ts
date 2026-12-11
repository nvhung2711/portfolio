// Map colour themes, both built around the site's blue (#2b77e7).
// "night" is a deeper, painterly look; "day" is a soft, sunny toy-like look.

export type ThemeId = 'night' | 'day';

export interface Palette {
    blue: string;
    blueDark: string;
    blueLight: string;
    blueMist: string;
    white: string;
    cream: string;
    grass: string;
    grassDeep: string;
    grassLight: string;
    clearing: string;
    lane: string;
    laneEdge: string;
    sand: string;
    water: string;
    waterDeep: string;
    foam: string;
    earth: string;
    earthDark: string;
    leaf: string;
    leafDark: string;
    trunk: string;
    stone: string;
    stoneDark: string;
    tallGrass: string;
    wood: string;
    flame: string;
    ink: string;
    rival: string;
    rivalDark: string;
    rivalLight: string;
    /** Health bar fills: own side and the opposing side. */
    hpHome: string;
    hpRival: string;
    /** Lighting and atmosphere */
    sky: string;
    groundLight: string;
    sun: string;
    sunIntensity: number;
    hemiIntensity: number;
    fog: string;
    /** CSS background behind the board */
    backdrop: string;
}

const day: Palette = {
    blue: '#2b77e7',
    blueDark: '#1d5bbf',
    blueLight: '#8ab8ff',
    blueMist: '#d2e4ff',
    white: '#ffffff',
    cream: '#fbf7ee',
    grass: '#98cc7c',
    grassDeep: '#84bf6a',
    grassLight: '#acd892',
    clearing: '#b9dba0',
    lane: '#e6d6ab',
    laneEdge: '#d4bf8a',
    sand: '#e9d9aa',
    water: '#3f95e4',
    waterDeep: '#2b77e7',
    foam: '#dcebfa',
    earth: '#c99b6d',
    earthDark: '#a97c52',
    leaf: '#5fb565',
    leafDark: '#3f9a55',
    trunk: '#9b6a44',
    stone: '#bcc0cc',
    stoneDark: '#a9aebd',
    tallGrass: '#6cc06a',
    wood: '#c08a57',
    flame: '#ffb347',
    ink: '#1d2235',
    rival: '#f2795a',
    rivalDark: '#c9553a',
    rivalLight: '#ffc2a8',
    hpHome: '#4ade80',
    hpRival: '#f0453a',
    sky: '#dde8f7',
    groundLight: '#93cf78',
    sun: '#ffffff',
    sunIntensity: 1.9,
    hemiIntensity: 1.15,
    fog: '#dbe6f5',
    backdrop: 'linear-gradient(to bottom, #bcd3f2, #dbe6f5 55%, #edf2f9)',
};

const night: Palette = {
    ...day,
    blueMist: '#a9c4ee',
    cream: '#e9e0d2',
    white: '#f4efe8',
    grass: '#5f9a63',
    grassDeep: '#4f8858',
    grassLight: '#70a96c',
    clearing: '#7aae75',
    lane: '#d9c193',
    laneEdge: '#b99e70',
    sand: '#d7c08d',
    water: '#3d86d8',
    waterDeep: '#1f56a8',
    foam: '#bcd8f5',
    earth: '#8b6446',
    earthDark: '#6c4b34',
    leaf: '#3f7f52',
    leafDark: '#2c6343',
    trunk: '#6f4a31',
    stone: '#9ba0ae',
    stoneDark: '#767c8c',
    tallGrass: '#4c8f4f',
    wood: '#a3734a',
    rival: '#ef7351',
    rivalDark: '#b84a31',
    sky: '#a9b8e8',
    groundLight: '#3d5a48',
    sun: '#ffcf9e',
    sunIntensity: 2.7,
    hemiIntensity: 1.25,
    fog: '#9fb0d9',
    backdrop: 'linear-gradient(to bottom, #2c3770, #56619e 55%, #8a8fc4)',
};

export const palettes: Record<ThemeId, Palette> = { night, day };

/** Card accent per project theme class in app/constants. */
export const themeColors: Record<string, string> = {
    'btn-back-blue': '#2b77e7',
    'btn-back-orange': '#f97316',
    'btn-back-black': '#334155',
    'btn-back-red': '#ef4444',
    'btn-back-green': '#22c55e',
    'btn-back-yellow': '#f5b800',
    'btn-back-pink': '#d946ef',
};
