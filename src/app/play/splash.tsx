import { lanePath } from "./mark";

/**
 * The opening of the installed app: the two lanes draw themselves, the dot drops in, the name rises.
 * CSS only, so it shows with the first paint. It appears once per launch and never in a browser tab.
 */
export function Splash() {
  return <div className="rw-splash" aria-hidden="true">
    <svg width="132" height="132" viewBox="0 0 64 64">
      <path className="rw-splash-lane" pathLength={1} d={lanePath}/>
      <path className="rw-splash-line" pathLength={1} d={lanePath}/>
      <circle className="rw-splash-dot" cx="33" cy="55" r="7"/>
    </svg>
    <p>Who Runs <em>Here</em></p>
  </div>;
}
