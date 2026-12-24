import React, { useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking, PermissionsAndroid, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import { clearOuting, database, sinceStart, startTracking, task } from "./tracking";
import StepCounter from "./modules/step-counter";

const key = "league-recorder-pair";
// The league website. Set EXPO_PUBLIC_LEAGUE_ORIGIN at build time to point a test build elsewhere.
const defaultOrigin = process.env.EXPO_PUBLIC_LEAGUE_ORIGIN || "https://who-runs-here.vercel.app";

/** whorunshere://pair?code=…&origin=… from the league board's "Connect it to this league". */
function pairLink(url) {
  if (!url?.startsWith("whorunshere://pair")) return null;
  const query = new URLSearchParams(url.split("?")[1] || "");
  return { code: query.get("code") || "", origin: query.get("origin") || "" };
}
async function request(origin, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const result = await fetch(origin + "/api/play/recorder", { method: "POST", headers, body: JSON.stringify(body) });
  const data = await result.json();
  if (!result.ok) throw Error(data.message || "The board is unavailable. Try again.");
  return data;
}

async function allowLocation() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw Error("Allow precise location in Settings to record a walk.");
  if (Platform.OS === "ios" && !(await Location.requestBackgroundPermissionsAsync()).granted)
    throw Error("Choose Always in Settings so recording can continue when the phone locks.");
  if (Platform.OS === "android" && Platform.Version >= 33)
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
}

/** True when this phone can count steps and may: that is what tells a walk from a ride in traffic. */
async function startSteps() {
  if (!StepCounter) return false;
  if (Platform.Version >= 29 && await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION) !== PermissionsAndroid.RESULTS.GRANTED) return false;
  return StepCounter.start();
}

function Button({ title, onPress, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} style={[styles.button, disabled && { opacity: .5 }]} onPress={onPress}><Text style={styles.buttonText}>{title}</Text></Pressable>;
}

export default function App() {
  const [pair, setPair] = useState(null);
  const [origin, setOrigin] = useState(defaultOrigin);
  const [code, setCode] = useState("");
  const [outing, setOuting] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(Date.now);
  const gate = useRef(false);

  async function refresh() {
    const db = await database();
    setOuting(await db.getFirstAsync("SELECT * FROM outing"));
  }
  useEffect(() => {
    (async () => {
      const saved = await SecureStore.getItemAsync(key);
      if (saved) setPair(JSON.parse(saved));
      await refresh();
      setReady(true);
    })().catch(e => setMessage(e.message));
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") refresh().catch(e => setMessage(e.message));
    });
    // Opened from the board: pair straight away with the code in the link.
    const onLink = url => {
      const link = pairLink(url);
      if (link) act(() => connect(link.origin || defaultOrigin, link.code));
    };
    Linking.getInitialURL().then(onLink);
    const linkSub = Linking.addEventListener("url", ({ url }) => onLink(url));
    return () => { clearInterval(tick); sub.remove(); linkSub.remove(); };
    // Once, on launch: act and connect only read refs and the arguments they are given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(work) {
    if (gate.current) return;
    gate.current = true; setBusy(true); setMessage("");
    try { await work(); }
    catch (e) { setMessage(e.message || "Try again when you have a connection."); }
    finally { await refresh().catch(() => {}); gate.current = false; setBusy(false); }
  }
  async function connect(address = origin, pairing = code) {
    if (await database().then(db => db.getFirstAsync("SELECT id FROM outing"))) throw Error("Finish or discard this outing before connecting another league.");
    let site;
    try { site = new URL(address.trim()); } catch { throw Error("Enter the HTTPS address of your league website."); }
    if (site.protocol !== "https:" && !(__DEV__ && site.protocol === "http:")) throw Error("Enter the HTTPS address of your league website.");
    const details = await request(site.origin, { action: "pair", code: pairing.trim() });
    const next = { token: details.token, league: details.league, name: details.name, origin: site.origin };
    await SecureStore.setItemAsync(key, JSON.stringify(next));
    setPair(next); setCode(""); setOrigin(site.origin);
    setMessage(`Connected to ${details.name}.`);
  }
  async function disconnect() {
    await request(pair.origin, { action: "disconnect" }, pair.token).catch(() => {});
    await SecureStore.deleteItemAsync(key);
    setPair(null);
  }
  async function start() {
    await allowLocation();
    const info = await request(pair.origin, { action: "start" }, pair.token);
    const db = await database();
    const stepcheck = await startSteps();
    await db.runAsync("INSERT INTO outing (id, state, started, submission, season, week, name, stepcheck) VALUES(1,'recording',?,lower(hex(randomblob(16))),?,?,?,?)", Date.now(), info.season, info.week, info.name, stepcheck ? 1 : 0);
    if (!stepcheck) setMessage("No step counting, so this walk will be saved as unverified. Allow physical activity access to have it count as GPS.");
    try { await startTracking(); }
    catch (error) { await clearOuting(db); throw error; }
  }
  async function stop() {
    if (await Location.hasStartedLocationUpdatesAsync(task)) await Location.stopLocationUpdatesAsync(task);
  }
  async function finish() {
    await stop();
    const db = await database();
    await db.runAsync("UPDATE outing SET state='pending'");
    const rows = await db.getAllAsync("SELECT * FROM fixes ORDER BY stamp");
    if (rows.length < 2) throw Error("Too few GPS readings to score this walk. Discard it to start another.");
    const steps = sinceStart(rows);
    const fixes = rows.map((r, i) => [r.lat, r.lon, Math.round((r.stamp - outing.started) / 1000), r.accuracy, ...(outing.stepcheck ? [steps[i]] : [])]);
    const result = await request(pair.origin, { action: "finish", submissionId: outing.submission, season: outing.season, week: outing.week, fixes }, pair.token);
    await clearOuting(db);
    setMessage(result.replayed ? "Already saved to your board." : result.saved.length ? "Saved to the league board." : `Finished. You walked ${((result.walked || 0) / 1000).toFixed(2)} km, none of it inside your league places.`);
  }
  function discard() {
    Alert.alert("Discard this outing?", "Its GPS readings will be removed from this phone.", [
      { text: "Keep outing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => act(async () => { await stop(); await clearOuting(await database()); }) }
    ]);
  }
  const seconds = outing ? Math.max(0, Math.floor((now - outing.started) / 1000)) : 0;
  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.brand}>WHO RUNS HERE · RECORDER</Text>
    <Text style={styles.title}>{outing?.state === "pending" ? "Ready to\n" : outing ? "On your\n" : pair ? "Ready to\n" : "Connect\n"}<Text style={styles.em}>{outing?.state === "pending" ? "save." : outing ? "walk." : pair ? "walk?" : "your league."}</Text></Text>
    {!pair && <><Text style={styles.body}>On your league board, open “Record with your phone locked” and tap “Connect it to this league”. Or type the code it shows.</Text>
      <TextInput style={styles.input} accessibilityLabel="Pairing code" placeholder="Pairing code" autoCapitalize="characters" autoCorrect={false} value={code} onChangeText={setCode}/>
      <Button title="Connect" disabled={!ready || busy || !code.trim()} onPress={() => act(() => connect())}/>
      <Text style={styles.label}>League website</Text>
      <TextInput style={styles.input} accessibilityLabel="League website" keyboardType="url" autoCapitalize="none" autoCorrect={false} value={origin} onChangeText={setOrigin}/></>}
    {pair && !outing && <><Text style={styles.label}>{pair.name || "Your league"}</Text>
      <Text style={styles.body}>Start while online. Then lock your phone and walk or run through your league’s places. Distance inside them counts.</Text>
      <Button title="Start outing" disabled={busy} onPress={() => act(start)}/></>}
    {outing && <View style={styles.bib}>
      <View style={styles.bibTop}><Text style={styles.label}>{outing.name}</Text><Text style={styles.label}>{outing.state === "pending" ? "Not saved" : "Recording"}</Text></View>
      {outing.state === "recording" && <Text style={styles.timer}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,"0")}</Text>}
      <Text style={styles.bibFoot}>{outing.state === "pending" ? "Your recording stays on this phone until it saves." : "You can lock your phone. Come back here to finish."}</Text>
      <Button title={busy ? "Working…" : outing.state === "pending" ? "Retry save" : "Finish and save"} onPress={() => act(finish)} disabled={busy}/>
      <Text accessibilityRole="button" onPress={busy ? undefined : discard} style={styles.link}>Discard outing</Text></View>}
    {!!message && <Text style={styles.body} accessibilityLiveRegion="polite">{message}</Text>}
    {pair && <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(pair.origin + "/play/leagues/" + pair.league)}>Open league board ↗</Text>}
    {pair && !outing && <Text accessibilityRole="button" style={styles.link} onPress={() => act(disconnect)}>Disconnect this league</Text>}
  </ScrollView></SafeAreaView>;
}

