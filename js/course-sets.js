"use strict";
/* ---- COURSE SETS (v2.6.0) ----
   Ready-made public study sets that ship with the site, written from the course slides. They work with
   or without Feras's server: they are added to every user's Study Sets, to Resources → Study sets and to
   the Live Quiz host list, and they are put back after every server sync (which replaces those lists).

   A card can be a plain flashcard ({q, a}) or a written question:
     kind   "mc"   multiple choice: opts = all the options, a = the right one (the game shuffles them)
            "tf"   true or false: q = the statement, a = "True" or "False"
            "type" fill in the blank: a = one word; capital letters never matter
     accept other answers that also count for a "type" card (same rule: case does not matter)
     img    a picture shown with the question (served from the site, so phones load it too); alt = its text
     secs   seconds for this question in Standard mode
     why    the explanation shown on the flashcard back and in "Study what you missed"
     lightning  this card is the lightning round (8 seconds, double points)
   A set's std = Standard mode for it in the Live Quiz: {questions, order: "inorder" | "shuffle"}. */

const CCP_COURSE_SETS = [
  {
    id: 7000379,
    builtIn: true,
    title: "CS379 Hard Mode",
    course: "CS379",
    author: "CCP Team",
    color: "#7c3aed",
    prog: 0,
    isPublic: true,
    vis: "public",
    std: { questions: 10, order: "inorder" },
    cards: [
      {
        id: 1,
        kind: "mc",
        secs: 25,
        q: "Pull-down menus: an item that is unavailable should be grayed out rather than removed. Which principle do the slides name for this?",
        opts: ["Positional constancy", "Prevent errors", "Minimal surprise", "Strive for consistency"],
        a: "Positional constancy",
        why: "Module 5 (single menus): grayed out rather than removed is the positional constancy principle. Graying out also appears under “Prevent errors”, but that rule is about blocking wrong actions, not keeping the item in its place.",
      },
      {
        id: 2,
        kind: "type",
        secs: 25,
        q: "Complete the golden rule: “Support internal ______ of control.” (one word)",
        a: "locus",
        why: "Module 3, the eight golden rules: support internal locus of control, so users feel they are in charge of the interface.",
      },
      {
        id: 3,
        kind: "mc",
        secs: 35,
        img: "assets/sets/cs379/abbreviations.svg",
        alt: "A list of commands and their abbreviations: OPEN becomes ON, SAVE becomes SE, PRINT becomes PT, MOVE becomes ME.",
        q: "This app shortens its commands as shown. Which abbreviation strategy produces ALL four?",
        opts: ["First and last letter", "Vowel drop with simple truncation", "Simple truncation", "Phonics"],
        a: "First and last letter",
        why: "Module 7: first and last letter gives O…N, S…E, P…T, M…E. Simple truncation would give OP and SA, and dropping the vowels cannot keep the E of SE and ME.",
      },
      {
        id: 4,
        kind: "tf",
        secs: 15,
        q: "A “response-time choke” deliberately slows the system down when the load is LIGHT.",
        a: "True",
        why: "Module 10: a response-time choke slows the system when the load is light and potential performance is high, so response times stay uniform and users don't build expectations that can't always be met.",
      },
      {
        id: 5,
        kind: "mc",
        secs: 30,
        q: "Smith and Mosier (1986) give five goals for DATA DISPLAY. Which one below is NOT one of them?",
        opts: ["Minimal input actions by the user", "Compatibility of data display with data entry", "Efficient information assimilation by the user", "Flexibility for user control of data display"],
        a: "Minimal input actions by the user",
        why: "Module 3: minimal input actions is a DATA ENTRY objective. Compatibility of data display with data entry is a real display goal (output fields that can also be edited as input).",
      },
      {
        id: 6,
        kind: "type",
        secs: 35,
        img: "assets/sets/cs379/menu-route.svg",
        alt: "A menu tree. Home leads to Profile, Settings and Help; Settings leads to Display and Sound; Display leads to Brightness and Theme. Numbered arrows go down from Home to Settings, Display and Brightness, then come back up the exact same way to Home.",
        q: "The numbered arrows are one user's route through this menu tree. Which search index is defined by exactly this kind of route? (one word)",
        a: "spikiness",
        accept: ["spike"],
        why: "Module 5: a spike goes out to a node and returns exactly the way it came. Hierarchies cause high spikiness: you go down the tree and retrace the path back out.",
      },
      {
        id: 7,
        kind: "tf",
        lightning: true,
        q: "Barber and Lucas (1983) found that error rates were lowest at the SHORTEST response time.",
        a: "False",
        why: "Module 10: error rates were lowest at a 12-second response time, even though productivity rose as the response time got shorter.",
      },
      {
        id: 8,
        kind: "type",
        secs: 25,
        q: "Getting the user's attention: intensity: 2 levels · size: up to 4 sizes · color: up to 4 colors · fonts: up to ______ (one word)",
        a: "three",
        accept: ["3"],
        why: "Module 3, getting the user's attention: up to three fonts only (and up to four sizes, up to four colors, two levels of intensity).",
      },
      {
        id: 9,
        kind: "mc",
        secs: 40,
        img: "assets/sets/cs379/signup-form.svg",
        alt: "A sign-up form. At the top a red banner says: Error, invalid value in field 5. The fields are, in order: Nickname (optional), Middle name (optional), Full name, Domicile, Mobile (which contains abc123). At the bottom is a large Submit button.",
        q: "Look closely at this sign-up form. Which form fill-in guideline does it FOLLOW?",
        opts: ["Completion signal", "Familiar field labels", "Optional fields follow required fields", "Immediate feedback next to the field"],
        a: "Completion signal",
        why: "Module 5, form fill-in guidelines: the clear Submit button is the completion signal. “Domicile” is not a familiar label (use Home Address), the optional fields come before the required ones, and the error is shown at the top, far from its field.",
      },
      {
        id: 10,
        kind: "type",
        secs: 25,
        q: "Jung's types: ______ types like to make a careful plan and carry it through even if new facts change the goal. (one word)",
        a: "judging",
        accept: ["judging types"],
        why: "Module 2, personality differences (perceptive vs. judging): judging types plan carefully and stick to the plan; perceptive types like new situations but may have trouble making decisions.",
      },
    ],
  },
  {
    id: 7000378,
    builtIn: true,
    title: "CS378 Review",
    course: "CS378",
    author: "CCP Team",
    color: "#0f9d94",
    prog: 0,
    isPublic: true,
    vis: "public",
    std: { questions: 10, order: "inorder" },
    cards: [
      {
        id: 1,
        kind: "mc",
        secs: 30,
        img: "assets/sets/cs378/class-selector.svg",
        alt: "Code: a style block with the rule p.center { text-align: center; }, then <h1 class=\"center\">Welcome</h1> and <p class=\"center\">Hi all</p>.",
        q: "With this CSS, which element(s) will be centered?",
        opts: ["Only the <p>", "Only the <h1>", "Both the <h1> and the <p>", "Neither of them"],
        a: "Only the <p>",
        why: "Slide 02 (CSS selectors): p.center styles only <p> elements that have class=\"center\". The <h1> has the class, but it is not a <p>.",
      },
      {
        id: 2,
        kind: "tf",
        secs: 15,
        q: "If a <form> tag has no method attribute, the form data is sent with POST.",
        a: "False",
        why: "Slide 04 (Form data): the default value of method is GET.",
      },
      {
        id: 3,
        kind: "type",
        secs: 25,
        q: "cookie.setMaxAge( ___ ); tells the browser to delete the cookie. Fill in the number.",
        a: "0",
        accept: ["zero"],
        why: "Slide 06 (Cookies): setMaxAge(0) deletes the cookie; a negative value such as -1 makes it a session cookie.",
      },
      {
        id: 4,
        kind: "mc",
        secs: 20,
        q: "A servlet replies with the status 302 Found. Which class of HTTP response is that?",
        opts: ["Redirection", "Successful", "Client error", "Informational"],
        a: "Redirection",
        why: "Slide 05 (Status codes): 300–399 are redirection messages, and 302 Found is one of them.",
      },
      {
        id: 5,
        kind: "mc",
        secs: 25,
        q: "Which JSP tag puts a variable in the generated servlet class but OUTSIDE the service method?",
        opts: ["<%! … %>", "<% … %>", "<%= … %>", "<%@ … %>"],
        a: "<%! … %>",
        why: "Slide 08 (JSP): the declaration tag <%! %> declares members of the servlet class. Scriptlet code (<% %>) goes inside _jspService().",
      },
      {
        id: 6,
        kind: "type",
        secs: 25,
        q: "HTTP is a ______ protocol: the server does not keep track of earlier requests. (one word)",
        a: "stateless",
        why: "Slide 07 (Session tracking): HTTP is stateless, which is why session tracking is needed.",
      },
      {
        id: 7,
        kind: "tf",
        lightning: true,
        q: "<jsp:include> adds the OUTPUT of another page at request time.",
        a: "True",
        why: "Slide 09: the include action works at request time and includes the output; the include directive <%@ include %> merges the file at translation time.",
      },
      {
        id: 8,
        kind: "mc",
        secs: 30,
        img: "assets/sets/cs378/jdbc-delete.svg",
        alt: "Java code: Statement st = con.createStatement(); int rows = st.blank( \"DELETE FROM cars WHERE brand='Kia'\" );",
        q: "Which method completes this JDBC line?",
        opts: ["executeUpdate", "executeQuery", "getResultSet", "next"],
        a: "executeUpdate",
        why: "Slide 10 (JDBC): executeQuery is for SELECT queries and returns a ResultSet. A DELETE changes data, so it uses executeUpdate (the classwork on slides 75–79 practises this choice).",
      },
      {
        id: 9,
        kind: "type",
        secs: 30,
        img: "assets/sets/cs378/session-url.svg",
        alt: "A browser address bar showing http://www.rcyci.com/file.htm;sessionid=12345 with the ;sessionid=12345 part highlighted.",
        q: "The site adds the session ID to every link, as in this address bar. This technique is called URL ______ (one word)",
        a: "rewriting",
        why: "Slide 07 (Session tracking): URL rewriting appends data that identifies the session to the end of each URL, so it works even when cookies are disabled.",
      },
      {
        id: 10,
        kind: "mc",
        secs: 25,
        q: "No session exists yet. What does request.getSession(false) return?",
        opts: ["null", "A new HttpSession", "The previous session", "It throws an exception"],
        a: "null",
        why: "Slide 07: getSession(false) never creates a session, so with no current session you get null. getSession() with no argument would create one.",
      },
    ],
  },
  {
    id: 7000361,
    builtIn: true,
    title: "CSE361 Networking",
    course: "CSE361",
    author: "CCP Team",
    color: "#2563eb",
    prog: 0,
    isPublic: true,
    vis: "public",
    std: { questions: 10, order: "inorder" },
    // Easy-to-normal set, written from the Kurose & Ross 8th-edition slides (Chapters 1 and 2).
    cards: [
      {
        id: 1,
        kind: "mc",
        secs: 20,
        q: "The Internet is called a “network of networks.” Which networks are interconnected to form it?",
        opts: ["Internet Service Providers (ISPs)", "Web servers", "Routing algorithms", "Protocols"],
        a: "Internet Service Providers (ISPs)",
        why: "Chapter 1 (slide 5): the Internet is a “network of networks” — interconnected Internet Service Providers (ISPs). Hosts connect through access ISPs, which are in turn connected to one another.",
      },
      {
        id: 2,
        kind: "tf",
        secs: 15,
        q: "A protocol defines the messages that are exchanged and the actions taken when a message is sent or received.",
        a: "True",
        why: "Chapter 1 (slide 7): a protocol gives the rules for the specific messages sent and the specific actions taken when a message is received (or another event occurs).",
      },
      {
        id: 3,
        kind: "mc",
        secs: 25,
        q: "Moving a packet from a router's input link to the correct output link is a local action. What is it called?",
        opts: ["Forwarding", "Routing", "Queueing", "Encapsulation"],
        a: "Forwarding",
        why: "Chapter 1 (slide 27): forwarding is the local action of moving an arriving packet to the right output link. Routing is the global action of determining the end-to-end path.",
      },
      {
        id: 4,
        kind: "type",
        secs: 20,
        q: "In ______ switching the end-to-end resources for a call are reserved for its whole duration, as in traditional telephone networks. (one word)",
        a: "circuit",
        why: "Chapter 1 (slide 33): in circuit switching the end-end resources are allocated to, and reserved for, the call — guaranteed performance but no sharing. It is commonly used in traditional telephone networks.",
      },
      {
        id: 5,
        kind: "mc",
        secs: 25,
        q: "A packet of L bits is pushed onto a link whose transmission rate is R bits per second. What is the transmission delay?",
        opts: ["L / R", "R / L", "L × R", "d / s"],
        a: "L / R",
        why: "Chapter 1 (slide 49): transmission delay dtrans = L/R (packet length in bits divided by the link rate in bits per second). d/s is the propagation delay, a different source of delay.",
      },
      {
        id: 6,
        kind: "mc",
        secs: 25,
        q: "Which of these is NOT one of the four sources of packet (nodal) delay?",
        opts: ["Encryption delay", "Processing delay", "Queueing delay", "Propagation delay"],
        a: "Encryption delay",
        why: "Chapter 1 (slides 48–49): the four sources are nodal processing, queueing, transmission and propagation delay (dnodal = dproc + dqueue + dtrans + dprop). Encryption is not one of them.",
      },
      {
        id: 7,
        kind: "type",
        secs: 20,
        q: "In the Internet protocol stack, which layer provides process-to-process data transfer and includes TCP and UDP? (one word)",
        a: "transport",
        why: "Chapter 1 (slide 71): the transport layer handles process-to-process data transfer; its protocols are TCP (Transmission Control Protocol) and UDP (User Datagram Protocol). The network layer below it carries IP (Internet Protocol).",
      },
      {
        id: 8,
        kind: "mc",
        secs: 20,
        q: "A transport-layer packet is called a segment. What is a network-layer packet called?",
        opts: ["Datagram", "Frame", "Message", "Bit"],
        a: "Datagram",
        why: "Chapter 1 (slides 75–77): by layer the units are message (application), segment (transport), datagram (network) and frame (link).",
      },
      {
        id: 9,
        kind: "tf",
        lightning: true,
        q: "UDP provides reliable data transfer with flow control and congestion control.",
        a: "False",
        why: "Chapter 2 (slide 14): that describes TCP (Transmission Control Protocol). UDP (User Datagram Protocol) is unreliable and provides no flow control, no congestion control, and no connection setup.",
      },
      {
        id: 10,
        kind: "mc",
        secs: 20,
        q: "What is the main job of the Domain Name System (DNS)?",
        opts: ["Translate between hostnames and IP addresses", "Encrypt web traffic", "Route packets across the network core", "Store web pages"],
        a: "Translate between hostnames and IP addresses",
        why: "Chapter 2 (slide 64): the Domain Name System (DNS) is a distributed database that maps between a host name (e.g., cs.umass.edu) and its IP (Internet Protocol) address — an application-layer protocol for name/address translation.",
      },
    ],
  },
];

// Put the course sets in the lists the app reads (after sample data, a server sync or a View-as switch).
// The same objects are reused, so progress made in "Quiz me" stays.
function ccpCourseSetsMerge() {
  try {
    if (typeof SETS === "undefined" || !Array.isArray(SETS) || typeof LIBRARY === "undefined" || !Array.isArray(LIBRARY)) return;
    const guest = !!(typeof authUser === "object" && authUser && authUser.guestQuizOnly);
    CCP_COURSE_SETS.forEach((cs) => {
      if (!guest && !SETS.some((s) => String(s.id) === String(cs.id))) SETS.push(cs);
      const entry = { id: cs.id, title: cs.title, course: cs.course, author: cs.author, cards: cs.cards.length, saves: 1, rating: 5, rawCards: cs.cards, builtIn: true };
      const at = LIBRARY.findIndex((l) => String(l.id) === String(cs.id));
      if (at >= 0) LIBRARY[at] = entry;
      else LIBRARY.push(entry);
    });
  } catch (_) {}
}
ccpCourseSetsMerge();
