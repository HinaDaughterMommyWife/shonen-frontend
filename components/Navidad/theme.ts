/**
 * "Chocolate y Bastón" palette for the Christmas edition.
 * Dark chocolate background, cream text, candy-cane red, gold and holly green accents.
 */
export const NAVIDAD = {
  choco: '#1A0F0D',
  chocoDeep: '#0D0706',
  cacao: '#261714',
  cacaoLight: '#33201B',
  modal: '#1F1310',
  line: '#45302A',
  cream: '#FFF4E0',
  beige: '#D9C6B0',
  latte: '#9C8573',
  red: '#E50914',
  redHover: '#FF0F1F',
  gold: '#F2B544',
  holly: '#2F9E5B',
} as const;

/** Bulb colors for the string lights. */
export const LIGHT_COLORS = ['#FF3B3B', '#2FD06F', '#F2B544', '#5AA9FF'] as const;

export interface TeamTheme {
  key: 'red' | 'blue';
  label: string;
  main: string;
  light: string;
  gradient: string;
  glow: string;
}

export const TEAMS: Record<'red' | 'blue', TeamTheme> = {
  red: {
    key: 'red',
    label: 'Equipo Rojo',
    main: '#FF5A5F',
    light: '#FFB3A7',
    gradient: 'linear-gradient(90deg, #3A0A0C 0%, #8F1A1F 55%, #FF5A5F 100%)',
    glow: 'rgba(255, 90, 95, 0.45)',
  },
  blue: {
    key: 'blue',
    label: 'Equipo Azul',
    main: '#5AA9FF',
    light: '#B9DCFF',
    gradient: 'linear-gradient(90deg, #0A1A44 0%, #1F56B0 55%, #5AA9FF 100%)',
    glow: 'rgba(90, 169, 255, 0.4)',
  },
};

export function getTeam(team: string | undefined): TeamTheme {
  return team === 'red' ? TEAMS.red : TEAMS.blue;
}
