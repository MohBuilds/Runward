/** Player colours, in seat order (seat 1 is the captain). Also listed in DESIGN.md. */
export const seatColours = ["#f45d1e", "#2f86ea", "#9b5de5", "#d19a00", "#1f9d6b", "#e0457b", "#0f9bb0", "#7a8a1f", "#8a5a44", "#5b63d3"];
/** A league holds this many players, one colour each. */
export const maxPlayers = seatColours.length;
export const seatColour = (seat: number | null) => seat ? seatColours[seat - 1] : "var(--unheld)";
