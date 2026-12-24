import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Legal } from "../play/legal";

export const metadata: Metadata = { title: "Terms of service · Who Runs Here", description: "The rules for using Who Runs Here." };

export default function Terms() {
  return <Legal title="Terms of" turn="service">
    <p>By using Who Runs Here you agree to these terms. If you do not agree, please do not use it.</p>

    <h2>The service</h2>
    <p>Who Runs Here is a free game in which small groups record walking and running distance at places they choose. It is a pilot: features can change, stop or lose data, and it may be unavailable at times.</p>

    <h2>Who can play</h2>
    <p>You must be at least 13. If you are under 18, have a parent or guardian’s permission.</p>

    <h2>Play safely</h2>
    <ul>
      <li>Walk or run only where you are allowed to and where it is safe. Watch traffic and your surroundings, not your phone.</li>
      <li>Check with a doctor before exercise if you have a health concern. The game is not medical or fitness advice.</li>
      <li>You take part at your own risk. No place in a league is checked or endorsed by us.</li>
    </ul>

    <h2>Play fair</h2>
    <ul>
      <li>Do not fake GPS readings or enter distance you did not cover.</li>
      <li>Do not use anyone’s home or private property as a place.</li>
      <li>Do not use offensive names, harass players, or try to break, overload or copy the service.</li>
      <li>Share invite links only with people you want in your league.</li>
    </ul>
    <p>We may remove leagues or block players who break these rules.</p>

    <h2>Your content</h2>
    <p>The names and distances you enter stay yours. You let us store and show them to your league so the game works.</p>

    <h2>Maps and the app</h2>
    <p>Map data is © OpenStreetMap contributors. The Android recorder is for use with this service only.</p>

    <h2>Liability</h2>
    <p>The service is provided as it is, without promises that distances are exact or that it will be available. As far as the law allows, we are not liable for injury, loss or damage from using it. Nothing here removes rights the law gives you.</p>

    <h2>Ending and changes</h2>
    <p>You can stop at any time and delete your data as described in the <Link href="/privacy">privacy policy</Link>. We may update these terms; the date above shows when. The laws of the Federal Republic of Nigeria apply.</p>

    <h2>Contact</h2>
    <p>Write to <Contact/>.</p>
  </Legal>;
}
