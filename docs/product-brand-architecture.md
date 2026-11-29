# Running App: Product, Brand & Architecture Document

Working name: [App Name]  |  Version 0.1 (draft)  |  Market: Nigeria first, then Africa

## 1. Overview

A territory-based running app built for Nigerian and African runners. Every run claims real space on the map, runners compete as clubs, as individuals, or with friends in other cities, and everything is designed around safety, privacy and local running culture.

The idea was inspired by apps like INTVL, but the focus here is different: clubs as the core unit, privacy-first territory, local payments, and competitions open to anybody.

## 2. Problem and Audience

Running is growing fast in Nigeria, especially in the morning and at weekend group runs. Global apps do not handle local payments, local routes, run-club culture, or the safety concerns of running in Nigerian cities.

**Target users**

- Women aged 22 to 45 and men aged 25 to 50
- Working professionals who run early in the morning or at weekends
- Run-club members and organisers
- Solo runners who want to compete without joining a club
- Friends spread across cities who want a shared leaderboard

## 3. Core Features

### 3.1 Three competition modes

| Mode | Who it is for | What they compete on |
|---|---|---|
| Community | Run-club members | Club territory and club leaderboard |
| Individual | Solo runners, no club needed | City leaderboard and personal territory |
| Friends | People added by username or email, in any city | Total distance (weekly, monthly, all-time) on a private leaderboard |

### 3.2 Territory and privacy rules

- **Start point:** shown as the nearest public bus stop or landmark, never the runner's home.
- **End point:** shown as the furthest point reached along a public road. This is what shows that you have passed the current runner's territory and you are leading.
- **Home protection:** if a runner often starts or finishes in the same place, the app treats it as home and hides a 200 to 300 metre radius around it.
- **Ownership:** a road segment or zone belongs to whoever covered the most distance on it that week.
- **Visibility:** runs are shared only with friends or clubs unless the runner chooses otherwise.

### 3.3 Competitions and rewards

Rewards are won through competitions with prizes, not given as data or airtime.

- Weekly and monthly distance challenges
- Club vs club territory battles
- Sponsored competitions with prizes from local brands, such as race entries and sports gear
- Virtual races with finisher certificates
- Open to anybody: anyone can join races and competitions, in a club or not

### 3.4 Other features

- Run feed with photos and route previews
- Streaks and personal records
- Beginner and race-prep training plans
- Live location sharing with a trusted contact
- Community-rated safe routes

## 4. Brand and Colour

**Direction:** bold, energetic orange, inspired by the ping-pong-ball orange associated with the Marty Supreme film. Orange suits running: it is high-energy, visible in low morning light, and stands out from the blue and green used by most fitness apps.

The shipped design uses a white UI with orange as the accent. Final tokens are in `design-tokens.json`.

| Role | Colour | Hex |
|---|---|---|
| Primary | Vibrant Orange | #FF6B1A |
| Primary dark (pressed states, text on white) | Burnt Orange | #E8530E |
| Ink | Near Black | #141414 |
| Background | White | #FFFFFF |
| Surface and cards | Warm Grey | #F6F4F1 |
| Warm tint | Peach | #FFF1E8 |
| Success | Green | #2E9E5B |

Usage: orange for primary buttons, active tabs, the runner's own route and territory highlights. Use dark text on orange buttons (white on orange has weak contrast). On maps show your territory in orange, friends in light orange (#FFB27A) and rivals in grey.

## 5. Low-Fidelity Architecture Design

First, simple design for the MVP, to be refined with a developer.

