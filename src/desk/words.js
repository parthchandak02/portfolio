// What the panel says about each card, by the card's title: a plain `name` of at most two lines, and one short
// sentence. The full title and text stay on the card itself (/classic, search engines and screen readers).
// `from` replaces the organisation, `when` the years. Use only facts that are on the card. The limits in LIMITS are
// checked by test/desk.test.js; a new card without an entry shows its title and its first sentence until it has one.
export const LIMITS = { name: 42, from: 30, line: 84 };

export const WORDS = {
  // Work
  'Senior Creative Technologist': {
    line: 'I build the systems designers use to try robotaxi cabin ideas.',
  },
  'Find My Zoox': {
    line: 'Riders spot their robotaxi by its own light and sound. I helped prototype it.',
  },
  ZooxCast: {
    line: 'Riders stream their own audio over Bluetooth. I helped designers test it.',
  },
  'Essentials of UX Design': {
    name: 'UX Design',
    from: 'UC Berkeley Extension',
    line: 'Course in user experience methods. Grade: 97.6 out of 100.',
  },
  'Creative Technologist': {
    line: 'Built rigs to try cabin lights, sound, displays and controls on real hardware.',
  },
  'Manufacturing Engineer': {
    line: 'Built part-tracking and quality tools for vehicle hardware.',
  },
  'Engineering Intern, Charging Special Projects': {
    name: 'Engineering Intern, Charging',
    line: 'Planned a 2,000+ mile Tesla Semi trip and designed 10+ Supercharger sites.',
  },
  'Bachelor of Science: Mechanical Engineering': {
    name: 'BS, Mechanical Engineering',
    from: 'Washington State University',
    line: 'Robotics, automation and design. GPA 3.7, minors in CS and math.',
  },
  'Engineering and Manufacturing Intern': {
    name: 'Manufacturing Intern',
    line: 'Raised production of hard-wall shelters by 10%+.',
  },
  'Resident Technology Assistant': {
    line: 'Helped residents with technical problems.',
  },
  'Resident Advisor': {
    line: 'Ran events and upheld policies for 400+ residents.',
  },

  // Talks
  'A Practical Framework for Rapid Prototyping and Fidelity in Product Development':
    {
      name: 'Keynote on Rapid Prototyping',
      from: 'ICETAIA Conference',
      line: 'How to choose the right fidelity, from work on autonomous vehicles.',
    },
  'Cal Hacks 13.0, Judge': {
    name: 'Judge, Cal Hacks 13.0',
    line: 'Judged projects at a hackathon of about 2,000 people.',
  },
  'LA Hacks 2026, Judge': {
    name: 'Judge, LA Hacks',
    line: 'Invited to judge a hackathon of 1,000+ students.',
  },
  'HackMerced XI, Judge': {
    name: 'Judge, HackMerced XI',
    line: 'Judged student projects at the MLH and UC Merced hackathon.',
  },

  // Press
  'Bridging the Trust Gap Between Humans and Autonomous Systems': {
    name: 'Trusting Autonomous Systems',
    line: 'How to build trust between people and autonomous machines.',
  },
  'The Creative Technologist: Bridging Engineering, UX, and Robotics': {
    name: 'Profile: The Creative Technologist',
    line: 'On joining engineering, UX and robotics in autonomous vehicles.',
  },
  'User-Centered Design Approaches for Manufacturing Systems': {
    name: 'Design for Manufacturing',
    line: 'Manufacturing systems designed around the people who use them.',
  },
  'Leveraging Mixed Reality and Haptic Feedback for Immersive User Experiences':
    {
      name: 'Mixed Reality and Touch',
      line: 'Mixed reality with haptic feedback, for immersive experiences.',
    },
  'Rapid Prototyping Methodologies for Complex Systems': {
    name: 'Prototyping Complex Systems',
    line: 'From first concept to testing, quickly.',
  },
  'Advancing Human-Robot Interaction Through Intuitive Interfaces': {
    name: 'Easier Robot Interfaces',
    line: 'Interfaces that make working with robots more intuitive.',
  },
  'Freedom to Soar': {
    line: 'University feature on my studies and ventures as an undergraduate.',
  },

  // Invention
  'Audio Prioritization (US20260003563A1)': {
    name: 'Audio Prioritization',
    from: 'US20260003563A1',
    when: '2026', // the year it was published
    line: 'Context-aware sound for autonomous vehicle cabins. I am a named inventor.',
  },

  // Impact
  'BuildOn Nepal School Project - $55K Fundraising Lead': {
    name: 'A School in Nepal',
    line: 'Led $55K of fundraising for 210+ students, and joined the build.',
  },
  'Rebuilding Together: Fence and Handrail Build': {
    name: 'Fence and Handrail',
    line: 'Built both, installed a microwave and cleared the yard.',
  },
  'Catholic Worker House: Kitchen and Sheds': {
    name: 'Kitchen and Sheds',
    line: 'Painted the kitchen, built shed shelves and redid the landscaping.',
  },
  'Rebuilding Together: Yard Rebuild': {
    name: 'A Whole Yard',
    line: 'Rebuilt it with 200+ lbs of gravel and new rails.',
  },
  'Team Leader and Manager, Team Innovation Program': {
    name: 'Mentorship Team Lead',
    line: 'Doubled the team to 12+ members and lead its mentorship programs.',
  },

  // Code
  Tandem: { line: 'A trip planner for two that Claude can plan and book in.' },
  Mixer: { line: 'Makes DJ mixes from your own songs.' },
  'Music Sync': {
    line: 'Keeps Spotify and YouTube Music matched, every day.',
  },
  Outfits: { line: 'Plans who wears what to each event of a wedding.' },
  jobwright: { line: 'A short list of jobs each morning, scored to fit you.' },
  parkwaits: {
    line: 'Live theme park waits on a map, with the best route between rides.',
  },
  'local-llm-intelligence': {
    line: 'Shows which open AI models run well on which Mac.',
  },
  'Calendar and Alarm Productivity System': {
    name: 'CALarm',
    line: 'Rings a real iPhone alarm before the meetings you choose.',
  },
  'LLM Assisted Research Platform': {
    name: 'Research Assistant',
    line: 'Reads papers and pulls their findings into one review.',
  },
  'Video Reader': { line: 'Lets Claude watch a video from a link.' },
  'PR Review': { line: 'Review code changes to this site from a phone.' },
  'Stock Council': {
    line: 'Finds Indian stocks with unusual volume. AI analysts weigh in.',
  },
  'hevy-pp-cli': { line: 'Hevy workouts from the terminal, or from an AI.' },
  'logo-forge': { line: 'Makes variants of a logo with Gemini.' },
  m365: { line: 'Microsoft 365 mail from the terminal.' },
  'readme-forge': { line: 'A kit for building a GitHub front page.' },
  'rotate-key': { line: 'Finds API keys across projects and replaces them.' },
  'Family Tree': { line: 'A family tree you can explore.' },
  keep2notes: { line: 'Moves notes from Google Keep to Apple Notes.' },
  'Financial Trading API for Interactive Brokers (IBKR)': {
    name: 'Trading API',
    line: 'Automated trades and live market data for Interactive Brokers.',
  },
  'Google Apps Script AI Integration Framework': {
    name: 'Gemini for Google Workspace',
    line: 'Brings Gemini into Google Workspace, for documents and data.',
  },

  // Honors
  'Crimson Code Software Hackathon - 1st Place (Tier 1)': {
    name: 'Crimson Code, 1st Place',
    line: 'Won with a robot that uses a webcam to find sunlight.',
  },
  'Harold Frank Engineering Entrepreneurship Kauffman Award': {
    name: 'Harold Frank Kauffman Award',
    line: 'For engineering entrepreneurship, over several years.',
  },
  'Guy E. Thornton Engineering Scholarship': {
    name: 'Guy E. Thornton Scholarship',
    line: 'For academic performance in engineering.',
  },
  'International Merit Award': {
    line: 'For academic achievement, in all four years of university.',
  },
  'Robert W. Finch Memorial Scholarship': {
    name: 'Robert W. Finch Scholarship',
    line: 'For incoming engineering students.',
  },
  'Sigma Xi, The Scientific Research Honor Society': {
    name: 'Sigma Xi Member',
    line: 'The scientific research honor society.',
  },
  'IEEE Senior Member': {
    line: 'A higher grade of membership, for professional achievement.',
  },
  'QuillBot Product Advisory Panel': {
    name: 'QuillBot Advisory Panel',
    line: 'Advising on the QuillBot writing tool.',
  },
  'Tau Beta Pi, Engineering Honor Society': {
    name: 'Tau Beta Pi Member',
    line: 'The engineering honor society.',
  },

  // Build
  'Centi-seed, a Sunlight-Seeking Robot': {
    name: 'Centi-seed',
    from: 'Crimson Code',
    line: 'A walking robot that carries a plant and looks for sunlight.',
  },
  'Boeing: Damping Ratios of Piloted Systems': {
    name: 'Aircraft Damping Tool',
    from: 'Boeing and WSU',
    line: 'Technical lead on a tool for analyzing piloted aircraft systems.',
  },
  'Center for Materials Research - ACRT Furnace System': {
    name: 'Crystal Furnace System',
    from: 'WSU Materials Research',
    line: 'Designed and built a standardization system for a crystal-growth furnace.',
  },

  // Live Data
  tide: { line: 'A 3D ocean moved by a real buoy off San Francisco.' },
  inkwell: { line: 'Ink in water, stirred by San Francisco’s wind.' },
  tremor: { line: 'The month’s 50 strongest earthquakes on a globe.' },
  aeris: { line: 'Live weather in 12 cities.' },
  aria: { line: 'Air quality as drifting, glowing particles.' },
  lume: { line: 'The sea at any surf spot, as light.' },
  drift: { line: 'Particles carried by San Francisco’s wind.' },
  atmos: { line: 'A sky that follows a city’s real weather.' },
  swell: { line: 'Temperatures of ten cities, as waves.' },
  textdrift: { line: 'Your words, blown about by today’s weather.' },
  morph: { line: 'Five coastal cities as shapes that breathe with the sea.' },
  grove: { line: 'A glowing forest shaped by sunlight in five cities.' },
  trace: { line: 'Ink patterns moved by live swings in crypto.' },
  flux: { line: 'Patterns that grow with live currency markets.' },
  skyline: { line: 'Crypto market values as drifting jellyfish.' },
  summit: { line: 'The Bitcoin price as a mountain you climb.' },
  eurusd: { line: 'The euro to dollar rate as a road you drive.' },
  'E-ink Photo Frame': { line: 'Runs an e-paper photo frame.' },
  'Sticky Dashboard': { line: 'Runs a small dashboard on a desk display.' },

  // Research: the paper on the desk has the full title
  'Augmented Reality Enhances Telemedicine Training': {
    name: 'AR in Telemedicine Training',
    line: 'How augmented reality improves the training.',
  },
  'Integrating User-Centered Design in Rapid Robotic System Prototyping': {
    name: 'Prototyping Robots Around People',
    line: 'A framework for user-centered design in fast robot prototyping.',
  },
  'Leveraging Haptic Feedback in Mixed Reality': {
    name: 'Touch in Mixed Reality',
    line: 'How haptic feedback changes experience and performance.',
  },
  'Rapid Prototyping Technologies and Design Frameworks': {
    name: 'Rapid Prototyping Methods',
    line: 'Methods and design frameworks across industries.',
  },
  'Integrating Advanced Sensor Fusion with User-Centered Design in Robotics': {
    name: 'Sensor Fusion for Robots',
    line: 'Combining many sensors with user-centered design.',
  },
  'Advances in Human-Robot Interaction': {
    name: 'Human-Robot Interaction',
    line: 'Principles that make robots more intuitive.',
  },
  'Ethical, Governance, and Usability Challenges in AI-Powered Virtual Health Assistants':
    {
      name: 'AI Health Assistants',
      line: 'Their ethics, governance and ease of use.',
    },
  'Advancing Telemedicine Through Adaptive UX': {
    name: 'Adaptive Telemedicine',
    line: 'Interfaces that adapt, so more people can use remote care.',
  },
  'Systematic Review of Healthcare IoT and Rapid Prototyping': {
    name: 'Connected Medical Devices',
    line: 'A review of healthcare IoT and rapid prototyping.',
  },
  'Optimizing Bio-Inspired Phototropic Materials': {
    name: 'Light-Responsive Materials',
    line: 'Inspired by nature, for smart and autonomous systems.',
  },
  'The Evolution of Haptic Feedback Systems and User Experience': {
    name: 'The Evolution of Haptics',
    line: 'How touch feedback has shaped interaction design.',
  },
  'User-Centered Design in Healthcare Education Technologies': {
    name: 'Healthcare Education',
    line: 'User-centered design for the technology that teaches it.',
  },
  'Rapid Prototyping Methodologies for Smart Shop Tools': {
    name: 'Smart Shop Tools',
    line: 'Rapid prototyping for smart manufacturing tools.',
  },
  'User-Centric Design in IoT Prototyping for Smart Agriculture': {
    name: 'Smart Farming',
    line: 'User-centered design for connected farm devices.',
  },
  'Advancing Robotics-Enabled STEM Education in K-12': {
    name: 'Robots in the Classroom',
    line: 'Using robotics to improve STEM learning in K-12.',
  },
  'Advancements in Electric Bicycle Technology': {
    name: 'Electric Bicycles',
    line: 'Batteries, motor efficiency and sustainability.',
  },
  'Growth and Characterization of Cadmium Telluride': {
    name: 'Growing Cadmium Telluride',
    line: 'Growing and measuring crystals for semiconductors.',
  },
  'Peer Reviewer, Springer Nature': {
    name: 'Peer Reviewer',
    line: '9 certified reviews across 8 journals.',
  },

  // Sketches
  branch: { line: 'GitHub activity as a 3D tree with glowing leaves.' },
  stellar: { line: 'GitHub as a sky: every repository is a star.' },
  wc26: { line: 'World Cup 2026 standings on a map.' },
  orbiter: { line: 'A clock where orbits keep your city’s time.' },
  echo: { line: 'A 3D shape that moves with your voice.' },
  rift: { line: 'The Rick and Morty multiverse as portals.' },
  contour: { line: 'Contour maps of any mountain, ready to save.' },
  'pokemon-constellation': {
    line: 'Thirty random Pokémon as a constellation.',
  },
  omen: { line: 'Type a name and see what the data guesses about it.' },
  sol: { line: 'The sun’s path through the seasons.' },
  orbit: { line: 'Products in orbit, each as heavy as its price.' },
  nodes: { line: 'A springy network of random people.' },
  wisp: { line: 'Glowing wisps on springs, moved by forest data.' },
  grow: { line: 'Forests from 1991 to 2025, and a garden you plant.' },
  tessellate: { line: 'A kaleidoscope folded by the world’s time zones.' },
  resonate: { line: 'Click to make rings that cross into patterns.' },
  flora: { line: 'Flowers grown from data about countries.' },
};

/** A card in the panel's few words. */
export const wordsOf = (card) => {
  const own = WORDS[card.title] || {};
  return {
    name: own.name || card.title,
    from: own.from || card.company || null,
    when: own.when || null,
    line: own.line || card.description.match(/^.*?[.!?](?=\s|$)/s)?.[0],
  };
};
