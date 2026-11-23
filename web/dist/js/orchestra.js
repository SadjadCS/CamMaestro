import { SECTIONS } from './scores.js';

export const instrumentIcon = (id, className = 'instrument-icon') => {
  const common = `class="${className}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"`;
  const art = {
    violins: '<g transform="rotate(34 24 24)"><path d="M24 4v21" stroke="#6b5140" stroke-width="3"/><path d="M19 19c-7 0-8 7-3 10-7 3-7 13 1 15 3 1 11 1 14-2 5-5 2-10-3-13 5-4 3-10-3-10" fill="#c89a61" stroke="#936b44" stroke-width="1.3"/><path d="M23 20v23M26 20v23M20 33h9" stroke="#f4dfb6" stroke-width=".9"/><path d="M32 5v37" stroke="#725d43" stroke-width="1.7"/><path d="M30 6v36" stroke="#d4c6a0"/></g>',
    cellos: '<path d="m24 2 1 20" stroke="#654d3c" stroke-width="3"/><path d="M20 16c-8 0-9 9-3 12-9 5-7 16 2 17h13c10-2 9-14 1-17 6-5 3-12-4-12" fill="#bf885d" stroke="#956744" stroke-width="1.2"/><path d="m24 17 2 26m3-26v26M20 34h14M28 45v3" stroke="#f0cf9a" stroke-width="1"/><path d="m39 7-6 37" stroke="#70604b" stroke-width="1.7"/>',
    flutes: '<g transform="rotate(-38 24 24)"><rect x="3" y="20" width="42" height="6" rx="2" fill="#b2c4ba" stroke="#768f83"/><path d="M7 19v8m6-8v8m7-8v8m7-8v8m7-8v8m7-8v8" stroke="#76978a"/><path d="M4 22h39" stroke="#f0f5e8"/><circle cx="12" cy="23" r="1.5" fill="#557768"/></g>',
    clarinets: '<g transform="rotate(28 24 24)"><path d="M22 2h5l-1 9h-4Z" fill="#778f94"/><path d="M21 10h7v28h-7Z" fill="#445f66"/><path d="m21 36-5 10h17l-5-10Z" fill="#59747b"/><path d="M20 11h9M20 34h9M18 43h13" stroke="#b6c7bd" stroke-width="2"/><path d="M24 16v15" stroke="#c6d2c4"/><g fill="#d1dcc9"><circle cx="25" cy="17" r="1.5"/><circle cx="25" cy="23" r="1.5"/><circle cx="25" cy="29" r="1.5"/></g></g>',
    brass: '<path d="M28 12h-9C4 12 4 35 20 35c14 0 16-17 4-17-10 0-10 13-1 13h12" stroke="#bb9b52" stroke-width="4"/><path d="M29 29h8l8-11v24l-8-10h-8" fill="#d5b76a" stroke="#a48a4f" stroke-width="1.5"/><path d="M13 12V6h11m-1 0v7M15 18v7m5-8v8m5-7v8" stroke="#d2b467" stroke-width="2"/>',
    timpani: '<path d="M8 19c0 24 32 24 32 0" fill="#ba8d74" stroke="#8f7667" stroke-width="1.3"/><ellipse cx="24" cy="18" rx="17" ry="6" fill="#ebe2c5" stroke="#a18d73" stroke-width="2"/><path d="m13 32-3 12m25-12 3 12M24 37v10M7 23h34" stroke="#7e8075" stroke-width="2"/><path d="m10 3 13 16M38 3 27 17" stroke="#a6a087" stroke-width="2"/><circle cx="9" cy="3" r="3" fill="#d1c7a8"/><circle cx="39" cy="3" r="3" fill="#d1c7a8"/>',
  };
  return `<svg ${common}>${art[id]}</svg>`;
};

const skins = ['#d3a27e','#ad795d','#e2bb98','#a4775d','#c38e6d','#e7c3a1'];
const hairColors = ['#293332','#453a32','#38433a','#7f6e52','#b6b3a0','#343634'];