```
+---------------------------+
|   Mobile Web App (PWA)    |
|  - GPS run recorder       |
|  - Map screen (MapLibre)  |
|  - Feed, clubs, boards    |
|  - Offline run cache      |
+-------------+-------------+
              |  HTTPS / REST + WebSocket (live boards)
              v
+---------------------------+
|        API Gateway        |
|   Auth, rate limiting     |
+------+------+------+------+
       |      |      |
       v      v      v
+------+  +---+----+  +--------+
| User |  | Run &  |  | Social |
| Club |  | Terri- |  | Feed & |
| Svc  |  | tory   |  | Notifs |
+--+---+  +---+----+  +----+---+
   |          |            |
   v          v            v
+-------------------------------+
| PostgreSQL + PostGIS (main DB)|
| Redis (leaderboards, cache)   |
| Object storage (photos)       |
+-------------------------------+
       ^
+------+---------------------+
| External services          |
| - Map data (OpenStreetMap) |
| - Payments (Paystack /     |
|   Flutterwave)             |
| - Push (Firebase)          |
| - Email / SMS / OTP        |
+----------------------------+
```

| Layer | Choice (suggested) | Purpose |
|---|---|---|
| Client | Installable web app (PWA), later a native wrapper | One codebase for Android and iOS |
| Maps | MapLibre with OpenStreetMap vector tiles | Light, low-data maps |
| Backend | Node.js (NestJS) or a managed backend such as Supabase | APIs for users, runs, clubs and territory |
| Database | PostgreSQL with PostGIS | Users, runs and geographic territory data |
| Cache and leaderboards | Redis | Fast live rankings |
| File storage | S3-compatible object storage | Profile and run photos |
| Auth | Email, Google sign-in, phone OTP | Sign-up and friend search |
| Payments | Paystack or Flutterwave | Naira payments for premium plans and race entries |
| Notifications | Firebase Cloud Messaging | Territory alerts, challenge updates |
| Hosting | A cloud region close to users, such as AWS Cape Town | Lower latency for African users |

**Recording a run:** record GPS points on the phone (even offline), simplify the route, upload when connected, snap to roads on the server, apply the home-hiding rule, check for cheating, then update territory and leaderboards.

**Claiming territory:** each road segment stores weekly distance per runner; the runner with the most distance holds it; when someone passes the holder, ownership changes and the previous holder is notified.

**Anti-cheat checks:** reject impossible speeds (bike, okada, keke, car), flag GPS spoofing and teleporting points, allow manual review.

| Entity | Key fields |
|---|---|
| User | id, username, email, city, privacy settings |
| Club | id, name, city, admins, members |
| Friend link | user A, user B, status |
| Run | id, user, start (bus stop), end, distance, time, route |
| Road segment | id, geometry, city |
| Territory claim | segment, user or club, week, distance |
| Competition | id, type, dates, prize, sponsor, entrants |
| Leaderboard entry | scope (club, city, friends), user, distance, rank |

## 6. MVP Scope

**Version 1 includes:** GPS run tracking with offline support; sign-up, usernames and friend search; run feed; club creation and club leaderboards; individual and friends leaderboards; privacy controls (bus-stop starts, hidden home area); basic territory for neighbourhood zones.

**Later:** full road-segment territory battles; competitions with sponsor prizes and virtual races; training plans; live location sharing and safe-route ratings; Pidgin and local-language support; expansion beyond Lagos.

## 7. Launch Plan

1. Launch in Lagos first, with Abuja and Ogun State close behind.
2. Partner with 5 to 10 run clubs before launch and give them early access.
3. Recruit club ambassadors and grow through WhatsApp, Instagram and X.
4. Run a launch competition with a real prize.
5. Expand to Port Harcourt and Ibadan, then Ghana and Kenya.

## 8. Making Money

- Brand sponsorship of competitions and prizes
- Race organisers selling virtual races and entries
- Corporate wellness challenges
- Optional premium coaching plans priced in naira

## 9. Risks

| Risk | Mitigation |
|---|---|
| Larger apps add Nigerian pricing or local clubs | Build deep local relationships with clubs and race organisers |
| Territory data exposes where runners live | Bus-stop starts, hidden home area, private-by-default sharing |
| Cheating ruins leaderboards | Speed checks, spoofing detection, manual review |
| Data costs put users off | Vector maps, route simplification, offline recording |
| Data protection compliance | Follow the Nigeria Data Protection Act from the start |

## 10. Open Questions

- What is the app name?
- Will you build it yourself or with a developer or team?
- Which run clubs will you approach first?
- Which sponsors or brands do you want for the first competition?
