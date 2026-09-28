// Government scheme catalogue.
//
// There is no GovernmentScheme model in the Prisma schema — schemes are
// reference data that ships with the app rather than user-generated rows, so
// they live here and are served by both /api/schemes and /api/admin/schemes.
// Kept in sync with the frontend store (src/system/store.ts).

export interface GovernmentScheme {
  id: string;
  name: string;
  description: string;
  eligibility: string;
  benefits: string;
  deadline: string;
  state: string;
  crop: string;
  targetRole: 'FARMER' | 'FPO' | 'BUYER' | 'ALL';
  requiredDocuments: string;
  officialSource: string;
  isActive: boolean;
}

export const GOVERNMENT_SCHEMES: GovernmentScheme[] = [
  {
    id: 'S1',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    description:
      'Direct income support of ₹6,000/year to all landholding farmer families across the country in three equal installments.',
    eligibility: 'All landholding farmer families. Tenant or landless farmers are not eligible.',
    benefits: '₹6,000/year',
    deadline: 'Rolling application',
    state: 'All',
    crop: 'All',
    targetRole: 'FARMER',
    requiredDocuments: 'Aadhaar, Land record (7/12 extract), Bank Account details',
    officialSource: 'pmkisan.gov.in',
    isActive: true,
  },
  {
    id: 'S2',
    name: 'PMFBY (Pradhan Mantri Fasal Bima Yojana)',
    description:
      'Premium crop insurance coverage against non-preventable natural risks, drought, floods, pests & diseases from sowing to post-harvest.',
    eligibility:
      'All farmers growing notified crops in notified areas including sharecroppers.',
    benefits:
      'Yield protection & financial support for crop loss, premium capped at 2% for Kharif, 1.5% for Rabi.',
    deadline: 'Decided per crop season',
    state: 'All',
    crop: 'All',
    targetRole: 'FARMER',
    requiredDocuments: 'Sowing certificate, Land holding papers, Aadhaar, Bank Details',
    officialSource: 'pmfby.gov.in',
    isActive: true,
  },
  {
    id: 'S3',
    name: 'PMKSY (Per Drop More Crop - Drip)',
    description:
      'Financial assistance for installing micro-irrigation systems (drip/sprinkler) to improve farm-level water use efficiency.',
    eligibility:
      'All farmers possessing cultivation land. Cooperative societies, FPOs, and NGOs are eligible.',
    benefits:
      'Up to 55% subsidy for small and marginal farmers, 45% for other farmers.',
    deadline: 'Apply before sowing',
    state: 'All',
    crop: 'All',
    targetRole: 'FARMER',
    requiredDocuments:
      'Water connection proof, 7/12 land extract, soil test report, electricity bill',
    officialSource: 'pmksy.gov.in',
    isActive: true,
  },
  {
    id: 'S4',
    name: 'Sub-Mission on Agricultural Mechanization (SMAM)',
    description:
      'Subsidy support for purchasing agricultural machinery and implements like tractors, power tillers, seeders, and rotavators.',
    eligibility:
      'Individual farmers, women farmers, SC/ST, and small/marginal farmers.',
    benefits:
      '40% to 50% subsidy on purchase price of approved agricultural implements.',
    deadline: 'Rolling',
    state: 'All',
    crop: 'All',
    targetRole: 'FARMER',
    requiredDocuments:
      'Land registration record, Aadhaar card, quotation of machine, bank account copy',
    officialSource: 'agrimachinery.nic.in',
    isActive: true,
  },
  {
    id: 'S5',
    name: 'National Horticulture Mission (NHM)',
    description:
      'Financial support for establishing new orchards, nursery development, cold storage, and rejuvenation of senile plantations.',
    eligibility:
      'Individual farmers or groups who possess land suitable for horticulture.',
    benefits:
      '35% to 50% subsidy on establishment and maintenance cost of horticultural crops.',
    deadline: 'Rolling',
    state: 'All',
    crop: 'All',
    targetRole: 'FARMER',
    requiredDocuments:
      'Land possession certificate, water test report, project proposal details',
    officialSource: 'midh.gov.in',
    isActive: true,
  },
  {
    id: 'S6',
    name: 'Formation and Promotion of FPOs (10,000 FPO Scheme)',
    description:
      'Central sector scheme to form and promote 10,000 new Farmer Producer Organisations with equity grant and credit guarantee support.',
    eligibility:
      'Registered FPOs with a minimum of 300 member farmers, or 100 in hilly and tribal districts.',
    benefits:
      'Equity grant up to ₹18.75 lakh per FPO plus a credit guarantee facility of up to ₹2 crore.',
    deadline: 'Rolling application via implementing agencies',
    state: 'All',
    crop: 'All',
    targetRole: 'FPO',
    requiredDocuments:
      'FPO registration certificate, member farmer register, audited accounts, business plan',
    officialSource: 'sfacindia.com',
    isActive: true,
  },
  {
    id: 'S7',
    name: 'Agriculture Infrastructure Fund (AIF)',
    description:
      'Medium-term debt financing for post-harvest infrastructure such as warehouses, cold storage, sorting and grading units.',
    eligibility:
      'FPOs, farmers, agri-entrepreneurs, cooperatives and private companies.',
    benefits:
      '3% interest subvention plus credit guarantee cover on loans up to ₹2 crore.',
    deadline: 'Rolling',
    state: 'All',
    crop: 'All',
    targetRole: 'FPO',
    requiredDocuments:
      'Project report, land documents, FPO incorporation certificate, bank sanction letter',
    officialSource: 'agriinfra.dac.gov.in',
    isActive: true,
  },
  {
    id: 'S8',
    name: 'Credit Guarantee Fund for FPOs',
    description:
      'Collateral-free credit guarantee cover on loans extended to Farmer Producer Organisations by eligible lending institutions.',
    eligibility:
      'FPOs registered under any state or central statute with a satisfactory track record.',
    benefits:
      'Guarantee cover up to 85% of the loan amount, subject to a ceiling of ₹2 crore per FPO.',
    deadline: 'Rolling',
    state: 'All',
    crop: 'All',
    targetRole: 'FPO',
    requiredDocuments:
      'FPO registration, audited financials, loan application, promoter contribution proof',
    officialSource: 'sfacindia.com',
    isActive: true,
  },
];

export function findSchemes(opts: { state?: string; crop?: string } = {}) {
  return GOVERNMENT_SCHEMES.filter((s) => {
    if (!s.isActive) return false;
    if (opts.state && opts.state !== 'All' && s.state !== opts.state && s.state !== 'All') {
      return false;
    }
    if (opts.crop && opts.crop !== 'All' && s.crop !== opts.crop && s.crop !== 'All') {
      return false;
    }
    return true;
  });
}