function player(section, index, x, y, scale = 1) {
  const skin = skins[index % skins.length]; const hair = hairColors[index % hairColors.length];
  const jacket = ['#344d50','#38555a','#3b5151','#2a4448'][index % 4];
  const instrument = {
    violins: `<g transform="translate(10,-25) rotate(-52)"><path d="M-8-9c-13-4-13 8-7 13-12 6-8 23 3 22 10 2 20-6 12-17 7-9 0-15-8-18Z" fill="#c39359" stroke="#926d43" stroke-width="1.5"/><path d="M-6-5v-30" stroke="#77583c" stroke-width="5"/><path d="M-8-1v23M-5-3v25" stroke="#ead1a0" stroke-width=".9"/><path d="M-13 11h12" stroke="#72543a" stroke-width="2"/></g><path d="M-15-13Q-30-6-13 1l20-19" fill="none" stroke="${jacket}" stroke-width="12" stroke-linecap="round"/><circle cx="8" cy="-19" r="5" fill="${skin}"/><g class="bowing-arm"><path d="M19-15 30 5 12 0" fill="none" stroke="${jacket}" stroke-width="11" stroke-linecap="round"/><circle cx="10" cy="-1" r="5" fill="${skin}"/><path d="m-14-29 56 28" stroke="#cfbc91" stroke-width="2"/><path d="m-15-26 56 28" stroke="#7c6041" stroke-width="1.5"/></g>`,
    cellos: `<path d="M9-40 14 13" stroke="#846342" stroke-width="6"/><path d="M9-39 14 67" stroke="#ecd3a1" stroke-width="1.4"/><path d="M5-5c-16-6-21 12-10 20-20 10-18 42 5 43 25 4 43-18 25-37-9-8-9-4-3-15 6-13-5-18-17-11Z" fill="#bc8753" stroke="#936744" stroke-width="2"/><path d="M13 1v54m4-54v54M1 28h28" stroke="#ead19a" stroke-width="1.1"/><path d="M5 16c-6 0 1 15-4 15m20-16c5 0-1 15 4 15" fill="none" stroke="#88613c" stroke-width="1.4"/><path d="M14 58v18" stroke="#807e64" stroke-width="2"/><path d="M-17-17Q-31-6-6-4L9-22" fill="none" stroke="${jacket}" stroke-width="11" stroke-linecap="round"/><circle cx="9" cy="-22" r="5" fill="${skin}"/><g class="bowing-arm"><path d="M21-15q25 25 4 38" fill="none" stroke="${jacket}" stroke-width="12" stroke-linecap="round"/><circle cx="23" cy="23" r="5" fill="${skin}"/><path d="m-13 12 55 17" stroke="#d2be92" stroke-width="2"/><path d="m-12 15 55 17" stroke="#725b3f" stroke-width="1.3"/></g>`,
    flutes: `<g class="wind-arm"><path d="m-14-18 6 14L18-26M18-19l20 20 8-28" fill="none" stroke="${jacket}" stroke-width="11" stroke-linecap="round"/><path d="M3-36 61-24" stroke="#afc6ba" stroke-width="5" stroke-linecap="round"/><path d="M3-37 61-25" stroke="#e4e8ca" stroke-width="1.2"/><path d="m20-34-1 7m9-5-1 7m10-5-1 7m10-5-1 7" stroke="#677e74" stroke-width="1.5"/><circle cx="19" cy="-28" r="5" fill="${skin}"/><circle cx="44" cy="-24" r="5" fill="${skin}"/></g>`,
    clarinets: `<g class="wind-arm"><path d="M1-36 24 16" stroke="#203637" stroke-width="7"/><path d="m20 9 0 15 13-5-10-11" fill="#30484a"/><path d="m7-25 3 0m0 8 4-2m1 9 4-2m0 9 5-2" stroke="#b8c9b8" stroke-width="3"/><path d="m-16-17-3 20 30-17M19-17l17 25-15-5" fill="none" stroke="${jacket}" stroke-width="11" stroke-linecap="round"/><circle cx="11" cy="-14" r="5" fill="${skin}"/><circle cx="22" cy="3" r="5" fill="${skin}"/></g>`,
    brass: `<g class="wind-arm"><path d="M2-33h17v21h-9c-21-1-22 31-1 32 22 4 30-29 6-29-16 0-14 20-1 20h18" fill="none" stroke="#c1a15a" stroke-width="5"/><path d="M26 10h16L55-8v42L40 17H27" fill="#ccae65"/><ellipse cx="55" cy="13" rx="4" ry="21" fill="#937e4a"/><path d="m-14-17-10 25 18 5M18-15l15 22-14 4" fill="none" stroke="${jacket}" stroke-width="11" stroke-linecap="round"/><circle cx="-6" cy="12" r="5" fill="${skin}"/><circle cx="19" cy="10" r="5" fill="${skin}"/></g>`,
    timpani: `<g class="drum-arm"><path d="m-18-17-20 18 21 7M19-17l22 17-19 7" fill="none" stroke="${jacket}" stroke-width="11" stroke-linecap="round"/><circle cx="-17" cy="8" r="5" fill="${skin}"/><circle cx="22" cy="7" r="5" fill="${skin}"/><path d="m-16 6-10-22m49 21 10-22" stroke="#bbad89" stroke-width="3"/><circle cx="-27" cy="-17" r="5" fill="#e4dbc0"/><circle cx="34" cy="-18" r="5" fill="#e4dbc0"/></g><path d="M-42 28c0 37 44 41 48 0M9 25c0 34 45 37 47 0" fill="#a67959" stroke="#7d6250" stroke-width="2"/><ellipse cx="-18" cy="28" rx="25" ry="8" fill="#d2c9aa" stroke="#829181" stroke-width="3"/><ellipse cx="33" cy="25" rx="25" ry="8" fill="#ddd2b2" stroke="#829181" stroke-width="3"/><path d="m-32 52-5 23m31-22 5 22m19-24-3 24m34-24 7 24" stroke="#6d7a6b" stroke-width="3"/>`,
  }[section];
  const bun = index % 5 === 1;
  const glasses = index % 6 === 2 ? '<g fill="none" stroke="#574d3c" stroke-width="1.4"><circle cx="-6" cy="-50" r="4.8"/><circle cx="7" cy="-50" r="4.8"/><path d="M-1-50h3"/></g>' : '';
  const stand = section === 'timpani' ? '' : '<g transform="translate(-33,41)"><path d="M0 3v45m-13 0 13-4 13 4" stroke="#253d3c" stroke-width="3" stroke-linecap="round"/><path d="m-20-15 38 2 2 25-42-1Z" fill="#314946" stroke="#4b6254" stroke-width="1.5"/><path d="m-15-11 14 1v17l-15-1Zm18 1 12 1 1 17-13-1Z" fill="#c8c9ad"/><path d="m-12-6 8 1m-8 4 8 1m-8 4 8 1m11-10 7 1m-7 4 7 1m-7 4 7 1" stroke="#7f8871" stroke-width="1"/></g>';
  return `<g class="musician" data-section="${section}" transform="translate(${x},${y}) scale(${scale})"><ellipse cx="2" cy="81" rx="40" ry="8" fill="#172e32" opacity=".19"/><path d="m-23 19-7 60m48-60 8 60" stroke="#273e3d" stroke-width="5"/><path d="M-27-3q0-10 12-10h27q12 0 12 10v36h-51Z" fill="#51685e"/><path d="M-29 32h54" stroke="#788773" stroke-width="4"/><path d="m-13 21-5 31-3 25m30-56 6 28 13 25" fill="none" stroke="#233a3b" stroke-width="12" stroke-linecap="round"/><path d="m-24 76 12 1m33-2 13 0" stroke="#142b2c" stroke-width="8" stroke-linecap="round"/><g class="player-body"><path d="M-20-25q19-12 39 0l10 48q-24 9-55 0Z" fill="${jacket}"/><path d="m-8-29 8 26 9-26" fill="#dfdfca"/><path d="m-6-26 6 4 6-4-1 8-5-4-6 4Z" fill="#152e30"/><path d="M-13-22-7-8-2-10 1 16m14-38L9-8 4-9" fill="none" stroke="#59706a" stroke-width="1"/><path d="M-5-39v12q5 7 11 0v-12" fill="${skin}"/>${bun ? `<circle cx="-12" cy="-68" r="10" fill="${hair}"/>` : ''}<ellipse cx="0" cy="-53" rx="14" ry="19" fill="${skin}"/><ellipse cx="-13" cy="-51" rx="3" ry="5" fill="${skin}"/><ellipse cx="13" cy="-51" rx="3" ry="5" fill="${skin}"/><path d="M-14-55c-8-21 25-29 29-10l-1 12-6-10q-10 6-19 1Z" fill="${hair}"/><path d="m-7-51 1 0m12 0 1 0" stroke="#4e493a" stroke-width="2" stroke-linecap="round"/><path d="M1-49 0-44h2M-3-40q4 2 7-1" fill="none" stroke="#966d52" stroke-width="1" stroke-linecap="round"/>${glasses}${instrument}</g>${stand}</g>`;
}

