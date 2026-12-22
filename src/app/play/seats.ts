/** Player colours, in seat order (seat 1 is the captain). Also listed in DESIGN.md. */
export const seatColours = ["#f45d1e", "#2f86ea", "#9b5de5", "#d19a00"];
export const seatColour = (seat: number | null) => seat ? seatColours[seat - 1] : "var(--unheld)";
