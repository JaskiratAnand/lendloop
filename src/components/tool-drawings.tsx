type Drawing = { size: [width: number, height: number]; art: React.ReactNode };

// Three tones, set by whoever shows the drawing: the tool's own color, its
// lighter parts, and lines that look cut into it.
const main = { fill: "currentColor" };
const part = { fill: "var(--part)" };
const cut = {
  fill: "none",
  stroke: "var(--cut)",
  strokeWidth: 3,
  strokeLinecap: "round",
} as const;
const bar = (width: number, stroke = "currentColor") =>
  ({
    fill: "none",
    stroke,
    strokeWidth: width,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  }) as const;
const PART = "var(--part)";

/** One flat drawing per kind of tool. */
export const DRAWINGS = {
  drill: {
    size: [104, 92],
    art: (
      <>
        <rect x="80" y="21" width="20" height="4" rx="2" {...part} />
        <path d="M66 13h9l7 5v10l-7 5h-9z" {...part} />
        <path d="M30 34h22l6 36H35z" {...main} />
        <rect x="26" y="68" width="40" height="16" rx="5" {...part} />
        <path
          d="M18 6h46a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H18A12 12 0 0 1 6 28V18A12 12 0 0 1 18 6z"
          {...main}
        />
        <path d="M18 16v14M26 16v14M34 16v14" {...cut} />
        <path d="M57 45c-5 1-6 5-4 10" {...bar(5, PART)} />
      </>
    ),
  },
  saw: {
    size: [120, 92],
    art: (
      <>
        <circle cx="52" cy="54" r="32" {...part} />
        <path
          d="M52 22v64M20 54h64M29 31l46 46M75 31L29 77"
          stroke="var(--cut)"
          strokeWidth="1.5"
          opacity=".35"
        />
        <path d="M14 58a38 38 0 0 1 76 0z" {...main} />
        <path d="M44 20C48 4 74 2 84 14l10 16" {...bar(9)} />
        <rect x="70" y="30" width="42" height="22" rx="7" {...main} />
        <rect x="4" y="58" width="112" height="7" rx="3.5" {...part} />
        <circle cx="52" cy="50" r="5" fill="var(--cut)" />
        <path d="M96 36v10M103 36v10" {...cut} />
      </>
    ),
  },
  washer: {
    size: [110, 104],
    art: (
      <>
        <path d="M22 40V14a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v26" {...bar(6)} />
        <path d="M60 60c26-2 10 34 30 30" {...bar(4, PART)} />
        <rect x="14" y="34" width="48" height="54" rx="9" {...main} />
        <circle cx="22" cy="90" r="11" {...part} />
        <circle cx="54" cy="90" r="11" {...part} />
        <circle
          cx="38"
          cy="54"
          r="9"
          fill="none"
          stroke="var(--cut)"
          strokeWidth="3"
        />
        <path d="M38 54l4-4M26 74h24" {...cut} />
        <path d="M84 62l16-54" {...bar(5, PART)} />
        <path d="M80 92l5-30 9 3" {...bar(8)} />
      </>
    ),
  },
  tent: {
    size: [132, 88],
    art: (
      <>
        <path d="M60 6l6 10 6-10" {...bar(4, PART)} />
        <path d="M66 12l58 66H8z" {...main} />
        <path d="M66 12L30 78h20z" {...part} opacity=".55" />
        <path d="M66 34l22 44H44z" fill="var(--cut)" />
        <path d="M66 34l0 44" stroke="var(--part)" strokeWidth="2.5" />
        <path d="M4 80h124" {...bar(5, PART)} />
      </>
    ),
  },
  mixer: {
    size: [100, 98],
    art: (
      <>
        <path d="M52 44h36c0 24-6 36-18 36S52 68 52 44z" {...part} />
        <rect x="66" y="32" width="8" height="16" rx="2" {...part} />
        <path
          d="M14 84V24A16 16 0 0 1 30 8h48a14 14 0 0 1 0 28H38v48z"
          {...main}
        />
        <rect x="8" y="80" width="84" height="11" rx="5.5" {...main} />
        <circle cx="28" cy="22" r="4" fill="var(--cut)" />
        <path d="M42 22h30" {...cut} />
      </>
    ),
  },
  trimmer: {
    size: [148, 74],
    art: (
      <>
        <path
          d="M58 38h84M66 38l4-7 4 7M80 38l4-7 4 7M94 38l4-7 4 7M108 38l4-7 4 7M122 38l4-7 4 7M66 48l4 7 4-7M80 48l4 7 4-7M94 48l4 7 4-7M108 48l4 7 4-7M122 48l4 7 4-7"
          {...bar(3, PART)}
        />
        <rect x="52" y="37" width="92" height="12" rx="4" {...part} />
        <path d="M30 32C28 4 62 4 60 32" {...bar(8)} />
        <path d="M24 34H12a5 5 0 0 0-5 5v16a5 5 0 0 0 5 5h18" {...bar(8)} />
        <rect x="22" y="28" width="46" height="34" rx="10" {...main} />
        <path d="M36 38v14M44 38v14M52 38v14" {...cut} />
      </>
    ),
  },
  sockets: {
    size: [120, 88],
    art: (
      <>
        <rect x="6" y="16" width="86" height="12" rx="6" {...main} />
        <circle cx="94" cy="22" r="18" {...main} />
        <circle cx="94" cy="22" r="8" {...part} />
        <path d="M14 22h26" {...cut} />
        <rect x="8" y="58" width="16" height="24" rx="3" {...part} />
        <rect x="32" y="54" width="20" height="28" rx="3" {...part} />
        <rect x="60" y="50" width="24" height="32" rx="4" {...part} />
        <rect x="92" y="46" width="24" height="36" rx="4" {...main} />
        <path
          d="M8 66h16M32 63h20M60 60h24M92 57h24"
          stroke="var(--cut)"
          strokeWidth="2.5"
        />
      </>
    ),
  },
  ladder: {
    size: [70, 176],
    art: (
      <>
        <path
          d="M18 24h34M16 46h38M15 68h40M14 90h42M12 112h46M11 134h48M10 156h50"
          {...bar(6, PART)}
        />
        <path d="M20 5L8 170M50 5l12 165" {...bar(8)} />
        <path d="M26 5h18" {...bar(6, PART)} />
      </>
    ),
  },
  tiles: {
    size: [140, 78],
    art: (
      <>
        <path d="M66 28L104 7" {...bar(6)} />
        <circle cx="106" cy="7" r="6" {...part} />
        <rect x="40" y="50" width="66" height="9" rx="1" {...part} />
        <rect x="14" y="32" width="112" height="7" rx="3" {...part} />
        <rect x="10" y="26" width="10" height="38" rx="3" {...main} />
        <rect x="120" y="26" width="10" height="38" rx="3" {...main} />
        <rect x="54" y="22" width="26" height="26" rx="5" {...main} />
        <circle cx="67" cy="35" r="5" fill="var(--cut)" />
        <rect x="4" y="60" width="132" height="12" rx="4" {...main} />
      </>
    ),
  },
  pump: {
    size: [78, 140],
    art: (
      <>
        <path d="M46 112c30-2 22-50 12-76" {...bar(5, PART)} />
        <rect x="33" y="16" width="6" height="40" {...part} />
        <rect x="8" y="6" width="56" height="12" rx="6" {...main} />
        <rect x="27" y="46" width="18" height="78" rx="4" {...main} />
        <path d="M27 56h18" stroke="var(--cut)" strokeWidth="3" />
        <circle cx="36" cy="102" r="12" {...part} />
        <path d="M36 102l5-5" {...cut} />
        <rect x="8" y="122" width="56" height="11" rx="5.5" {...main} />
      </>
    ),
  },
  carpet: {
    size: [92, 140],
    art: (
      <>
        <path d="M54 70L68 10h14" {...bar(7)} />
        <path d="M28 56a8 8 0 0 1 8-8h22a8 8 0 0 1 8 8l-4 50H26z" {...main} />
        <path d="M34 58h24l-2 26H33z" {...part} />
        <path d="M34 72h23" stroke="var(--cut)" strokeWidth="2.5" />
        <path d="M8 124c0-18 14-26 28-26h30c12 0 18 12 18 26z" {...main} />
        <rect x="6" y="122" width="80" height="9" rx="4.5" {...part} />
      </>
    ),
  },
  barrow: {
    size: [160, 92],
    art: (
      <>
        <path d="M26 68l34-14 92-26" {...bar(6, PART)} />
        <path d="M100 48l12 36M76 52l24 32h16" {...bar(5, PART)} />
        <path d="M34 10h84L98 52H58z" {...main} />
        <path d="M30 10h92" {...bar(6)} />
        <circle cx="24" cy="70" r="17" {...main} />
        <circle cx="24" cy="70" r="8" {...part} />
        <path d="M54 20l10 22M76 20v22M98 20l-9 22" {...cut} opacity=".5" />
      </>
    ),
  },
  pasta: {
    size: [120, 96],
    art: (
      <>
        <path d="M88 46h16V24" {...bar(6, PART)} />
        <circle cx="104" cy="20" r="8" {...main} />
        <rect x="14" y="8" width="70" height="13" rx="6.5" {...part} />
        <rect x="18" y="22" width="62" height="40" rx="7" {...main} />
        <path
          d="M30 66v14M40 66v18M50 66v14M60 66v18M70 66v14"
          {...bar(4, PART)}
        />
        <path d="M22 62L10 90M76 62l12 28" {...bar(7)} />
        <path d="M30 34h38M30 44h38" {...cut} />
      </>
    ),
  },
  stove: {
    size: [128, 88],
    art: (
      <>
        <path d="M36 10h52v22a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6z" {...part} />
        <path d="M88 16h18" {...bar(6, PART)} />
        <path d="M14 44h100" {...bar(5, PART)} />
        <rect x="6" y="48" width="116" height="30" rx="8" {...main} />
        <circle
          cx="34"
          cy="63"
          r="7"
          fill="none"
          stroke="var(--cut)"
          strokeWidth="3"
        />
        <circle
          cx="94"
          cy="63"
          r="7"
          fill="none"
          stroke="var(--cut)"
          strokeWidth="3"
        />
        <path d="M34 63v-6M94 63l5-4M56 63h16" {...cut} />
        <path d="M18 80v4M110 80v4" {...bar(7)} />
      </>
    ),
  },
  hammer: {
    size: [92, 110],
    art: (
      <>
        <rect x="39" y="30" width="13" height="50" rx="4" {...part} />
        <rect x="37" y="66" width="17" height="40" rx="7" {...main} />
        <path d="M42 78h7M42 86h7M42 94h7" {...cut} />
        <rect x="8" y="6" width="14" height="32" rx="4" {...main} />
        <path
          d="M20 10h42c14 0 23 9 25 25-9-9-16-10-27-7-4 4-6 6-11 6H20z"
          {...main}
        />
      </>
    ),
  },
  spade: {
    size: [68, 176],
    art: (
      <>
        <path d="M34 28v84" {...bar(9, PART)} />
        <path d="M20 8h28l-7 20H27z" {...bar(8)} />
        <path d="M12 104h44v32c0 17-10 28-22 36-12-8-22-19-22-36z" {...main} />
        <path d="M34 104v36" {...cut} />
        <rect x="8" y="100" width="52" height="8" rx="4" {...part} />
      </>
    ),
  },
  pot: {
    size: [124, 92],
    art: (
      <>
        <path d="M24 50H10M100 50h14" {...bar(9)} />
        <path
          d="M22 36h80v38a12 12 0 0 1-12 12H34a12 12 0 0 1-12-12z"
          {...main}
        />
        <path d="M24 32C26 14 98 14 100 32z" {...part} />
        <rect x="16" y="30" width="92" height="8" rx="4" {...part} />
        <circle cx="62" cy="11" r="7" {...main} />
        <path d="M36 50v20M46 50v12" {...cut} />
      </>
    ),
  },
  bucket: {
    size: [96, 104],
    art: (
      <>
        <path d="M14 34C14 -4 82 -4 82 34" {...bar(5, PART)} />
        <path d="M14 38h68l-8 54a7 7 0 0 1-7 6H29a7 7 0 0 1-7-6z" {...main} />
        <rect x="8" y="30" width="80" height="11" rx="5.5" {...part} />
        <path d="M32 54l4 30M20 58h56" {...cut} opacity=".6" />
      </>
    ),
  },
  toolbox: {
    size: [120, 90],
    art: (
      <>
        <path d="M40 24V13a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v11" {...bar(8)} />
        <path d="M18 24h84l12 18H6z" {...part} />
        <rect x="6" y="40" width="108" height="44" rx="7" {...main} />
        <path d="M12 56h96" {...cut} />
        <rect x="50" y="47" width="20" height="18" rx="4" {...part} />
      </>
    ),
  },
} satisfies Record<string, Drawing>;

export type Kind = keyof typeof DRAWINGS;
