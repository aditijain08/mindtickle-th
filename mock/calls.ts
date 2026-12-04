/**
 * Marcus Bell's six discovery calls from Q3 2026. Ids run c1..c6 in date order.
 * Transcripts are short excerpts: each line is one speaker turn, and timestamps
 * are unique within a call so a "mm:ss" value identifies exactly one line.
 * Everything here is fictional.
 */

export type CallParticipant = {
  name: string;
  role: string;
  side: "aria" | "buyer";
};

export type TranscriptLine = {
  /** "mm:ss" from the start of the call. */
  t: string;
  speaker: string;
  text: string;
};

export type Call = {
  id: string;
  title: string;
  account: string;
  /** ISO date, e.g. "2026-08-06". */
  date: string;
  durationMinutes: number;
  participants: CallParticipant[];
  transcript: TranscriptLine[];
};

const MARCUS: CallParticipant = { name: "Marcus Bell", role: "Account executive", side: "aria" };

export const CALLS: Call[] = [
  {
    id: "c1",
    title: "Brookfield · Initial discovery",
    account: "Brookfield Public Safety",
    date: "2026-07-14",
    durationMinutes: 37,
    participants: [
      MARCUS,
      { name: "Renee Castillo", role: "Director of public safety operations", side: "buyer" },
      { name: "Omar Haddad", role: "Compliance lead", side: "buyer" },
    ],
    transcript: [
      { t: "00:42", speaker: "Marcus Bell", text: "Thanks both for making the time. Before I say anything about Aria, I'd like to hear how public safety coverage works for Brookfield today and where it's under strain." },
      { t: "01:20", speaker: "Renee Castillo", text: "We cover the downtown campus and four satellite facilities with two shifts of officers and a camera network that's about ten years old. Overnight is the hard part. We're stretched thin and we miss things." },
      { t: "02:35", speaker: "Marcus Bell", text: "When you say you miss things, can you give me a recent example?" },
      { t: "03:10", speaker: "Renee Castillo", text: "Last month someone was inside the east maintenance yard for almost forty minutes before a camera operator noticed. Nothing was taken, but the board asked questions." },
      { t: "05:02", speaker: "Marcus Bell", text: "That sounds uncomfortable to explain. What did the board actually want to see change?" },
      { t: "05:44", speaker: "Renee Castillo", text: "Faster detection and a clear record of what happened. They want evidence they can stand behind, not a guess." },
      { t: "08:20", speaker: "Marcus Bell", text: "Is there a number or a target you're being held to, like response time or incidents caught?" },
      { t: "08:55", speaker: "Renee Castillo", text: "Not formally yet. That's part of what we need to define. Right now it's a feeling that we're behind." },
      { t: "11:58", speaker: "Omar Haddad", text: "Can I raise something early? If these drones record continuously, who decides how long we keep the footage, and who can pull it for a public records request? Our retention rules get audited every year, and I don't want to be the one explaining a gap." },
      { t: "12:15", speaker: "Marcus Bell", text: "So if the drones record continuously, you need to know who decides how long footage is kept and who can pull it for a public records request, because retention gets audited and you don't want to be explaining a gap. Did I get that right?" },
      { t: "12:34", speaker: "Omar Haddad", text: "Exactly. That's the part nobody has been able to answer for us so far." },
      { t: "12:48", speaker: "Marcus Bell", text: "Understood. Let me show you how the platform handles capture and storage, then we'll come back to what your policy needs." },
      { t: "15:10", speaker: "Marcus Bell", text: "Each patrol records only while an event is flagged, and retention is set per site in the admin console, with a full access log." },
      { t: "15:52", speaker: "Renee Castillo", text: "That helps. We would still want legal to read the details before we commit to anything." },
      { t: "24:30", speaker: "Marcus Bell", text: "Let's use the next call to go deeper on security requirements. Who should be there so we don't have to repeat ourselves?" },
      { t: "25:05", speaker: "Renee Castillo", text: "Daniel Okafor from IT security should join. He'll have opinions on how this touches our network." },
      { t: "36:20", speaker: "Marcus Bell", text: "I'll send a recap tonight with the retention question at the top and an invite for Daniel. Talk Thursday." },
    ],
  },
  {
    id: "c2",
    title: "Harborview Port Authority · Discovery",
    account: "Harborview Port Authority",
    date: "2026-07-29",
    durationMinutes: 33,
    participants: [
      MARCUS,
      { name: "Tomas Lindqvist", role: "Port security manager", side: "buyer" },
      { name: "Priya Nair", role: "Facilities operations lead", side: "buyer" },
    ],
    transcript: [
      { t: "00:35", speaker: "Marcus Bell", text: "Thanks for joining, Tomas and Priya. I'd like to understand how you secure the port today and what's driving the conversation now." },
      { t: "01:10", speaker: "Tomas Lindqvist", text: "We run twelve kilometres of perimeter fence plus the container yard. Right now it's guards in trucks and fixed cameras with blind spots along the water side." },
      { t: "03:05", speaker: "Marcus Bell", text: "What happens when something trips an alarm on the far end of the fence?" },
      { t: "03:40", speaker: "Tomas Lindqvist", text: "A guard drives out, usually eight to ten minutes. By then whoever it was has moved on." },
      { t: "06:15", speaker: "Priya Nair", text: "From the facilities side, the bigger cost is false alarms. Wildlife sets off the sensors constantly, and every call-out is overtime." },
      { t: "07:02", speaker: "Marcus Bell", text: "So fewer false call-outs matters as much as catching real incidents." },
      { t: "07:30", speaker: "Priya Nair", text: "It does. Our overtime budget is the first thing finance asks about." },
      { t: "11:20", speaker: "Marcus Bell", text: "How do you decide today what counts as a serious incident versus a nuisance?" },
      { t: "12:05", speaker: "Tomas Lindqvist", text: "Guards judge it on the spot and log it afterwards. There's no consistent rule." },
      { t: "17:40", speaker: "Marcus Bell", text: "If a patrol could verify an alarm before anyone drives out, what would that change for your team?" },
      { t: "18:25", speaker: "Tomas Lindqvist", text: "Honestly, a lot. We'd send people only when it's real." },
      { t: "24:10", speaker: "Priya Nair", text: "We'd need to understand the weather limits. Fog and wind are daily here." },
      { t: "25:00", speaker: "Marcus Bell", text: "That's a fair test. I can bring flight data from similar coastal sites to the next meeting." },
      { t: "30:45", speaker: "Tomas Lindqvist", text: "I'd want to see that data. Let's put something on the calendar." },
      { t: "31:50", speaker: "Marcus Bell", text: "Great, let's meet next Tuesday. I'll bring the coastal flight data and a short overview of how patrols are scheduled. Thanks both, this was really useful." },
      { t: "32:15", speaker: "Tomas Lindqvist", text: "Tuesday works. Talk then." },
    ],
  },
  {
    id: "c3",
    title: "Brookfield · Security requirements",
    account: "Brookfield Public Safety",
    date: "2026-08-06",
    durationMinutes: 29,
    participants: [
      MARCUS,
      { name: "Renee Castillo", role: "Director of public safety operations", side: "buyer" },
      { name: "Daniel Okafor", role: "IT security architect", side: "buyer" },
    ],
    transcript: [
      { t: "00:50", speaker: "Marcus Bell", text: "Daniel, welcome. Renee mentioned you'll have the sharpest questions on security, so I'd like to spend most of today on yours." },
      { t: "01:20", speaker: "Daniel Okafor", text: "Happy to. We're a locked-down environment. Anything that touches our network goes through a review, and autonomous devices are new to that process." },
      { t: "02:45", speaker: "Marcus Bell", text: "What does that review look like today for a new connected system?" },
      { t: "03:30", speaker: "Daniel Okafor", text: "A questionnaire, a pen test summary, and a data flow diagram. Usually four to six weeks if the vendor is organised." },
      { t: "05:10", speaker: "Marcus Bell", text: "Understood. We can have the first two ready before our next call. What worries you most about the data flow?" },
      { t: "05:55", speaker: "Daniel Okafor", text: "Where video goes, and who can reach the control channel. If someone hijacks a patrol, I want to know it can't be steered." },
      { t: "07:30", speaker: "Renee Castillo", text: "My concern is simpler. My officers won't rely on something they don't trust, and right now they don't trust it." },
      { t: "08:41", speaker: "Marcus Bell", text: "What would need to be true for your team to trust an autonomous patrol?" },
      { t: "09:20", speaker: "Renee Castillo", text: "They'd need to see it handle a bad night. Rain, a false alert, somebody walking where they shouldn't. And they'd need to know they can take over instantly." },
      { t: "10:45", speaker: "Marcus Bell", text: "So trust comes from seeing it behave in bad conditions, plus a manual override. If we ran a pilot at the east yard, what would you want measured?" },
      { t: "11:30", speaker: "Renee Castillo", text: "Time to detect, false alerts per night, and how often my officers had to step in." },
      { t: "13:05", speaker: "Daniel Okafor", text: "Add one: time to revoke access if a device is lost or compromised." },
      { t: "14:10", speaker: "Marcus Bell", text: "Good addition. I'll capture those four as success measures in the recap." },
      { t: "16:20", speaker: "Daniel Okafor", text: "I can also share our standard questionnaire so you aren't guessing at the format." },
      { t: "17:05", speaker: "Marcus Bell", text: "That would save us a week. Send it whenever it's convenient." },
      { t: "27:05", speaker: "Marcus Bell", text: "I'll send the recap with the four success measures and the security documentation this week. Renee, I'll copy Daniel on everything and set up the operations walkthrough next." },
      { t: "28:10", speaker: "Renee Castillo", text: "That works for me." },
    ],
  },
  {
    id: "c4",
    title: "Northgate University · Campus security discovery",
    account: "Northgate University",
    date: "2026-08-13",
    durationMinutes: 28,
    participants: [
      MARCUS,
      { name: "Helen Marsh", role: "Director of campus safety", side: "buyer" },
      { name: "Ibrahim Yusuf", role: "Associate director of facilities", side: "buyer" },
    ],
    transcript: [
      { t: "00:40", speaker: "Marcus Bell", text: "Thanks for the time, Helen and Ibrahim. Walk me through what prompted this conversation." },
      { t: "01:15", speaker: "Helen Marsh", text: "We've had a run of late-night incidents in the parking structures and the north residence halls. Students are asking for visible, faster response." },
      { t: "03:00", speaker: "Marcus Bell", text: "How are students reporting these today?" },
      { t: "03:35", speaker: "Helen Marsh", text: "Mostly through the campus app and the blue-light phones. Response is fine once we know. It's the knowing that takes time." },
      { t: "06:20", speaker: "Ibrahim Yusuf", text: "On our side, the campus is spread over two sites with a lot of open ground. Anything we add has to work with our grounds crew and event calendar." },
      { t: "07:05", speaker: "Marcus Bell", text: "What does the event calendar do to your coverage?" },
      { t: "07:40", speaker: "Ibrahim Yusuf", text: "Game days and move-in week pull most of our staff to one place, so the edges go thin." },
      { t: "10:50", speaker: "Marcus Bell", text: "If detection were faster on the edges, how would you know it was working?" },
      { t: "11:30", speaker: "Helen Marsh", text: "Fewer reports from students that start with \"I saw someone and nobody came.\"" },
      { t: "15:20", speaker: "Marcus Bell", text: "That's a concrete measure. What else would you want to see in a pilot?" },
      { t: "16:00", speaker: "Helen Marsh", text: "Privacy is a big one. Students and the faculty senate will have strong views about cameras that move." },
      { t: "17:10", speaker: "Marcus Bell", text: "That's useful. I can share how other campuses framed this for their communities." },
      { t: "21:30", speaker: "Ibrahim Yusuf", text: "And timing matters. Our budget cycle closes in October." },
      { t: "22:10", speaker: "Marcus Bell", text: "Noted. That gives us a clear window to work back from." },
      { t: "26:20", speaker: "Helen Marsh", text: "This was helpful. Send us what you have." },
      { t: "27:05", speaker: "Marcus Bell", text: "Will do. I'll send a summary and the campus case studies tomorrow, plus a few times for a follow-up call. Thanks again." },
    ],
  },
  {
    id: "c5",
    title: "Lakeshore Transit · Discovery",
    account: "Lakeshore Transit",
    date: "2026-08-20",
    durationMinutes: 24,
    participants: [
      MARCUS,
      { name: "Grace Whitfield", role: "Transit security director", side: "buyer" },
    ],
    transcript: [
      { t: "00:30", speaker: "Marcus Bell", text: "Thanks for making time, Grace. What's the main thing you'd like to get out of this conversation?" },
      { t: "01:05", speaker: "Grace Whitfield", text: "We operate nine stations and two depots. I want to know whether autonomous patrols could help cover the depots overnight." },
      { t: "03:20", speaker: "Marcus Bell", text: "What does overnight coverage look like at the depots today?" },
      { t: "04:00", speaker: "Grace Whitfield", text: "One guard per depot and cameras that nobody watches live." },
      { t: "09:45", speaker: "Marcus Bell", text: "What would a good outcome look like twelve months from now?" },
      { t: "10:30", speaker: "Grace Whitfield", text: "Fewer copper thefts and cleaner reports for our insurer." },
      { t: "22:15", speaker: "Marcus Bell", text: "Who else on your side would want to see this before we meet again?" },
      { t: "23:00", speaker: "Grace Whitfield", text: "My operations director, Kareem. I'll bring him to the next one." },
    ],
  },
  {
    id: "c6",
    title: "Brookfield · Operations walkthrough",
    account: "Brookfield Public Safety",
    date: "2026-08-27",
    durationMinutes: 15,
    participants: [
      MARCUS,
      { name: "Renee Castillo", role: "Director of public safety operations", side: "buyer" },
      { name: "Luis Moreno", role: "Operations supervisor", side: "buyer" },
    ],
    transcript: [
      { t: "00:25", speaker: "Marcus Bell", text: "Thanks Renee, and welcome Luis. Today I'd like to walk through how patrols would fit your overnight routine." },
      { t: "00:55", speaker: "Luis Moreno", text: "Good. My officers run three patrol routes between ten and six. I need to know what changes for them." },
      { t: "01:50", speaker: "Marcus Bell", text: "In the pilot, the drone would cover the east yard and the perimeter road while officers stay on the building routes." },
      { t: "02:40", speaker: "Luis Moreno", text: "So officers don't hand anything over to the drone. It supplements them." },
      { t: "03:10", speaker: "Marcus Bell", text: "Right. Officers get an alert on their phone with a short video clip, and they decide whether to respond." },
      { t: "04:35", speaker: "Luis Moreno", text: "What if two alerts come in at once? We're short on shift." },
      { t: "05:15", speaker: "Marcus Bell", text: "Alerts are ranked by severity, and the drone can hold position and keep eyes on the first one while an officer is on the way to the second." },
      { t: "06:30", speaker: "Renee Castillo", text: "That's the kind of thing my officers need to hear from you directly. Can you do a short session for the night shift?" },
      { t: "07:10", speaker: "Marcus Bell", text: "Absolutely. I'll arrange that during the pilot." },
      { t: "08:45", speaker: "Luis Moreno", text: "And how do we log what the drone did, for the incident reports?" },
      { t: "09:20", speaker: "Marcus Bell", text: "Every patrol produces a timeline: flight path, alerts, and clips. It exports straight into your incident report." },
      { t: "10:50", speaker: "Renee Castillo", text: "That fits how we work. The board will want the east yard pilot as soon as possible." },
      { t: "11:30", speaker: "Marcus Bell", text: "Understood. I'm planning to put together scope, timeline, and pricing for the east yard pilot." },
      { t: "12:40", speaker: "Renee Castillo", text: "Please send that over." },
      { t: "14:02", speaker: "Marcus Bell", text: "That covers what I needed. I'll pull together the proposal for the east yard pilot and have it to you by Friday." },
    ],
  },
];

/** Look up a call by id. Returns undefined for an unknown id. */
export function findCall(id: string): Call | undefined {
  return CALLS.find((call) => call.id === id);
}
