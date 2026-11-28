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

export const COURT_LEVEL_TIERS = [
  "District & Sessions Courts",
  "High Courts",
  "Supreme Court of India",
  "Tribunals (NCLT, RERA, Consumer Forum, DRT)",
] as const;

export const CASE_CATEGORIES = [
  "Criminal Defense",
  "Civil Litigation",
  "Family & Divorce",
  "Corporate/Startup",
  "Property & Real Estate",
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

export const REJECTION_REASON_PRESETS = [
  "Blurry or illegible Bar Council ID / Certificate of Practice",
  "Bar Enrollment Number mismatch against submitted document",
  "Missing or unverified Certificate of Practice (COP)",
  "Government Photo ID mismatch or expired document",
  "Applicant full name does not match Bar Certificate & Govt ID",
  "Incomplete scan (cropped borders or missing Bar Council seal)",
] as const;
