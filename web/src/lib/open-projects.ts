import { kindsOf } from "@/lib/outside";
import type { Made } from "@/lib/made-with";
import type { StemId } from "@/lib/stem";

// Real engineering projects that are already public, under licences that allow reuse, so Home and Explore show real work
// before many people have posted theirs (Josh, 2026-12-31: "make it all legit"). Always marked "Open project, from the web",
// credited and linked. Their makers aren't members: no profile, no signature, no quote, no company's interest. Every line here
// comes from the source it links to. Photos live in public/open, resized, with each licence beside them.
// Off in production until OPEN_PROJECTS=1: whether they go live is Josh's and Ian's decision.
export type OpenProject = {
  slug: string; title: string; /** A few words, for a small tile. */ name: string; /** Which part of its first photo to keep in a small tile. */ focus?: string; maker: string; field: string; /** Where Explore files it (lib/stem.ts), the closest first. */ areas: StemId[]; what: string;
  /** In the feed: one line that makes you want to look. */ line: string;
  story: { label: string; text: string; photo?: number }[]; numbers: { label: string; value: string }[]; tools: string[];
  photos: { src: string; alt: string; note: string }[]; part?: { src: string; name: string };
  source: { label: string; href: string }; more: { label: string; from: string; href: string }[]; licence: { name: string; href: string };
};
const gh = "https://github.com/", shot = (f: string, alt: string, note: string) => ({ src: `/open/${f}.jpg`, alt, note });
const JPL = { name: "NASA/JPL-Caltech image, free to use with credit", href: "https://www.jpl.nasa.gov/jpl-image-use-policy/" };
const NASA = { name: "NASA image, public domain", href: "https://www.nasa.gov/nasa-brand-center/images-and-media/" };

