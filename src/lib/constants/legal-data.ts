export const INDIAN_STATE_BAR_COUNCILS = [
  "Bar Council of Uttar Pradesh",
  "Bar Council of Delhi",
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Rajasthan",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of Karnataka",
  "Bar Council of West Bengal",
  "Bar Council of Gujarat",
  "Bar Council of Punjab & Haryana",
  "Bar Council of Kerala",
  "Bar Council of Madhya Pradesh",
  "Bar Council of Bihar",
  "Bar Council of Andhra Pradesh",
  "Bar Council of Telangana",
  "Bar Council of Odisha",
  "Bar Council of Himachal Pradesh",
  "Bar Council of Uttarakhand",
  "Bar Council of Jharkhand",
  "Bar Council of Chhattisgarh",
  "Bar Council of Assam, Nagaland, Mizoram, Arunachal Pradesh & Sikkim",
  "Bar Council of Jammu & Kashmir",
  "Bar Council of Tripura",
  "Bar Council of Manipur",
  "Bar Council of Meghalaya",
] as const;

export type StateBarCouncil = (typeof INDIAN_STATE_BAR_COUNCILS)[number];

export interface StateJurisdictionOption {
  state: string;
  courts: string[];
}

export const INDIAN_STATES_AND_COURTS: StateJurisdictionOption[] = [
  {
    state: "Delhi",
    courts: [
      "Supreme Court of India",
      "Delhi High Court",
      "Saket District Court",
      "Patiala House District Court",
      "Tis Hazari District Court",
      "Karkardooma District Court",
      "Rohini District Court",
      "Dwarka District Court",
    ],
  },
  {
    state: "Uttar Pradesh",
    courts: [
      "Allahabad High Court",
      "Allahabad High Court (Lucknow Bench)",
      "Gautam Buddha Nagar District Court",
      "Lucknow District Court",
      "Ghaziabad District Court",
      "Varanasi District Court",
      "Agra District Court",
      "Kanpur Nagar District Court",
    ],
  },
  {
    state: "Maharashtra",
    courts: [
      "Bombay High Court",
      "Bombay High Court (Nagpur Bench)",
      "Bombay High Court (Aurangabad Bench)",
      "City Civil & Sessions Court, Mumbai",
      "Pune District & Sessions Court",
      "Thane District Court",
    ],
  },
  {
    state: "Rajasthan",
    courts: [
      "Rajasthan High Court (Jodhpur)",
      "Rajasthan High Court (Jaipur Bench)",
      "Jaipur Metropolitan District Court",
      "Udaipur District Court",
      "Kota District Court",
    ],
  },
  {
    state: "Karnataka",
    courts: [
      "High Court of Karnataka (Bengaluru)",
      "High Court of Karnataka (Dharwad Bench)",
      "City Civil & Sessions Court, Bengaluru",
      "Mysuru District Court",
    ],
  },
  {
    state: "Tamil Nadu",
    courts: [
      "Madras High Court",
      "Madras High Court (Madurai Bench)",
      "City Civil Court, Chennai",
      "Coimbatore District Court",
    ],
  },
  {
    state: "Gujarat",
    courts: [
      "Gujarat High Court (Ahmedabad)",
      "City Civil & Sessions Court, Ahmedabad",
      "Surat District Court",
      "Vadodara District Court",
    ],
  },
  {
    state: "West Bengal",
    courts: [
      "Calcutta High Court",
      "City Civil Court, Kolkata",
      "Alipore District & Sessions Court",
    ],
  },
  {
    state: "Telangana",
    courts: [
      "Telangana High Court (Hyderabad)",
      "City Civil Court, Hyderabad",
      "Ranga Reddy District Court",
    ],
  },
  {
    state: "Punjab & Haryana",
    courts: [
      "Punjab & Haryana High Court (Chandigarh)",
      "Chandigarh District Court",
      "Gurugram District Court",
      "Ludhiana District Court",
    ],
  },
  {
    state: "Kerala",
    courts: [
      "High Court of Kerala (Ernakulam)",
      "Ernakulam District Court",
      "Thiruvananthapuram District Court",
    ],
  },
  {
    state: "Madhya Pradesh",
    courts: [
      "Madhya Pradesh High Court (Jabalpur)",
      "Madhya Pradesh High Court (Indore Bench)",
      "Bhopal District Court",
    ],
  },
];

export const PREFERRED_STATE_OPTIONS = INDIAN_STATES_AND_COURTS.map((s) => s.state);

export const COURT_LEVEL_TIERS = [
  "District Court",
  "High Court",
  "Supreme Court",
  "Tribunals",
] as const;

export const CASE_CATEGORIES = [
  "Criminal Defense",
  "Real Estate",
  "Civil Litigation",
  "Family Law",
  "Corporate",
  "Cyber Crime",
  "Tax",
] as const;

export const CONSULTATION_MODES = [
  { value: "in_person", label: "In-Person Chambers" },
  { value: "video", label: "Video Consultation" },
  { value: "both", label: "In-Person & Video" },
] as const;

export const LANGUAGES_SPOKEN = [
  "English",
  "Hindi",
  "Marathi",
  "Gujarati",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Punjabi",
  "Urdu",
  "Odia",
  "Assamese",
] as const;

export const AVAILABILITY_DAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const AVAILABILITY_SLOTS = [
  "Morning (09:00 AM – 01:00 PM)",
  "Afternoon (01:00 PM – 05:00 PM)",
  "Evening (05:00 PM – 08:00 PM)",
  "Full Chamber Hours (10:00 AM – 06:00 PM)",
  "By Appointment",
] as const;

