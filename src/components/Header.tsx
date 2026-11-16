/** Horizontal banner across the top of the app. */
export function Header() {
  return (
    <header className="app-header">
      <svg className="app-header__logo" viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
        <line x1="11" y1="27" x2="29" y2="13" />
        <line x1="11" y1="27" x2="29" y2="29" />
        <circle cx="11" cy="27" r="6" />
        <circle cx="29" cy="13" r="5" />
        <circle cx="29" cy="29" r="5" />
      </svg>
      <div className="app-header__text">
        <h1>Graph Editor</h1>
        <p>Drag nodes onto the canvas, rearrange them freely, and drop them back on the panel to delete.</p>
      </div>
    </header>
  )
}
