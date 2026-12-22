const PATHS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  play: 'M8 5v14l11-7L8 5Z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z',
  ceiling: 'M12 3v5M5 15a7 7 0 0 1 14 0ZM10 18.5h4M4 3h16',
  desk: 'M5 20h9M9.5 20l-3-8L13 6M11 3.5l6.5 5.5-4.5 2.5ZM17 13v1.5',
  floor: 'M12 11v10M8 21h8M8.5 3h7l2.5 8H6Z',
  strip: 'M3 9h18v6H3ZM7 12h.01M12 12h.01M17 12h.01',
  string: 'M3 5c4 6 14 6 18 0M6.5 9v3.5M12 10v4M17.5 9v3.5M6.5 15.5h.01M12 17h.01M17.5 15.5h.01',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  sparkle: 'M12 3l1.9 7.1L21 12l-7.1 1.9L12 21l-1.9-7.1L3 12l7.1-1.9L12 3Z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3.5 2',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10.4 3h3.2l.5 2.4 1.7.9 2.3-.8 1.6 2.8-1.8 1.7v2l1.8 1.7-1.6 2.8-2.3-.8-1.7 1-.5 2.3h-3.2l-.5-2.4-1.7-.9-2.3.8-1.6-2.8L6.1 13v-2L4.3 9.3l1.6-2.8 2.3.8 1.7-.9Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5V4M12 20v1.5M2.5 12H4M20 12h1.5M5.3 5.3l1 1M17.7 17.7l1 1M5.3 18.7l1-1M17.7 6.3l1-1',
  moon: 'M19 14.5A8 8 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z',
  sunset: 'M7 17a5 5 0 0 1 10 0M3 17h18M6 20.5h12M12 6v3M5 10l1.4 1.4M19 10l-1.4 1.4',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  briefcase: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  thermometer: 'M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0ZM12 9v7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4 4',
  circlePlay: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM10 8.5v7l5.5-3.5L10 8.5Z',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  chevron: 'M7 10l5 5 5-5',
  back: 'M14 6l-6 6 6 6',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21ZM12 7.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  pencil: 'M5 19l1-4L16 5l3 3L9 18l-4 1ZM14 7l3 3',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  upload: 'M12 15V4M8 8l4-4 4 4M5 14v6h14v-6',
  heart: 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20Z',
  robot: 'M6 8h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM12 8V4.5M9 12.5v1.5M15 12.5v1.5M1.8 12.5v2.5M22.2 12.5v2.5',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
};

export function Icon({ name, size = 20, filled = false }) {
  return (
    <svg className={`icon${filled ? ' icon-filled' : ''}${name === 'more' ? ' icon-dots' : ''}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The glowing bulb used as the logo and beside rooms and lights. */
export function GlowBulb({ color = '#ffc56e', size = 32, on = true }) {
  return (
    <svg className="glow-bulb" width={size} height={size * 1.3} viewBox="0 0 24 31" style={{ '--glow': on ? color : 'transparent' }} aria-hidden="true">
      <path d="M12 1a10 10 0 0 0-6 18c1.3 1 2 2.3 2 4h8c0-1.7.7-3 2-4A10 10 0 0 0 12 1Z" fill={on ? color : '#5b6072'} />
      <path d="M12 3.5a7.5 7.5 0 0 0-4.5 13.5c1.5 1 2.5 2 2.9 4h3.2c.4-2 1.4-3 2.9-4A7.5 7.5 0 0 0 12 3.5Z" fill="#fff" opacity={on ? 0.45 : 0.12} />
      <path d="M8.5 25h7M9.5 28.5h5" stroke="#b98a55" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