// The web season style: editorial headline with a serif italic turn, monospace labels, the orange race bib.
const mono = Platform.select({ ios: "Menlo", default: "monospace" });
const serif = Platform.select({ ios: "Georgia", default: "serif" });
const styles = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#fff"},content:{padding:26,paddingTop:64,gap:18},
  brand:{fontFamily:mono,fontSize:12,fontWeight:"600",letterSpacing:1.2,color:"#565d67"},
  title:{fontSize:52,lineHeight:52,fontWeight:"800",letterSpacing:-2.6,color:"#0d0f12"},
  em:{fontFamily:serif,fontStyle:"italic",fontWeight:"400",letterSpacing:-1.5},
  body:{fontSize:17,lineHeight:25,color:"#565d67"},
  label:{fontFamily:mono,fontSize:12,fontWeight:"600",letterSpacing:1,textTransform:"uppercase",color:"#191813"},
  button:{backgroundColor:"#0d0f12",minHeight:52,justifyContent:"center",paddingHorizontal:22,borderRadius:10},
  buttonText:{color:"#fff",textAlign:"center",fontWeight:"700",fontSize:17},
  bib:{backgroundColor:"#ff7137",padding:24,gap:16,borderRadius:8,transform:[{rotate:"1deg"}],shadowColor:"#eceef1",shadowOffset:{width:4,height:6},shadowOpacity:1,shadowRadius:0,elevation:0},
  bibTop:{flexDirection:"row",justifyContent:"space-between",borderBottomWidth:2,borderColor:"#191813",paddingBottom:12},
  bibFoot:{borderTopWidth:2,borderStyle:"dashed",borderColor:"#191813",paddingTop:12,fontSize:15,color:"#191813"},
  timer:{fontSize:84,lineHeight:88,fontWeight:"900",letterSpacing:-4,color:"#191813",textAlign:"center",fontVariant:["tabular-nums"]},
  input:{borderColor:"#848b95",borderWidth:1,backgroundColor:"#f6f7f8",padding:14,minHeight:52,borderRadius:10,fontSize:17,color:"#0d0f12"},
  link:{textDecorationLine:"underline",paddingVertical:12,fontSize:16,color:"#0d0f12"}
});
