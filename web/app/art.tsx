// Whole-pixel coordinates keep the tiny portraits sharp at both sizes.
export function Bot({ green = false, small = false }: { green?: boolean; small?: boolean }) {
  const base = green ? "#52dfbb" : "#aa8aff";
  const shade = green ? "#25ad96" : "#7751cc";
  const light = green ? "#afffe3" : "#dccaff";
  const ink = "#211e2a";
  return (
    <svg aria-hidden="true" className={small ? "portrait" : "fighter"}
      viewBox={small ? "3 0 32 26" : "0 0 42 38"} shapeRendering="crispEdges">
      <g transform={green ? "translate(42 0) scale(-1 1)" : undefined} fill={ink}>
        {!small && <>
          <path opacity=".13" d="M10 36h18v1h-2v1H12v-1h-2z"/>
          <path d="M9 22h18v3h3v5h-3v3H13v-2h-3v-3H7v-4h2z"/>
          <path fill={shade} d="M13 24h14v5h-2v2H15v-2h-2z"/>
          <path fill={base} d="M17 25h10v4h-3v1h-6z"/>
          <path d="M19 26h6v3h-6z"/>
          <path fill="#ffde53" d="M20 27h4v1h-4z"/>
          <path d="M4 22h8v2h3v6h-2v2H5v-2H2v-6h2z"/>
          <path fill={shade} d="M5 24h6v2h2v3h-2v1H6v-2H4v-3h1z"/>
          <path fill={base} d="M5 24h6v2h1v2H6v-1H4v-2h1z"/>
          <path fill={light} d="M5 24h4v1H5z"/>
        </>}
        {green ? <>
          <path d="M10 10V2h3v2h3v2h3v4zM24 9V4h2V2h3v8z"/>
          <path fill={base} d="M12 5h1v1h2v2h-3zM26 6h1v2h-1z"/>
        </> : <>
          <path d="M15 8V5h-2V1h1V0h4v1h1v4h-2v3z"/>
          <path fill="#ffda45" d="M15 2h2v2h-2z"/>
        </>}
        <path d="M10 6h17v1h3v2h2v3h2v9h-2v2h-3v2H11v-2H8v-2H5v-9h2V9h1V8h2z"/>
        <path fill={shade} d="M11 8h16v1h2v2h1v2h2v7h-2v2h-3v1H12v-2H9v-2H7v-6h2v-3h2z"/>
        <path fill={base} d="M11 8h16v1h2v2h1v2h2v7h-3v2H15v-2h-2v-8H9v-2h2z"/>
        <path fill={light} d="M12 8h14v1H13v2h-3v-1h2z"/>
        <path fill="#fff" d="M14 8h6v1h-6zM11 10h2v1h-2z"/>
        <path d="M5 12h7v2h1v6h-2v1H5v-2H3v-5h2z"/>
        <path fill={shade} d="M5 14h6v5H5z"/>
        <path fill={base} d="M5 14h4v4H5z"/>
        <path fill={light} d="M5 14h4v1H5z"/>
        <path d="M16 11h14v1h2v2h1v5h-2v2H16v-1h-2v-7h2z"/>
        <path fill="#393646" d="M17 12h12v1H17v1h-2v-1h2z"/>
        <path fill={light} d={green ? "M18 14h2v1h2v4h-3v-2h-1zM27 15h1v-1h2v3h-1v2h-2z" : "M19 14h3v5h-3zM27 14h3v5h-3z"}/>
        <path fill="white" d="M19 15h2v2h-2zM28 15h1v2h-1z"/>
        {!small && <>
          <path d="M31 20h8v2h2v7h-2v2h-9v-2h-2v-7h3z"/>
          <path fill={shade} d="M32 22h6v2h1v4h-2v1h-6v-2h-1v-3h2z"/>
          <path fill={base} d="M32 22h6v2h1v3h-6v-2h-3v-1h2z"/>
          <path fill={light} d="M32 22h5v1h-4v1h-2v-1h1z"/>
          <path d="M35 26h1v2h-1zM38 26h1v2h-1z"/>
        </>}
      </g>
    </svg>
  );
}

export function Hero() {
  return (
    <div className="hero">
      {[false, true].map(green => (
        <div key={String(green)} className={green ? "mascot right" : "mascot left"}>
          <svg className="sparks" aria-hidden="true" viewBox="0 0 190 110" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
            <path d="M23 42h29M9 53h32M27 64h17M146 81h10m-5-5v10" />
            <path fill="#ffda44" d="m53 6 3 9 9 3-9 3-3 9-3-9-9-3 9-3zM162 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>
          </svg>
          <Bot green={green}/>
        </div>
      ))}
      <div>
        <h1>Prompt Battle <span>Arena<svg viewBox="0 0 176 14" aria-hidden="true"><path d="M3 8Q82 -5 173 5L174 10Q92 5 4 14Z" fill="#ffcf29"/></svg></span></h1>
        <p>Two prompts. One task. Let the AI judge decide.</p>
      </div>
    </div>
  );
}

export function Versus() {
  return (
    <svg className="versus" viewBox="0 0 90 90" aria-hidden="true">
      <defs><path id="burst" d="M44 3l8 13L66 7l1 16 17-1-9 15 13 8-15 8 8 15-17-2-1 17-14-10-9 14-7-16-16 7 3-17-17-2 12-13L3 35l17-4-5-16 17 5z"/></defs>
      <g stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
        <use href="#burst" fill="currentColor" transform="translate(1 3)"/>
        <use href="#burst" fill="#ffda44"/>
      </g>
      <text x="44" y="55" textAnchor="middle" fill="currentColor" transform="rotate(-10 45 45)">VS</text>
    </svg>
  );
}
