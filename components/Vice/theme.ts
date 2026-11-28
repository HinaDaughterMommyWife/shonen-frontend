/**
 * "Vice" palette for the Rockstar VI inspired version.
 * Page background is a muted dark navy (#0c0d1b); accents are sunset neon tones.
 */
export const VICE = {
  night: '#0c0d1b',
  nightDeep: '#07080f',
  electric: '#1d2bff',
  pink: '#ff4fa3',
  orange: '#ffb04a',
  sun: '#ffe08a',
  cyan: '#3de8ff',
  purple: '#8b5cff',
  ink: '#f4f1ff',
} as const;

export interface TeamTheme {
  key: 'red' | 'blue';
  label: string;
  main: string;
  light: string;
  gradient: string;
  glow: string;
}

/** Vice tones for the two teams: sunset red-pink and ocean neon blue. */
export const TEAMS: Record<'red' | 'blue', TeamTheme> = {
  red: {
    key: 'red',
    label: 'Equipo Rojo',
    main: '#ff3d6e',
    light: '#ff9bb5',
    gradient: 'linear-gradient(90deg, #ff8a3d 0%, #ff3d6e 55%, #ff2fa0 100%)',
    glow: 'rgba(255, 61, 110, 0.55)',
  },
  blue: {
    key: 'blue',
    label: 'Equipo Azul',
    main: '#2ec8ff',
    light: '#a6ecff',
    gradient: 'linear-gradient(90deg, #6a4dff 0%, #2e8bff 45%, #2ee6ff 100%)',
    glow: 'rgba(46, 200, 255, 0.5)',
  },
};

export function getTeam(team: string | undefined): TeamTheme {
  return team === 'red' ? TEAMS.red : TEAMS.blue;
}
