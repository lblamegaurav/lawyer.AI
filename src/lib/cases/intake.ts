export function detectCaseCategory(text: string): string {
  const lower = text.toLowerCase();
  if (
    lower.includes("fir") ||
    lower.includes("bail") ||
    lower.includes("police") ||
    lower.includes("arrest") ||
    lower.includes("420") ||
    lower.includes("406") ||
    lower.includes("criminal")
  ) {
    return "Criminal Defense";
  }
  if (
    lower.includes("landlord") ||
    lower.includes("tenant") ||
    lower.includes("lease") ||
    lower.includes("rent") ||
    lower.includes("deposit") ||
    lower.includes("rera") ||
    lower.includes("property") ||
    lower.includes("flat") ||
    lower.includes("sale deed")
  ) {
    return "Real Estate";
  }
  if (
    lower.includes("divorce") ||
    lower.includes("custody") ||
    lower.includes("alimony") ||
    lower.includes("maintenance") ||
    lower.includes("marriage") ||
    lower.includes("family")
  ) {
    return "Family Law";
  }
  if (
    lower.includes("cyber") ||
    lower.includes("upi") ||
    lower.includes("fraud") ||
    lower.includes("hack") ||
    lower.includes("account freeze") ||
    lower.includes("online")
  ) {
    return "Cyber Crime";
  }
  if (
    lower.includes("company") ||
    lower.includes("founder") ||
    lower.includes("equity") ||
    lower.includes("shareholder") ||
    lower.includes("vendor") ||
    lower.includes("msa") ||
    lower.includes("corporate")
  ) {
    return "Corporate";
  }
  if (
    lower.includes("gst") ||
    lower.includes("tax") ||
    lower.includes("income tax") ||
    lower.includes("notice u/s")
  ) {
    return "Tax";
  }
  return "Civil Litigation";
}

export function getFollowUpQuestions(category: string): string[] {
  switch (category) {
    case "Criminal Defense":
      return [
        "Has an FIR or police complaint been registered yet, and under which sections?",
        "Have you received any police notice (e.g., u/s 35 BNSS) or arrest threat?",
        "What immediate relief do you need (anticipatory bail, quashing, or representation)?",
      ];
    case "Real Estate":
      return [
        "When was the agreement, sale deed, or lease executed, and what is the property location?",
        "Have any formal written notices or RERA complaints been exchanged?",
        "What specific outcome are you seeking (possession, deposit refund, or interest recovery)?",
      ];
    case "Family Law":
      return [
        "Is this a mutual consent filing or a contested dispute?",
        "Are child custody, maintenance, or shared assets involved?",
        "Have any prior court notices or mediation sessions taken place?",
      ];
    case "Cyber Crime":
      return [
        "When did the transaction dispute or account freeze occur, and which bank/platform is involved?",
        "Do you have the NCRP acknowledgement number or lien transaction details?",
        "What urgent action do you need (account de-freezing, complaint reply, or representation)?",
      ];
    case "Corporate":
      return [
        "Is there an executed Founders Agreement, SHA, or commercial contract with an arbitration clause?",
        "What event or notice triggered this dispute?",
        "What relief or settlement outcome are you seeking?",
      ];
    case "Tax":
      return [
        "Which assessment year or statutory notice (e.g., GST Section 73/74 or IT notice) is under challenge?",
        "Has an adjudication order already been passed, and what is the limitation deadline?",
        "Are all tax invoices, E-way bills, and bank payment proofs compiled?",
      ];
    default:
      return [
        "Is there a written contract, receipt, or notice governing this matter?",
        "When did the dispute first arise?",
        "What outcome or recovery amount are you seeking?",
      ];
  }
}

export function inferCourtLevelForCategory(category: string): string {
  if (category === "Corporate" || category === "Tax") return "Tribunals";
  if (category === "Criminal Defense") return "High Court";
  return "District Court";
}
