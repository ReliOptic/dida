const paths={
  finder:'<rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="#d8efff" stroke="#3483d9" stroke-width=".7"/><path fill="#429ced" stroke="none" d="M13 1.5H7q-5.5 0-5.5 5.5v10q0 5.5 5.5 5.5h5.7Q11 17 12 13H9.5Q10 6 13 1.5Z"/><path d="M6.5 8v2m11-2v2M6 16q6 4.3 12 0" stroke="#163958" stroke-width="1.55"/>',
  wand:'<path d="m14.5 6.5 3 3-12 12-3-3zm-3 3 3 3M6 3v5m-2.5-2.5h5M19 13v6m-3-3h6M19 1v4m-2-2h4"/>',
  open:'<path d="M13 4h7v7m0-7L10 14M9 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  disk:'<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="M3 13h18M16 16h1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 5q0-3 3-1.5l11 7q2 1.5 0 3l-11 7Q6 22 6 19z"/>',
  sync:'<path d="M20 5v5h-5m-11 9v-5h5m11-4a8 8 0 0 0-15-2m-1 6a8 8 0 0 0 15 2"/>',
  brief:'<path d="M4 3h13v15a3 3 0 0 0 3 3H6a3 3 0 0 1-3-3V3ZM17 8h4v10q0 3-2 3M7 7h6M7 11h6M7 15h4"/>',
  link:'<path d="m9 15 6-6M8.5 10 6 12.5a4 4 0 1 0 5.5 5.5l2.5-2.5M15.5 14 18 11.5A4 4 0 1 0 12.5 6L10 8.5"/>',
  settings:'<path d="m9 4 1-2h4l1 2 2 1 2.3-.2 2 3.5L20 10v4l1.3 1.7-2 3.5L17 19l-2 1-1 2h-4l-1-2-2-1-2.3.2-2-3.5L4 14v-4L2.7 8.3l2-3.5L7 5z"/><circle cx="12" cy="12" r="3.5"/>',
  leaf:'<path d="M4 17C0 4 16 8 21 2c0 14-5 20-17 15ZM2 22q4-8 13-12"/>',
  search:'<circle cx="10" cy="10" r="6.7"/><path d="m15.2 15.2 5.4 5.4M7 10c0-2 1-3 3-3"/>',
  drop:'<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12Zm-3 12q0 2 2 3"/>',
  moon:'<path d="M20 16A10 10 0 0 1 8 3a9.6 9.6 0 1 0 12 13Zm-3-13v6m-3-3h6"/>',
  stash:'<path d="M3 20h18M4 16q7-4 16 0M12 14V8m0 0q-6 1-7-5 6 0 7 5Zm0 3q0-6 8-6-1 6-8 6Z"/>',
  acorn:'<path d="M5 10h14v3q0 6-7 9-7-3-7-9z" fill="#dc8330" stroke="#99451f"/><path d="M12 7q-1-4 3-6" stroke="#663219"/><path d="M13 5q2-5 8-3-2 5-8 3" fill="#44845b" stroke="#44845b"/><path d="M3 11q0-6 9-6t9 6z" stroke="#713616" fill="#965122"/><path d="M8 14l1 2" stroke="#ffd18c"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',quit:'<path d="M12 2v10m5-7a9 9 0 1 1-10 0"/>',
  back:'<path d="m14 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
  folder:'<path fill="#ffd994" d="M2 7V5q0-1 2-1h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z"/>',
  new:'<path d="M2 7V5q0-1 2-1h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM9 13.5h6m-3-3v6"/>',
  add:'<path d="M14 2H6Q4 2 4 4v16q0 2 2 2h12q2 0 2-2V8zM14 2v6h6M9 14h6m-3-3v6"/>',
  sort:'<path d="m16 3-7 10m-3-2 6 4-3 6q-6-1-8-5zM18 14v6m-3-3h6M6 3v4M4 5h4"/>',
  file:'<path d="M14 2H6Q4 2 4 4v16q0 2 2 2h12q2 0 2-2V8zM14 2v6h6M8 13h8m-8 4h5"/>',
  down:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  drive:'<g stroke="none"><path fill="#0f9d58" d="M8 2h8L5 21 1 14z"/><path fill="#fbbc04" d="M8 2h8l7 12h-8z"/><path fill="#4285f4" d="M9 14h14l-4 7H5z"/><path fill="#188038" d="M8 2h8l-4 7z"/><path fill="#ea4335" d="M15 14h8l-4 7z"/><path fill="#1967d2" d="M1 14h8l-4 7z"/></g>'
}
export function icon(key){
  const template=document.createElement('template')
  template.innerHTML='<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">'+paths[key]+'</svg>'
  return template.content.firstChild
}
