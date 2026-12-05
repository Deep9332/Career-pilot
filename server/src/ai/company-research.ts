import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

export interface WebReferenceItem {
  title: string;
  url: string;
}

export interface CompanyIntelligence {
  companyName: string;
  headquarters: string;
  officialWebsite?: string;
  industry: string;
  summary: string;
  productsOrFocus: string[];
  interviewFocus: string[];
  webReferences: WebReferenceItem[];
  webInterviewSnippets: string[];
  domainScenarios: {
    technical: string;
    architecture: string;
    roleChallenge: string;
    cultureNote: string;
  };
  source: string;
}

interface CuratedCompanyProfile {
  aliases: string[];
  canonicalName: string;
  headquarters: string;
  officialWebsite: string;
  industry: string;
  summary: string;
  productsOrFocus: string[];
  interviewFocus: string[];
  domainScenarios: CompanyIntelligence['domainScenarios'];
}

const CURATED_COMPANIES: CuratedCompanyProfile[] = [
  {
    aliases: ['razorpay'],
    canonicalName: 'Razorpay',
    headquarters: 'Koramangala, Bengaluru, India',
    officialWebsite: 'https://razorpay.com',
    industry: 'Fintech & Digital Payments',
    summary: 'Leading Indian fintech platform powering payment gateways, UPI infrastructure, payouts (RazorpayX), and business banking for merchants.',
    productsOrFocus: ['Payment Gateway & Checkout', 'UPI & Webhook Processing', 'RazorpayX Banking', 'Fraud & Risk Engines'],
    interviewFocus: ['Idempotency & zero-double-charge payment flows', 'High-throughput API reliability & webhook retries', 'Security, PCI-DSS compliance & reconciliation'],
    domainScenarios: {
      technical: 'Preventing duplicate charges when payment webhooks or client retries fire simultaneously at Razorpay',
      architecture: 'Designing a fault-tolerant payment checkout & ledger reconciliation service handling peak sale spikes',
      roleChallenge: 'Handling merchant settlement delays, bank gateway timeouts, or payment failure spikes transparently',
      cultureNote: 'Ownership, customer obsession for merchants, and high reliability under financial SLAs',
    },
  },
  {
    aliases: ['swiggy'],
    canonicalName: 'Swiggy',
    headquarters: 'Bellandur, Bengaluru, India',
    officialWebsite: 'https://www.swiggy.com',
    industry: 'Food Delivery & Quick Commerce',
    summary: 'Indian on-demand convenience platform operating Swiggy Food Delivery, Instamart quick commerce, and hyperlocal logistics across cities.',
    productsOrFocus: ['Food Delivery Marketplace', 'Swiggy Instamart', 'Real-time Rider Dispatch', 'ETA & Surge Pricing'],
    interviewFocus: ['Low-latency geospatial search & ETA accuracy', 'Concurrency during peak meal-time traffic', 'Scalable order state machines'],
    domainScenarios: {
      technical: 'Keeping restaurant search, live cart pricing, and rider tracking updates fast during dinner peak hours at Swiggy',
      architecture: 'Designing real-time order-to-delivery-partner assignment and live ETA tracking across dark stores',
      roleChallenge: 'Balancing delivery speed, order cancellations, and peak rain/festival demand surges without degraded UX',
      cultureNote: 'Fast iteration, hyperlocal customer empathy, and bias for action',
    },
  },
  {
    aliases: ['zomato', 'blinkit'],
    canonicalName: 'Zomato / Blinkit',
    headquarters: 'Gurugram, Haryana, India',
    officialWebsite: 'https://www.zomato.com',
    industry: 'Food Tech & Quick Commerce',
    summary: 'Indian food delivery and 10-minute quick-commerce ecosystem managing live restaurant menus, dark-store inventory, and fleet logistics.',
    productsOrFocus: ['Live Menu & Catalog Sync', '10-Min Dark Store Fulfillment', 'Fleet Routing & Dispatch'],
    interviewFocus: ['Real-time inventory accuracy & race-condition handling', 'High-scale search & ranking', 'Operational reliability'],
    domainScenarios: {
      technical: 'Preventing overselling the last unit of an Instamart/Blinkit SKU when multiple users check out together',
      architecture: 'Designing hyperlocal dark-store inventory sync and live delivery rider status streaming',
      roleChallenge: 'Improving search-to-order conversion while keeping catalog and availability accurate in real time',
      cultureNote: 'Speed of execution, metric-driven thinking, and customer-first problem solving',
    },
  },
  {
    aliases: ['zoho', 'zoho corporation'],
    canonicalName: 'Zoho Corporation',
    headquarters: 'Guduvancheri, Chennai, India',
    officialWebsite: 'https://www.zoho.com',
    industry: 'SaaS & Enterprise Cloud Suite',
    summary: 'Global B2B software company built from India offering 55+ integrated business apps including Zoho CRM, Books, Mail, People, and Creator.',
    productsOrFocus: ['Zoho CRM & Desk', 'Zoho Books Finance', 'Multi-Tenant Cloud SaaS', 'Custom Workflow Engines'],
    interviewFocus: ['Strong CS/DSA fundamentals & clean modular code', 'Multi-tenant RBAC, permissions & data isolation', 'Long-term maintainability without over-engineering'],
    domainScenarios: {
      technical: 'Implementing strict multi-tenant data isolation and role-based permissions inside an enterprise SaaS app like Zoho CRM',
      architecture: 'Designing customizable workflow automation rules and bulk import pipelines for thousands of B2B tenants',
      roleChallenge: 'Shipping clean, backward-compatible features across interconnected B2B suites without breaking existing customers',
      cultureNote: 'Craftsmanship, deep fundamentals, self-reliance, and customer-centric simplicity',
    },
  },
  {
    aliases: ['freshworks'],
    canonicalName: 'Freshworks',
    headquarters: 'Perungudi, Chennai, India',
    officialWebsite: 'https://www.freshworks.com',
    industry: 'B2B SaaS & Customer Experience',
    summary: 'Enterprise SaaS platform providing Freshdesk, Freshsales, and Freshservice for customer support, CRM, and IT service management.',
    productsOrFocus: ['Freshdesk Omnichannel', 'Freshsales CRM', 'ITSM & AI Workflows'],
    interviewFocus: ['Multi-tenant SaaS scalability', 'Event-driven ticket/webhook pipelines', 'Customer-focused product clarity'],
    domainScenarios: {
      technical: 'Processing high-volume customer support webhooks and SLA timers reliably for enterprise tenants at Freshworks',
      architecture: 'Designing an omnichannel ticketing queue with real-time agent updates and SLA breach alerts',
      roleChallenge: 'Reducing onboarding friction while supporting complex enterprise rules and custom fields',
      cultureNote: 'Craftsmanship, employee ownership, and delightful customer experiences',
    },
  },
  {
    aliases: ['flipkart'],
    canonicalName: 'Flipkart',
    headquarters: 'Bellandur, Bengaluru, India',
    officialWebsite: 'https://www.flipkart.com',
    industry: 'E-Commerce & Supply Chain',
    summary: 'One of India’s largest e-commerce marketplaces handling massive catalog search, flash sales (Big Billion Days), payments, and Ekart logistics.',
    productsOrFocus: ['Marketplace Catalog & Search', 'Flash Sale Checkout', 'Ekart Logistics & Fulfilment'],
    interviewFocus: ['Machine-coding / LLD clean OOP design', 'Handling Big Billion Days flash-sale traffic spikes', 'Distributed caching & inventory locking'],
    domainScenarios: {
      technical: 'Building extensible low-level design and concurrency-safe cart/inventory reservation for flash sales at Flipkart',
      architecture: 'Designing a resilient product search, pricing, and inventory system for millions of concurrent shoppers',
      roleChallenge: 'Protecting checkout conversion during 10x sale traffic without stale stock or price mismatches',
      cultureNote: 'Audacity, bias for action, and customer-first engineering',
    },
  },
  {
    aliases: ['tcs', 'tata consultancy services'],
    canonicalName: 'Tata Consultancy Services (TCS)',
    headquarters: 'Fort, Mumbai, India',
    officialWebsite: 'https://www.tcs.com',
    industry: 'IT Services & Enterprise Consulting',
    summary: 'Global IT services, consulting, and enterprise digital transformation leader serving banking, retail, healthcare, and telecom clients worldwide.',
    productsOrFocus: ['Enterprise App Modernization', 'Cloud Migration & ERP', 'Core Banking & Client Delivery'],
    interviewFocus: ['Core language, SQL, OOP & DBMS clarity', 'Production support, SLA adherence & communication', 'Enterprise project adaptability'],
    domainScenarios: {
      technical: 'Troubleshooting slow SQL queries, API regressions, and production logs in a multi-tier enterprise application',
      architecture: 'Migrating a legacy monolithic enterprise module to modular cloud services with zero client downtime',
      roleChallenge: 'Managing strict client SLAs, changing requirements, and cross-timezone stakeholder communication',
      cultureNote: 'Integrity, continuous learning, client trust, and collaborative delivery',
    },
  },
  {
    aliases: ['infosys'],
    canonicalName: 'Infosys',
    headquarters: 'Electronics City, Bengaluru, India',
    officialWebsite: 'https://www.infosys.com',
    industry: 'IT Services & Digital Consulting',
    summary: 'Global enterprise technology consulting and digital services company helping global clients modernize cloud, data, and core software platforms.',
    productsOrFocus: ['Infosys Cobalt Cloud', 'Topaz AI & Data', 'Enterprise Delivery'],
    interviewFocus: ['Core OOP, SQL, DBMS & API fundamentals', 'Testing & maintainable code structure', 'Client communication'],
    domainScenarios: {
      technical: 'Optimizing relational queries, REST APIs, and exception handling in a multi-module enterprise application',
      architecture: 'Integrating modern microservices smoothly into legacy enterprise client architectures',
      roleChallenge: 'Balancing sprint velocity with strict client SLAs, security reviews, and clean documentation',
      cultureNote: 'Continuous learning, accountability, and collaborative global delivery',
    },
  },
  {
    aliases: ['wipro'],
    canonicalName: 'Wipro',
    headquarters: 'Sarjapur Road, Bengaluru, India',
    officialWebsite: 'https://www.wipro.com',
    industry: 'IT Services & Cloud Engineering',
    summary: 'Indian multinational IT consulting and business process services company delivering cloud, cybersecurity, and enterprise engineering solutions.',
    productsOrFocus: ['Wipro FullStride Cloud', 'Enterprise Digital Engineering', 'Managed Security & QA'],
    interviewFocus: ['Strong fundamentals (OOP, SQL, APIs, testing)', 'Client requirement clarity & documentation', 'Reliable sprint execution'],
    domainScenarios: {
      technical: 'Ensuring clean API contracts, automated regression testing, and predictable defect resolution across sprints',
      architecture: 'Integrating new cloud microservices securely with existing enterprise directories and databases',
      roleChallenge: 'Balancing fast client delivery expectations with code quality and security compliance',
      cultureNote: 'Integrity, continuous upskilling, and client-centric teamwork',
    },
  },
  {
    aliases: ['hcl', 'tech mahindra', 'cognizant', 'capgemini', 'accenture'],
    canonicalName: 'Enterprise IT & Consulting',
    headquarters: 'Noida / Bengaluru / Pune, India',
    officialWebsite: 'https://www.accenture.com',
    industry: 'IT Services, Cloud & Digital Consulting',
    summary: 'Global technology consulting and delivery organization delivering cloud, software engineering, data, and managed services for Fortune 500 enterprises.',
    productsOrFocus: ['Cloud & DevOps Transformation', 'Enterprise Full-Stack Delivery', 'Data & QA Automation'],
    interviewFocus: ['Strong fundamentals (OOP, SQL, APIs, testing)', 'Client requirement clarity & documentation', 'Teamwork and reliable sprint execution'],
    domainScenarios: {
      technical: 'Ensuring clean API contracts, automated regression testing, and predictable defect resolution across enterprise sprints',
      architecture: 'Integrating new microservices cleanly with existing enterprise databases and authentication systems',
      roleChallenge: 'Balancing fast client delivery expectations with code quality, security compliance, and documentation',
      cultureNote: 'Accountability, continuous upskilling, and client-centric teamwork',
    },
  },
  {
    aliases: ['google', 'alphabet'],
    canonicalName: 'Google',
    headquarters: 'Mountain View, CA · India: Bengaluru / Hyderabad',
    officialWebsite: 'https://careers.google.com',
    industry: 'Search, Cloud, AI & Consumer Platforms',
    summary: 'Global technology leader in Search, YouTube, Android, Chrome, Google Cloud, and frontier AI systems operating at planetary scale.',
    productsOrFocus: ['Search & Ads', 'Google Cloud & Workspace', 'Android & Chrome', 'Gemini & Large-Scale AI'],
    interviewFocus: ['Data structures, algorithms & edge-case optimality', 'Distributed systems scale & latency guarantees', 'Googleyness: ambiguity handling & collaborative rigor'],
    domainScenarios: {
      technical: 'Optimizing algorithmic time/space complexity and handling extreme edge cases cleanly under planet-scale data',
      architecture: 'Designing a globally replicated, low-latency service with graceful degradation and observability',
      roleChallenge: 'Driving technical alignment across ambiguous problems without sacrificing long-term code health',
      cultureNote: 'Intellectual humility, data-backed decisions, and user-first engineering excellence',
    },
  },
  {
    aliases: ['amazon', 'aws'],
    canonicalName: 'Amazon',
    headquarters: 'Seattle, WA · India: Bengaluru / Hyderabad',
    officialWebsite: 'https://www.amazon.jobs',
    industry: 'E-Commerce, Cloud (AWS) & Logistics',
    summary: 'Global e-commerce and cloud computing leader driven by AWS infrastructure, marketplace scale, and Amazon’s 16 Leadership Principles.',
    productsOrFocus: ['Amazon Marketplace', 'AWS Cloud Infrastructure', 'Fulfillment & Prime'],
    interviewFocus: ['Amazon Leadership Principles (Customer Obsession, Ownership, Dive Deep)', 'Scalable distributed design & operational excellence', 'Quantified impact via STAR stories'],
    domainScenarios: {
      technical: 'Diving deep into root causes of production latency or distributed consistency issues with measurable SLAs',
      architecture: 'Designing a highly available, horizontally scalable service on cloud primitives with alarms and backpressure',
      roleChallenge: 'Making pragmatic trade-offs ("Have Backbone; Disagree and Commit") while delivering results fast',
      cultureNote: 'Customer Obsession, Ownership, Bias for Action, and Dive Deep',
    },
  },
  {
    aliases: ['microsoft'],
    canonicalName: 'Microsoft',
    headquarters: 'Redmond, WA · India: Hyderabad / Bengaluru',
    officialWebsite: 'https://careers.microsoft.com',
    industry: 'Cloud (Azure), Productivity & AI Platforms',
    summary: 'Global enterprise software, cloud (Azure), developer tools (GitHub, VS Code), and AI copilot leader focused on growth mindset.',
    productsOrFocus: ['Microsoft Azure', 'Microsoft 365 & Copilot', 'GitHub & Developer Ecosystem'],
    interviewFocus: ['Clean system modularity & API ergonomics', 'Security, reliability & backward compatibility', 'Growth mindset & inclusive collaboration'],
    domainScenarios: {
      technical: 'Writing well-tested, maintainable code with clear interfaces that other engineering teams can extend safely',
      architecture: 'Designing an enterprise-grade multi-region cloud workflow with Entra/RBAC auth and auditability',
      roleChallenge: 'Evolving widely used products smoothly without breaking backward compatibility for enterprise users',
      cultureNote: 'Growth mindset ("learn-it-all"), customer obsession, and One Microsoft collaboration',
    },
  },
  {
    aliases: ['phonepe'],
    canonicalName: 'PhonePe',
    headquarters: 'Bellandur, Bengaluru, India',
    officialWebsite: 'https://www.phonepe.com',
    industry: 'Fintech, UPI & Digital Payments',
    summary: 'One of India’s largest UPI digital payments and financial services platforms processing billions of monthly merchant and P2P transactions.',
    productsOrFocus: ['UPI Payments Engine', 'Merchant QR & Switch', 'Insurance & Wealth'],
    interviewFocus: ['High-throughput concurrency & database locking', 'Zero-downtime releases & payment idempotency', 'Low latency on mobile networks'],
    domainScenarios: {
      technical: 'Preventing race conditions during high-volume UPI concurrent transactions at PhonePe',
      architecture: 'Designing an auditable, idempotent payment ledger with real-time anomaly alerts',
      roleChallenge: 'Shipping reliable financial flows under strict NPCI & RBI compliance SLAs',
      cultureNote: 'Precision at massive scale, customer trust, and engineering ownership',
    },
  },
  {
    aliases: ['paytm'],
    canonicalName: 'Paytm',
    headquarters: 'Sector 136, Noida, India',
    officialWebsite: 'https://paytm.com',
    industry: 'Fintech, Payments & Commerce',
    summary: 'Indian digital payments and financial services pioneer supporting UPI, Soundbox merchant hardware, wallets, and lending distribution.',
    productsOrFocus: ['Paytm UPI & Soundbox', 'Merchant Settlements', 'Financial Services'],
    interviewFocus: ['Transactional consistency & audit logs', 'Payment webhook reconciliation', 'Mobile reliability'],
    domainScenarios: {
      technical: 'Reconciling asynchronous bank settlement callbacks reliably at Paytm',
      architecture: 'Designing merchant payment alerts and instant settlement tracking pipelines',
      roleChallenge: 'Maintaining rock-solid uptime and regulatory compliance across consumer and merchant flows',
      cultureNote: 'Speed, execution focus, and merchant-first problem solving',
    },
  },
  {
    aliases: ['cred', 'zerodha', 'groww'],
    canonicalName: 'CRED / WealthTech',
    headquarters: 'Indiranagar / Koramangala, Bengaluru, India',
    officialWebsite: 'https://zerodha.com',
    industry: 'Fintech, Credit & WealthTech',
    summary: 'High-trust Indian fintech platform focused on credit, stock broking, mutual funds, and high-reliability financial workflows.',
    productsOrFocus: ['Order / Ledger Engines', 'KYC & Regulatory Flows', 'Real-Time Risk Alerts'],
    interviewFocus: ['Zero-error transactional integrity', 'Clean system design & observability', 'Security and user trust'],
    domainScenarios: {
      technical: 'Ensuring atomic balance/order updates under concurrent API calls',
      architecture: 'Designing a resilient audit trail and portfolio/statement computation pipeline',
      roleChallenge: 'Simplifying complex financial journeys without sacrificing security checks',
      cultureNote: 'Craftsmanship, high engineering standards, and financial precision',
    },
  },
  {
    aliases: ['stripe'],
    canonicalName: 'Stripe',
    headquarters: 'South San Francisco, CA & Dublin',
    officialWebsite: 'https://stripe.com',
    industry: 'Global Payments Infrastructure',
    summary: 'Global financial infrastructure platform providing APIs for online payments, billing, subscriptions, Connect marketplaces, and fraud prevention.',
    productsOrFocus: ['Payments & Checkout APIs', 'Stripe Connect & Billing', 'Radar Fraud Prevention'],
    interviewFocus: ['Practical bug-hunting / API integration coding', 'Idempotency keys & webhook reliability', 'Developer experience & API clarity'],
    domainScenarios: {
      technical: 'Handling idempotent retries, webhook signature verification, and partial failures cleanly',
      architecture: 'Designing a multi-currency ledger and webhook delivery queue with exponential backoff',
      roleChallenge: 'Maintaining backward-compatible, crystal-clear developer APIs across global payment rails',
      cultureNote: 'Users first, meticulous craft, and clear written reasoning',
    },
  },
];

function inferIndustryFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/(payment|fintech|upi|bank|credit|lending|insurance|wealth|trading)/.test(lower)) {
    return 'Fintech & Financial Services';
  }
  if (/(e-commerce|ecommerce|retail|delivery|logistics|marketplace|grocery)/.test(lower)) {
    return 'E-Commerce & Logistics';
  }
  if (/(saas|crm|cloud|software|developer|api|analytics|ai|artificial intelligence)/.test(lower)) {
    return 'Software, Cloud & SaaS';
  }
  if (/(consulting|outsourcing|it services|information technology)/.test(lower)) {
    return 'IT Services & Consulting';
  }
  if (/(health|medical|pharma|clinic|hospital)/.test(lower)) {
    return 'Healthcare & HealthTech';
  }
  if (/(education|edtech|learning|university)/.test(lower)) {
    return 'EdTech & Learning';
  }
  return 'Technology & Business Operations';
}

function extractHeadquartersFromText(text: string): string | null {
  const match =
    text.match(/headquartered in\s+([A-Z][A-Za-z\s.-]{2,40}(?:,\s*[A-Z][A-Za-z\s.-]{2,30})?)/i) ||
    text.match(/based in\s+([A-Z][A-Za-z\s.-]{2,40}(?:,\s*[A-Z][A-Za-z\s.-]{2,30})?)/i);
  if (!match?.[1]) return null;
  return match[1].replace(/[.;].*$/, '').trim();
}

