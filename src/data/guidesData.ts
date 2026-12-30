export type GuideCategory = 'All' | 'GST Rules' | 'TDS' | 'Exports & LUT' | 'SAC Codes' | 'FAQ';

export interface GuideCardItem {
  id: string;
  category: Exclude<GuideCategory, 'All'>;
  title: string;
  summary: string;
  badge: string;
  accent: 'emerald' | 'amber' | 'obsidian';
  keyTakeaways: string[];
  example?: {
    label: string;
    lines: Array<{ left: string; right: string; highlight?: boolean }>;
  };
}

export const GUIDE_CARDS: GuideCardItem[] = [
  {
    id: 'cgst-sgst-vs-igst',
    category: 'GST Rules',
    title: 'CGST + SGST vs IGST: Which One Applies?',
    summary:
      'The tax split depends solely on comparing your Supplier State with the client’s Place of Supply inside India.',
    badge: 'Rule of Place of Supply',
    accent: 'emerald',
    keyTakeaways: [
      'Same state (Intra-State): Split 18% evenly into 9% CGST + 9% SGST.',
      'Different states (Inter-State): Charge the full 18% as a single IGST line.',
      'Always display the 2-digit GST State Code (e.g., 29 for Karnataka, 27 for Maharashtra).',
    ],
    example: {
      label: 'On ₹1,00,000 service fee at 18% GST',
      lines: [
        { left: 'KA → KA (Intra-State)', right: 'CGST ₹9,000 + SGST ₹9,000' },
        { left: 'KA → MH (Inter-State)', right: 'IGST ₹18,000', highlight: true },
      ],
    },
  },
  {
    id: 'tds-194j-vs-194c',
    category: 'TDS',
    title: 'Section 194J vs 194C TDS Deductions',
    summary:
      'Most enterprise clients deduct TDS before releasing your payout. Knowing the exact section avoids short-payments.',
    badge: 'CBDT Circular 23/2017',
    accent: 'amber',
    keyTakeaways: [
      'Section 194J (10%): Software engineering, UI/UX design, consulting, and technical/professional services.',
      'Section 194C (1% Ind/HUF, 2% Co/Firm): Pure contractual deliverables such as production or advertising contracts.',
      'Critical rule: TDS is ALWAYS deducted on the taxable subtotal excluding GST when GST is shown separately.',
    ],
    example: {
      label: '₹1,00,000 subtotal + 18% GST (₹18,000)',
      lines: [
        { left: 'Correct 194J TDS (10% of ₹1,00,000)', right: '-₹10,000.00', highlight: true },
        { left: 'Net Bank Payout', right: '₹1,08,000.00' },
      ],
    },
  },
  {
    id: 'export-lut-guide',
    category: 'Exports & LUT',
    title: 'Zero-Rated Exports Under LUT (Foreign Clients)',
    summary:
      'Billing US, UK, EU, or Singapore startups? File an annual Letter of Undertaking (Form GST RFD-11) to invoice at 0% GST.',
    badge: '0% GST with LUT',
    accent: 'obsidian',
    keyTakeaways: [
      'Zero-rated export requires place of supply outside India and payment in convertible foreign exchange (via bank wire, Wise, Payoneer, or Stripe).',
      'Include the LUT ARN number and the declaration: “Supply meant for export under LUT without payment of IGST.”',
      'Even if turnover is under ₹20L, inter-state/export compliance often benefits from early GST registration + FIRC/FIRA archiving.',
    ],
    example: {
      label: 'Invoice to US client ($2,500)',
      lines: [
        { left: 'GST Charged (under valid LUT)', right: '$0.00 (0%)' },
        { left: 'Client TDS (Indian 194J)', right: 'Not applicable', highlight: true },
      ],
    },
  },
  {
    id: 'section-44ada-basics',
    category: 'GST Rules',
    title: 'Section 44ADA Presumptive Taxation for Freelancers',
    summary:
      'Eligible Indian professionals can declare a flat 50% of gross receipts as taxable income without maintaining bulky expense ledgers.',
    badge: 'Up to ₹75L Limit',
    accent: 'emerald',
    keyTakeaways: [
      'Covers IT engineers, designers, consultants, architects, lawyers, doctors, and technical freelancers.',
      'Enhanced limit of ₹75 lakh applies when cash receipts are 5% or less of total gross receipts.',
      'Use ZyroBill’s Rate Lab to compare your estimated tax under Regular vs Section 44ADA before quoting annual retainers.',
    ],
  },
  {
    id: 'gst-threshold-registration',
    category: 'GST Rules',
    title: 'When Do Freelancers Need GST Registration?',
    summary:
      'Understanding the ₹20L aggregate turnover threshold (₹10L in special category states) and mandatory export rules.',
    badge: 'Threshold Guide',
    accent: 'emerald',
    keyTakeaways: [
      'Aggregate annual turnover crossing ₹20 lakh in most states requires GST registration.',
      'Wait: You can still use ZyroBill without GSTIN by leaving GSTIN blank and setting line item GST rates to 0%.',
      'Keep invoice numbers sequential per financial year (e.g., TXD-2026-001, TXD-2026-002).',
    ],
  },
  {
    id: 'tds-26as-reconciliation',
    category: 'TDS',
    title: 'Reconciling Deducted TDS via Form 26AS & AIS',
    summary:
      'Every rupee a client deducts under 194J/194C must appear against your PAN so you can claim it when filing ITR.',
    badge: 'Quarterly Check',
    accent: 'amber',
    keyTakeaways: [
      'Collect Form 16A quarterly from corporate clients after they file their TDS returns.',
      'Match invoice-wise TDS deductions shown in ZyroBill drafts against your AIS / Form 26AS.',
      'Remember: TDS is a tax credit (advance tax paid on your behalf), not a permanent loss of income.',
    ],
  },
];