/** Every musician on stage: section, look, x, y and scale in the 1000×568 stage drawing. */
const PLAYERS = [
  ['timpani',0,190,252,.77],['timpani',5,805,252,.77],
  ['brass',2,384,258,.83],['brass',3,492,248,.83],['brass',4,602,258,.83],
  ['flutes',6,252,326,.93],['flutes',1,355,315,.93],['flutes',8,455,309,.93],
  ['clarinets',9,557,309,.93],['clarinets',10,660,315,.93],['clarinets',11,762,326,.93],
  ['violins',1,144,412,1.05],['violins',12,249,397,1.05],['violins',7,354,390,1.05],['violins',14,458,388,1.05],
  ['cellos',15,570,390,1.05],['cellos',4,680,397,1.05],['cellos',17,792,412,1.05],
];

/** Stage positions [x, y] of a section's musicians. */
export const playersOf = section => PLAYERS.filter(player => player[0] === section).map(player => [player[2], player[3]]);

/**
 * The section a conductor is pointing at. `x` and `y` run 0–1 across the mirrored camera view:
 * left to right spans the stage, and pointing higher reaches the back rows. The current cue is
 * favoured slightly so it does not flicker between neighbours.
 */
export function sectionAt(x, y, current = null) {
  const stageX = 120 + Math.min(1, Math.max(0, x)) * 760;
  const stageY = 240 + Math.min(1, Math.max(0, (y - .15) / .55)) * 180;
  let best = null; let bestDistance = Infinity;
  for (const [section, , px, py] of PLAYERS) {
    const distance = Math.hypot(px - stageX, (py - stageY) * 1.6) - (section === current ? 35 : 0);
    if (distance < bestDistance) { best = section; bestDistance = distance; }
  }
  return best;
}

