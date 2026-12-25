// Иконки для отметок в дневнике (кружок с иконкой и подпись, как в Flo)
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// лицо: круг, глаза и рот (рот разный у разных настроений)
function face(c, mouth, extra) {
  return (
    <>
      <Circle cx="12" cy="12" r="8.5" stroke={c} strokeWidth="1.6" fill="none" />
      <Circle cx="9" cy="10" r="1" fill={c} />
      <Circle cx="15" cy="10" r="1" fill={c} />
      <Path d={mouth} stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {extra}
    </>
  );
}

// капля: x - середина, k - размер (1 = большая, 0.6 = маленькая)
const drop = (x, c, filled, k = 1) => (
  <Path d={`M${x} ${12 - 8 * k}c${3.4 * k} ${4.4 * k} ${5.4 * k} ${7 * k} ${5.4 * k} ${10 * k}a${5.4 * k} ${5.4 * k} 0 0 1 ${-10.8 * k} 0c0 ${-3 * k} ${2 * k} ${-5.6 * k} ${5.4 * k} ${-10 * k}z`}
    stroke={c} strokeWidth="1.6" fill={filled ? c : 'none'} strokeLinejoin="round" />
);

const bolt = (c) => <Path d="M13 3l-6 9h4l-1 9 6-9h-4z" stroke={c} strokeWidth="1.5" fill="none" strokeLinejoin="round" />;
const heart = (c, fill) => <Path d="M12 20s-6.5-4.2-6.5-8.6A3.5 3.5 0 0 1 12 9.6a3.5 3.5 0 0 1 6.5 1.8C18.5 15.8 12 20 12 20z" stroke={c} strokeWidth="1.6" fill={fill ? c : 'none'} strokeLinejoin="round" />;
const slash = (c) => <Path d="M5 19L19 5" stroke={c} strokeWidth="1.8" strokeLinecap="round" />;

