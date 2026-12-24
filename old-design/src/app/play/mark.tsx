/** A question mark drawn as two running-track lanes. The dot takes the colour of whoever holds the place. */
export const lanePath = "M19 24c0-8 6-14 14-14s13 5 13 13c0 6-4 9-8 12-3 2-5 4-5 8";

export function Mark({ size = 32, dot = "#ff6a2b" }: { size?: number; dot?: string }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d={lanePath} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round"/>
    <path d={lanePath} fill="none" stroke="var(--bg, #07080a)" strokeWidth="1.6" strokeLinecap="round"/>
    <circle cx="33" cy="55" r="7" fill={dot}/>
  </svg>;
}