export function renderOrchestra(container) {
  const players = PLAYERS;
  const pipes = Array.from({length:19}, (_,i) => { const height=100+Math.abs(i-9)*5; return `<rect x="${326+i*19}" y="${173-height}" width="9" height="${height}" rx="4.5" fill="url(#pipe)" opacity="${.18+Math.abs(i-9)*.01}"/><path d="M${330+i*19} ${173-height+7}v${height-19}" stroke="#d0bc85" stroke-width=".6" opacity=".25"/>`; }).join('');
  container.innerHTML = `<svg class="orchestra-art" viewBox="0 0 1000 568" role="img" aria-label="Eighteen animated musicians on a softly lit concert stage: violins and cellos in front, flutes and clarinets in the middle, brass and timpani at the back." xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="wall" x2="0" y2="1"><stop stop-color="#193338"/><stop offset="1" stop-color="#253d39"/></linearGradient>
    <linearGradient id="floor" x2="0" y2="1"><stop stop-color="#536957"/><stop offset="1" stop-color="#72806a"/></linearGradient>
    <linearGradient id="curtain" x2="1"><stop stop-color="#10282d"/><stop offset=".5" stop-color="#244047"/><stop offset="1" stop-color="#152c32"/></linearGradient>
    <linearGradient id="pipe" x2="1"><stop stop-color="#b7a47a"/><stop offset=".5" stop-color="#e0d2a5"/><stop offset="1" stop-color="#8c805e"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#c7c497" stop-opacity=".11"/><stop offset="1" stop-color="#c7c497" stop-opacity="0"/></radialGradient>
    <linearGradient id="beam" x2="0" y2="1"><stop stop-color="#e9ddac" stop-opacity=".035"/><stop offset=".7" stop-color="#e9ddac" stop-opacity=".045"/><stop offset="1" stop-color="#e9ddac" stop-opacity="0"/></linearGradient>
    <radialGradient id="vignette"><stop offset=".45" stop-color="#10272c" stop-opacity="0"/><stop offset="1" stop-color="#10272c" stop-opacity=".55"/></radialGradient>
  </defs><rect width="1000" height="568" fill="url(#wall)"/><path d="M120 340V83q380-64 760 0v257" fill="none" stroke="#567065" stroke-width="1" opacity=".3"/><path d="M143 330V95q357-58 714 0v235" fill="none" stroke="#76816a" stroke-width="1" opacity=".18"/><path d="M316 206V76q184-46 368 0v130" fill="#162f32" opacity=".7"/>${pipes}<path d="M314 182h372v23H314Z" fill="#28423e"/><path d="M332 193h336" stroke="#6b785b" stroke-width="1" opacity=".35"/>
  <g opacity=".2" stroke="#a89f77"><path d="M196 101v113m17-116v116M787 98v116m17-113v113"/><path d="M185 151h39m552 0h39"/></g>
  <path d="M-10 330Q500 184 1010 330v238H-10Z" fill="url(#floor)"/><path d="M70 286Q500 163 930 286v32Q500 187 70 318Z" fill="#344e45"/><path d="M70 286Q500 163 930 286" fill="none" stroke="#899379" stroke-opacity=".3" stroke-width="2"/><path d="M43 363Q500 225 957 363v27Q500 253 43 390Z" fill="#496052"/><path d="M43 363Q500 225 957 363" fill="none" stroke="#a2aa86" stroke-opacity=".3" stroke-width="2"/>
  <g fill="none" stroke="#c5bb8d" stroke-opacity=".10"><path d="M0 447q500-158 1000 0M0 477q500-158 1000 0M0 508q500-158 1000 0M0 541q500-158 1000 0M0 575q500-158 1000 0M270 301 45 568m333-295-108 295m232-302v302m124-295 108 295m108-266 225 266"/></g>
  <ellipse cx="500" cy="330" rx="430" ry="230" fill="url(#glow)"/>
  <g class="spotlights"><path d="m249-10-190 430 390 70Z" fill="url(#beam)"/><path d="m750-10-210 500 410-65Z" fill="url(#beam)"/><path d="m500-30-205 570h410Z" fill="url(#beam)"/></g>
  <g>${players.map(p=>player(...p)).join('')}</g>
  <g fill="#dfd5aa" font-family="Georgia,serif" font-size="21"><text class="note-particle" x="218" y="265">♪</text><text class="note-particle" x="626" y="218">♫</text><text class="note-particle" x="418" y="277">♪</text><text class="note-particle" x="755" y="290">♪</text><text class="note-particle" x="357" y="345">♫</text></g>
  <path d="M0 0h79Q58 149 60 297q-17 61-60 85Z" fill="url(#curtain)"/><path d="M1000 0h-79q21 149 19 297 17 61 60 85Z" fill="url(#curtain)"/><path d="M23 0q20 172-5 321M45 0q19 189 0 294M976 0q-20 172 5 321M955 0q-19 189 0 294" stroke="#334c4b" stroke-width="2" fill="none" opacity=".4"/><path d="M-10-10h1020v25Q800 10 700 31 500 2 300 31 180 9-10 15Z" fill="#122a30"/>
  <rect width="1000" height="568" fill="url(#vignette)" pointer-events="none"/><g transform="translate(500 518)"><ellipse cy="8" rx="54" ry="11" fill="#172f32" opacity=".2"/><path d="m-45-1 45-8 45 8v6l-45 8-45-8Z" fill="#465b4a" stroke="#8f9c7c" stroke-opacity=".5"/><path d="M-12-4V-30m-16-9 54 0-1 14-52 0Z" fill="#526755" stroke="#7d8b70" stroke-width="1.5"/><path d="m-12-34 22 0" stroke="#bac0a0" stroke-opacity=".7"/></g>
  </svg><span class="mouse-baton" aria-hidden="true"></span>`;
}

export function renderMixer(container, onToggle) {
  for (const section of SECTIONS) {
    const button = document.createElement('button');
    button.className = 'instrument-card'; button.dataset.section = section.id;
    button.style.setProperty('--section-color', section.color);
    button.setAttribute('aria-label', `Mute ${section.name.toLowerCase()}`); button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span class="section-toggle"></span>${instrumentIcon(section.id)}<strong>${section.name}</strong><span class="players-label">${section.count} players</span><span class="instrument-meter" aria-hidden="true">${'<i></i>'.repeat(9)}</span>`;
    button.addEventListener('click', () => onToggle(section.id)); container.append(button);
  }
}
