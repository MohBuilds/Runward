import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Legal } from "../play/legal";

export const metadata: Metadata = { title: "Privacy policy · Who Runs Here", description: "What Who Runs Here stores, who sees it and how to delete it." };

export default function Privacy() {
  return <Legal title="Privacy" turn="policy">
    <p>Who Runs Here is a walking and running game for small groups of friends. This page says what we store, who can see it, and how to remove it. We do not sell your data and there are no adverts or advertising trackers.</p>

    <h2>What we store</h2>
    <ul>
      <li><strong>Your league:</strong> the league name, your nickname, the three places (names and map pins) and the distances you log.</li>
      <li><strong>Your photo, if you add one:</strong> shrunk to a small square on your device first. You can remove it in Settings.</li>
      <li><strong>GPS outings:</strong> your browser or the recorder app sends the readings for an outing. The server measures the distance from them and keeps only the points inside your league’s places. Your private profile stores the finish time and total distance of each walk, including distance outside league places. We discard GPS points outside those places. Each reading carries a running step count, used once to leave out distance ridden in a vehicle and then discarded.</li>
      <li><strong>Your account, if you sign in:</strong> your name and email address, and for Google sign-in the basic profile Google shares (name, email, picture). We do not get your Google password or read your Google data.</li>
      <li><strong>A cookie:</strong> one that keeps you in your leagues, and sign-in cookies if you use an account. Your light or dark choice and unfinished outings are kept in your browser.</li>
      <li><strong>Alerts, if you turn them on:</strong> the address your browser gives us for sending them.</li>
      <li><strong>Product counts:</strong> events such as “a league was created”, recorded with random IDs, to see whether the game works.</li>
      <li><strong>Abuse limits:</strong> a scrambled form of your IP address, deleted within about a day.</li>
    </ul>

    <h2>Location</h2>
    <p>We use your location only during an outing you start. The recorder app keeps reading it with the screen locked until you finish or discard the outing, and shows a system indicator or notification while it does. It does not read your location at any other time.</p>
    <p>During the same outing, and only then, the web app reads your phone’s motion sensor and the recorder reads its step counter. This is how we tell walking from sitting in traffic.</p>

    <h2>Who sees what</h2>
    <ul>
      <li>People in your league see your nickname, your photo, your distances and the place names.</li>
      <li>Nobody in your league sees where you are or your routes. Your saved route inside a place is shown only to you.</li>
      <li>Anyone with your invite link can see the league name, nicknames, places and who holds them. Share it with friends only.</li>
    </ul>

    <h2>Services we rely on</h2>
    <ul>
      <li><strong>Vercel</strong> hosts the website and the app download.</li>
      <li><strong>Neon</strong> runs our database, sign-in, live updates and scheduled jobs. When you take over a place, your nickname and the place name may be sent through Neon’s AI Gateway to write a short message you can share.</li>
      <li><strong>Google</strong> handles sign-in if you choose it.</li>
      <li><strong>OpenFreeMap</strong> serves the maps, and <strong>OpenStreetMap Nominatim</strong> handles place and city searches. They receive your IP address or your search words.</li>
      <li><strong>Your browser’s push service</strong> (Apple, Google or Mozilla) delivers alerts.</li>
    </ul>
    <p>These services may process data outside your country.</p>

    <h2>How long we keep it</h2>
    <ul>
      <li>A league nobody uses for 90 days is deleted with its distances and routes.</li>
      <li>A guest session expires after 60 days without a visit.</li>
      <li>Product counts are deleted after about 13 months.</li>
      <li>Your account stays until you ask us to delete it.</li>
    </ul>

    <h2>Your choices</h2>
    <ul>
      <li>Delete any outing from the open week on your league board.</li>
      <li>Remove your name and distances from a league with the option at the bottom of its board. The captain can delete the whole league.</li>
      <li>Turn off alerts or location in your browser or phone settings.</li>
      <li>To get a copy of your data, correct it or delete your account, write to <Contact/>. We answer within 30 days.</li>
    </ul>

    <h2>Children</h2>
    <p>Who Runs Here is not for children under 13.</p>

    <h2>Changes and contact</h2>
    <p>If this policy changes, the date above changes too. Questions go to <Contact/>. See also the <Link href="/terms">terms of service</Link>.</p>
  </Legal>;
}
