// Small line drawings for the parts shop
const s = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const TAB = {
  case: s('<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8.5 6.5h7M8.5 9.5h7"/><circle cx="12" cy="15.5" r="2.6"/>'),
  board: s('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><rect x="7" y="7" width="5.5" height="5.5" rx="1"/><path d="M16 6.5v6.5M7 16h10M18 6.5v6.5"/>'),
  cpu: s('<rect x="6.5" y="6.5" width="11" height="11" rx="1.6"/><path d="M10 10h4v4h-4zM9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/>'),
  cooler: s('<path d="M4 5.5h16M4 9h16M4 12.5h16M4 16h16"/><path d="M8 3.5v13.6c0 1.8 1.4 3.2 3.2 3.2h1.6c1.8 0 3.2-1.4 3.2-3.2V3.5"/>'),
  ram: s('<path d="M2.5 7.5h19v3a1.5 1.5 0 0 0 0 3v3h-8l-1-1-1 1h-9v-3a1.5 1.5 0 0 0 0-3z"/><path d="M6.5 10.2v3M10 10.2v3M14 10.2v3M17.5 10.2v3"/>'),
  storage: s('<rect x="3" y="8" width="18" height="8" rx="1.6"/><path d="M6 11h5v2H6zM14 11h2.4M14 13h2.4M21 12h-1.6"/>'),
  gpu: s('<path d="M2.5 5v14"/><rect x="4.5" y="6.5" width="17" height="9.5" rx="1.8"/><circle cx="9.3" cy="11.2" r="2.7"/><circle cx="16.6" cy="11.2" r="2.7"/><path d="M7 16v2.4h6V16"/>'),
  psu: s('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12.8 7.8l-3.6 4.6h3.2l-.9 3.8 3.6-4.8h-3.2z"/>'),
  fans: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.8"/><path d="M12 10.2c-1.5-3 .2-5 2.8-5.3.5 2.500-.6 4.300-2.800 5.300zM13.600 13c3.300-.2 4.600 2 3.600 4.500-2.500-.6-3.600-2.300-3.600-4.500zM10.400 13c-1.800 2.800-4.400 2.600-6 .6 1.700-1.900 3.900-2 6-.6z"/>'),
  wires: s('<path d="M4 4v4.500a3.500 3.500 0 0 0 3.500 3.500h9a3.500 3.500 0 0 1 3.500 3.500V20"/><path d="M2.500 4h3M18.500 20h3M10 4v3.200a4.800 4.800 0 0 0 4 4.700"/><circle cx="10" cy="3.500" r="1"/>'),
  lights: s('<circle cx="12" cy="12" r="3.600"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>'),
};
