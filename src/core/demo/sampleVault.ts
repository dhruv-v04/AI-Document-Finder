export interface DemoFileSpec {
  file: File;
  fallbackText?: string;
}

function futureDateStr(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86_400_000);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Generates a minimal, valid single-page PDF 1.4 binary containing real selectable text.
 */
function buildMinimalPdf(title: string, lines: string[]): Blob {
  const pdfEsc = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  const streamLines = [
    "BT",
    "/F1 15 Tf",
    "50 760 Td",
    `(${pdfEsc(title)}) Tj`,
    "/F1 11 Tf",
    "0 -28 Td",
    ...lines.flatMap((line) => [`(${pdfEsc(line)}) Tj`, "0 -18 Td"]),
    "ET",
  ].join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamLines.length} >>\nstream\n${streamLines}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

async function buildDocumentCardPng(
  heading: string,
  accentColor: string,
  lines: string[]
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 560;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return new Blob([lines.join("\n")], { type: "image/png" });
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, canvas.width, 96);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillText(heading, 40, 60);

  ctx.strokeStyle = "#d0d7e2";
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  ctx.fillStyle = "#111827";
  ctx.font = "24px Arial, sans-serif";
  let y = 160;
  for (const line of lines) {
    ctx.fillText(line, 44, y);
    y += 46;
  }

  return new Promise((resolve) => {
    canvas.toBlob(
      (b) => resolve(b || new Blob([], { type: "image/png" })),
      "image/png"
    );
  });
}

export async function generateDemoFiles(): Promise<DemoFileSpec[]> {
  const now = Date.now();

  const passportPdf = buildMinimalPdf("PASSPORT & IDENTITY VERIFICATION RECORD", [
    "Applicant Name: Aarav Mehta",
    "Nationality: Indian | Date of Birth: 14 Aug 2001",
    "Passport Number: M4829103",
    "Aadhaar Reference: 4821 9034 7712",
    `Valid till ${futureDateStr(24)}`,
    "Issued by Regional Passport Office, Bengaluru",
  ]);

  const form16Pdf = buildMinimalPdf("FORM 16 - INCOME TAX & TDS CERTIFICATE", [
    "Assessment Year: 2025-26 | Income Tax Department",
    "Employee PAN: ABCDE1234F",
    "Employer: TechNova Systems Pvt Ltd",
    "Gross Salary Income: INR 11,40,000",
    "Total TDS Deducted: INR 1,42,500",
    "Challan Verification Status: Filed & Verified",
  ]);

  const prescriptionLines = [
    "CITY CARE HOSPITAL - MEDICAL PRESCRIPTION",
    "Patient: Aarav Mehta   Age: 25",
    "Doctor: Dr. Priya Nair (MD General Medicine)",
    "Diagnosis: Seasonal Allergic Rhinitis",
    "Rx: Cetirizine 10mg once daily for 10 days",
    "Follow up consultation or lab report after 2 weeks",
    `Prescription valid till ${futureDateStr(42)}`,
  ];
  const prescriptionPng = await buildDocumentCardPng(
    "CITY CARE HOSPITAL — RX PRESCRIPTION",
    "#e03131",
    prescriptionLines
  );

  const insuranceLines = [
    "STAR HEALTH INSURANCE POLICY CARD",
    "Policy Holder: Aarav Mehta",
    "Policy No: SH-9920-4481-02",
    "Hospitalization Coverage: INR 5,00,000",
    `Renewal Date: ${futureDateStr(18)}`,
    "Support: claims@starhealth.example",
  ];
  const insurancePng = await buildDocumentCardPng(
    "HEALTH INSURANCE POLICY",
    "#0ca678",
    insuranceLines
  );

  const specs: Array<{
    name: string;
    blob: Blob;
    daysAgo: number;
    fallbackText?: string;
  }> = [
    {
      name: "Passport_Identity_Record.pdf",
      blob: passportPdf,
      daysAgo: 4,
    },
    {
      name: "Form16_Tax_Summary_AY25.pdf",
      blob: form16Pdf,
      daysAgo: 12,
    },
    {
      name: "Medical_Prescription_Scan.png",
      blob: prescriptionPng,
      daysAgo: 3,
      fallbackText: prescriptionLines.join("\n"),
    },
    {
      name: "Health_Insurance_Policy_Card.png",
      blob: insurancePng,
      daysAgo: 7,
      fallbackText: insuranceLines.join("\n"),
    },
    {
      name: "HDFC_Bank_Statement_Oct2026.csv",
      blob: new Blob(
        [
          "Date,Description,Account No,IFSC,Type,Amount\n" +
            "2026-10-01,TechNova Payroll Salary Credit,XXXX9821,HDFC0001204,CREDIT,INR 95000.00\n" +
            "2026-10-05,Apartment Rental Payment,XXXX9821,HDFC0001204,DEBIT,INR 22000.00\n" +
            "2026-10-14,Electricity Utility Invoice Receipt,XXXX9821,HDFC0001204,DEBIT,INR 1840.00\n",
        ],
        { type: "text/csv" }
      ),
      daysAgo: 2,
    },
    {
      name: "Apartment_Rental_Lease_Agreement.txt",
      blob: new Blob(
        [
          "RESIDENTIAL RENTAL LEASE AGREEMENT\n" +
            "This contract and legal agreement is executed between Landlord Rajesh Verma and Tenant Aarav Mehta.\n" +
            "Monthly Rent: INR 22,000 | Security Deposit: INR 80,000.\n" +
            "Terms and conditions include 11-month lock-in and notary stamp paper verification.\n" +
            `Expiry Date: ${futureDateStr(-14)}\n`,
        ],
        { type: "text/plain" }
      ),
      daysAgo: 340,
    },
    {
      name: "Flight_Boarding_Pass_BLR_DEL.html",
      blob: new Blob(
        [
          "<!doctype html><html><body><h1>IndiGo Boarding Pass & Itinerary</h1>" +
            "<p>Booking PNR: XK94LP | Flight 6E-204</p>" +
            "<p>Passenger: Aarav Mehta | Departure: Bengaluru (BLR) -> Arrival: New Delhi (DEL)</p>" +
            `<p>Ticket Valid till ${futureDateStr(95)}</p></body></html>`,
        ],
        { type: "text/html" }
      ),
      daysAgo: 6,
    },
    {
      name: "University_Degree_Transcript.txt",
      blob: new Blob(
        [
          "OFFICIAL UNIVERSITY ACADEMIC TRANSCRIPT & MARKSHEET\n" +
            "Institution: National Institute of Technology\n" +
            "Degree: Bachelor of Technology in Computer Science\n" +
            "Semester 8 Grade Report | Cumulative CGPA: 8.92 / 10.0\n" +
            "Graduation Certificate Status: Awarded First Class with Distinction.\n",
        ],
        { type: "text/plain" }
      ),
      daysAgo: 180,
    },
    {
      name: "TechNova_Internship_Offer_Letter.md",
      blob: new Blob(
        [
          "# Internship & Employment Offer Letter\n\n" +
            "TechNova Systems Pvt Ltd is pleased to offer Aarav Mehta the role of **Software Engineering Intern**.\n" +
            "- Monthly Compensation: INR 45,000\n" +
            "- Onboarding Date: 01 June 2026\n" +
            "- Employee ID: TN-INT-409\n",
        ],
        { type: "text/markdown" }
      ),
      daysAgo: 45,
    },
  ];

  return specs.map((spec) => ({
    file: new File([spec.blob], spec.name, {
      type: spec.blob.type,
      lastModified: now - spec.daysAgo * 86_400_000,
    }),
    fallbackText: spec.fallbackText,
  }));
}
