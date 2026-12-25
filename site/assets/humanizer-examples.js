/*
 * Example rewrites for /ai-humanizer.
 *
 * Plain data only. The page loads this with a <script defer> before app.js,
 * renders each pair in the empty result area (or under the tool), and reads
 * `preset` so the polisher opens on the Natural tone.
 *
 * Copy is English and follows the tone of /polish and /ai-detector: an editing
 * second opinion with honest limits, never a promise about a detector score.
 */
const HUMANIZER_EXAMPLES = {
  // Mode sent to POST /api/polish. "standard" is the Natural preset.
  preset: "standard",
  presetLabel: "Natural",

  // Full disclaimer for the page and the tool note.
  disclaimer:
    "A humanizer changes how a draft reads; it does not guarantee that an AI detector will score it lower. " +
    "Detectors disagree with one another and with their own earlier versions, and no outside tool can see what your institution uses or how it is configured. " +
    "Treat a rewrite as an editing step: put your own facts, names, and phrasing back, keep your drafts, and never use it to disguise work that is not yours.",

  // One-line version for tight spots such as the result header.
  disclaimerShort:
    "A humanizer is an editing step, not a guaranteed pass — detectors vary, and no tool can promise a score.",

  pairs: [
    {
      id: "remote-work",
      label: "A paragraph about remote work",
      before:
        "In today's rapidly evolving digital landscape, remote work has come to play a crucial role in the modern professional environment. " +
        "Furthermore, organizations that leverage flexible arrangements are able to foster enhanced productivity and employee satisfaction. " +
        "It is important to note that this multifaceted shift not only reduces commuting time but also showcases a comprehensive approach to work-life balance. " +
        "Moreover, a wide range of studies underscore the significance of autonomy in shaping employee engagement. " +
        "In conclusion, remote work represents a pivotal transformation that organizations must embrace in order to remain competitive.",
      after:
        "Three years ago our team went remote, and I expected the usual trade-offs: fewer interruptions, more Slack. " +
        "What surprised me was the commute. My colleague Dana used to spend two hours a day on the 7:12 train from New Jersey; now she starts at 8:30 with a walk around the block. " +
        "We still meet on Tuesdays in person, mostly because the whiteboard arguments are better in the same room. " +
        "Remote work is not automatically more productive — our first month was a mess of overlapping meetings — but the hours we got back went somewhere real. " +
        "That is the part I would defend in a budget meeting.",
      why:
        "The rewrite drops the stock frame and keeps one claim. A name, two times, and a first-person position do the work that 'furthermore' and 'pivotal' were pretending to do."
    },
    {
      id: "project-update",
      label: "A project update email",
      before:
        "I hope this email finds you well. I am writing to follow up regarding the project timeline that was discussed in our previous meeting. " +
        "Please be advised that the deliverables are currently on track, and we anticipate completion by the end of the quarter. " +
        "Should you have any questions or concerns, please do not hesitate to reach out.",
      after:
        "Quick update on the timeline we agreed on in Tuesday's call: we are still on track for the end of the quarter. " +
        "The design files went to print yesterday, and Sam has the final review on Thursday. " +
        "One thing to flag — the packaging proof came back with the wrong logo color, so I have asked the printer for a corrected run. " +
        "If you would rather keep the old color to save two days, tell me by Friday. Otherwise I will assume we are holding the date.",
      why:
        "Same facts, one clear ask. The boilerplate openers go; the specific blocker and the deadline stay."
    }
  ]
};

if (typeof window !== "undefined") window.HUMANIZER_EXAMPLES = HUMANIZER_EXAMPLES;
