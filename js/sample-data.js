"use strict";
/* ============================================================
   SAMPLE DATA — development / testing ONLY (this is NOT real data).
   The app does NOT load this by default, so it starts empty.
   To use it while building, uncomment the sample-data <script> in
   index.html (after core.js). Replace all of it with real data
   loaded from your database.
 ============================================================ */
SETS = [
  {id:1,title:'BNF & Grammars',course:'CS360',color:'#4f46e5',prog:70,cards:[
    {q:'What does BNF stand for?',a:'Backus–Naur Form'},
    {q:'A device that reads a string and decides if it belongs to the language',a:'Recognizer (parser)'},
    {q:'The lowest-level syntactic unit of a language',a:'Lexeme'},
    {q:'A category of lexemes (e.g. identifier)',a:'Token'},
    {q:'Symbol meaning "is defined as" in BNF',a:'The arrow →'},
    {q:'A rule where the LHS appears in its own RHS',a:'A recursive rule'}
  ]},
  {id:2,title:'IPv4 Subnetting',course:'CS361',color:'#0f9d94',prog:40,cards:[
    {q:'How many bits in an IPv4 address?',a:'32 bits'},
    {q:'The /24 prefix leaves how many host bits?',a:'8 bits'},
    {q:'Usable hosts in a /24 network',a:'254'},
    {q:'Protocol that maps IP to MAC address',a:'ARP'},
    {q:'Layer that handles routing between networks',a:'Network layer (L3)'}
  ]},
  {id:3,title:'Eight Golden Rules',course:'CS379',color:'#fb6a4a',prog:100,cards:[
    {q:'Rule 1 of Shneiderman’s golden rules',a:'Strive for consistency'},
    {q:'What should every user action provide?',a:'Informative feedback'},
    {q:'Rule that supports internal locus of control',a:'Make users feel in control'},
    {q:'Design principle that reduces short-term memory load',a:'Recognition over recall'}
  ]},
  {id:4,title:'SQL Joins',course:'CS311',color:'#7c3aed',prog:25,cards:[
    {q:'Join that keeps only matching rows in both tables',a:'INNER JOIN'},
    {q:'Join that keeps all rows from the left table',a:'LEFT (OUTER) JOIN'},
    {q:'Clause that filters groups after aggregation',a:'HAVING'}
  ]}
];
nextSetId = 5;

PARTNERS = [
  {name:'Layla A.',color:'#4f46e5',course:'CS360',goal:'learn',avail:'Evenings',blurb:'Prepping for the parser project, wants someone to explain the tricky parts.'},
  {name:'Faisal R.',color:'#0f9d94',course:'CS361',goal:'learn',avail:'Weekends',blurb:'Stuck on subnetting, wants someone to explain.'},
  {name:'Noura K.',color:'#fb6a4a',course:'CS379',goal:'teach',avail:'Afternoons',blurb:'Aced the midterm, happy to help with HCI.'},
  {name:'Yousef M.',color:'#e0982a',course:'CS360',goal:'teach',avail:'Evenings',blurb:'Knows CS360 grammars well, happy to walk others through it.'},
  {name:'Sara H.',color:'#e0448a',course:'CS311',goal:'learn',avail:'Mornings',blurb:'Revising for the database quiz, wants a hand with joins.'},
  {name:'Omar T.',color:'#7c3aed',course:'CS360',goal:'teach',avail:'Weekends',blurb:'Comfortable with grammars & derivations.'}
];

ROOMS = [
  {id:1,name:'CS360 — Parser Project',course:'CS360',live:true,members:['Layla A.','Yousef M.','You','Omar T.'],
   log:[{n:'Layla A.',t:'did anyone finish the lexer part?',me:false},{n:'Yousef M.',t:'almost, stuck on tokens for operators',me:false}]},
  {id:2,name:'CS361 — Subnet Drills',course:'CS361',live:true,members:['Faisal R.','Sara H.','You'],
   log:[{n:'Faisal R.',t:'can we go over VLSM once more?',me:false}]},
  {id:3,name:'CS379 — Usability Testing',course:'CS379',live:false,members:['Noura K.','You'],
   log:[{n:'Noura K.',t:'I’ll bring the heuristics checklist 👍',me:false}]}
];

LIBRARY = [
  {title:'Programming Languages — Full Term',course:'CS360',author:'CS Club',cards:84,rating:5,saves:212},
  {title:'TCP vs UDP Cheat Sheet',course:'CS361',author:'Faisal R.',cards:22,rating:4,saves:140},
  {title:'HCI Vocabulary',course:'CS379',author:'Noura K.',cards:45,rating:5,saves:98},
  {title:'Normalization 1NF→BCNF',course:'CS311',author:'Sara H.',cards:31,rating:4,saves:76}
];

RESOURCES = [
  {course:'CS360',kind:'Summary',title:'BNF & grammars — quick summary',link:'',author:'Layla A.'},
  {course:'CS361',kind:'Past paper',title:'Subnetting practice sheet',link:'',author:'Faisal R.'},
  {course:'CS379',kind:'Notes',title:'Eight Golden Rules — notes',link:'',author:'Noura K.'}
];