function buildDynamicScenarios(companyName: string, industry: string, summary: string): CompanyIntelligence['domainScenarios'] {
  return {
    technical: `Solving real data consistency, error-handling, and performance issues relevant to ${companyName} (${industry})`,
    architecture: `Designing a scalable, secure core workflow suited for ${companyName}'s products (${summary.slice(0, 110)}${summary.length > 110 ? '...' : ''})`,
    roleChallenge: `Delivering measurable user and business outcomes quickly in ${companyName}'s ${industry.toLowerCase()} environment`,
    cultureNote: `Clear ownership, structured problem solving, and practical understanding of ${companyName}'s business`,
  };
}

function isBiographyArticle(description?: string, extract?: string): boolean {
  const combined = `${description || ''} ${extract || ''}`.toLowerCase();
  return (
    /\b(born \d{4}|entrepreneur|politician|actor|actress|cricketer|singer|founder of)\b/.test(combined) &&
    !/\b(is an?|was an?)\b[^.]{0,60}\b(company|corporation|platform|startup|firm|enterprise|bank|provider)\b/.test(
      combined
    )
  );
}

/** Fetches company description, official website, and headquarters city via Wikidata public JSON API. */
async function fetchWikidataCompanyDetails(company: string): Promise<{
  label: string;
  description: string;
  headquarters?: string;
  officialWebsite?: string;
  wikidataUrl: string;
} | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      company.trim()
    )}&language=en&format=json&limit=4`;
    const searchRes = await fetch(searchUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
    });
    if (!searchRes.ok) return null;

    const searchData = (await searchRes.json()) as {
      search?: Array<{ id?: string; label?: string; description?: string }>;
    };
    const items = searchData.search || [];
    const hit =
      items.find((it) =>
        /(company|corporation|platform|software|enterprise|bank|payment|startup|service|provider|retailer)/i.test(
          it.description || ''
        )
      ) || items[0];

    if (!hit?.id || !hit.description) return null;
    if (/(library|python|npm|package|film|album|song|human|person)/i.test(hit.description)) {
      return null;
    }

    const entUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      hit.id
    )}&props=claims&format=json`;
    const entRes = await fetch(entUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
    });

    let officialWebsite: string | undefined;
    let headquarters: string | undefined;

    if (entRes.ok) {
      const entData = (await entRes.json()) as {
        entities?: Record<
          string,
          {
            claims?: {
              P856?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>;
              P159?: Array<{ mainsnak?: { datavalue?: { value?: { id?: string } } } }>;
            };
          }
        >;
      };
      const claims = entData.entities?.[hit.id]?.claims;
      const rawSite = claims?.P856?.[0]?.mainsnak?.datavalue?.value;
      if (typeof rawSite === 'string' && rawSite.startsWith('http')) {
        officialWebsite = rawSite;
      }

      const hqId = claims?.P159?.[0]?.mainsnak?.datavalue?.value?.id;
      if (hqId) {
        const hqRes = await fetch(
          `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
            hqId
          )}&props=labels&languages=en&format=json`,
          {
            signal: controller.signal,
            headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
          }
        );
        if (hqRes.ok) {
          const hqJson = (await hqRes.json()) as {
            entities?: Record<string, { labels?: { en?: { value?: string } } }>;
          };
          const city = hqJson.entities?.[hqId]?.labels?.en?.value;
          if (city) headquarters = city;
        }
      }
    }

    return {
      label: hit.label || company.trim(),
      description: hit.description,
      headquarters,
      officialWebsite,
      wikidataUrl: `https://www.wikidata.org/wiki/${hit.id}`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWikipediaCompanySummary(company: string): Promise<{
  title: string;
  description: string;
  extract: string;
  pageUrl: string;
} | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const clean = company.trim();
    const directRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean.replace(/\s+/g, '_'))}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
      }
    );

    if (directRes.ok) {
      const directData = (await directRes.json()) as {
        type?: string;
        title?: string;
        description?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (
        directData.type === 'standard' &&
        directData.extract &&
        !isBiographyArticle(directData.description, directData.extract)
      ) {
        return {
          title: directData.title || clean,
          description: directData.description || '',
          extract: directData.extract,
          pageUrl:
            directData.content_urls?.desktop?.page ||
            `https://en.wikipedia.org/wiki/${encodeURIComponent((directData.title || clean).replace(/\s+/g, '_'))}`,
        };
      }
    }

    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${clean} company`
    )}&format=json&srlimit=4`;
    const searchRes = await fetch(searchUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
    });
    if (!searchRes.ok) return null;

    const searchData = (await searchRes.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const candidates = searchData.query?.search || [];
    const normalizedTarget = clean.toLowerCase();

    const matched = candidates.find((c) => {
      const title = (c.title || '').toLowerCase();
      const snippet = (c.snippet || '').toLowerCase();
      const nameHit =
        title.includes(normalizedTarget) ||
        normalizedTarget.includes(title.replace(/\s+corporation|\s+limited|\s+inc\.?/g, '').trim());
      const looksLikeCompany = /(company|corporation|limited|platform|software|technology|services|bank|startup)/.test(
        `${title} ${snippet}`
      );
      return nameHit && looksLikeCompany;
    });

    if (!matched?.title) return null;

    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(matched.title.replace(/\s+/g, '_'))}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
      }
    );
    if (!summaryRes.ok) return null;

    const summaryData = (await summaryRes.json()) as {
      type?: string;
      title?: string;
      description?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };

    if (
      summaryData.type !== 'standard' ||
      !summaryData.extract ||
      isBiographyArticle(summaryData.description, summaryData.extract)
    ) {
      return null;
    }

    return {
      title: summaryData.title || matched.title,
      description: summaryData.description || '',
      extract: summaryData.extract,
      pageUrl:
        summaryData.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(matched.title.replace(/\s+/g, '_'))}`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** Searches live web interview experiences when TAVILY_API_KEY or SERPER_API_KEY is configured. */
async function fetchLiveWebInterviewResults(
  company: string,
  roleTitle?: string,
  roundName?: string
): Promise<{ references: WebReferenceItem[]; snippets: string[]; provider: string | null }> {
  const query = `${company} ${roleTitle || ''} ${roundName || ''} interview questions experience`.trim();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    if (env.TAVILY_API_KEY) {
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: env.TAVILY_API_KEY,
          query,
          search_depth: 'basic',
          max_results: 4,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ title?: string; url?: string; content?: string }>;
        };
        const items = (data.results || []).filter((r) => r.url && r.title);
        if (items.length > 0) {
          return {
            provider: 'Tavily Live Web Search',
            references: items.slice(0, 4).map((r) => ({ title: r.title!, url: r.url! })),
            snippets: items.map((r) => `${r.title}: ${(r.content || '').slice(0, 260)}`).filter(Boolean),
          };
        }
      }
    }

    if (env.SERPER_API_KEY) {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': env.SERPER_API_KEY,
        },
        body: JSON.stringify({ q: query, num: 4 }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        const items = (data.organic || []).filter((r) => r.link && r.title);
        if (items.length > 0) {
          return {
            provider: 'Google Web Search (Serper)',
            references: items.slice(0, 4).map((r) => ({ title: r.title!, url: r.link! })),
            snippets: items.map((r) => `${r.title}: ${(r.snippet || '').slice(0, 260)}`).filter(Boolean),
          };
        }
      }
    }
  } catch {
    // Web search is additive; fall through cleanly to Wikipedia + Wikidata + DB context.
  } finally {
    clearTimeout(timeout);
  }

  return { references: [], snippets: [], provider: null };
}

/**
 * Researches a target company via live web search (Tavily/Serper when configured),
 * Wikidata HQ/Website lookup, live Wikipedia summary, curated company intelligence,
 * and CareerPilot's active job database.
 */
export async function researchCompanyContext(
  company: string,
  roleTitle?: string,
  roundName?: string
): Promise<CompanyIntelligence> {
  const cleanName = company.trim();
  const normalized = cleanName.toLowerCase();

  const [curated, matchingJob, wikidata, wiki, webSearch] = await Promise.all([
    Promise.resolve(
      CURATED_COMPANIES.find((entry) =>
        entry.aliases.some(
          (alias) =>
            normalized === alias ||
            normalized.includes(alias) ||
            (normalized.length >= 4 && alias.includes(normalized))
        )
      )
    ),
    prisma.job
      .findFirst({
        where: { company: { contains: cleanName, mode: 'insensitive' } },
        orderBy: { fetchedAt: 'desc' },
        select: { title: true, location: true, applyUrl: true, requiredSkills: true, description: true },
      })
      .catch(() => null),
    fetchWikidataCompanyDetails(cleanName),
    fetchWikipediaCompanySummary(cleanName),
    fetchLiveWebInterviewResults(cleanName, roleTitle, roundName),
  ]);

  const webReferences: WebReferenceItem[] = [...webSearch.references];
  if (wiki?.pageUrl && !webReferences.some((r) => r.url === wiki.pageUrl)) {
    webReferences.push({ title: `${wiki.title} — Wikipedia`, url: wiki.pageUrl });
  }
  if (wikidata?.officialWebsite && !webReferences.some((r) => r.url === wikidata.officialWebsite)) {
    webReferences.push({ title: `${wikidata.label} — Official Website`, url: wikidata.officialWebsite });
  }
  if (wikidata?.wikidataUrl && webReferences.length < 3) {
    webReferences.push({ title: `${wikidata.label} — Wikidata Profile`, url: wikidata.wikidataUrl });
  }
  if (matchingJob?.applyUrl && !webReferences.some((r) => r.url === matchingJob.applyUrl)) {
    webReferences.push({ title: `${cleanName} Active Job Posting`, url: matchingJob.applyUrl });
  }

  if (curated) {
    const mergedProducts = [...curated.productsOrFocus];
    if (matchingJob?.requiredSkills?.length) {
      for (const s of matchingJob.requiredSkills.slice(0, 3)) {
        if (!mergedProducts.some((p) => p.toLowerCase().includes(s.toLowerCase()))) {
          mergedProducts.push(s);
        }
      }
    }

    if (!webReferences.some((r) => r.url === curated.officialWebsite)) {
      webReferences.unshift({ title: `${curated.canonicalName} — Official Site`, url: curated.officialWebsite });
    }

    const sourceParts = ['Verified Profile'];
    if (webSearch.provider) sourceParts.unshift(webSearch.provider);
    else if (wiki || wikidata) sourceParts.push('Live Wikipedia/Wikidata');
    if (matchingJob) sourceParts.push('Live Job Data');

    return {
      companyName: cleanName,
      headquarters: matchingJob?.location || wikidata?.headquarters || curated.headquarters,
      officialWebsite: wikidata?.officialWebsite || curated.officialWebsite,
      industry: curated.industry,
      summary: curated.summary,
      productsOrFocus: mergedProducts.slice(0, 6),
      interviewFocus: curated.interviewFocus,
      webReferences: webReferences.slice(0, 4),
      webInterviewSnippets: webSearch.snippets,
      domainScenarios: curated.domainScenarios,
      source: sourceParts.join(' + '),
    };
  }

  if (wiki || wikidata) {
    const summaryText = wiki
      ? wiki.extract.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').trim()
      : `${wikidata!.label} (${wikidata!.description}).`;
    const industry = inferIndustryFromText(`${wiki?.description || ''} ${wikidata?.description || ''} ${summaryText}`);
    const headquarters =
      wikidata?.headquarters ||
      (wiki ? extractHeadquartersFromText(wiki.extract) : null) ||
      matchingJob?.location ||
      'Global / Multi-Location';
    const officialWebsite = wikidata?.officialWebsite;
    const productsOrFocus = [
      ...(matchingJob?.requiredSkills?.slice(0, 4) || []),
      wikidata?.description || wiki?.description || industry,
    ].filter(Boolean);

    const sourceLabel = webSearch.provider
      ? `${webSearch.provider} + Live Company Lookup`
      : wiki && wikidata
        ? 'Live Wikipedia + Wikidata Research'
        : wiki
          ? 'Live Wikipedia Research'
          : 'Live Wikidata Research';

    return {
      companyName: wiki?.title || wikidata?.label || cleanName,
      headquarters,
      officialWebsite,
      industry,
      summary: summaryText,
      productsOrFocus: productsOrFocus.slice(0, 5),
      interviewFocus: [
        `Practical understanding of ${cleanName}'s domain (${industry})`,
        'Role-specific problem solving, clean execution & edge-case handling',
        'Structured STAR examples aligned with business impact',
      ],
      webReferences: webReferences.slice(0, 4),
      webInterviewSnippets: webSearch.snippets,
      domainScenarios: buildDynamicScenarios(cleanName, industry, summaryText),
      source: sourceLabel,
    };
  }

  if (matchingJob) {
    const snippet = matchingJob.description.slice(0, 220).trim();
    const industry = inferIndustryFromText(`${matchingJob.title} ${snippet}`);
    return {
      companyName: cleanName,
      headquarters: matchingJob.location || 'Remote / Global',
      industry,
      summary: `${cleanName} hiring context derived from active ${matchingJob.title} listing: ${snippet}${matchingJob.description.length > 220 ? '...' : ''}`,
      productsOrFocus: matchingJob.requiredSkills.slice(0, 5),
      interviewFocus: [
        `Hands-on mastery of ${matchingJob.requiredSkills.slice(0, 3).join(', ') || 'core role skills'}`,
        `Solving real ${matchingJob.title} scenarios cleanly`,
        'Ownership, quality assurance, and team communication',
      ],
      webReferences: webReferences.slice(0, 4),
      webInterviewSnippets: webSearch.snippets,
      domainScenarios: buildDynamicScenarios(cleanName, industry, snippet),
      source: webSearch.provider ? `${webSearch.provider} + Live Job Data` : 'Live Job Listing Context',
    };
  }

  const genericSummary = webSearch.snippets[0]
    ? `${cleanName}: ${webSearch.snippets[0]}`
    : `${cleanName} operates as a growing organization where teams value strong fundamentals, rapid execution, and clear ownership.`;
  return {
    companyName: cleanName,
    headquarters: 'Headquarters / Remote Office',
    industry: inferIndustryFromText(genericSummary),
    summary: genericSummary,
    productsOrFocus: ['Core Product & Service Execution', 'Reliability & User Experience'],
    interviewFocus: [
      `Clear fundamentals tailored to the ${cleanName} role`,
      'End-to-end problem solving under practical constraints',
      'Structured communication and ownership examples',
    ],
    webReferences: webReferences.slice(0, 4),
    webInterviewSnippets: webSearch.snippets,
    domainScenarios: buildDynamicScenarios(cleanName, 'Modern Tech & Operations', genericSummary),
    source: webSearch.provider || 'Role & Domain Analysis',
  };
}