export const OPEN_PROJECTS: OpenProject[] = [
  // Things people built themselves come first, and the space agency's are spread out after: Home shows them in this order.
  {
    slug: "stanford-doggo", name: "Jumping robot", focus: "50% 88%", title: "A four-legged robot that jumps", maker: "Stanford Student Robotics", field: "Robotics", areas: ["mechanical", "electronics"], what: "A light, open legged robot built by students for research on how robots walk and jump.",
    line: "Two motors, one shaft inside the other, drive each leg. It weighs just under 5 kg.",
    story: [
      { label: "The hard part", text: "Each leg needs two motors in one spot, so one drive shaft runs inside the other, with a belt from each motor.", photo: 1 },
      { label: "How it thinks", text: "One Teensy board tells four ODrive motor controllers where each leg should be. Commands reach it by radio.", photo: 2 },
      { label: "The result", text: "Their paper reports it could jump about twice as high as any four-legged robot at the time.", photo: 0 },
    ],
    numbers: [{ label: "Weight", value: "Just under 5 kg" }, { label: "Motor controllers", value: "4 ODrive" }], tools: ["Fusion 360", "Teensy", "ODrive", "Arduino", "Waterjet"],
    photos: [shot("doggo-0", "The four-legged robot standing in a stone courtyard", "Doggo on campus"), shot("doggo-1", "A brushless motor with a belt and two nested shafts", "Two shafts, one inside the other"), shot("doggo-2", "A small circuit board wired up on a carbon fibre plate", "The Teensy and its wiring"), shot("doggo-4", "A soft round foot on an aluminum leg", "The foot")],
    source: { label: "Nate711/StanfordDoggoProject", href: `${gh}Nate711/StanfordDoggoProject` }, more: [{ label: "The paper, ICRA 2019", from: "arXiv", href: "https://arxiv.org/abs/1905.04254" }], licence: { name: "MIT", href: "/open/licenses/doggo.txt" },
  },
  {
    slug: "so-101", name: "Robot arm that copies you", focus: "50% 22%", title: "A robot arm that learns by copying you", maker: "TheRobotStudio and Hugging Face", field: "Robotics", areas: ["mechanical", "software"], what: "A 3D-printed pair of arms: you move one, the other follows, and software learns from it.",
    line: "Move one arm and the other follows. Version two is easier to wire and quicker to build.",
    story: [
      { label: "What was hard", text: "The first arm, the SO-100, was harder to wire, and its motors had to be taken apart first.", photo: 0 },
      { label: "The fix", text: "The SO-101 has better wiring, motors you use as they come, and different ones in the arm you hold.", photo: 1 },
      { label: "What's next", text: "Mounts for wrist cameras, so the arm can see what it's picking up.", photo: 2 },
    ],
    numbers: [], tools: ["3D printing", "LeRobot", "Python"],
    photos: [shot("soarm-0", "An orange and a yellow 3D-printed robot arm side by side", "The first pair, SO-100"), shot("soarm-1", "A cream 3D-printed gripper with a camera above it", "SO-101 gripper with a wrist camera"), shot("soarm-2", "A black gripper with a depth camera mounted on top", "With a depth camera")],
    part: { src: "/open/so101-moving-jaw.stl", name: "Moving_Jaw_SO101.stl" },
    source: { label: "TheRobotStudio/SO-ARM100", href: `${gh}TheRobotStudio/SO-ARM100` }, more: [{ label: "Assembly guide", from: "Hugging Face", href: "https://huggingface.co/docs/lerobot/so101" }], licence: { name: "Apache 2.0", href: "/open/licenses/soarm.txt" },
  },
  {
    slug: "open-source-rover", name: "Six-wheel rover", title: "A six-wheel rover you can build yourself", maker: "NASA JPL Open Source Rover", field: "Robotics", areas: ["mechanical", "electronics"], what: "A scaled-down version of the rovers JPL drives on Mars, made from parts anyone can buy.",
    line: "Ten motors, six wheels, three hours on one battery, over rough ground.",
    story: [
      { label: "The idea", text: "Shrink a Mars rover to something a class or a club can build, with parts anyone can order.", photo: 0 },
      { label: "What broke", text: "A hard hit could break the small motor that steers each corner. They published a repair, so you fix it instead of buying a new one." },
      { label: "The result", text: "On a 7.2 Ah battery it drives for at least 3 hours, some of it over rough ground." },
    ],
    numbers: [{ label: "Top speed", value: "About 1.6 m/s" }, { label: "Motors", value: "10" }, { label: "Cost to build", value: "About $1,600" }], tools: ["Onshape", "Raspberry Pi", "Aluminum"],
    photos: [shot("rover-0", "The six-wheel rover on a path beside grass", "The finished rover")],
    source: { label: "nasa-jpl/open-source-rover", href: `${gh}nasa-jpl/open-source-rover` }, more: [{ label: "How to repair a corner motor", from: "Repair guide", href: `${gh}nasa-jpl/open-source-rover/tree/master/mechanical/servo_gear_replacement` }],
    licence: { name: "Apache 2.0", href: "/open/licenses/rover.txt" },
  },
  {
    slug: "open-colorimeter", name: "Pocket colorimeter", title: "A lab colorimeter you can open up and change", maker: "IO Rodeo", field: "Chemistry", areas: ["chemistry", "electronics"], what: "It shines one color of light through a sample and measures how much the sample absorbs.",
    line: "Swap the small light board and the same device measures at a different wavelength.",
    story: [
      { label: "How it works", text: "A sample goes in a standard 10 mm cuvette. Light passes through it, and a sensor on the other side reads what's left.", photo: 0 },
      { label: "The useful part", text: "The light is on its own small board, so you change the wavelength by swapping the board." },
      { label: "Make it yours", text: "The hardware files and the CircuitPython code are both public." },
    ],
    numbers: [{ label: "Light path", value: "10 mm" }], tools: ["CircuitPython", "3D printing", "TSL2591 light sensor"],
    photos: [shot("colorimeter-0", "A dark grey colorimeter with a screen, and a cuvette of yellow liquid in front of it", "The colorimeter with a sample")],
    source: { label: "iorodeo/open_colorimeter", href: `${gh}iorodeo/open_colorimeter` }, more: [{ label: "How it works", from: "IO Rodeo", href: "https://iorodeo.com/products/open-colorimeter" }], licence: { name: "CC BY 4.0", href: "https://creativecommons.org/licenses/by/4.0/" },
  },
  {
    slug: "thor-arm", name: "Six-joint robot arm", focus: "50% 12%", title: "A six-joint robot arm for under €350", maker: "AngelLM, Thor", field: "Robotics", areas: ["mechanical"], what: "A 3D-printed arm with the same joint layout as the ones in factories, for classrooms and makers.",
    line: "625 mm tall, lifts up to 750 g, and every file is free to use.",
    story: [
      { label: "The idea", text: "Use the joint layout common in factory arms, but print it, so a classroom can afford one.", photo: 0 },
      { label: "How it moves", text: "It takes G-code, the same instructions 3D printers and CNC machines use. It also works with ROS 2." },
      { label: "The result", text: "It stands 625 mm tall and lifts up to 750 g." },
    ],
    numbers: [{ label: "Height", value: "625 mm" }, { label: "Lifts", value: "Up to 750 g" }, { label: "Hardware cost", value: "Under €350" }], tools: ["FreeCAD", "KiCad", "ROS 2"],
    photos: [shot("thor-0", "A red 3D-printed robot arm on a black base", "Thor")],
    source: { label: "AngelLM/Thor", href: `${gh}AngelLM/Thor` }, more: [], licence: { name: "CC BY-SA 4.0", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  },
  {
    slug: "mars-helicopter-software", name: "Mars helicopter bug", focus: "52% 45%", title: "The software bug that grounded a helicopter on Mars", maker: "NASA JPL, F Prime and Ingenuity", field: "Software", areas: ["software", "aerospace", "physics"], what: "Ingenuity flew on Mars with F Prime, flight software anyone can download and use.",
    line: "A strict timer stopped the rotors before the first flight. Their first workaround got through about 85% of the time.",
    story: [
      { label: "What broke", text: "On April 9, 2021 a watchdog timer saw the software miss its timing limits and stopped the high-speed spin test.", photo: 0 },
      { label: "The workaround", text: "They changed the order of the commands. It let the helicopter reach flight mode about 85% of the time, and it flew." },
      { label: "The fix", text: "In June 2021 they updated the flight controller's own software, to end the timer problem for good." },
    ],
    numbers: [{ label: "Workaround", value: "About 85%" }, { label: "Open source since", value: "2017" }], tools: ["F Prime", "C++", "FPGA"],
    photos: [shot("ingenuity-0", "The Ingenuity helicopter standing on the red ground of Mars", "Ingenuity on Mars, April 2021")],
    source: { label: "nasa/fprime", href: `${gh}nasa/fprime` }, more: [{ label: "Flight 8, software updates and next steps", from: "NASA", href: "https://science.nasa.gov/blog/flight-8-success-software-updates-and-next-steps/" }, { label: "The software behind Ingenuity", from: "NASA", href: "https://www.nasa.gov/solar-system/meet-the-open-source-software-powering-nasas-ingenuity-mars-helicopter/" }], licence: JPL,
  },
  {
    slug: "solo12", name: "2.5 kg walking robot", focus: "50% 38%", title: "A walking robot that weighs 2.5 kg", maker: "Open Dynamic Robot Initiative", field: "Robotics", areas: ["mechanical"], what: "A 12-motor legged robot for labs, mostly 3D printed, with every file public.",
    line: "Every joint is the same 150 g motor module, so one design builds the whole robot.",
    story: [
      { label: "The idea", text: "One light motor module, used in every joint: a brushless motor, an encoder and two belt stages, 9 to 1.", photo: 2 },
      { label: "The test", text: "A bench rig runs two motors side by side before anything goes on the robot.", photo: 1 },
      { label: "The result", text: "Each module weighs 150 g and gives 2.5 Nm at 12 A. The robot has 12 and weighs 2.5 kg.", photo: 0 },
    ],
    numbers: [{ label: "Robot", value: "2.5 kg" }, { label: "Each module", value: "150 g, 2.5 Nm" }, { label: "Gearing", value: "9 to 1" }], tools: ["3D printing", "Timing belts", "Optical encoders"],
    photos: [shot("solo-0", "A black and white four-legged robot standing on a table", "Solo12"), shot("solo-2", "A motor test bench with cables, a clamp and a stop button", "The motor test bench"), shot("solo-3", "A white motor module with its shaft and encoder laid beside it", "One motor module")],
    source: { label: "open_robot_actuator_hardware", href: `${gh}open-dynamic-robot-initiative/open_robot_actuator_hardware` }, more: [], licence: { name: "BSD 3-Clause", href: "/open/licenses/odri.txt" },
  },
  {
    slug: "mayfly-logger", name: "Water sensor logger", title: "A solar-powered logger for streams and soil", maker: "EnviroDIY, Stroud Water Research Center", field: "Environmental monitoring", areas: ["civil", "electronics"], what: "An Arduino-style board that reads environmental sensors outdoors and saves or sends what it finds.",
    line: "One board charges from the sun, reads the sensors, keeps the time and saves it all to a card.",
    story: [
      { label: "The idea", text: "Make professional-quality environmental monitoring something people can build themselves.", photo: 0 },
      { label: "How it works", text: "Sensors plug into seven ports. A solar panel keeps the battery charged, and a clock with its own power keeps the time.", photo: 1 },
      { label: "Where it goes", text: "It runs solar-powered monitoring stations, and can send readings by radio, wifi or cellular." },
    ],
    numbers: [{ label: "Sensor ports", value: "7" }, { label: "Solar input", value: "6 V" }, { label: "Processor", value: "8 MHz" }], tools: ["Arduino", "PlatformIO", "Solar", "microSD"],
    photos: [shot("mayfly-0", "A green Mayfly circuit board with white sensor ports along two edges", "The Mayfly, version 1.1"), shot("mayfly-1", "The same board from above, with its card slot and battery holder", "From above")],
    source: { label: "EnviroDIY/EnviroDIY_Mayfly_Logger", href: `${gh}EnviroDIY/EnviroDIY_Mayfly_Logger` }, more: [{ label: "Build a monitoring station", from: "LearnEnviroDIY", href: "https://envirodiy.github.io/LearnEnviroDIY/" }], licence: { name: "CC BY-SA 4.0", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  },
  {
    slug: "sls-core-stage", name: "Four-engine rocket test", focus: "62% 30%", title: "Firing four rocket engines at once", maker: "NASA Stennis Space Center", field: "Propulsion", areas: ["aerospace", "physics"], what: "The ground test of the Space Launch System's core stage, with all four RS-25 engines together.",
    line: "The first test stopped after about a minute. They went through the data and ran it again, for the full eight.",
    story: [
      { label: "What broke", text: "On January 16, 2021 the four engines fired together for the first time. The test ended early, after about one minute.", photo: 0 },
      { label: "The fix", text: "After going through the data, NASA decided a second, longer test was worth running and low risk to the stage." },
      { label: "The result", text: "On March 18 it fired for 8 minutes 19 seconds, with more than 1.6 million pounds of thrust." },
    ],
    numbers: [{ label: "Engines", value: "4 RS-25" }, { label: "Second test", value: "8 min 19 s" }, { label: "Thrust", value: "Over 1.6 million lb" }], tools: [],
    photos: [shot("sls-0", "Steam pouring from a rocket test stand across the water", "January 16, 2021, the first test"), shot("sls-1", "A closer view of the test stand during the engine test", "The B-2 test stand")],
    source: { label: "NASA, March 18, 2021", href: "https://www.nasa.gov/news-release/nasa-mega-moon-rocket-passes-key-test-readies-for-launch/" }, more: [], licence: NASA,
  },
  {
    slug: "webb-cold-test", name: "Webb's cold test", focus: "50% 52%", title: "Freezing a telescope for 100 days to be sure", maker: "NASA, James Webb Space Telescope", field: "Physics", areas: ["physics", "aerospace"], what: "Before launch, Webb's mirrors and instruments were tested together in a giant vacuum chamber.",
    line: "The first time its mirrors and instruments worked as one was inside a sealed chamber in Houston, through a hurricane.",
    story: [
      { label: "The risk", text: "The mirrors and instruments had never been tested together, and they work at about 40 kelvin, or minus 233 °C." },
      { label: "The test", text: "Chamber A was sealed on July 10, 2017. Cooling down took about 30 days, and the team kept going through Hurricane Harvey." },
      { label: "The result", text: "The door opened on November 18. All 18 mirror segments had been through their alignment check, and NASA called the test a success.", photo: 0 },
    ],
    numbers: [{ label: "In the chamber", value: "About 100 days" }, { label: "Mirror segments", value: "18" }, { label: "Works at", value: "About 40 K" }], tools: [],
    photos: [shot("webb-0", "The gold mirrors of the Webb telescope inside a dark round chamber", "Inside Chamber A after the test. Photo: NASA/Chris Gunn")],
    source: { label: "NASA, November 20, 2017", href: "https://www.nasa.gov/universe/nasas-james-webb-space-telescope-completes-final-cryogenic-testing/" }, more: [], licence: NASA,
  },
  {
    slug: "space-zinnias", name: "Flowers grown in space", focus: "50% 45%", title: "Saving moldy flowers on the space station", maker: "NASA, Veggie", field: "Plant biology", areas: ["biology"], what: "Veggie is a garden the size of a carry-on bag, where astronauts grow food and flowers in orbit.",
    line: "Too much water and too little air grew a fungus on the zinnias. Some died. The rest were nursed back and bloomed.",
    story: [
      { label: "What broke", text: "The zinnias were a little overwatered and didn't get enough airflow. A fungus grew on them and some died." },
      { label: "The fix", text: "Astronaut Scott Kelly cleaned off the fungus and looked after the plants that were left.", photo: 1 },
      { label: "The result", text: "The survivors flowered, and he photographed the bouquet against Earth for Valentine's Day 2016.", photo: 0 },
    ],
    numbers: [{ label: "Plants at a time", value: "Usually 6" }], tools: ["LED lights", "Clay plant pillows"],
    photos: [shot("zinnia-0", "Orange and red zinnias floating in a window with Earth behind them", "The bouquet, photographed on the station by Scott Kelly"), shot("zinnia-1", "Gloved hands adding water to plants under magenta light", "Adding water and nutrients, on the ground at Kennedy"), shot("zinnia-2", "Gloved hands sorting cut zinnias in a lab", "Harvesting zinnias at Kennedy")],
    source: { label: "NASA, Growing plants in space", href: "https://www.nasa.gov/content/growing-plants-in-space" }, more: [], licence: NASA,
  },
  {
    slug: "x57-battery", name: "Airplane battery test", focus: "50% 60%", title: "Overheating an airplane battery on purpose", maker: "NASA X-57 Maxwell", field: "Aerospace", areas: ["energy", "aerospace"], what: "The battery for NASA's all-electric X-57 airplane, tested by making one cell fail.",
    line: "They set off one battery cell on purpose to see whether the heat would spread. It stayed in that one cell.",
    story: [
      { label: "The risk", text: "If one lithium-ion cell overheats, it can set off the ones next to it." },
      { label: "The test", text: "In December 2017 they made one cell overheat and watched the cells around it." },
      { label: "The result", text: "The heat stayed in the one cell. In 2022 two 400-pound battery packs went into the airplane.", photo: 0 },
    ],
    numbers: [{ label: "Packs in the airplane", value: "2" }, { label: "Each pack", value: "400 lb" }], tools: [],
    photos: [shot("x57-0", "Battery packs and orange cooling hoses inside an airplane cabin", "The packs, installed in 2022. Photo: NASA/Lauren Hughes"), shot("x57-2", "A white airplane in a hangar with its propellers turning", "Spinning the motors on battery power")],
    source: { label: "NASA, December 21, 2017", href: "https://www.nasa.gov/image-article/nasa-successfully-tests-x-57-battery-system/" }, more: [], licence: NASA,
  },
  {
    slug: "micro-driver", name: "13 g motor driver", focus: "50% 30%", title: "A motor driver board that weighs 13 grams", maker: "Open Dynamic Robot Initiative", field: "Electronics", areas: ["electronics", "mechanical"], what: "One small board that runs two brushless motors for a walking robot.",
    line: "The evaluation boards were too big for the robot, so they put the same circuit on a board about 5 cm square.",
    story: [
      { label: "The problem", text: "Their first robots ran on Texas Instruments evaluation boards.", photo: 2 },
      { label: "The fix", text: "They made a miniature version: six layers, 51 by 50 mm, two motors on one board.", photo: 0 },
      { label: "The result", text: "It controls torque 10,000 times a second for each motor, and weighs 13 g.", photo: 1 },
    ],
    numbers: [{ label: "Size", value: "51 × 50 mm" }, { label: "Weight", value: "13 g" }, { label: "Input", value: "5 to 32 V" }, { label: "Layers", value: "6" }], tools: ["Eagle", "SPI", "TI C2000"],
    photos: [shot("driver-0", "A small green circuit board with rows of chips", "The finished board"), shot("driver-1", "Six identical motor driver boards laid out in rows", "A batch of six"), shot("driver-3", "Two driver boards joined with ribbon cable for programming", "Loading the code")],
    source: { label: "open_robot_actuator_hardware", href: `${gh}open-dynamic-robot-initiative/open_robot_actuator_hardware/tree/master/electronics/micro_driver_electronics` }, more: [], licence: { name: "BSD 3-Clause", href: "/open/licenses/odri.txt" },
  },
  {
    slug: "solar-charge-controller", name: "Solar charge controller", title: "A 20 amp solar charge controller, fully open", maker: "Libre Solar", field: "Energy", areas: ["energy", "electronics"], what: "The board between a solar panel and a battery, with its schematic, parts list and firmware all public.",
    line: "It takes up to 80 volts from the panels and charges a 12 or 24 volt battery at up to 20 amps.",
    story: [
      { label: "The job", text: "Get the most out of a solar panel while charging a battery safely.", photo: 0 },
      { label: "What changed", text: "It replaces their earlier 2420 LC board, with a newer processor made for digital power conversion." },
      { label: "Where it is", text: "The prototype is built and tested. They call it beta and say some issues may still be open." },
    ],
    numbers: [{ label: "Solar input", value: "Up to 80 V" }, { label: "Battery", value: "12 or 24 V" }, { label: "Current", value: "Up to 20 A" }], tools: ["KiCad", "STM32", "CAN bus"],
    photos: [shot("mppt-0", "A green power board with a copper-wound coil, large capacitors and screw terminals", "The prototype board")],
    source: { label: "LibreSolar/mppt-2420-hc", href: `${gh}LibreSolar/mppt-2420-hc` }, more: [], licence: { name: "CERN-OHL-W 2.0", href: "/open/licenses/mppt.txt" },
  },
  {
    slug: "perpetual-ocean", name: "Ocean currents, drawn", focus: "50% 60%", title: "Two and a half years of ocean currents in one picture", maker: "NASA Scientific Visualization Studio", field: "Data", areas: ["math", "civil", "physics"], what: "The world's surface currents from June 2005 to December 2007, drawn from a computer model fed with real measurements.",
    line: "No labels and no narration. They wanted people to feel how the ocean moves just by looking.",
    story: [
      { label: "The data", text: "A model called ECCO2, from MIT and JPL, combines satellite and ocean measurements into one picture of how the water moves.", photo: 0 },
      { label: "The choice", text: "The model covers every depth. They drew only the surface, and left out labels and narration.", photo: 1 },
      { label: "The result", text: "You can see the swirls and narrow currents that carry heat and carbon around the world. It was shown at SIGGRAPH Asia 2012.", photo: 2 },
    ],
    numbers: [{ label: "Covers", value: "June 2005 to Dec 2007" }, { label: "Land height drawn", value: "20 times taller" }], tools: ["ECCO2", "MITgcm"],
    photos: [shot("ocean-0", "White swirling currents in the Atlantic beside North America", "The Gulf Stream and the Atlantic"), shot("ocean-1", "Rings of current spinning off the southern tip of Africa", "Rings off southern Africa"), shot("ocean-2", "A bright winding current leaving the coast of Japan", "The current off Japan")],
    source: { label: "NASA, Perpetual Ocean", href: "https://svs.gsfc.nasa.gov/3827" }, more: [], licence: NASA,
  },
];

export const openProjectsOn = () => process.env.NODE_ENV !== "production" || process.env.OPEN_PROJECTS === "1";
export const openProject = (slug: string) => OPEN_PROJECTS.find((p) => p.slug === slug);
/** Its files and links, in the same groups a member's project uses. */
export function openMade(p: OpenProject): Made[] {
  const link = (label: string, from: string, href: string) => ({ name: label, from, href });
  const code = p.source.href.startsWith(gh);
  return [
    ...(code ? [{ kind: "code" as const, label: "Files and code", items: [link(p.source.label, "GitHub", p.source.href)] }] : []),
    ...(p.more.length || !code ? [{ kind: "papers" as const, label: "Read more", items: [...(code ? [] : [link(p.source.label, "NASA", p.source.href)]), ...p.more.map((m) => link(m.label, m.from, m.href))] }] : []),
    ...(p.numbers.length ? [{ kind: "parts" as const, label: "The numbers", items: p.numbers.map((n) => ({ name: n.value, from: n.label })) }] : []),
    ...(p.tools.length ? [{ kind: "tools" as const, label: "Tools", items: p.tools.map((t) => ({ name: t, from: "" })) }] : []),
  ];
}
/** The public project closest to what someone describes, when enough of their own words are in it. */
export function workLike(text: string, field = ""): OpenProject | undefined {
  // These are all things you can photograph. A robot beside a deploy pipeline is filler.
  if (["software", "data", "security"].includes(field)) return undefined;
  const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]{3,}/g)?.map((w) => w.replace(/(ing|ed|es|s)$/, "")) ?? []);
  const plain = new Set(["with", "that", "this", "from", "have", "need", "someone", "build", "built", "work", "small", "test", "their", "keep", "part", "into", "before", "people", "the", "and", "for", "can", "has", "who", "our", "one", "are", "its", "you"]);
  const want = [...words(text)].filter((w) => !plain.has(w));
  const best = OPEN_PROJECTS.map((p) => { const has = words([p.title, p.name, p.what, p.line, ...p.tools, ...p.story.map((s) => s.text)].join(" ")); const name = words(`${p.title} ${p.name}`); return { p, n: want.reduce((k, w) => k + (name.has(w) ? 3 : has.has(w) ? 1 : 0), 0) }; }).sort((a, b) => b.n - a.n)[0];
  return best.n >= 4 ? best.p : undefined;
}

/** The projects nearest the work someone does, first: the ones mainly in their field, then the ones that touch it. The rest keep their order. */
export function nearest(list: OpenProject[], about: string): OpenProject[] {
  const mine = kindsOf(about), has = (words: string) => kindsOf(words).some((k) => mine.includes(k));
  const near = (p: OpenProject) => (has(p.areas[0] ?? "") ? 2 : has([p.field, p.title, p.what, ...p.areas, ...p.tools].join(". ")) ? 1 : 0);
  return list.map((p) => ({ p, n: near(p) })).sort((a, b) => b.n - a.n).map((x) => x.p);
}
