/** A drawn room lit by the light's real color, so it needs no photos. */
export function RoomArt({ color, brightness, on }) {
  const glow = on ? 0.35 + (brightness / 100) * 0.65 : 0;
  return (
    <svg className="room-art" viewBox="0 0 800 420" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="560" cy="165" r="430">
          <stop offset="0" stopColor={color} stopOpacity="0.95" />
          <stop offset="0.25" stopColor={color} stopOpacity="0.45" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2547" />
          <stop offset="1" stopColor="#6b4a66" />
        </linearGradient>
      </defs>
      <rect width="800" height="420" fill="#141826" />
      <rect x="330" y="30" width="150" height="210" rx="4" fill="url(#night)" />
      <path d="M330 200l35-30 30 22 38-40 47 44v44H330Z" fill="#141a33" />
      <path d="M405 30v210M330 130h150" stroke="#0d101b" strokeWidth="6" />
      <rect x="640" y="60" width="96" height="76" rx="3" fill="#1d2233" stroke="#0d101b" strokeWidth="5" />
      <path d="M648 128l26-34 20 20 14-14 20 28Z" fill="#2b3350" />
      <rect y="350" width="800" height="70" fill="#0e111b" />
      <rect width="800" height="420" fill="url(#glow)" style={{ opacity: glow }} />
      <g fill="#0c0f19">
        <path d="M598 372v-92q0-22 22-22h148q22 0 22 22v92Z" />
        <path d="M580 372v-58q0-16 16-16t16 16v24h164v-24q0-16 16-16t16 16v58Z" fill="#121624" />
        <path d="M556 190h8v176h-8zM530 366h60v7h-60z" />
        <path d="M470 372l6-52h44l6 52Z" />
        <path d="M498 322c-6-50-40-66-56-70 4 34 26 58 52 72M498 322c0-60 22-88 40-100 6 42-8 80-36 102M498 322c-14-40-14-80-2-112 16 34 16 74 6 112" />
      </g>
      <path d="M536 130h48l18 62h-84Z" fill={on ? color : '#2a3046'} />
    </svg>
  );
}
