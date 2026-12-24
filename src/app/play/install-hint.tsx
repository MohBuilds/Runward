/** How to put the app on your phone. Hidden once you are already using the installed app. */
export function InstallHint() {
  return <details className="rw-install"><summary>Put this app on your phone</summary>
    <p className="rw-note"><strong>iPhone:</strong> open this site in Safari, tap Share, then “Add to Home Screen”. Open it from the new icon.</p>
    <p className="rw-note"><strong>Android:</strong> in Chrome, open the menu and tap “Install app” or “Add to Home screen”.</p>
  </details>;
}