const PATHS = {
  // --- самочувствие ---
  cramps: (c) => <><Circle cx="12" cy="13" r="6.5" stroke={c} strokeWidth="1.6" fill="none" />{bolt(c)}</>,
  headache: (c) => <><Path d="M6 20v-3a6 6 0 1 1 12 0v3" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><Path d="M13 7l-2 4h3l-2 4" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" strokeLinecap="round" /></>,
  nausea: (c) => face(c, 'M8.5 15.5c1-1 1.8-1 2.8 0s1.8 1 2.8 0'),
  breasts: (c) => <><Circle cx="8" cy="13" r="4.5" stroke={c} strokeWidth="1.6" fill="none" /><Circle cx="16" cy="13" r="4.5" stroke={c} strokeWidth="1.6" fill="none" /><Circle cx="8" cy="13" r="1" fill={c} /><Circle cx="16" cy="13" r="1" fill={c} /></>,
  fatigue: (c) => <><Path d="M3 9h13a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H3z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M20 11v2" stroke={c} strokeWidth="1.6" strokeLinecap="round" /><Path d="M5 11h3v2H5z" fill={c} /></>,
  bloating: (c) => <><Circle cx="12" cy="13" r="6.5" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M6 8c1.5-1.5 3-1.5 4.5 0M13.5 8c1.5-1.5 3-1.5 4.5 0" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /></>,
  backpain: (c) => <><Path d="M12 4v16" stroke={c} strokeWidth="1.6" strokeLinecap="round" /><Path d="M9 7h6M9 11h6M9 15h6" stroke={c} strokeWidth="1.6" strokeLinecap="round" /><Circle cx="18" cy="11" r="2.5" stroke={c} strokeWidth="1.4" fill="none" /></>,
  acne: (c) => face(c, 'M9.5 15h5', <><Circle cx="7" cy="14" r="1.2" fill={c} /><Circle cx="17" cy="13" r="1.2" fill={c} /></>),
  insomnia: (c) => <><Path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M14 4h4l-4 4h4" stroke={c} strokeWidth="1.4" fill="none" strokeLinejoin="round" /></>,
  appetite: (c) => <><Path d="M5 4v7a2 2 0 0 0 4 0V4M7 11v9" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><Path d="M16 4c2 0 3 1.6 3 4s-1 4-3 4-3-1.6-3-4 1-4 3-4zM16 12v8" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /></>,
  // --- настроение ---
  calm: (c) => face(c, 'M9 14.5c1.6 1.6 4.4 1.6 6 0'),
  happy: (c) => face(c, 'M8 13.5c2 3 6 3 8 0'),
  energetic: (c) => bolt(c),
  irritable: (c) => face(c, 'M9 15.5c1.6-1.4 4.4-1.4 6 0', <Path d="M7.5 7.5l2.5 1.2M16.5 7.5L14 8.7" stroke={c} strokeWidth="1.6" strokeLinecap="round" />),
  sad: (c) => face(c, 'M9 15.5c1.6-1.6 4.4-1.6 6 0'),
  anxious: (c) => face(c, 'M9.5 15h5', <Path d="M19 6c1.2 1.6 1.8 2.6 1.8 3.3a1.8 1.8 0 0 1-3.6 0c0-.7.6-1.7 1.8-3.3z" fill={c} />),
  swings: (c) => <><Path d="M3 15c3-6 6-6 9 0s6 6 9 0" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><Path d="M18 6l3 3-3 3" stroke={c} strokeWidth="1.5" fill="none" strokeLinejoin="round" strokeLinecap="round" /></>,
  lowenergy: (c) => <><Path d="M3 9h11a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H3z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M18 11v2" stroke={c} strokeWidth="1.6" strokeLinecap="round" /></>,
  // --- выделения ---
  d_none: (c) => <><Circle cx="12" cy="12" r="8.5" stroke={c} strokeWidth="1.6" fill="none" />{slash(c)}</>,
  d_creamy: (c) => drop(12, c, true),
  d_watery: (c) => <><Path d="M4 17c2-1.6 4-1.6 6 0s4 1.6 6 0 2-1.6 4 0" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" />{drop(10, c, false)}</>,
  d_mucous: (c) => <><Path d="M5 18c3-1 4-3 3.5-5.5" stroke={c} strokeWidth="1.5" fill="none" strokeLinecap="round" />{drop(14, c, false)}</>,
  // --- секс ---
  sex_none: (c) => <>{heart(c, false)}{slash(c)}</>,
  sex_protected: (c) => <><Path d="M12 3l7 2.6v5.9c0 4.4-3.1 7.6-7 9-3.9-1.4-7-4.6-7-9V5.6z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M8.5 12l2.5 2.5L15.5 10" stroke={c} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  sex_unprotected: (c) => heart(c, false),
  new_partner: (c) => <><Circle cx="9" cy="8" r="3" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><Path d="M18 7v6M15 10h6" stroke={c} strokeWidth="1.7" strokeLinecap="round" /></>,
  // --- привычки ---
  smoking: (c) => <><Rect x="3" y="14" width="13" height="4" rx="1.2" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M19 14v4M12 14v4" stroke={c} strokeWidth="1.4" /><Path d="M13 10c2-1.2 2-2.8 0-4M17 10c2-1.2 2-2.8 0-4" stroke={c} strokeWidth="1.5" fill="none" strokeLinecap="round" /></>,
  alcohol: (c) => <><Path d="M7 4h10l-1.2 6a3.8 3.8 0 0 1-7.6 0z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M12 14v5M9 19h6" stroke={c} strokeWidth="1.6" strokeLinecap="round" /></>,
  pills_taken: (c) => <><Rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-30 12 12)" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M9 15l6-6" stroke={c} strokeWidth="1.6" /></>,
  pills_missed: (c) => <><Rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-30 12 12)" stroke={c} strokeWidth="1.6" fill="none" />{slash(c)}</>,
  // --- требует внимания ---
  bleeding: (c) => drop(12, c, true),
  contact_bleeding: (c) => <><Path d="M9.5 18s-6-3.8-6-8A3.2 3.2 0 0 1 9.5 8a3.2 3.2 0 0 1 6 2" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />{drop(16, c, true, 0.7)}</>,
  pain: (c) => <><Circle cx="12" cy="12" r="4" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke={c} strokeWidth="1.6" strokeLinecap="round" /></>,
  discharge: (c) => <><Path d="M4 17c2-1.6 4-1.6 6 0s4 1.6 6 0 2-1.6 4 0" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><Path d="M12 3v5M9.5 6l2.5 3 2.5-3" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  plus: (c) => <Path d="M12 5v14M5 12h14" stroke={c} strokeWidth="2.2" strokeLinecap="round" />,
  // --- выделения (ещё) ---
  d_sticky: (c) => <>{drop(12, c, false)}<Path d="M12 18v3" stroke={c} strokeWidth="1.6" strokeLinecap="round" /></>,
  d_eggwhite: (c) => <><Path d="M12 3c2 3 3 5 3 6.5a3 3 0 0 1-6 0C9 8 10 6 12 3z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M12 13v8" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 3" /></>,
  d_curdy: (c) => <>{drop(12, c, false)}<Circle cx="11" cy="11" r="1" fill={c} /><Circle cx="14" cy="13" r="1" fill={c} /><Circle cx="11.5" cy="14.5" r="1" fill={c} /></>,
  d_gray: (c) => <>{drop(12, c, false)}<Path d="M9.5 11h5M9 13.5h6" stroke={c} strokeWidth="1.3" strokeLinecap="round" /></>,
  // --- дискомфорт ---
  itching: (c) => <><Path d="M6 4c1.5 2.5 1.5 4.5 0 7M10 3c1.5 3 1.5 5.5 0 8.5" stroke={c} strokeWidth="1.5" fill="none" strokeLinecap="round" /><Path d="M5 13h10a3 3 0 0 1 0 6H9a4 4 0 0 1-4-4z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /></>,
  burning: (c) => <Path d="M12 3c4 4 6 6.5 6 9.5a6 6 0 0 1-12 0C6 10 8 8 10 6c0 2 1 3 2 3s1.5-3 0-6z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" />,
  smell: (c) => <Path d="M6 19c2-1.5 2-3.5 0-5s-2-3.5 0-5M12 19c2-1.5 2-3.5 0-5s-2-3.5 0-5M18 19c2-1.5 2-3.5 0-5s-2-3.5 0-5" stroke={c} strokeWidth="1.5" fill="none" strokeLinecap="round" />,
  dryness: (c) => <>{drop(12, c, false)}{slash(c)}</>,
  // --- самочувствие (ещё) ---
  cravings: (c) => <><Path d="M6 10h12l-1.5 9h-9z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M6 10c1-3 3-4.5 6-4.5S17 7 18 10" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><Circle cx="12" cy="4" r="1.3" fill={c} /></>,
  dizziness: (c) => <Path d="M12 12a1.5 1.5 0 0 1 3 0 3.5 3.5 0 0 1-7 0 5.5 5.5 0 0 1 11 0 7.5 7.5 0 0 1-15 0" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" />,
  chills: (c) => <Path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9M12 7l-2.5-2M12 7l2.5-2M12 17l-2.5 2M12 17l2.5 2" stroke={c} strokeWidth="1.5" fill="none" strokeLinecap="round" />,
  sweating: (c) => <>{drop(4.5, c, false, 0.6)}{drop(12, c, false, 0.6)}{drop(19.5, c, false, 0.6)}</>,
  diarrhea: (c) => <><Path d="M5 8h14v3a7 7 0 0 1-14 0z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M12 18v3" stroke={c} strokeWidth="1.6" strokeLinecap="round" /><Path d="M9 3v4M15 3v4" stroke={c} strokeWidth="1.5" strokeLinecap="round" /></>,
  constipation: (c) => <><Path d="M5 8h14v3a7 7 0 0 1-14 0z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M8 3.5h8" stroke={c} strokeWidth="2" strokeLinecap="round" /><Path d="M12 18v3" stroke={c} strokeWidth="1.6" strokeLinecap="round" /></>,
  // --- настроение (ещё) ---
  stressed: (c) => face(c, 'M8.5 15l1.8-1.5 1.7 1.5 1.7-1.5 1.8 1.5'),
  apathy: (c) => face(c, 'M9 15h6', <Path d="M7.5 9.5h3M13.5 9.5h3" stroke={c} strokeWidth="1.6" strokeLinecap="round" />),
  distracted: (c) => face(c, 'M9.5 15h5', <Path d="M19 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill={c} />),
  // --- секс и либидо ---
  sex_oral: (c) => <><Path d="M4 12c3-3.5 5.5-5 8-5s5 1.5 8 5c-3 3.5-5.5 5-8 5s-5-1.5-8-5z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M4 12h16" stroke={c} strokeWidth="1.4" /></>,
  libido_high: (c) => <>{heart(c, false)}<Path d="M19 11V5M16.5 7.5L19 5l2.5 2.5" stroke={c} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  libido_normal: (c) => <>{heart(c, false)}<Path d="M16.5 8h5" stroke={c} strokeWidth="1.8" strokeLinecap="round" /></>,
  libido_low: (c) => <>{heart(c, false)}<Path d="M19 5v6M16.5 8.5L19 11l2.5-2.5" stroke={c} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  // --- привычки (ещё) ---
  vape: (c) => <><Rect x="4" y="13" width="12" height="5" rx="2.5" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M12 13v5" stroke={c} strokeWidth="1.4" /><Path d="M18 11c2-1.2 2-2.8 0-4" stroke={c} strokeWidth="1.5" fill="none" strokeLinecap="round" /></>,
  coffee: (c) => <><Path d="M4 9h12v5a5 5 0 0 1-10 0z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M16 10.5h2a2.5 2.5 0 0 1 0 5h-2" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M7 3c1 1.5 1 2.5 0 4M11 3c1 1.5 1 2.5 0 4" stroke={c} strokeWidth="1.4" fill="none" strokeLinecap="round" /><Path d="M5 20h12" stroke={c} strokeWidth="1.6" strokeLinecap="round" /></>,
  sport: (c) => <><Rect x="2.5" y="9" width="3.5" height="6" rx="1.2" stroke={c} strokeWidth="1.6" fill="none" /><Rect x="18" y="9" width="3.5" height="6" rx="1.2" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M6 12h12" stroke={c} strokeWidth="1.8" strokeLinecap="round" /></>,
  vitamins: (c) => <><Path d="M8 3h8v3H8z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Rect x="6" y="6" width="12" height="15" rx="2.5" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M12 11v5M9.5 13.5h5" stroke={c} strokeWidth="1.7" strokeLinecap="round" /></>,
  travel: (c) => <Path d="M3 14l18-7-4 14-4.5-5z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" />,
  illness: (c) => <><Path d="M12 3a2.5 2.5 0 0 1 2.5 2.5v8a4.5 4.5 0 1 1-5 0v-8A2.5 2.5 0 0 1 12 3z" stroke={c} strokeWidth="1.6" fill="none" /><Circle cx="12" cy="17.5" r="2" fill={c} /></>,
  // --- профилактика ---
  hpv_vaccine: (c) => <><Path d="M14 3l7 7M18.5 5.5l-11 11L4 21l1-4 11-11" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" strokeLinecap="round" /><Path d="M11 9l2 2M9 11l2 2" stroke={c} strokeWidth="1.4" strokeLinecap="round" /></>,
  doctor_visit: (c) => <><Path d="M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8" stroke={c} strokeWidth="1.6" fill="none" /><Path d="M12 11.5v5M9.5 14h5" stroke={c} strokeWidth="1.7" strokeLinecap="round" /></>,
  smear_done: (c) => <><Path d="M9 3h6M10.5 3v8L6.5 19a2 2 0 0 0 1.8 3h7.4a2 2 0 0 0 1.8-3l-4-8V3" stroke={c} strokeWidth="1.6" fill="none" strokeLinejoin="round" /><Path d="M8 15h8" stroke={c} strokeWidth="1.5" /></>,
  // --- внимание (ещё) ---
  pain_sex: (c) => <>{heart(c, false)}{bolt(c)}</>,
  // --- обильность месячных ---
  flow_light: (c) => drop(12, c, true, 0.6),
  flow_medium: (c) => <>{drop(7.5, c, true, 0.6)}{drop(16.5, c, true, 0.6)}</>,
  flow_heavy: (c) => <>{drop(4.5, c, true, 0.6)}{drop(12, c, true, 0.6)}{drop(19.5, c, true, 0.6)}</>,
};

export default function Icon({ name, color, size = 26 }) {
  const draw = PATHS[name];
  if (!draw) return null;
  return <Svg width={size} height={size} viewBox="0 0 24 24">{draw(color)}</Svg>;
}