export const REJECTION_REASON_PRESETS = [
  "Blurry or illegible Bar Council ID / Certificate of Practice",
  "Bar Enrollment Number mismatch against submitted document",
  "Missing or unverified Certificate of Practice (COP)",
  "Government Photo ID mismatch or expired document",
  "Applicant full name does not match Bar Certificate & Govt ID",
  "Incomplete scan (cropped borders or missing Bar Council seal)",
] as const;

export interface ShowcaseCaseSeed {
  case_ref: string;
  title: string;
  client_name: string;
  client_city: string;
  practice_area: string;
  received_at: string;
  court_level: string;
  status: "new_inquiry" | "active" | "closed";
  summary: string;
  key_facts: string[];
}

export const DEFAULT_SHOWCASE_CASES: ShowcaseCaseSeed[] = [
  {
    case_ref: "LEX-2026-0418",
    title: "Anticipatory Bail & Quashing Petition — FIR u/s 420/406 IPC",
    client_name: "Rohan Malhotra",
    client_city: "Noida, UP",
    practice_area: "Criminal Defense",
    received_at: "2026-11-28T11:20:00+05:30",
    court_level: "High Court",
    status: "new_inquiry",
    summary:
      "Commercial vendor dispute escalated into criminal breach of trust FIR at Sector 20 Police Station. Seeking urgent anticipatory bail and Section 528 BNSS quashing petition.",
    key_facts: [
      "FIR registered 48 hours ago; no prior criminal antecedents",
      "Underlying contract contains arbitration clause",
      "Urgent hearing requested before Allahabad High Court",
    ],
  },
  {
    case_ref: "LEX-2026-0415",
    title: "Delayed Possession & Interest Claim — RERA Execution Appeal",
    client_name: "Meenakshi Iyer",
    client_city: "Gurugram, HR",
    practice_area: "Real Estate",
    received_at: "2026-11-27T16:45:00+05:30",
    court_level: "Tribunals",
    status: "new_inquiry",
    summary:
      "Homebuyer obtained RERA refund order in 2025; builder failed to remit accrued interest despite recovery certificate.",
    key_facts: [
      "UP RERA recovery certificate issued Aug 2025",
      "Principal recovered; ₹14.2L interest pending",
      "Execution petition ready for filing",
    ],
  },
  {
    case_ref: "LEX-2026-0411",
    title: "Commercial Lease Termination & Mesne Profits Recovery Suit",
    client_name: "Kestrel Logistics Pvt. Ltd.",
    client_city: "New Delhi",
    practice_area: "Civil Litigation",
    received_at: "2026-11-26T10:15:00+05:30",
    court_level: "District Court",
    status: "active",
    summary:
      "Warehouse lessee defaulted on 4 months rent after lock-in period; summary suit under Order XXXVII CPC initiated at Saket Commercial Court.",
    key_facts: [
      "Registered lease deed valid through Mar 2028",
      "Statutory notice served via speed post & email",
      "Claim value: ₹38,50,000 plus pendente lite interest",
    ],
  },
  {
    case_ref: "LEX-2026-0404",
    title: "Founders SHA Dispute & Oppression Petition u/s 241 Companies Act",
    client_name: "Ananya Deshmukh",
    client_city: "Mumbai, MH",
    practice_area: "Corporate",
    received_at: "2026-11-24T14:30:00+05:30",
    court_level: "Tribunals",
    status: "active",
    summary:
      "Minority co-founder (26% equity) diluted without special resolution notice ahead of Series A bridge round.",
    key_facts: [
      "Board meeting convened without 7-day statutory notice",
      "Shareholders Agreement veto rights breached",
      "Interim status-quo relief sought before NCLT Mumbai",
    ],
  },
  {
    case_ref: "LEX-2026-0398",
    title: "UPI Account Freeze & Cyber Cell Representation",
    client_name: "Vikramaditya Joshi",
    client_city: "Bengaluru, KA",
    practice_area: "Cyber Crime",
    received_at: "2026-11-22T18:10:00+05:30",
    court_level: "District Court",
    status: "active",
    summary:
      "Merchant current account frozen due to downstream Layer-3 P2P transaction flagged in NCRP complaint.",
    key_facts: [
      "Only ₹42,000 disputed; entire ₹18L balance marked lien",
      "KYC, GST invoices & bank trail compiled",
      "Application u/s 497 BNSS for de-freezing account",
    ],
  },
  {
    case_ref: "LEX-2026-0391",
    title: "Mutual Consent Divorce & Child Custody Settlement Deed",
    client_name: "Priya & Siddharth Kapoor",
    client_city: "New Delhi",
    practice_area: "Family Law",
    received_at: "2026-11-20T12:00:00+05:30",
    court_level: "District Court",
    status: "closed",
    summary:
      "Drafted comprehensive settlement agreement and completed Second Motion decree with cooling-off waiver.",
    key_facts: [
      "Separated 22 months prior to filing",
      "Joint parenting schedule finalized",
      "Decree granted in Family Court, Patiala House",
    ],
  },
  {
    case_ref: "LEX-2026-0386",
    title: "GST Input Tax Credit Denial — Section 73 Writ Challenge",
    client_name: "Surya Precision Components",
    client_city: "Jaipur, RJ",
    practice_area: "Tax",
    received_at: "2026-11-18T09:45:00+05:30",
    court_level: "High Court",
    status: "closed",
    summary:
      "Challenged retrospective ITC reversal where supplier registration was cancelled subsequent to bona fide tax-paid purchase.",
    key_facts: [
      "E-way bills and bank RTGS records verified",
      "Relied on Delhi & Calcutta HC precedents",
      "Assessment order remanded with stay on recovery",
    ],
  },
];
